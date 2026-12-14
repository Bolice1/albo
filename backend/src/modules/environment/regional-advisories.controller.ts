import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { RateLimit } from '@common/http/rate-limit.guard';
import {
  CheckAreaEntryAdvisoryDto,
  SubmitFacilityAreaObservationDto,
  UploadFacilityAreaCsvBatchDto,
} from './dto/environment.dto';
import { RegionalAdvisoriesService } from './regional-advisories.service';

@Controller('facility/area-observations')
export class FacilityAreaObservationsController {
  constructor(private readonly regionalAdvisoriesService: RegionalAdvisoriesService) {}

  @Get()
  async listObservations(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.regionalAdvisoriesService.listFacilityAreaObservations(principal);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ category: 'facility_area_observation_write', limit: 60, windowSeconds: 60 })
  async submitObservation(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: SubmitFacilityAreaObservationDto,
  ) {
    return this.regionalAdvisoriesService.submitFacilityAreaObservation(principal, dto);
  }

  @Post('batch')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ category: 'facility_area_batch_write', limit: 15, windowSeconds: 60 })
  async uploadCsvBatch(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: UploadFacilityAreaCsvBatchDto,
  ) {
    return this.regionalAdvisoriesService.uploadFacilityAreaCsvBatch(principal, dto);
  }
}

@Controller('regional')
export class RegionalAdvisoriesController {
  constructor(private readonly regionalAdvisoriesService: RegionalAdvisoriesService) {}

  @Get('advisories')
  async listAdvisories(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.regionalAdvisoriesService.listAreaAdvisories(principal);
  }
}

@Controller('me')
export class MeAreaCheckController {
  constructor(private readonly regionalAdvisoriesService: RegionalAdvisoriesService) {}

  @Post('area-check')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ category: 'citizen_area_check', limit: 30, windowSeconds: 60 })
  async checkAreaEntry(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: CheckAreaEntryAdvisoryDto,
  ) {
    return this.regionalAdvisoriesService.checkAreaEntryAdvisory(principal, dto);
  }
}
