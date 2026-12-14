import {
  AccountStatus,
  AssignmentStatus,
  AuditOutcome,
  OrganizationStatus,
  RoleCode,
} from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { CursorPaginationQueryDto } from '@common/http/pagination.util';

export class UpdateAccountStatusDto {
  @IsOptional()
  @IsIn([AccountStatus.active, AccountStatus.suspended])
  account_status?: 'active' | 'suspended';

  @IsOptional()
  @IsIn([AccountStatus.active, AccountStatus.suspended])
  status?: 'active' | 'suspended';
}

export class GrantRoleDto {
  @IsEnum(RoleCode)
  role_code!: RoleCode;
}

export class CreateOrganizationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[a-z0-9_]+$/)
  organization_type!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/)
  administrative_area_code?: string;

  @IsOptional()
  @IsEnum(OrganizationStatus)
  status?: OrganizationStatus;
}

export class UpdateOrganizationStatusDto {
  @IsOptional()
  @IsEnum(OrganizationStatus)
  status?: OrganizationStatus;
}

export class CreateOrganizationMembershipDto {
  @IsUUID()
  user_account_id!: string;

  @IsEnum(RoleCode)
  role_code!: RoleCode;
}

export const APPROVED_PROVIDER_ASSIGNMENT_SCOPES = [
  'view_summary',
  'view_health_inputs',
  'view_risk_assessments',
  'record_follow_up',
  'create_referral',
  'initiate_consultation',
  'overview:read',
  'health_inputs:read',
  'risk_assessments:read',
  'follow_ups:read',
  'follow_ups:write',
  'referrals:write',
  'consultations:write',
  'health_inputs',
  'risk_assessments',
  'follow_ups',
] as const;

export class CreateProviderAssignmentDto {
  @IsUUID()
  provider_user_id!: string;

  @IsUUID()
  citizen_user_id!: string;

  @IsUUID()
  organization_id!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(16)
  @IsString({ each: true })
  @IsIn(APPROVED_PROVIDER_ASSIGNMENT_SCOPES, { each: true })
  allowed_scopes!: string[];

  @IsOptional()
  @IsISO8601()
  starts_at?: string;

  @IsOptional()
  @IsISO8601()
  ends_at?: string;
}

export class UpdateProviderAssignmentDto {
  @IsOptional()
  @IsIn([
    AssignmentStatus.active,
    AssignmentStatus.ended,
    AssignmentStatus.expired,
    AssignmentStatus.revoked,
  ])
  status?: AssignmentStatus;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(16)
  @IsString({ each: true })
  @IsIn(APPROVED_PROVIDER_ASSIGNMENT_SCOPES, { each: true })
  allowed_scopes?: string[];

  @IsOptional()
  @IsISO8601()
  ends_at?: string | null;
}

export class UpdateRuleVersionStatusDto {
  @IsIn(['active', 'approved', 'draft', 'retired'])
  status!: 'active' | 'approved' | 'draft' | 'retired';
}

export class AuditEventsQueryDto extends CursorPaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  actor_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  resource_type?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsEnum(AuditOutcome)
  outcome?: AuditOutcome;
}

export class UpdateGovernanceSignoffDto {
  @IsIn(['pending', 'approved', 'revoked'])
  status!: 'pending' | 'approved' | 'revoked';

  @IsOptional()
  @IsString()
  @MaxLength(160)
  reviewer_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  reviewer_role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  reviewer_org?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  evidence_reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateRuntimeFeatureDto {
  @IsIn([true, false])
  enabled!: boolean;
}
