import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  ActorType,
  AuditOutcome,
  ConsentRecordStatus,
  FacilityAreaObservation,
  HealthInputStatus,
  MembershipStatus,
  Organization,
  OrganizationStatus,
  PreventiveConditionDomain,
  RiskLevel,
  RoleCode,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppConfigService } from '@config/app-config.service';
import {
  getRwandaAreaQueryVariants,
  resolveRwandaAreaSpec,
  RWANDA_ADMINISTRATIVE_AREAS,
} from '@common/constants/rwanda-areas.constant';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import {
  FeatureDisabledException,
  ForbiddenOperationException,
  ValidationDomainException,
} from '@common/errors/app.exception';
import { PrismaService } from '@database/prisma.service';
import {
  AiAreaAggregateSignal,
  AiAreaPreventiveAdvisoryItem,
  AiPreventiveConditionDomain,
  AiServiceClient,
} from '@integrations/ai-service/ai-service.client';
import { AuditService } from '@modules/audit/audit.service';
import { ConsentService } from '@modules/consent/consent.service';
import { AccessPolicyService } from '@modules/identity-access/access-policy.service';
import { GovernanceGateService } from '@modules/identity-access/governance-gate.service';
import { NotificationsReportsService } from '@modules/notifications-reports/notifications-reports.service';
import {
  CheckAreaEntryAdvisoryDto,
  FacilityObservationFacilityType,
  SubmitFacilityAreaObservationDto,
  UploadFacilityAreaCsvBatchDto,
} from './dto/environment.dto';

const FORBIDDEN_PII_HEADER_RE =
  /(?:^|_|-)((first|last|full)?name|patient|citizen|person|email|mail|phone|mobile|tel|nid|national_?id|id_?number|passport|dob|birth|address|street|gps|lat|lng|latitude|longitude)(?:$|_|-)/i;

const EMAIL_CELL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE_CELL_RE = /^\+?[0-9][0-9\s().-]{7,}$/;

const VALID_CONDITION_DOMAINS = new Set<string>(Object.values(PreventiveConditionDomain));

export interface FacilityAreaObservationView {
  id: string;
  area_code: string;
  area_name: string;
  condition_domain: PreventiveConditionDomain;
  case_count: number;
  facility_name: string;
  facility_type: FacilityObservationFacilityType;
  submitted_at: string;
}

export interface BatchAreaUploadResultView {
  accepted_rows: number;
  updated_areas: string[];
  observations: FacilityAreaObservationView[];
}

export interface AreaEntryCheckResultView {
  notified: boolean;
  consent_required: boolean;
  advisory: AiAreaPreventiveAdvisoryItem | null;
}

