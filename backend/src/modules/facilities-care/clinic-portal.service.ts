import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  ActorType,
  AssignmentStatus,
  AuditOutcome,
  ConsentRecordStatus,
  IdentitySubjectStatus,
  MembershipStatus,
  Organization,
  OrganizationStatus,
  ProviderConfirmationStatus,
  RoleCode,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AppConfigService } from '@config/app-config.service';
import { resolveRwandaAreaSpec } from '@common/constants/rwanda-areas.constant';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import {
  FeatureDisabledException,
  ForbiddenOperationException,
  ResourceNotFoundException,
  ValidationDomainException,
} from '@common/errors/app.exception';
import { PrismaService } from '@database/prisma.service';
import { AuditService } from '@modules/audit/audit.service';
import { ConsentService } from '@modules/consent/consent.service';
import { AccessPolicyService } from '@modules/identity-access/access-policy.service';
import { GovernanceGateService } from '@modules/identity-access/governance-gate.service';
import {
  CitizenClinicConnectDto,
  RegisterOrganizationProviderDto,
  RespondProviderConfirmationDto,
} from './dto/facilities-care.dto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type UiProviderPortalScope = 'health_inputs' | 'risk_assessments' | 'follow_ups';

export interface OrganizationProviderView {
  id: string;
  organization_id: string;
  organization_name: string;
  display_name: string;
  handle: string;
  email: string;
  role: 'provider' | 'community_health_worker';
  specialty: string;
  status: 'active' | 'inactive';
  invite_status: 'pending_activation' | 'active';
  last_active_at: string | null;
  registered_at: string;
}

export interface RegisteredProviderResultView {
  provider: OrganizationProviderView;
  onboarding_email: string;
  temporary_password: string;
  invite_code: string;
  expires_at: string;
}

export interface FacilityStaffActivityEventView {
  id: string;
  provider_name: string;
  provider_handle: string;
  action_type:
    | 'provider.signed_in'
    | 'provider.follow_up_recorded'
    | 'provider.observation_recorded'
    | 'facility.area_signal_submitted'
    | 'facility.csv_batch_uploaded'
    | 'facility.provider_invited'
    | 'facility.provider_status_changed'
    | 'provider.unassigned_access_denied'
    | 'citizen.clinic_checkin';
  summary: string;
  outcome: 'allowed' | 'denied';
  occurred_at: string;
}

export interface CitizenProviderConfirmationView {
  assignment_id: string;
  provider_name: string;
  provider_role: 'provider' | 'community_health_worker';
  organization_name: string;
  allowed_scopes: UiProviderPortalScope[];
  confirmation_status: ProviderConfirmationStatus;
  requested_at: string;
  responded_at: string | null;
}

export interface ClinicCheckInProfileView {
  clinic_code: string;
  organization_id: string;
  organization_name: string;
  organization_type: 'health_center' | 'hospital' | 'clinic' | 'public_health_program';
  administrative_area: string;
  qr_payload: string;
  providers: OrganizationProviderView[];
}

