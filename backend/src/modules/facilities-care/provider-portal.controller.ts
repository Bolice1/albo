import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Idempotent } from '@common/http/idempotency.interceptor';
import { CursorPaginationQueryDto } from '@common/http/pagination.util';
import { RateLimit } from '@common/http/rate-limit.guard';
import { CreateProviderFollowUpDto, CreateProviderObservationDto } from './dto/facilities-care.dto';
import { FacilitiesCareService } from './facilities-care.service';

@Controller('provider')
export class ProviderPortalController {
  constructor(private readonly facilitiesCareService: FacilitiesCareService) {}

  @Get(['patients', 'assigned-citizens'])
  async listAssignedCitizens(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: CursorPaginationQueryDto,
  ) {
    return this.facilitiesCareService.listAssignedCitizens(principal, query);
  }

  @Get(['patients/:citizenId/overview', 'citizens/:citizenId/overview'])
  async getCitizenOverview(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
  ) {
    return this.facilitiesCareService.getCitizenOverviewForProvider(principal, citizenId);
  }

  @Get(['patients/:citizenId/health-inputs', 'citizens/:citizenId/health-inputs'])
  async listCitizenHealthInputs(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
    @Query() query: CursorPaginationQueryDto,
  ) {
    return this.facilitiesCareService.listCitizenHealthInputsForProvider(
      principal,
      citizenId,
      query,
    );
  }

  @Get(['patients/:citizenId/risk-assessments', 'citizens/:citizenId/risk-assessments'])
  async listCitizenRiskAssessments(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
    @Query() query: CursorPaginationQueryDto,
  ) {
    return this.facilitiesCareService.listCitizenRiskAssessmentsForProvider(
      principal,
      citizenId,
      query,
    );
  }

  @Post(['patients/:citizenId/follow-ups', 'citizens/:citizenId/follow-ups'])
  @HttpCode(HttpStatus.CREATED)
  @Idempotent('provider.followup')
  @RateLimit({ category: 'provider_followup_write', limit: 30, windowSeconds: 60 })
  async createProviderFollowUp(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
    @Body() dto: CreateProviderFollowUpDto,
  ) {
    return this.facilitiesCareService.createProviderFollowUp(principal, citizenId, dto);
  }

  @Get(['patients/:citizenId/follow-ups', 'citizens/:citizenId/follow-ups'])
  async listProviderFollowUps(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
    @Query() query: CursorPaginationQueryDto,
  ) {
    return this.facilitiesCareService.listProviderFollowUps(principal, citizenId, query);
  }

  @Post(['patients/:citizenId/observations', 'citizens/:citizenId/observations'])
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ category: 'provider_observation_write', limit: 30, windowSeconds: 60 })
  async createProviderObservation(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('citizenId') citizenId: string,
    @Body() dto: CreateProviderObservationDto,
  ) {
    return this.facilitiesCareService.createProviderObservation(principal, citizenId, dto);
  }
}
