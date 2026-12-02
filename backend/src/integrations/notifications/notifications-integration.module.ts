import { Module } from '@nestjs/common';
import {
  NOTIFICATION_CHANNEL_ADAPTER,
  RealExternalNotificationAdapter,
} from './notification-channel.adapter';

@Module({
  providers: [
    RealExternalNotificationAdapter,
    {
      provide: NOTIFICATION_CHANNEL_ADAPTER,
      useExisting: RealExternalNotificationAdapter,
    },
  ],
  exports: [NOTIFICATION_CHANNEL_ADAPTER, RealExternalNotificationAdapter],
})
export class NotificationsIntegrationModule {}
