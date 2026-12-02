import { Inject, Injectable } from '@nestjs/common';
import {
  ActorType,
  AuditOutcome,
  DataSource,
  DataSourceType,
  IngestionStatus,
  ObservationQualityStatus,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppConfigService } from '@config/app-config.service';
import {
  APPROVED_RWANDA_AREA_CODES,
  getRwandaAreaQueryVariants,
  normalizeRwandaAreaCode,
} from '@common/constants/rwanda-areas.constant';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import { ValidationDomainException } from '@common/errors/app.exception';
import { PrismaService } from '@database/prisma.service';
import {
  ENVIRONMENTAL_PROVIDER_ADAPTER,
  EnvironmentalProviderAdapter,
} from '@integrations/weather/weather.adapter';
import { QueueProducerService } from '@jobs/queue-producer.service';
import { AuditService } from '@modules/audit/audit.service';
import { ConsentService } from '@modules/consent/consent.service';
import { GetEnvironmentContextQueryDto } from './dto/environment.dto';

const STALE_OBSERVATION_HOURS = 24;

export const ENVIRONMENTAL_REGIONAL_CAVEAT =
  'Environmental observations reflect coarse regional administrative-area conditions and are NOT household-specific or clinical measurements.';

export interface EnvironmentObservationView {
  observation_type: string;
  value: number;
  unit: string;
  observed_at: string;
  quality_status: ObservationQualityStatus;
  is_stale: boolean;
  source_name: string;
  source_code: string;
}

export interface EnvironmentalContextResponse {
  status: 'available' | 'stale' | 'unavailable';
  area_code: string | null;
  regional_caveat: string;
  observations: EnvironmentObservationView[];
}

export interface EnvironmentIngestionResult {
  ingestion_record_id: string;
  area_code: string;
  status: IngestionStatus | 'queued';
  items_received: number;
  items_accepted: number;
  completed_at: string;
  job_id?: string;
}

