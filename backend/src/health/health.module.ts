import { Module } from '@nestjs/common';
import { StorageModule } from '@integrations/storage/storage.module';
import { FeaturesController, HealthController } from './health.controller';

@Module({
  imports: [StorageModule],
  controllers: [HealthController, FeaturesController],
})
export class HealthModule {}
