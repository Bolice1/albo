import { Module } from '@nestjs/common';
import { WeatherIntegrationModule } from '@integrations/weather/weather.module';
import { NotificationsReportsModule } from '@modules/notifications-reports/notifications-reports.module';
import { EnvironmentController } from './environment.controller';
import { EnvironmentService } from './environment.service';
import {
  FacilityAreaObservationsController,
  MeAreaCheckController,
  RegionalAdvisoriesController,
} from './regional-advisories.controller';
import { RegionalAdvisoriesService } from './regional-advisories.service';

@Module({
  imports: [WeatherIntegrationModule, NotificationsReportsModule],
  controllers: [
    EnvironmentController,
    FacilityAreaObservationsController,
    RegionalAdvisoriesController,
    MeAreaCheckController,
  ],
  providers: [EnvironmentService, RegionalAdvisoriesService],
  exports: [EnvironmentService, RegionalAdvisoriesService, WeatherIntegrationModule],
})
export class EnvironmentModule {}
