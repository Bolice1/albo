import { Module } from '@nestjs/common';
import { NotificationsReportsModule } from '@modules/notifications-reports/notifications-reports.module';
import { RiskAssessmentController } from './risk-assessment.controller';
import { RiskAssessmentService } from './risk-assessment.service';

@Module({
  imports: [NotificationsReportsModule],
  controllers: [RiskAssessmentController],
  providers: [RiskAssessmentService],
  exports: [RiskAssessmentService],
})
export class RiskAssessmentModule {}
