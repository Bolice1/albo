import { Global, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { AppConfigService } from '@config/app-config.service';
import {
  ALBO_QUEUE_NAMES,
  AlboQueueName,
  EnvironmentIngestionJobPayload,
  NotificationDeliveryJobPayload,
  ReportGenerationJobPayload,
  RetentionCleanupJobPayload,
  RiskAssessmentJobPayload,
} from './queues.constants';

export interface BullConnectionConfig {
  host: string;
  port: number;
  db: number;
  password?: string;
  username?: string;
  tls?: Record<string, never>;
  maxRetriesPerRequest: null;
}

export function buildBullConnectionConfig(redisUrl: string): BullConnectionConfig {
  const parsed = new URL(redisUrl);
  const dbPath = parsed.pathname.replace(/^\//, '');
  const db = dbPath ? Number(dbPath) || 0 : 0;

  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number(parsed.port) : 6379,
    db,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

/**
 * Dependency-free BullMQ producer injectable into any HTTP domain module without circular imports.
 * Enqueues opaque UUID/key payloads only — zero PHI, PII, or credentials in Redis (T-020).
 */
@Injectable()
export class QueueProducerService implements OnModuleDestroy {
  private readonly queues = new Map<AlboQueueName, Queue>();

  constructor(private readonly config: AppConfigService) {}

  async enqueueReportGeneration(payload: ReportGenerationJobPayload): Promise<string> {
    const queue = this.getOrCreateQueue(ALBO_QUEUE_NAMES.REPORT_GENERATION);
    const job = await queue.add('generate-report', payload, {
      jobId: `report-${payload.report_id}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 500 },
      removeOnComplete: 100,
      removeOnFail: 200,
    });
    return job.id ?? `report-${payload.report_id}`;
  }

  async enqueueRiskAssessment(payload: RiskAssessmentJobPayload): Promise<string> {
    const queue = this.getOrCreateQueue(ALBO_QUEUE_NAMES.RISK_ASSESSMENT);
    const job = await queue.add('calculate-risk', payload, {
      jobId: `risk-${payload.assessment_id}`,
      attempts: 2,
      backoff: { type: 'fixed', delay: 500 },
      removeOnComplete: 100,
      removeOnFail: 200,
    });
    return job.id ?? `risk-${payload.assessment_id}`;
  }

  async enqueueNotificationDelivery(payload: NotificationDeliveryJobPayload): Promise<string> {
    const queue = this.getOrCreateQueue(ALBO_QUEUE_NAMES.NOTIFICATION_DELIVERY);
    const job = await queue.add('deliver-notification', payload, {
      jobId: `notif-${payload.notification_id}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 500 },
      removeOnComplete: 100,
      removeOnFail: 200,
    });
    return job.id ?? `notif-${payload.notification_id}`;
  }

  async enqueueEnvironmentIngestion(payload: EnvironmentIngestionJobPayload): Promise<string> {
    const queue = this.getOrCreateQueue(ALBO_QUEUE_NAMES.ENVIRONMENT_INGESTION);
    const job = await queue.add('ingest-environment', payload, {
      jobId: payload.idempotency_key,
      attempts: 3,
      backoff: { type: 'exponential', delay: 500 },
      removeOnComplete: 100,
      removeOnFail: 200,
    });
    return job.id ?? payload.idempotency_key;
  }

  async enqueueRetentionCleanup(payload: RetentionCleanupJobPayload): Promise<string> {
    const queue = this.getOrCreateQueue(ALBO_QUEUE_NAMES.RETENTION_CLEANUP);
    const job = await queue.add('run-retention-cleanup', payload, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 50,
      removeOnFail: 100,
    });
    return job.id ?? 'retention-cleanup';
  }

  async closeQueues(): Promise<void> {
    const activeQueues = Array.from(this.queues.values());
    this.queues.clear();
    await Promise.allSettled(activeQueues.map((q) => q.close()));
  }

  async onModuleDestroy(): Promise<void> {
    await this.closeQueues();
  }

  private getOrCreateQueue(name: AlboQueueName): Queue {
    const existing = this.queues.get(name);
    if (existing) {
      return existing;
    }
    const created = new Queue(name, {
      connection: buildBullConnectionConfig(this.config.redisUrl),
    });
    this.queues.set(name, created);
    return created;
  }
}

@Global()
@Module({
  providers: [QueueProducerService],
  exports: [QueueProducerService],
})
export class QueueProducerModule {}