@Injectable()
export class RegionalAdvisoriesService {
  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
    private readonly aiServiceClient: AiServiceClient,
    private readonly auditService: AuditService,
    private readonly consentService: ConsentService,
    private readonly accessPolicy: AccessPolicyService,
    private readonly notificationsReportsService: NotificationsReportsService,
    private readonly governanceGate: GovernanceGateService,
  ) {}

  async listFacilityAreaObservations(
    principal: AuthenticatedPrincipal,
  ): Promise<FacilityAreaObservationView[]> {
    await this.assertRegionalAdvisoriesEnabled();
    const org = await this.resolveAuthorizedClinicalOrganization(principal);

    const rows = await this.prisma.facilityAreaObservation.findMany({
      where: { organizationId: org.id },
      orderBy: [{ submittedAt: 'desc' }],
      take: 100,
    });

    return rows.map((row) => this.toFacilityAreaObservationView(row));
  }

  async submitFacilityAreaObservation(
    principal: AuthenticatedPrincipal,
    dto: SubmitFacilityAreaObservationDto,
  ): Promise<FacilityAreaObservationView> {
    await this.assertRegionalAdvisoriesEnabled();
    const org = await this.resolveAuthorizedClinicalOrganization(principal);

    const areaSpec = resolveRwandaAreaSpec(dto.area_code);
    if (!areaSpec) {
      throw new ValidationDomainException('area_code must be an approved Rwanda district code.', [
        { field: 'area_code', reason: 'unapproved_area_code' },
      ]);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.facilityAreaObservation.create({
        data: {
          organizationId: org.id,
          submittedById: principal.userAccountId,
          areaCode: areaSpec.canonicalCode,
          conditionDomain: dto.condition_domain,
          caseCount: dto.case_count,
          facilityName: dto.facility_name.trim(),
          facilityType: dto.facility_type,
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'facility.area_signal_submitted',
          resourceType: 'facility_area_observation',
          resourceId: saved.id,
          organizationId: org.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            area_code: saved.areaCode,
            condition_domain: saved.conditionDomain,
            case_count: saved.caseCount,
          },
        },
        tx,
      );

      return saved;
    });

    return this.toFacilityAreaObservationView(created);
  }

  async uploadFacilityAreaCsvBatch(
    principal: AuthenticatedPrincipal,
    dto: UploadFacilityAreaCsvBatchDto,
  ): Promise<BatchAreaUploadResultView> {
    await this.assertRegionalAdvisoriesEnabled();
    const org = await this.resolveAuthorizedClinicalOrganization(principal);

    const parsedRows = this.parseAndValidateZeroPiiCsv(dto.csvText);
    const batchReference = `batch_${randomUUID().slice(0, 12)}`;

    const createdRows = await this.prisma.$transaction(async (tx) => {
      const inserted: FacilityAreaObservation[] = [];
      for (const row of parsedRows) {
        const saved = await tx.facilityAreaObservation.create({
          data: {
            organizationId: org.id,
            submittedById: principal.userAccountId,
            areaCode: row.areaCode,
            conditionDomain: row.conditionDomain,
            caseCount: row.caseCount,
            facilityName: dto.facility_name.trim(),
            facilityType: dto.facility_type,
            batchReference,
          },
        });
        inserted.push(saved);
      }

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'facility.csv_batch_uploaded',
          resourceType: 'facility_area_observation_batch',
          organizationId: org.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            batch_reference: batchReference,
            accepted_rows: inserted.length,
            updated_areas_count: new Set(inserted.map((r) => r.areaCode)).size,
          },
        },
        tx,
      );

      return inserted;
    });

    const updatedAreas = Array.from(new Set(createdRows.map((r) => r.areaCode)));
    return {
      accepted_rows: createdRows.length,
      updated_areas: updatedAreas,
      observations: createdRows.map((r) => this.toFacilityAreaObservationView(r)),
    };
  }

  async listAreaAdvisories(
    _principal: AuthenticatedPrincipal,
  ): Promise<AiAreaPreventiveAdvisoryItem[]> {
    await this.assertRegionalAdvisoriesEnabled();
    return this.computeAllAreaAdvisories();
  }

  async checkAreaEntryAdvisory(
    principal: AuthenticatedPrincipal,
    dto: CheckAreaEntryAdvisoryDto,
  ): Promise<AreaEntryCheckResultView> {
    await this.assertRegionalAdvisoriesEnabled();
    this.accessPolicy.assertCitizenSelf(principal);

    const areaSpec = resolveRwandaAreaSpec(dto.area_code);
    if (!areaSpec) {
      throw new ValidationDomainException('area_code must be an approved Rwanda district code.', [
        { field: 'area_code', reason: 'unapproved_area_code' },
      ]);
    }

    const envConsent = await this.consentService.verifyActiveConsent(
      principal.userAccountId,
      'environmental_context',
      'v1',
    );
    if (!envConsent) {
      return {
        notified: false,
        consent_required: true,
        advisory: null,
      };
    }

    const advisories = await this.computeAllAreaAdvisories();
    const advisory = advisories.find((item) => item.area_code === areaSpec.canonicalCode) ?? null;

    let notified = false;
    if (
      advisory &&
      !advisory.suppressed &&
      (advisory.advisory_level === 'watch' || advisory.advisory_level === 'elevated')
    ) {
      const notifConsent = await this.consentService.verifyActiveConsent(
        principal.userAccountId,
        'notifications_delivery',
        'v1',
      );
      if (notifConsent) {
        try {
          const dispatched = await this.notificationsReportsService.dispatchPreventiveNotification({
            userAccountId: principal.userAccountId,
            category: 'environmental_preventive_advisory',
            titleKey: 'notification.regional.area_preventive_advisory_title',
            bodyKey: 'notification.regional.area_preventive_advisory_body',
            inAppTargetPath: '/regional-health',
            sourceReference: areaSpec.canonicalCode,
          });
          notified = dispatched.some((n) => n.channel === 'in_app' && n.status === 'delivered');
        } catch {
          notified = false;
        }
      }
    }

    await this.auditService.record({
      actorId: principal.userAccountId,
      actorType: ActorType.user,
      action: 'citizen.area_advisory_checked',
      resourceType: 'regional_advisory',
      outcome: AuditOutcome.allowed,
      purposeCode: 'environmental_context',
      metadata: {
        area_code: areaSpec.canonicalCode,
        notified,
      },
    });

    return {
      notified,
      consent_required: false,
      advisory,
    };
  }

  // ==========================================================================
  // Private Helpers
  // ==========================================================================

  private async assertRegionalAdvisoriesEnabled(): Promise<void> {
    if (!(await this.governanceGate.isFeatureEnabled('regional_advisories'))) {
      throw new FeatureDisabledException(
        'De-identified regional preventive advisories are currently disabled by platform governance (OPEN-013).',
      );
    }
  }

  private async resolveAuthorizedClinicalOrganization(
    principal: AuthenticatedPrincipal,
  ): Promise<Organization> {
    const allowedRoles: ReadonlyArray<RoleCode> = [
      RoleCode.facility_user,
      RoleCode.provider,
      RoleCode.community_health_worker,
    ];
    const hasAllowedRole = principal.roles.some((r) => allowedRoles.includes(r));

    if (principal.accountStatus !== AccountStatus.active || !hasAllowedRole) {
      throw new ForbiddenOperationException(
        'An active provider, community_health_worker, or facility_user role is required.',
      );
    }

    const now = new Date();
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userAccountId: principal.userAccountId,
        status: MembershipStatus.active,
        roleCode: { in: [...allowedRoles] },
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
        organization: { status: OrganizationStatus.active },
      },
      include: { organization: true },
      orderBy: [{ createdAt: 'desc' }],
    });

    if (!membership) {
      throw new ForbiddenOperationException(
        'Caller must belong to an active admin-approved healthcare organization to submit area observations.',
      );
    }

    return membership.organization;
  }

  private parseAndValidateZeroPiiCsv(rawCsv: string): Array<{
    areaCode: string;
    conditionDomain: PreventiveConditionDomain;
    caseCount: number;
  }> {
    const lines = rawCsv
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      throw new ValidationDomainException(
        'CSV batch must include a header row and at least one data row.',
        [{ field: 'csvText', reason: 'insufficient_csv_rows' }],
      );
    }
    if (lines.length > 251) {
      throw new ValidationDomainException('CSV batch exceeds maximum of 250 rows.', [
        { field: 'csvText', reason: 'too_many_csv_rows' },
      ]);
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

    // Strict zero-PII column rejection (FR-044, DP-001) — never echo raw values!
    for (const header of headers) {
      if (FORBIDDEN_PII_HEADER_RE.test(header)) {
        throw new ValidationDomainException(
          'CSV batch rejected: personal-identity or location columns are strictly prohibited.',
          [{ field: 'csvText', reason: 'prohibited_pii_column_detected' }],
        );
      }
    }

    const expectedHeaders = ['area_code', 'condition_domain', 'case_count'];
    const hasExactHeaders =
      headers.length === 3 && expectedHeaders.every((expected) => headers.includes(expected));
    if (!hasExactHeaders) {
      throw new ValidationDomainException(
        'CSV header must contain exactly area_code, condition_domain, and case_count.',
        [{ field: 'csvText', reason: 'invalid_csv_headers' }],
      );
    }

    const areaIdx = headers.indexOf('area_code');
    const domainIdx = headers.indexOf('condition_domain');
    const countIdx = headers.indexOf('case_count');

    const parsed: Array<{
      areaCode: string;
      conditionDomain: PreventiveConditionDomain;
      caseCount: number;
    }> = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(',').map((c) => c.trim());
      if (cells.length !== 3) {
        throw new ValidationDomainException('Each CSV row must contain exactly 3 columns.', [
          { field: `row_${i}`, reason: 'invalid_column_count' },
        ]);
      }

      for (const cell of cells) {
        if (EMAIL_CELL_RE.test(cell) || PHONE_CELL_RE.test(cell)) {
          throw new ValidationDomainException(
            'CSV batch rejected: personal contact values are strictly prohibited.',
            [{ field: `row_${i}`, reason: 'prohibited_pii_value_detected' }],
          );
        }
      }

      const areaSpec = resolveRwandaAreaSpec(cells[areaIdx]);
      if (!areaSpec) {
        throw new ValidationDomainException('CSV contains an unapproved Rwanda area_code.', [
          { field: `row_${i}.area_code`, reason: 'unapproved_area_code' },
        ]);
      }

      const rawDomain = cells[domainIdx].toLowerCase();
      if (!VALID_CONDITION_DOMAINS.has(rawDomain)) {
        throw new ValidationDomainException('CSV contains an unapproved condition_domain.', [
          { field: `row_${i}.condition_domain`, reason: 'unapproved_condition_domain' },
        ]);
      }

      const parsedCount = Number(cells[countIdx]);
      if (!Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 10000) {
        throw new ValidationDomainException(
          'CSV case_count must be an integer between 1 and 10000.',
          [{ field: `row_${i}.case_count`, reason: 'invalid_case_count' }],
        );
      }

      parsed.push({
        areaCode: areaSpec.canonicalCode,
        conditionDomain: rawDomain as PreventiveConditionDomain,
        caseCount: parsedCount,
      });
    }

    return parsed;
  }

  private async computeAllAreaAdvisories(): Promise<AiAreaPreventiveAdvisoryItem[]> {
    const windowStart = new Date(Date.now() - 30 * 86_400_000);
    const nowIso = new Date().toISOString();

    const [
      consentedCitizens,
      providerObservations,
      facilityObservations,
      environmentalObservations,
    ] = await Promise.all([
      this.prisma.userAccount.findMany({
        where: {
          accountStatus: AccountStatus.active,
          profile: { administrativeAreaCode: { not: null } },
          consentRecords: {
            some: {
              status: ConsentRecordStatus.granted,
              withdrawnAt: null,
              consentPurpose: {
                code: { in: ['environmental_context', 'preventive_risk_calculation'] },
                version: 'v1',
              },
            },
          },
        },
        select: {
          id: true,
          profile: { select: { administrativeAreaCode: true } },
          riskAssessments: {
            where: {
              status: 'complete',
              level: { in: [RiskLevel.moderate, RiskLevel.high] },
              createdAt: { gte: windowStart },
            },
            select: { id: true },
            take: 1,
          },
          healthInputs: {
            where: {
              status: HealthInputStatus.active,
              observedAt: { gte: windowStart },
              OR: [
                { fieldCode: 'standing_water_near_home', textValue: 'yes' },
                { fieldCode: 'indoor_solid_fuel_smoke_exposure', textValue: 'yes' },
                { fieldCode: 'drinking_water_treatment', textValue: 'untreated' },
              ],
            },
            select: { id: true },
            take: 1,
          },
        },
      }),
      this.prisma.providerObservation.findMany({
        where: { recordedAt: { gte: windowStart } },
        select: {
          citizenUserId: true,
          areaCode: true,
          conditionDomain: true,
        },
      }),
      this.prisma.facilityAreaObservation.findMany({
        where: { submittedAt: { gte: windowStart } },
        select: {
          areaCode: true,
          conditionDomain: true,
          caseCount: true,
        },
      }),
      this.prisma.environmentalObservation.findMany({
        where: { observedAt: { gte: windowStart } },
        orderBy: [{ observedAt: 'desc' }],
      }),
    ]);

    const areaSignals: AiAreaAggregateSignal[] = RWANDA_ADMINISTRATIVE_AREAS.map((area) => {
      const variants = new Set(getRwandaAreaQueryVariants(area.canonicalCode));

      const distinctCitizenIds = new Set<string>();
      let elevatedCitizenSignals = 0;

      for (const citizen of consentedCitizens) {
        const cArea = citizen.profile?.administrativeAreaCode;
        if (cArea && variants.has(cArea.toUpperCase())) {
          distinctCitizenIds.add(citizen.id);
          if (citizen.riskAssessments.length > 0 || citizen.healthInputs.length > 0) {
            elevatedCitizenSignals += 1;
          }
        }
      }

      const domainCounts: Partial<Record<AiPreventiveConditionDomain, number>> = {};
      let providerCaseTotal = 0;

      for (const pObs of providerObservations) {
        if (variants.has(pObs.areaCode.toUpperCase())) {
          distinctCitizenIds.add(pObs.citizenUserId);
          providerCaseTotal += 1;
          domainCounts[pObs.conditionDomain] = (domainCounts[pObs.conditionDomain] ?? 0) + 1;
        }
      }

      let facilityReportedCases = 0;
      for (const fObs of facilityObservations) {
        if (variants.has(fObs.areaCode.toUpperCase())) {
          facilityReportedCases += fObs.caseCount;
          providerCaseTotal += fObs.caseCount;
          domainCounts[fObs.conditionDomain] =
            (domainCounts[fObs.conditionDomain] ?? 0) + fObs.caseCount;
        }
      }

      const envForArea = environmentalObservations.filter((obs) =>
        variants.has(obs.locationAreaId.toUpperCase()),
      );
      const findLatestEnv = (types: readonly string[]): number | null => {
        const hit = envForArea.find((o) => types.includes(o.observationType));
        return hit ? hit.value : null;
      };

      return {
        area_code: area.canonicalCode,
        area_name: area.label,
        distinct_contributor_count: distinctCitizenIds.size + facilityReportedCases,
        citizen_elevated_signal_count: elevatedCitizenSignals,
        provider_institution_case_count: providerCaseTotal,
        domain_case_counts: domainCounts,
        environment: {
          temperature_c: findLatestEnv(['temperature_c', 'temperature']),
          humidity_pct: findLatestEnv(['relative_humidity_pct', 'humidity']),
          rainfall_mm: findLatestEnv(['precipitation_mm', 'rainfall_mm', 'rainfall']),
          aqi: findLatestEnv(['air_quality_index', 'european_aqi', 'us_aqi', 'aqi']),
          pm25_ug_m3: findLatestEnv(['pm2_5', 'pm25_ug_m3', 'pm25']),
        },
      };
    });

    const evaluated = await this.aiServiceClient.evaluateRegionalAdvisories({
      evaluated_at: nowIso,
      k_anonymity_threshold: this.config.regionalKAnonymityThreshold,
      areas: areaSignals,
    });

    return evaluated.advisories;
  }

  private toFacilityAreaObservationView(row: FacilityAreaObservation): FacilityAreaObservationView {
    const areaSpec = resolveRwandaAreaSpec(row.areaCode);
    const allowedTypes = ['clinic', 'hospital', 'pharmacy', 'health_center'] as const;
    const facType = (allowedTypes as readonly string[]).includes(row.facilityType)
      ? (row.facilityType as FacilityObservationFacilityType)
      : 'health_center';

    return {
      id: row.id,
      area_code: row.areaCode,
      area_name: areaSpec ? areaSpec.label : row.areaCode,
      condition_domain: row.conditionDomain,
      case_count: row.caseCount,
      facility_name: row.facilityName,
      facility_type: facType,
      submitted_at: row.submittedAt.toISOString(),
    };
  }
}
