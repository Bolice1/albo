import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { RequireRoles } from '@common/decorators/require-roles.decorator';
import { RateLimit } from '@common/http/rate-limit.guard';
import { ClinicPortalService } from './clinic-portal.service';
import {
  CitizenClinicConnectDto,
  RegisterOrganizationProviderDto,
  RespondProviderConfirmationDto,
} from './dto/facilities-care.dto';

@Controller('facility')
@RequireRoles(RoleCode.facility_user)
export class FacilityOrganizationController {
  constructor(private readonly clinicPortalService: ClinicPortalService) {}

  @Get('checkin-code')
  async getCheckInCode(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.clinicPortalService.getFacilityCheckInCode(principal);
  }

  @Get('providers')
  async listProviders(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.clinicPortalService.listOrganizationProviders(principal);
  }

  @Post('providers')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ category: 'facility_provider_write', limit: 30, windowSeconds: 60 })
  async registerProvider(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: RegisterOrganizationProviderDto,
  ) {
    return this.clinicPortalService.registerOrganizationProvider(principal, dto);
  }

  @Patch('providers/:providerId')
  @RateLimit({ category: 'facility_provider_write', limit: 30, windowSeconds: 60 })
  async toggleProviderStatus(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('providerId') providerId: string,
  ) {
    return this.clinicPortalService.toggleOrganizationProviderStatus(principal, providerId);
  }

  @Get('activity')
  async listStaffActivity(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.clinicPortalService.listFacilityStaffActivity(principal);
  }
}

@Controller('clinics')
export class ClinicCheckInDirectoryController {
  constructor(private readonly clinicPortalService: ClinicPortalService) {}

  @Get('by-code/:code')
  async lookupByCode(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('code') code: string,
  ) {
    return this.clinicPortalService.lookupClinicByCode(principal, code);
  }
}

@Controller('me')
export class MeClinicConnectionsController {
  constructor(private readonly clinicPortalService: ClinicPortalService) {}

  @Get('provider-confirmations')
  async listConfirmations(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.clinicPortalService.listCitizenProviderConfirmations(principal);
  }

  @Post('provider-confirmations/:assignmentId')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ category: 'citizen_confirmation_write', limit: 30, windowSeconds: 60 })
  async respondConfirmation(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param('assignmentId') assignmentId: string,
    @Body() dto: RespondProviderConfirmationDto,
  ) {
    return this.clinicPortalService.respondCitizenProviderConfirmation(
      principal,
      assignmentId,
      dto,
    );
  }

  @Post('clinic-connect')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ category: 'citizen_clinic_connect', limit: 20, windowSeconds: 60 })
  async connectClinicProvider(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: CitizenClinicConnectDto,
  ) {
    return this.clinicPortalService.connectCitizenToClinicProvider(principal, dto);
  }
}
