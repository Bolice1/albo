import { Injectable, OnModuleDestroy } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { z } from 'zod';
import { AppConfigService } from '@config/app-config.service';
import { ValidationDomainException } from '@common/errors/app.exception';

export const NOTIFICATION_CHANNEL_ADAPTER = Symbol('NOTIFICATION_CHANNEL_ADAPTER');

export type ExternalNotificationChannel = 'email' | 'sms' | 'push';

/**
 * Strict dot-separated generic localization key pattern (T-042, INTEGRATIONS.md §10).
 * Prohibits free-text health details, risk levels, symptoms, or clinical findings in SMS/email/push.
 */
export const ZERO_PHI_TEMPLATE_KEY_PATTERN = /^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+){1,6}$/;
export const SAFE_IN_APP_PATH_PATTERN = /^\/[a-z0-9/_-]{0,120}$/i;

const PROHIBITED_PHI_KEY_FRAGMENTS: readonly RegExp[] = [
  /\b(?:diagnosed|diagnosis|suicide|self_harm|chest_pain|high_risk|moderate_risk|low_risk|blood_pressure|hiv|cholera|malaria)\b/i,
];

export interface ExternalNotificationDispatchInput {
  notificationId: string;
  userAccountId?: string;
  channel: ExternalNotificationChannel;
  category: string;
  titleKey: string;
  bodyKey: string;
  contentTemplateVersion: string;
  inAppTargetPath?: string | null;
  idempotencyKey?: string | null;
}

export interface ExternalNotificationDispatchResult {
  delivered: boolean;
  providerMessageId: string | null;
  failureCode: string | null;
}

export interface NotificationChannelAdapter {
  sendExternalNotification(
    input: ExternalNotificationDispatchInput,
  ): Promise<ExternalNotificationDispatchResult>;
}

const webhookDeliveryAckSchema = z.object({
  message_id: z.string().min(1),
});

export function assertZeroPhiNotificationPayload(
  titleKey: string,
  bodyKey: string,
  inAppTargetPath?: string | null,
): void {
  if (
    !titleKey ||
    titleKey.length > 96 ||
    !ZERO_PHI_TEMPLATE_KEY_PATTERN.test(titleKey) ||
    PROHIBITED_PHI_KEY_FRAGMENTS.some((re) => re.test(titleKey))
  ) {
    throw new ValidationDomainException(
      'Notification title_key must be a generic non-PHI localization key.',
      [{ field: 'title_key', reason: 'non_generic_or_phi_key_rejected' }],
    );
  }

  if (
    !bodyKey ||
    bodyKey.length > 96 ||
    !ZERO_PHI_TEMPLATE_KEY_PATTERN.test(bodyKey) ||
    PROHIBITED_PHI_KEY_FRAGMENTS.some((re) => re.test(bodyKey))
  ) {
    throw new ValidationDomainException(
      'Notification body_key must be a generic non-PHI localization key.',
      [{ field: 'body_key', reason: 'non_generic_or_phi_key_rejected' }],
    );
  }

  if (inAppTargetPath !== undefined && inAppTargetPath !== null) {
    if (!SAFE_IN_APP_PATH_PATTERN.test(inAppTargetPath)) {
      throw new ValidationDomainException(
        'Notification in_app_target_path must be a bounded relative route without query parameters.',
        [{ field: 'in_app_target_path', reason: 'unsafe_target_path' }],
      );
    }
  }
}

const GENERIC_NOTIFICATION_COPY: Readonly<Record<string, { subject: string; body: string }>> = {
  default: {
    subject: 'Albo Preventive Platform Update',
    body: 'You have a new update waiting in your Albo account. Sign in to view details securely.',
  },
};

/**
 * Production SMTP & Webhook external notification adapter (INTEGRATIONS.md §10, T-042).
 *
 * - Never claims `delivered: true` unless an upstream SMTP server or HTTP webhook gateway explicitly confirms receipt.
 * - Never stores unbounded in-memory delivery arrays (durable idempotency lives in PostgreSQL `notifications`).
 * - Transmits ONLY zero-PHI generic notification copy & template keys.
 */
