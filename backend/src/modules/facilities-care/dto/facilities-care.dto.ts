import {
  ConsultationStatus,
  FacilityType,
  PreventiveConditionDomain,
  ReferralType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CursorPaginationQueryDto } from '@common/http/pagination.util';
import type { TravelMode } from '@integrations/maps/directions.adapter';
import { APPROVED_PROVIDER_ASSIGNMENT_SCOPES } from '@modules/identity-access/dto/admin.dto';

export class SearchFacilitiesQueryDto extends CursorPaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  area_code?: string;

  @IsOptional()
  @IsEnum(FacilityType)
  facility_type?: FacilityType;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-z0-9_]+$/i)
  service_code?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(100)
  radius_km?: number;
}

export class GetFacilityDetailQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  from_lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  from_lng?: number;

  @IsOptional()
  @IsIn(['driving', 'walking'])
  travel_mode?: TravelMode;
}

export class SearchProvidersQueryDto extends CursorPaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-z0-9_-]+$/i)
  specialty_tag?: string;

  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class CreateReferralDto {
  @IsOptional()
  @IsUUID()
  citizen_user_id?: string;

  @IsOptional()
  @IsUUID()
  facility_id?: string;

  @IsOptional()
  @IsUUID()
  provider_user_id?: string;

  @IsEnum(ReferralType)
  type!: ReferralType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  purpose!: string;

  @IsOptional()
  @IsISO8601()
  scheduled_at?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes_summary?: string;
}

export class CreateConsultationDto {
  @IsOptional()
  @IsUUID()
  citizen_user_id?: string;

  @IsOptional()
  @IsUUID()
  provider_user_id?: string;

  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  purpose!: string;

  @IsOptional()
  @IsISO8601()
  requested_for_at?: string;

  @IsOptional()
  @IsISO8601()
  scheduled_at?: string;
}

export class UpdateConsultationStatusDto {
  @IsIn([
    ConsultationStatus.requested,
    ConsultationStatus.scheduled,
    ConsultationStatus.completed,
    ConsultationStatus.cancelled,
  ])
  status!: ConsultationStatus;

  @IsOptional()
  @IsISO8601()
  scheduled_at?: string;
}

export class CreateProviderFollowUpDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[a-z][a-z0-9_]{2,63}$/)
  action_type!: string;

  @IsObject()
  structured_notes!: Record<string, unknown>;

  @IsOptional()
  @IsUUID()
  referenced_assessment_id?: string;

  @IsOptional()
  @IsISO8601()
  recommended_follow_up_at?: string;
}

export class CreateProviderObservationDto {
  @IsEnum(PreventiveConditionDomain)
  condition_domain!: PreventiveConditionDomain;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  observation_summary!: string;

  @IsOptional()
  @IsIn(['provider_recorded', 'facility_reported'])
  source?: 'provider_recorded' | 'facility_reported';
}

export class RegisterOrganizationProviderDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  display_name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(/^[a-z0-9._-]+$/i)
  handle!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  email?: string;

  @IsIn(['provider', 'community_health_worker'])
  role!: 'provider' | 'community_health_worker';

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  specialty!: string;
}

export class RespondProviderConfirmationDto {
  @IsIn(['confirmed', 'declined', 'revoked'])
  decision!: 'confirmed' | 'declined' | 'revoked';
}

export class CitizenClinicConnectDto {
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/)
  clinic_code!: string;

  @IsUUID()
  provider_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @IsIn(APPROVED_PROVIDER_ASSIGNMENT_SCOPES, { each: true })
  allowed_scopes!: string[];
}
