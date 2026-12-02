import { Module } from '@nestjs/common';
import { MapsModule } from '@integrations/maps/maps.module';
import { NotificationsReportsModule } from '@modules/notifications-reports/notifications-reports.module';
import { FacilitiesController, ProvidersDirectoryController } from './facilities.controller';
import { FacilitiesCareService } from './facilities-care.service';
import { ProviderPortalController } from './provider-portal.controller';
import { ReferralsConsultationsController } from './referrals-consultations.controller';

@Module({
  imports: [MapsModule, NotificationsReportsModule],
  controllers: [
    FacilitiesController,
    ProvidersDirectoryController,
    ReferralsConsultationsController,
    ProviderPortalController,
  ],
  providers: [FacilitiesCareService],
  exports: [FacilitiesCareService, MapsModule],
})
export class FacilitiesCareModule {}