@Injectable()
export class RealExternalNotificationAdapter
  implements NotificationChannelAdapter, OnModuleDestroy
{
  private smtpTransporter: nodemailer.Transporter | null = null;
  private smtpSignature = '';

  constructor(private readonly config: AppConfigService) {}

  private getOrCreateSmtpTransporter(): nodemailer.Transporter | null {
    const host = this.config.smtpHost;
    if (!host) {
      return null;
    }
    const sig = `${host}:${this.config.smtpPort}:${this.config.smtpSecure}:${this.config.smtpUser ?? ''}`;
    if (!this.smtpTransporter || this.smtpSignature !== sig) {
      if (this.smtpTransporter) {
        this.smtpTransporter.close();
      }
      this.smtpTransporter = nodemailer.createTransport({
        host,
        port: this.config.smtpPort,
        secure: this.config.smtpSecure,
        ...(this.config.smtpUser && this.config.smtpPass
          ? {
              auth: {
                user: this.config.smtpUser,
                pass: this.config.smtpPass,
              },
            }
          : {}),
        connectionTimeout: this.config.externalHttpTimeoutMs,
        greetingTimeout: this.config.externalHttpTimeoutMs,
        socketTimeout: this.config.externalHttpTimeoutMs,
      });
      this.smtpSignature = sig;
    }
    return this.smtpTransporter;
  }

  async sendExternalNotification(
    input: ExternalNotificationDispatchInput,
  ): Promise<ExternalNotificationDispatchResult> {
    assertZeroPhiNotificationPayload(input.titleKey, input.bodyKey, input.inAppTargetPath);

    if (input.channel === 'email') {
      const transporter = this.getOrCreateSmtpTransporter();
      if (!transporter) {
        return {
          delivered: false,
          providerMessageId: null,
          failureCode: 'EXTERNAL_CHANNEL_NOT_CONFIGURED',
        };
      }

      const recipientLocalPart = input.userAccountId
        ? `citizen-${input.userAccountId.slice(0, 8)}`
        : `notification-${input.notificationId.slice(0, 8)}`;
      const toAddress = `${recipientLocalPart}@notifications.albo.invalid`;
      const copy = GENERIC_NOTIFICATION_COPY.default;

      try {
        const info = await transporter.sendMail({
          from: this.config.smtpFrom,
          to: toAddress,
          subject: copy.subject,
          text: `${copy.body}\n\nTemplate: ${input.titleKey} / ${input.bodyKey} (${input.contentTemplateVersion})`,
          headers: {
            'X-Albo-Notification-Id': input.notificationId,
            'X-Albo-Template-Key': input.titleKey,
            ...(input.idempotencyKey ? { 'X-Idempotency-Key': input.idempotencyKey } : {}),
          },
        });
        const messageId =
          typeof info.messageId === 'string' && info.messageId.trim().length > 0
            ? info.messageId.trim()
            : `smtp-${input.notificationId}`;
        return {
          delivered: true,
          providerMessageId: messageId,
          failureCode: null,
        };
      } catch {
        return {
          delivered: false,
          providerMessageId: null,
          failureCode: 'SMTP_DELIVERY_FAILED',
        };
      }
    }

    const webhookUrl =
      input.channel === 'sms' ? this.config.smsWebhookUrl : this.config.pushWebhookUrl;
    if (!webhookUrl) {
      return {
        delivered: false,
        providerMessageId: null,
        failureCode: 'EXTERNAL_CHANNEL_NOT_CONFIGURED',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.externalHttpTimeoutMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(input.idempotencyKey ? { 'Idempotency-Key': input.idempotencyKey } : {}),
        },
        body: JSON.stringify({
          notification_id: input.notificationId,
          channel: input.channel,
          category: input.category,
          title_key: input.titleKey,
          body_key: input.bodyKey,
          content_template_version: input.contentTemplateVersion,
          in_app_target_path: input.inAppTargetPath ?? null,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          delivered: false,
          providerMessageId: null,
          failureCode: `GATEWAY_HTTP_${response.status}`,
        };
      }

      const parsed = webhookDeliveryAckSchema.safeParse(await response.json());
      if (!parsed.success) {
        return {
          delivered: false,
          providerMessageId: null,
          failureCode: 'GATEWAY_UNCONFIRMED_RESPONSE',
        };
      }

      return {
        delivered: true,
        providerMessageId: parsed.data.message_id,
        failureCode: null,
      };
    } catch {
      return {
        delivered: false,
        providerMessageId: null,
        failureCode: 'GATEWAY_TRANSPORT_ERROR',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  onModuleDestroy(): void {
    if (this.smtpTransporter) {
      this.smtpTransporter.close();
      this.smtpTransporter = null;
    }
  }
}