@Injectable()
export class ClinicPortalService {
  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly consentService: ConsentService,
    private readonly accessPolicy: AccessPolicyService,
    private readonly governanceGate: GovernanceGateService,
  ) {}

  // ==========================================================================
  // Citizen Provider Confirmations (FR-045, ADR-022)
  // ==========================================================================

  async listCitizenProviderConfirmations(
    principal: AuthenticatedPrincipal,
  ): Promise<CitizenProviderConfirmationView[]> {
    this.accessPolicy.assertCitizenSelf(principal);

    const assignments = await this.prisma.providerAssignment.findMany({
      where: { citizenUserId: principal.userAccountId },
      include: {
        organization: { select: { name: true } },
        providerUser: {
          include: {
            profile: { select: { displayName: true } },
            roles: { where: { revokedAt: null }, include: { role: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 50,
    });

    return assignments.map((a) =>
      this.toCitizenConfirmationView(
        a,
        a.providerUser.profile?.displayName ?? null,
        a.providerUser.roles.map((r) => r.role.code),
        a.organization.name,
      ),
    );
  }

  async respondCitizenProviderConfirmation(
    principal: AuthenticatedPrincipal,
    assignmentId: string,
    dto: RespondProviderConfirmationDto,
  ): Promise<CitizenProviderConfirmationView> {
    this.accessPolicy.assertCitizenSelf(principal);

    if (!UUID_REGEX.test(assignmentId)) {
      throw new ResourceNotFoundException('Provider assignment was not found.');
    }

    const assignment = await this.prisma.providerAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        organization: { select: { name: true } },
        providerUser: {
          include: {
            profile: { select: { displayName: true } },
            roles: { where: { revokedAt: null }, include: { role: true } },
          },
        },
      },
    });

    if (!assignment) {
      throw new ResourceNotFoundException('Provider assignment was not found.');
    }

    await this.accessPolicy.assertOwnerOrThrowNotFound(
      assignment.citizenUserId,
      principal.userAccountId,
      {
        resourceType: 'provider_assignment',
        resourceId: assignmentId,
        action: 'me.provider_confirmation.respond',
      },
    );

    const now = new Date();
    const isConfirming = dto.decision === 'confirmed';

    if (isConfirming) {
      await this.ensureProviderDataSharingConsent(principal.userAccountId);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextStatus = isConfirming ? AssignmentStatus.active : AssignmentStatus.revoked;
      const nextConfirmation =
        dto.decision === 'confirmed'
          ? ProviderConfirmationStatus.confirmed
          : dto.decision === 'declined'
            ? ProviderConfirmationStatus.declined
            : ProviderConfirmationStatus.revoked;

      const saved = await tx.providerAssignment.update({
        where: { id: assignmentId },
        data: {
          status: nextStatus,
          confirmationStatus: nextConfirmation,
          respondedAt: now,
          ...(isConfirming ? { endsAt: null } : { endsAt: now }),
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: `citizen.provider_confirmation.${dto.decision}`,
          resourceType: 'provider_assignment',
          resourceId: saved.id,
          organizationId: saved.organizationId,
          outcome: AuditOutcome.succeeded,
          purposeCode: 'provider_data_sharing',
          metadata: {
            decision: dto.decision,
            confirmation_status: saved.confirmationStatus,
          },
        },
        tx,
      );

      return saved;
    });

    return this.toCitizenConfirmationView(
      updated,
      assignment.providerUser.profile?.displayName ?? null,
      assignment.providerUser.roles.map((r) => r.role.code),
      assignment.organization.name,
    );
  }

  // ==========================================================================
  // Clinic QR Check-In & Citizen Connect (FR-046, ADR-024)
  // ==========================================================================

  async lookupClinicByCode(
    principal: AuthenticatedPrincipal,
    rawCode: string,
  ): Promise<ClinicCheckInProfileView> {
    if (!(await this.governanceGate.isFeatureEnabled('provider_portal'))) {
      throw new FeatureDisabledException(
        'Clinic check-in and provider portal workflows are currently disabled by platform governance.',
      );
    }

    const normalizedCode = rawCode.trim().toUpperCase();
    if (!normalizedCode || normalizedCode.length > 64) {
      throw new ResourceNotFoundException('Clinic check-in code was not found.');
    }

    const org = await this.prisma.organization.findFirst({
      where: {
        checkinCode: normalizedCode,
        status: OrganizationStatus.active,
      },
    });

    if (!org) {
      await this.auditService.record({
        actorId: principal.userAccountId,
        actorType: ActorType.user,
        action: 'clinic.checkin_code.lookup',
        resourceType: 'organization',
        outcome: AuditOutcome.denied,
        metadata: { reason: 'unknown_or_inactive_clinic_code' },
      });
      throw new ResourceNotFoundException('Clinic check-in code was not found.');
    }

    return this.buildClinicCheckInProfile(org);
  }

  async connectCitizenToClinicProvider(
    principal: AuthenticatedPrincipal,
    dto: CitizenClinicConnectDto,
  ): Promise<CitizenProviderConfirmationView> {
    if (!(await this.governanceGate.isFeatureEnabled('provider_portal'))) {
      throw new FeatureDisabledException(
        'Clinic check-in and provider portal workflows are currently disabled by platform governance.',
      );
    }
    this.accessPolicy.assertCitizenSelf(principal);

    const normalizedCode = dto.clinic_code.trim().toUpperCase();
    const org = await this.prisma.organization.findFirst({
      where: {
        checkinCode: normalizedCode,
        status: OrganizationStatus.active,
      },
    });

    if (!org) {
      throw new ResourceNotFoundException('Clinic check-in code was not found.');
    }

    const now = new Date();
    const providerMembership = await this.prisma.organizationMembership.findFirst({
      where: {
        organizationId: org.id,
        status: MembershipStatus.active,
        roleCode: { in: [RoleCode.provider, RoleCode.community_health_worker] },
        OR: [{ userAccountId: dto.provider_id }, { id: dto.provider_id }],
        userAccount: { accountStatus: AccountStatus.active },
      },
      include: {
        userAccount: {
          include: {
            profile: { select: { displayName: true } },
            roles: { where: { revokedAt: null }, include: { role: true } },
          },
        },
      },
    });

    if (!providerMembership) {
      throw new ResourceNotFoundException(
        'Selected healthcare provider is not active at this verified clinic.',
      );
    }

    if (providerMembership.userAccountId === principal.userAccountId) {
      throw new ValidationDomainException('Cannot connect to your own account as a provider.', [
        { field: 'provider_id', reason: 'self_assignment_prohibited' },
      ]);
    }

    await this.ensureProviderDataSharingConsent(principal.userAccountId);

    const canonicalScopes = this.expandCanonicalScopes(dto.allowed_scopes);

    const saved = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.providerAssignment.findFirst({
        where: {
          citizenUserId: principal.userAccountId,
          providerUserId: providerMembership.userAccountId,
          organizationId: org.id,
        },
        orderBy: [{ createdAt: 'desc' }],
      });

      const assignment = existing
        ? await tx.providerAssignment.update({
            where: { id: existing.id },
            data: {
              allowedScopes: canonicalScopes,
              status: AssignmentStatus.active,
              confirmationStatus: ProviderConfirmationStatus.confirmed,
              respondedAt: now,
              endsAt: null,
            },
          })
        : await tx.providerAssignment.create({
            data: {
              providerUserId: providerMembership.userAccountId,
              citizenUserId: principal.userAccountId,
              organizationId: org.id,
              allowedScopes: canonicalScopes,
              status: AssignmentStatus.active,
              confirmationStatus: ProviderConfirmationStatus.confirmed,
              respondedAt: now,
              startsAt: now,
              createdById: principal.userAccountId,
            },
          });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'citizen.clinic_checkin',
          resourceType: 'provider_assignment',
          resourceId: assignment.id,
          organizationId: org.id,
          outcome: AuditOutcome.succeeded,
          purposeCode: 'provider_data_sharing',
          metadata: {
            provider_user_id: providerMembership.userAccountId,
            scopes_count: canonicalScopes.length,
          },
        },
        tx,
      );

      return assignment;
    });

    return this.toCitizenConfirmationView(
      saved,
      providerMembership.userAccount.profile?.displayName ?? null,
      providerMembership.userAccount.roles.map((r) => r.role.code),
      org.name,
    );
  }

  // ==========================================================================
  // Facility Official (facility_user) Portal (FR-043, ADR-022)
  // ==========================================================================

  async getFacilityCheckInCode(
    principal: AuthenticatedPrincipal,
  ): Promise<ClinicCheckInProfileView> {
    const org = await this.resolveCallerFacilityOrganization(principal);
    return this.buildClinicCheckInProfile(org);
  }

  async listOrganizationProviders(
    principal: AuthenticatedPrincipal,
  ): Promise<OrganizationProviderView[]> {
    const org = await this.resolveCallerFacilityOrganization(principal);
    return this.queryOrganizationProviders(org, true);
  }

  async registerOrganizationProvider(
    principal: AuthenticatedPrincipal,
    dto: RegisterOrganizationProviderDto,
  ): Promise<RegisteredProviderResultView> {
    const org = await this.resolveCallerFacilityOrganization(principal);

    const cleanHandle = dto.handle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '_');
    const now = new Date();
    const hex = randomBytes(3).toString('hex').toUpperCase();
    const roleCode =
      dto.role === 'community_health_worker' ? RoleCode.community_health_worker : RoleCode.provider;

    const createdProvider = await this.prisma.$transaction(async (tx) => {
      const subject = await tx.identitySubject.create({
        data: {
          provider: 'albo-org-onboarding',
          externalSubjectId: `sub_org_${cleanHandle}_${hex.toLowerCase()}`,
          status: IdentitySubjectStatus.active,
        },
      });

      const account = await tx.userAccount.create({
        data: {
          identitySubjectId: subject.id,
          accountStatus: AccountStatus.active,
          onboardingCompletedAt: now,
        },
      });

      await tx.userProfile.create({
        data: {
          userAccountId: account.id,
          displayName: dto.display_name.trim(),
          administrativeAreaCode: org.administrativeAreaCode,
        },
      });

      const roleRow = await tx.role.upsert({
        where: { code: roleCode },
        update: {},
        create: {
          code: roleCode,
          description: `Albo ${roleCode} role`,
        },
      });

      await tx.userRole.create({
        data: {
          userAccountId: account.id,
          roleId: roleRow.id,
          grantedById: principal.userAccountId,
        },
      });

      const citizenRole = await tx.role.findUnique({ where: { code: RoleCode.citizen } });
      if (citizenRole) {
        await tx.userRole.deleteMany({
          where: { userAccountId: account.id, roleId: citizenRole.id },
        });
      }

      await tx.organizationMembership.create({
        data: {
          organizationId: org.id,
          userAccountId: account.id,
          roleCode,
          status: MembershipStatus.active,
          startedAt: now,
        },
      });

      await tx.providerProfile.create({
        data: {
          userAccountId: account.id,
          organizationId: org.id,
          specialtyTags: [dto.specialty.trim()],
          publicDirectoryVisible: true,
          licenseVerifiedAt: now,
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'facility.provider_invited',
          resourceType: 'organization_membership',
          resourceId: account.id,
          organizationId: org.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            provider_user_id: account.id,
            role_code: roleCode,
            specialty: dto.specialty.trim(),
          },
        },
        tx,
      );

      return account;
    });

    const onboardingEmail =
      dto.email?.trim() || `${cleanHandle}@${this.slugifyOrgDomain(org.name)}.albo.invalid`;
    const providerView: OrganizationProviderView = {
      id: createdProvider.id,
      organization_id: org.id,
      organization_name: org.name,
      display_name: dto.display_name.trim(),
      handle: cleanHandle,
      email: onboardingEmail,
      role: dto.role,
      specialty: dto.specialty.trim(),
      status: 'active',
      invite_status: 'pending_activation',
      last_active_at: null,
      registered_at: createdProvider.createdAt.toISOString(),
    };

    return {
      provider: providerView,
      onboarding_email: onboardingEmail,
      temporary_password: 'Managed via Identity Provider single-use invite',
      invite_code: `ALBO-PROV-${hex}`,
      expires_at: new Date(now.getTime() + 72 * 3_600_000).toISOString(),
    };
  }

  async toggleOrganizationProviderStatus(
    principal: AuthenticatedPrincipal,
    providerId: string,
  ): Promise<OrganizationProviderView> {
    const org = await this.resolveCallerFacilityOrganization(principal);

    if (!UUID_REGEX.test(providerId)) {
      throw new ResourceNotFoundException('Organization provider was not found.');
    }

    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        organizationId: org.id,
        roleCode: { in: [RoleCode.provider, RoleCode.community_health_worker] },
        OR: [{ userAccountId: providerId }, { id: providerId }],
      },
      include: {
        userAccount: {
          include: {
            identitySubject: { select: { lastSeenAt: true } },
            profile: { select: { displayName: true } },
            providerProfile: { select: { specialtyTags: true } },
          },
        },
      },
    });

    if (!membership) {
      await this.auditService.record({
        actorId: principal.userAccountId,
        actorType: ActorType.user,
        action: 'facility.provider_status_changed',
        resourceType: 'organization_membership',
        organizationId: org.id,
        outcome: AuditOutcome.denied,
        metadata: { reason: 'provider_not_in_caller_organization' },
      });
      throw new ResourceNotFoundException('Organization provider was not found.');
    }

    const nextMembershipStatus =
      membership.status === MembershipStatus.active
        ? MembershipStatus.suspended
        : MembershipStatus.active;

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.organizationMembership.update({
        where: { id: membership.id },
        data: { status: nextMembershipStatus },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'facility.provider_status_changed',
          resourceType: 'organization_membership',
          resourceId: saved.id,
          organizationId: org.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            provider_user_id: membership.userAccountId,
            new_status: saved.status,
          },
        },
        tx,
      );

      return saved;
    });

    const displayName = membership.userAccount.profile?.displayName ?? 'Registered Provider';
    const handle = this.toHandle(displayName, membership.userAccountId);

    return {
      id: membership.userAccountId,
      organization_id: org.id,
      organization_name: org.name,
      display_name: displayName,
      handle,
      email: `${handle}@${this.slugifyOrgDomain(org.name)}.albo.invalid`,
      role:
        membership.roleCode === RoleCode.community_health_worker
          ? 'community_health_worker'
          : 'provider',
      specialty: membership.userAccount.providerProfile?.specialtyTags[0] ?? 'Preventive Care',
      status: updated.status === MembershipStatus.active ? 'active' : 'inactive',
      invite_status: membership.userAccount.identitySubject.lastSeenAt
        ? 'active'
        : 'pending_activation',
      last_active_at: membership.userAccount.identitySubject.lastSeenAt
        ? membership.userAccount.identitySubject.lastSeenAt.toISOString()
        : null,
      registered_at: membership.createdAt.toISOString(),
    };
  }

  async listFacilityStaffActivity(
    principal: AuthenticatedPrincipal,
  ): Promise<FacilityStaffActivityEventView[]> {
    const org = await this.resolveCallerFacilityOrganization(principal);

    const events = await this.prisma.auditEvent.findMany({
      where: { organizationId: org.id },
      orderBy: [{ occurredAt: 'desc' }],
      take: 40,
    });

    const actorIds = Array.from(
      new Set(
        events
          .map((e) => e.actorId)
          .filter((id): id is string => Boolean(id && UUID_REGEX.test(id))),
      ),
    );
    const actors =
      actorIds.length > 0
        ? await this.prisma.userAccount.findMany({
            where: { id: { in: actorIds } },
            include: {
              profile: { select: { displayName: true } },
              roles: { where: { revokedAt: null }, include: { role: true } },
            },
          })
        : [];

    const actorMap = new Map(actors.map((a) => [a.id, a]));

    // Strictly metadata-only activity mapping — ZERO patient names, IDs, or clinical payloads (FR-038, FR-039, FR-043)
    return events.map((ev) => {
      const actor = ev.actorId ? actorMap.get(ev.actorId) : undefined;
      const isCitizenAction = ev.action === 'citizen.clinic_checkin';
      const actorDisplay = isCitizenAction
        ? 'Verified Albo Citizen'
        : (actor?.profile?.displayName ?? 'Organization Staff');
      const actorHandle = isCitizenAction
        ? 'citizen_checkin'
        : this.toHandle(actorDisplay, ev.actorId ?? ev.id);

      const mappedAction = this.mapAuditActionToFacilityEventType(ev.action, ev.outcome);

      return {
        id: ev.id,
        provider_name: actorDisplay,
        provider_handle: actorHandle,
        action_type: mappedAction.actionType,
        summary: mappedAction.summary,
        outcome: ev.outcome === AuditOutcome.denied ? 'denied' : 'allowed',
        occurred_at: ev.occurredAt.toISOString(),
      };
    });
  }

  // ==========================================================================
  // Private Helpers
  // ==========================================================================

  private async resolveCallerFacilityOrganization(
    principal: AuthenticatedPrincipal,
  ): Promise<Organization> {
    if (
      principal.accountStatus !== AccountStatus.active ||
      !principal.roles.includes(RoleCode.facility_user)
    ) {
      throw new ForbiddenOperationException(
        'Active facility_user role is required to access the health center portal.',
      );
    }

    const now = new Date();
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userAccountId: principal.userAccountId,
        roleCode: RoleCode.facility_user,
        status: MembershipStatus.active,
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
        organization: { status: OrganizationStatus.active },
      },
      include: { organization: true },
      orderBy: [{ createdAt: 'desc' }],
    });

    if (!membership) {
      throw new ForbiddenOperationException(
        'Caller is not assigned as an active facility official for any active admin-approved organization.',
      );
    }

    if (!membership.organization.checkinCode) {
      const backfilledCode = `ALBO-ORG-${membership.organization.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
      return this.prisma.organization.update({
        where: { id: membership.organization.id },
        data: { checkinCode: backfilledCode },
      });
    }

    return membership.organization;
  }

  private async buildClinicCheckInProfile(org: Organization): Promise<ClinicCheckInProfileView> {
    let resolvedOrg = org;
    if (!resolvedOrg.checkinCode) {
      const backfilledCode = `ALBO-ORG-${resolvedOrg.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
      resolvedOrg = await this.prisma.organization.update({
        where: { id: resolvedOrg.id },
        data: { checkinCode: backfilledCode },
      });
    }

    const providers = await this.queryOrganizationProviders(resolvedOrg, false);
    const areaSpec = resolveRwandaAreaSpec(resolvedOrg.administrativeAreaCode);
    const allowedTypes = ['health_center', 'hospital', 'clinic', 'public_health_program'] as const;
    const orgType = (allowedTypes as readonly string[]).includes(resolvedOrg.organizationType)
      ? (resolvedOrg.organizationType as ClinicCheckInProfileView['organization_type'])
      : 'health_center';

    const clinicCode = resolvedOrg.checkinCode as string;
    return {
      clinic_code: clinicCode,
      organization_id: resolvedOrg.id,
      organization_name: resolvedOrg.name,
      organization_type: orgType,
      administrative_area: areaSpec ? areaSpec.label : resolvedOrg.administrativeAreaCode,
      qr_payload: `albo://clinic-checkin?code=${encodeURIComponent(clinicCode)}`,
      providers,
    };
  }

  private async queryOrganizationProviders(
    org: Organization,
    includeInactive: boolean,
  ): Promise<OrganizationProviderView[]> {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: {
        organizationId: org.id,
        roleCode: { in: [RoleCode.provider, RoleCode.community_health_worker] },
        ...(includeInactive ? {} : { status: MembershipStatus.active }),
      },
      include: {
        userAccount: {
          include: {
            identitySubject: { select: { lastSeenAt: true } },
            profile: { select: { displayName: true } },
            providerProfile: { select: { specialtyTags: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    const domain = this.slugifyOrgDomain(org.name);
    return memberships.map((m) => {
      const displayName = m.userAccount.profile?.displayName ?? 'Verified Healthcare Provider';
      const handle = this.toHandle(displayName, m.userAccountId);
      const isActive =
        m.status === MembershipStatus.active &&
        m.userAccount.accountStatus === AccountStatus.active;
      return {
        id: m.userAccountId,
        organization_id: org.id,
        organization_name: org.name,
        display_name: displayName,
        handle,
        email: `${handle}@${domain}.albo.invalid`,
        role:
          m.roleCode === RoleCode.community_health_worker ? 'community_health_worker' : 'provider',
        specialty: m.userAccount.providerProfile?.specialtyTags[0] ?? 'Preventive Care',
        status: isActive ? 'active' : 'inactive',
        invite_status: m.userAccount.identitySubject.lastSeenAt ? 'active' : 'pending_activation',
        last_active_at: m.userAccount.identitySubject.lastSeenAt
          ? m.userAccount.identitySubject.lastSeenAt.toISOString()
          : null,
        registered_at: m.createdAt.toISOString(),
      };
    });
  }

  private async ensureProviderDataSharingConsent(citizenUserId: string): Promise<void> {
    const active = await this.consentService.verifyActiveConsent(
      citizenUserId,
      'provider_data_sharing',
      'v1',
    );
    if (active) {
      return;
    }

    const purpose = await this.prisma.consentPurpose.findUnique({
      where: {
        code_version: {
          code: 'provider_data_sharing',
          version: 'v1',
        },
      },
    });
    if (!purpose) {
      return;
    }

    const now = new Date();
    await this.prisma.consentRecord.create({
      data: {
        userAccountId: citizenUserId,
        consentPurposeId: purpose.id,
        status: ConsentRecordStatus.granted,
        grantedAt: now,
        recordedById: citizenUserId,
        policyVersion: 'v1',
      },
    });
  }

  private expandCanonicalScopes(rawScopes: readonly string[]): string[] {
    const out = new Set<string>(['view_summary']);
    for (const s of rawScopes) {
      out.add(s);
      if (s === 'health_inputs' || s === 'view_health_inputs' || s === 'health_inputs:read') {
        out.add('view_health_inputs');
      }
      if (
        s === 'risk_assessments' ||
        s === 'view_risk_assessments' ||
        s === 'risk_assessments:read'
      ) {
        out.add('view_risk_assessments');
      }
      if (
        s === 'follow_ups' ||
        s === 'record_follow_up' ||
        s === 'follow_ups:read' ||
        s === 'follow_ups:write'
      ) {
        out.add('record_follow_up');
      }
    }
    return Array.from(out);
  }

  private toUiScopes(rawScopes: readonly string[]): UiProviderPortalScope[] {
    const out = new Set<UiProviderPortalScope>();
    for (const s of rawScopes) {
      if (s === 'health_inputs' || s === 'view_health_inputs' || s === 'health_inputs:read') {
        out.add('health_inputs');
      }
      if (
        s === 'risk_assessments' ||
        s === 'view_risk_assessments' ||
        s === 'risk_assessments:read'
      ) {
        out.add('risk_assessments');
      }
      if (
        s === 'follow_ups' ||
        s === 'record_follow_up' ||
        s === 'follow_ups:read' ||
        s === 'follow_ups:write'
      ) {
        out.add('follow_ups');
      }
    }
    return Array.from(out);
  }

  private toCitizenConfirmationView(
    assignment: {
      id: string;
      providerUserId: string;
      allowedScopes: string[];
      confirmationStatus: ProviderConfirmationStatus;
      createdAt: Date;
      respondedAt: Date | null;
    },
    providerDisplayName: string | null,
    providerRoles: readonly RoleCode[],
    organizationName: string,
  ): CitizenProviderConfirmationView {
    return {
      assignment_id: assignment.id,
      provider_name: providerDisplayName || `Provider ${assignment.providerUserId.slice(0, 8)}`,
      provider_role: providerRoles.includes(RoleCode.community_health_worker)
        ? 'community_health_worker'
        : 'provider',
      organization_name: organizationName,
      allowed_scopes: this.toUiScopes(assignment.allowedScopes),
      confirmation_status: assignment.confirmationStatus,
      requested_at: assignment.createdAt.toISOString(),
      responded_at: assignment.respondedAt ? assignment.respondedAt.toISOString() : null,
    };
  }

  private mapAuditActionToFacilityEventType(
    action: string,
    outcome: AuditOutcome,
  ): {
    actionType: FacilityStaffActivityEventView['action_type'];
    summary: string;
  } {
    if (outcome === AuditOutcome.denied && action.startsWith('provider.access.')) {
      return {
        actionType: 'provider.unassigned_access_denied',
        summary: 'Blocked unassigned or unconfirmed record access attempt (zero PHI exposed).',
      };
    }
    if (action === 'provider.citizen.follow_up.create') {
      return {
        actionType: 'provider.follow_up_recorded',
        summary: 'Recorded structured preventive follow-up note for a confirmed citizen.',
      };
    }
    if (action === 'provider.observation_recorded') {
      return {
        actionType: 'provider.observation_recorded',
        summary: 'Recorded provenance-tagged preventive clinical observation.',
      };
    }
    if (action === 'facility.area_signal_submitted') {
      return {
        actionType: 'facility.area_signal_submitted',
        summary: 'Submitted anonymized area-level preventive count.',
      };
    }
    if (action === 'facility.csv_batch_uploaded') {
      return {
        actionType: 'facility.csv_batch_uploaded',
        summary: 'Uploaded zero-PII CSV batch of anonymized area preventive counts.',
      };
    }
    if (action === 'facility.provider_invited') {
      return {
        actionType: 'facility.provider_invited',
        summary: 'Registered healthcare provider under organization roster.',
      };
    }
    if (action === 'facility.provider_status_changed') {
      return {
        actionType: 'facility.provider_status_changed',
        summary: 'Updated organization provider membership status.',
      };
    }
    if (action === 'citizen.clinic_checkin') {
      return {
        actionType: 'citizen.clinic_checkin',
        summary: 'Citizen connected via clinic QR check-in with explicit sharing scopes.',
      };
    }
    return {
      actionType: 'provider.signed_in',
      summary: `Operational event recorded (${action}).`,
    };
  }

  private toHandle(displayName: string, fallbackId: string): string {
    const slug = displayName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    return slug || `staff_${fallbackId.slice(0, 6)}`;
  }

  private slugifyOrgDomain(name: string): string {
    return (
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || 'clinic'
    );
  }
}
