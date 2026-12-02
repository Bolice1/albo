import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { AppConfigService } from '@config/app-config.service';
import { EnvironmentService } from '@modules/environment/environment.service';
import { MeService } from '@modules/identity-access/me.service';
import { NotificationsReportsService } from '@modules/notifications-reports/notifications-reports.service';
import { RiskAssessmentService } from '@modules/risk-assessment/risk-assessment.service';
import { buildBullConnectionConfig, QueueProducerService } from './queue-producer.service';
import {
  ALBO_QUEUE_NAMES,
  EnvironmentIngestionJobPayload,
  NotificationDeliveryJobPayload,
  ReportGenerationJobPayload,
  RetentionCleanupJobPayload,
  RiskAssessmentJobPayload,
} from './queues.constants';

@Injectable()
export class JobsService implements OnModuleDestroy {
  private readonly workers: Worker[] = [];

  constructor(
    private readonly config: AppConfigService,
    private readonly queueProducer: QueueProducerService,
    private readonly environmentService: EnvironmentService,
    private readonly riskAssessmentService: RiskAssessmentService,
    private readonly notificationsReportsService: NotificationsReportsService,
    private readonly meService: MeService,
    private readonly logger: PinoLogger,
  ) {}

  async enqueueReportGeneration(payload: ReportGenerationJobPayload): Promise<string> {
    return this.queueProducer.enqueueReportGeneration(payload);
  }

  async enqueueRiskAssessment(payload: RiskAssessmentJobPayload): Promise<string> {
    return this.queueProducer.enqueueRiskAssessment(payload);
  }

  async enqueueNotificationDelivery(payload: NotificationDeliveryJobPayload): Promise<string> {
    return this.queueProducer.enqueueNotificationDelivery(payload);
  }

  async enqueueEnvironmentIngestion(payload: EnvironmentIngestionJobPayload): Promise<string> {
    return this.queueProducer.enqueueEnvironmentIngestion(payload);
  }

  async enqueueRetentionCleanup(payload: RetentionCleanupJobPayload): Promise<string> {
    return this.queueProducer.enqueueRetentionCleanup(payload);
  }

  async processReportJob(payload: ReportGenerationJobPayload): Promise<void> {
    await this.notificationsReportsService.generateReportById(payload.report_id);
  }

  async processRiskAssessmentJob(payload: RiskAssessmentJobPayload): Promise<void> {
    await this.riskAssessmentService.executeQueuedRiskAssessment(payload.assessment_id);
  }

  async processNotificationJob(payload: NotificationDeliveryJobPayload): Promise<void> {
    await this.notificationsReportsService.deliverPendingExternalNotification(
      payload.notification_id,
    );
  }

  async processEnvironmentIngestionJob(payload: EnvironmentIngestionJobPayload): Promise<void> {
    await this.environmentService.ingestAreaObservations(payload.area_code, {
      idempotencyKey: payload.idempotency_key,
    });
  }

  async processRetentionCleanupJob(_payload: RetentionCleanupJobPayload): Promise<void> {
    await this.meService.runRetentionCleanup();
  }

  /**
   * Starts BullMQ Redis workers for all 5 bounded domain queues (`job-worker` runtime).
   * Payloads carry opaque IDs only (zero PHI or credentials in Redis — T-020), and every
   * personal-data processor re-checks active consent at execution time (T-044).
   */
  async startWorkers(): Promise<void> {
    if (this.workers.length > 0) {
      return;
    }

    const connection = buildBullConnectionConfig(this.config.redisUrl);

    const reportWorker = new Worker<ReportGenerationJobPayload>(
      ALBO_QUEUE_NAMES.REPORT_GENERATION,
      async (job: Job<ReportGenerationJobPayload>) => {
        await this.processReportJob(job.data);
      },
      { connection, concurrency: 2 },
    );

    const riskWorker = new Worker<RiskAssessmentJobPayload>(
      ALBO_QUEUE_NAMES.RISK_ASSESSMENT,
      async (job: Job<RiskAssessmentJobPayload>) => {
        await this.processRiskAssessmentJob(job.data);
      },
      { connection, concurrency: 4 },
    );

    const notifWorker = new Worker<NotificationDeliveryJobPayload>(
      ALBO_QUEUE_NAMES.NOTIFICATION_DELIVERY,
      async (job: Job<NotificationDeliveryJobPayload>) => {
        await this.processNotificationJob(job.data);
      },
      { connection, concurrency: 4 },
    );

    const envWorker = new Worker<EnvironmentIngestionJobPayload>(
      ALBO_QUEUE_NAMES.ENVIRONMENT_INGESTION,
      async (job: Job<EnvironmentIngestionJobPayload>) => {
        await this.processEnvironmentIngestionJob(job.data);
      },
      { connection, concurrency: 2 },
    );

    const retentionWorker = new Worker<RetentionCleanupJobPayload>(
      ALBO_QUEUE_NAMES.RETENTION_CLEANUP,
      async (job: Job<RetentionCleanupJobPayload>) => {
        await this.processRetentionCleanupJob(job.data);
      },
      { connection, concurrency: 1 },
    );

    const candidateWorkers: Worker[] = [
      reportWorker,
      riskWorker,
      notifWorker,
      envWorker,
      retentionWorker,
    ];
    for (const worker of candidateWorkers) {
      worker.on('error', (err) => {
        this.logger.error(
          { queue: worker.name, error_type: err?.name ?? 'WorkerError' },
          'bullmq_worker_runtime_error',
        );
      });
      worker.on('failed', (job, err) => {
        this.logger.warn(
          {
            queue: worker.name,
            job_id: job?.id ?? 'unknown',
            attempts_made: job?.attemptsMade ?? 0,
            error_type: err?.name ?? 'JobError',
          },
          'bullmq_job_failed',
        );
      });
    }

    this.workers.push(...candidateWorkers);
    await Promise.all(this.workers.map((w) => w.waitUntilReady()));
  }

  async stopAll(): Promise<void> {
    const activeWorkers = this.workers.splice(0, this.workers.length);
    await Promise.allSettled(activeWorkers.map((w) => w.close()));
    await this.queueProducer.closeQueues();
  }

  async onModuleDestroy(): Promise<void> {
    await this.stopAll();
  }
}