@Injectable()
export class EnvironmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly consentService: ConsentService,
    private readonly auditService: AuditService,
    private readonly queueProducer: QueueProducerService,
    @Inject(ENVIRONMENTAL_PROVIDER_ADAPTER)
    private readonly weatherAdapter: EnvironmentalProviderAdapter,
  ) {}

  async enqueueAreaObservationsIngestion(
    areaCode: string,
    options?: { actorId?: string | null },
  ): Promise<EnvironmentIngestionResult> {
    if (!(APPROVED_RWANDA_AREA_CODES as readonly string[]).includes(areaCode)) {
      throw new ValidationDomainException('Unsupported environmental area_code.', [
        { field: 'area_code', reason: 'unapproved_area_code' },
      ]);
    }
    const canonicalArea = normalizeRwandaAreaCode(areaCode) ?? areaCode;
    const idempotencyKey = `env-ingest-${canonicalArea}-${randomUUID()}`;
    const jobId = await this.queueProducer.enqueueEnvironmentIngestion({
      area_code: canonicalArea,
      idempotency_key: idempotencyKey,
    });

    await this.auditService.record({
      actorId: options?.actorId ?? null,
      actorType: options?.actorId ? ActorType.user : ActorType.service,
      action: 'environment.ingest_queued',
      resourceType: 'ingestion_record',
      outcome: AuditOutcome.succeeded,
      metadata: {
        area_code: canonicalArea,
        job_id: jobId,
      },
    });

    return {
      ingestion_record_id: idempotencyKey,
      area_code: canonicalArea,
      status: 'queued',
      items_received: 0,
      items_accepted: 0,
      completed_at: new Date().toISOString(),
      job_id: jobId,
    };
  }

  private async resolveOrEnsureDataSource(code: string): Promise<DataSource> {
    const existing = await this.prisma.dataSource.findUnique({ where: { code } });
    if (existing) {
      return existing;
    }

    return this.prisma.dataSource.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name: `Configured Regional Environmental Adapter (${code})`,
        sourceType: DataSourceType.verified_environmental_adapter,
        owner: 'Configured External Environmental Provider',
        purpose: 'District-level meteorological and air-quality environmental context',
        trustStatus: 'configured_external_feed',
        // Default false until governance review approves source for risk scoring (OPEN-010)
        isCalculationApproved: !this.config.isProduction,
        termsReference: 'INTEGRATIONS-ENVIRONMENTAL-V1',
      },
    });
  }

  async ingestAreaObservations(
    areaCode: string,
    options?: { idempotencyKey?: string; actorId?: string | null },
  ): Promise<EnvironmentIngestionResult> {
    if (!(APPROVED_RWANDA_AREA_CODES as readonly string[]).includes(areaCode)) {
      throw new ValidationDomainException('Unsupported environmental area_code.', [
        { field: 'area_code', reason: 'unapproved_area_code' },
      ]);
    }

    const canonicalArea = normalizeRwandaAreaCode(areaCode) ?? areaCode;

    if (options?.idempotencyKey) {
      const existingIngestion = await this.prisma.ingestionRecord.findUnique({
        where: { idempotencyKey: options.idempotencyKey },
      });
      if (existingIngestion && existingIngestion.status === IngestionStatus.succeeded) {
        return {
          ingestion_record_id: existingIngestion.id,
          area_code: canonicalArea,
          status: existingIngestion.status,
          items_received: existingIngestion.itemsReceived,
          items_accepted: existingIngestion.itemsAccepted,
          completed_at: (
            existingIngestion.completedAt ?? existingIngestion.startedAt
          ).toISOString(),
        };
      }
    }

    const primaryDataSource = await this.resolveOrEnsureDataSource(
      this.config.environmentalSourceCodeMeteo,
    );

    const startedRecord = await this.prisma.ingestionRecord.create({
      data: {
        dataSourceId: primaryDataSource.id,
        status: IngestionStatus.running,
        idempotencyKey: options?.idempotencyKey ?? null,
      },
    });

    try {
      const fetched = await this.weatherAdapter.fetchAreaObservations(canonicalArea);
      const sourceCodes = Array.from(new Set(fetched.map((item) => item.dataSourceCode)));
      const sourceMap = new Map<string, DataSource>();
      for (const code of sourceCodes) {
        sourceMap.set(code, await this.resolveOrEnsureDataSource(code));
      }

      const completedAt = new Date();

      await this.prisma.$transaction(async (tx) => {
        let accepted = 0;
        for (const obs of fetched) {
          const matchedSource = sourceMap.get(obs.dataSourceCode) ?? primaryDataSource;
          const obsArea = normalizeRwandaAreaCode(obs.locationAreaId) ?? canonicalArea;
          await tx.environmentalObservation.create({
            data: {
              dataSourceId: matchedSource.id,
              ingestionRecordId: startedRecord.id,
              observationType: obs.observationType,
              observedAt: obs.observedAt,
              locationAreaId: obsArea,
              value: obs.value,
              unit: obs.unit,
              qualityStatus: obs.qualityStatus,
              sourceTimestamp: obs.sourceTimestamp,
              ingestedAt: completedAt,
            },
          });
          accepted += 1;
        }

        await tx.ingestionRecord.update({
          where: { id: startedRecord.id },
          data: {
            status: IngestionStatus.succeeded,
            itemsReceived: fetched.length,
            itemsAccepted: accepted,
            completedAt,
          },
        });

        await this.auditService.record(
          {
            actorId: options?.actorId ?? null,
            actorType: options?.actorId ? ActorType.user : ActorType.service,
            action: 'environment.ingest',
            resourceType: 'ingestion_record',
            resourceId: startedRecord.id,
            outcome: AuditOutcome.succeeded,
            metadata: {
              area_code: canonicalArea,
              items_accepted: accepted,
            },
          },
          tx,
        );
      });

      return {
        ingestion_record_id: startedRecord.id,
        area_code: canonicalArea,
        status: IngestionStatus.succeeded,
        items_received: fetched.length,
        items_accepted: fetched.length,
        completed_at: completedAt.toISOString(),
      };
    } catch {
      const failedAt = new Date();
      await this.prisma.ingestionRecord.update({
        where: { id: startedRecord.id },
        data: {
          status: IngestionStatus.failed,
          errorCode: 'PROVIDER_FETCH_FAILED',
          errorSummary: 'Environmental adapter failed to retrieve area observations.',
          completedAt: failedAt,
        },
      });

      await this.auditService.record({
        actorId: options?.actorId ?? null,
        actorType: options?.actorId ? ActorType.user : ActorType.service,
        action: 'environment.ingest',
        resourceType: 'ingestion_record',
        resourceId: startedRecord.id,
        outcome: AuditOutcome.failed,
        metadata: {
          area_code: canonicalArea,
          error_code: 'PROVIDER_FETCH_FAILED',
        },
      });

      return {
        ingestion_record_id: startedRecord.id,
        area_code: canonicalArea,
        status: IngestionStatus.failed,
        items_received: 0,
        items_accepted: 0,
        completed_at: failedAt.toISOString(),
      };
    }
  }

  async getEnvironmentalContext(
    principal: AuthenticatedPrincipal,
    query: GetEnvironmentContextQueryDto,
  ): Promise<EnvironmentalContextResponse> {
    let targetAreaCode: string | null = query.area_code ?? null;

    if (targetAreaCode) {
      if (!(APPROVED_RWANDA_AREA_CODES as readonly string[]).includes(targetAreaCode)) {
        throw new ValidationDomainException('Unsupported environmental area_code.', [
          { field: 'area_code', reason: 'unapproved_area_code' },
        ]);
      }
      targetAreaCode = normalizeRwandaAreaCode(targetAreaCode);
    } else {
      const envConsent = await this.consentService.verifyActiveConsent(
        principal.userAccountId,
        'environmental_context',
        'v1',
      );
      if (envConsent) {
        const profile = await this.prisma.userProfile.findUnique({
          where: { userAccountId: principal.userAccountId },
          select: { administrativeAreaCode: true },
        });
        targetAreaCode = profile?.administrativeAreaCode
          ? normalizeRwandaAreaCode(profile.administrativeAreaCode)
          : null;
      }
    }

    if (!targetAreaCode) {
      return {
        status: 'unavailable',
        area_code: null,
        regional_caveat: ENVIRONMENTAL_REGIONAL_CAVEAT,
        observations: [],
      };
    }

    const areaVariants = getRwandaAreaQueryVariants(targetAreaCode);

    const recentRows = await this.prisma.environmentalObservation.findMany({
      where: {
        locationAreaId: { in: areaVariants },
      },
      include: {
        dataSource: true,
      },
      orderBy: [{ observedAt: 'desc' }, { ingestedAt: 'desc' }],
      take: 25,
    });

    const latestByType = new Map<string, (typeof recentRows)[number]>();
    for (const row of recentRows) {
      if (!latestByType.has(row.observationType)) {
        latestByType.set(row.observationType, row);
      }
    }

    if (latestByType.size === 0) {
      return {
        status: 'unavailable',
        area_code: targetAreaCode,
        regional_caveat: ENVIRONMENTAL_REGIONAL_CAVEAT,
        observations: [],
      };
    }

    const nowMs = Date.now();
    const staleThresholdMs = STALE_OBSERVATION_HOURS * 60 * 60 * 1000;
    const observations: EnvironmentObservationView[] = [];
    let allStale = true;

    for (const row of latestByType.values()) {
      const isStale =
        row.qualityStatus === ObservationQualityStatus.stale ||
        nowMs - row.observedAt.getTime() > staleThresholdMs;
      if (!isStale) {
        allStale = false;
      }
      observations.push({
        observation_type: row.observationType,
        value: row.value,
        unit: row.unit,
        observed_at: row.observedAt.toISOString(),
        quality_status: isStale ? ObservationQualityStatus.stale : row.qualityStatus,
        is_stale: isStale,
        source_name: row.dataSource.name,
        source_code: row.dataSource.code,
      });
    }

    return {
      status: allStale ? 'stale' : 'available',
      area_code: targetAreaCode,
      regional_caveat: ENVIRONMENTAL_REGIONAL_CAVEAT,
      observations,
    };
  }
}
