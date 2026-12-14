import { PreventiveConditionDomain } from '@prisma/client';
import {
  IsBoolean,
  IsDefined,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { APPROVED_RWANDA_AREA_CODES } from '@common/constants/rwanda-areas.constant';

export class GetEnvironmentContextQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Z0-9-]+$/)
  area_code?: string;
}

export class TriggerEnvironmentIngestionDto {
  @IsDefined()
  @IsString()
  @IsIn(APPROVED_RWANDA_AREA_CODES)
  area_code!: string;

  @IsOptional()
  @IsBoolean()
  async?: boolean;
}

export const ALLOWED_FACILITY_OBSERVATION_TYPES = [
  'clinic',
  'hospital',
  'pharmacy',
  'health_center',
] as const;

export type FacilityObservationFacilityType = (typeof ALLOWED_FACILITY_OBSERVATION_TYPES)[number];

export class SubmitFacilityAreaObservationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/)
  area_code!: string;

  @IsEnum(PreventiveConditionDomain)
  condition_domain!: PreventiveConditionDomain;

  @IsInt()
  @Min(1)
  @Max(10000)
  case_count!: number;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  facility_name!: string;

  @IsIn(ALLOWED_FACILITY_OBSERVATION_TYPES)
  facility_type!: FacilityObservationFacilityType;
}

export class UploadFacilityAreaCsvBatchDto {
  @IsString()
  @MinLength(10)
  @MaxLength(65536)
  csvText!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  facility_name!: string;

  @IsIn(ALLOWED_FACILITY_OBSERVATION_TYPES)
  facility_type!: FacilityObservationFacilityType;
}

export class CheckAreaEntryAdvisoryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/)
  area_code!: string;
}
