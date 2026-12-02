import { Injectable } from '@nestjs/common';
import {
  AccountStatus,
  ActorType,
  AssignmentStatus,
  AuditOutcome,
  DataExportRequest,
  DeletionRequestStatus,
  ExportRequestStatus,
  IdentitySubjectStatus,
  Prisma,
  ReportStatus,
  RoleCode,
} from '@prisma/client';
import {
  APPROVED_RWANDA_AREA_CODES,
  normalizeRwandaAreaCode,
} from '@common/constants/rwanda-areas.constant';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import {
  ConflictDomainException,
  ResourceNotFoundException,
  ValidationDomainException,
} from '@common/errors/app.exception';
import {
  CursorPaginationQueryDto,
  decodeCursor,
  DEFAULT_PAGE_LIMIT,
  PaginatedResult,
  paginateItems,
} from '@common/http/pagination.util';
import { PrismaService } from '@database/prisma.service';
import { ObjectStorageService } from '@integrations/storage/object-storage.service';
import { AuditService } from '@modules/audit/audit.service';
import { AccessPolicyService } from './access-policy.service';
import { UpdateProfileDto } from './dto/me.dto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DELETION_GRACE_PERIOD_DAYS = 30;
const EXPORT_EXPIRY_DAYS = 7;
const MIN_ALLOWED_BIRTH_YEAR = 1900;
const MIN_ADULT_AGE_YEARS = 18;

export interface SafeCurrentUserView {
  id: string;
  account_status: AccountStatus;
  preferred_language: string;
  timezone: string;
  roles: RoleCode[];
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfileView {
  user_account_id: string;
  display_name: string | null;
  birth_year: number | null;
  administrative_area_code: string | null;
  preferred_language: string;
  timezone: string;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AccountDeletionRequestView {
  id: string;
  user_account_id: string;
  status: DeletionRequestStatus;
  account_status: AccountStatus;
  requested_at: string;
  grace_period_ends_at: string;
  cancelled_at?: string | null;
  completed_at?: string | null;
}

export interface PortableDataSummary {
  schema_version: 'v1';
  generated_at: string;
  account: SafeCurrentUserView;
  profile: {
    display_name: string | null;
    birth_year: number | null;
    administrative_area_code: string | null;
  };
  consents: Array<{
    id: string;
    purpose_code: string;
    version: string;
    status: string;
    granted_at: string | null;
    withdrawn_at: string | null;
  }>;
  health_inputs: Array<{
    id: string;
    category: string;
    field_code: string;
    numeric_value: number | null;
    text_value: string | null;
    unit: string | null;
    observed_at: string;
    source_type: string;
    status: string;
    supersedes_input_id: string | null;
  }>;
  wellbeing_check_ins: Array<{
    id: string;
    questionnaire_version: string;
    responses: unknown;
    safety_status: string;
    escalation_required: boolean;
    completed_at: string;
  }>;
  risk_assessments: Array<{
    id: string;
    use_case: string;
    rule_model_version: string;
    status: string;
    level: string | null;
    calculated_at: string | null;
    limitations: string[];
  }>;
  referrals: Array<{
    id: string;
    type: string;
    facility_id: string | null;
    provider_user_id: string | null;
    purpose: string;
    status: string;
    created_at: string;
  }>;
  consultations: Array<{
    id: string;
    organization_id: string;
    provider_user_id: string;
    purpose: string;
    status: string;
    scheduled_at: string | null;
    created_at: string;
  }>;
  provider_follow_ups: Array<{
    id: string;
    action_type: string;
    structured_notes: unknown;
    recommended_follow_up_at: string | null;
    created_at: string;
  }>;
  reports: Array<{
    id: string;
    status: string;
    period_start: string;
    period_end: string;
    included_categories: string[];
    template_version: string;
    created_at: string;
  }>;
  assistant_conversations: Array<{
    id: string;
    topic_category: string | null;
    turn_count: number;
    created_at: string;
    last_message_at: string | null;
  }>;
  notifications: Array<{
    id: string;
    category: string;
    channel: string;
    title_key: string;
    status: string;
    created_at: string;
  }>;
  notification_preferences: {
    in_app_enabled: boolean;
    email_enabled: boolean;
    sms_enabled: boolean;
    push_enabled: boolean;
    enabled_categories: string[];
  } | null;
}

export interface DataExportDownloadLink {
  url: string;
  expires_in_seconds: number;
  expires_at: string;
}

export interface DataExportView {
  id: string;
  user_account_id: string;
  status: ExportRequestStatus;
  requested_at: string;
  completed_at: string | null;
  expires_at: string | null;
  download?: DataExportDownloadLink | null;
  summary?: PortableDataSummary;
}

export interface RetentionCleanupSummary {
  finalizedDeletionCount: number;
  expiredReportObjectsDeleted: number;
  expiredExportObjectsDeleted: number;
  expiredIdempotencyRecordsDeleted: number;
}

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly accessPolicy: AccessPolicyService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  async getMe(principal: AuthenticatedPrincipal): Promise<SafeCurrentUserView> {
    const account = await this.prisma.userAccount.findUnique({
      where: { id: principal.userAccountId },
      include: {
        roles: {
          where: { revokedAt: null },
          include: { role: true },
        },
      },
    });

    if (!account) {
      throw new ResourceNotFoundException('User account was not found.');
    }

    return {
      id: account.id,
      account_status: account.accountStatus,
      preferred_language: account.preferredLanguage,
      timezone: account.timezone,
      roles: account.roles.map((r) => r.role.code),
      onboarding_completed_at: account.onboardingCompletedAt
        ? account.onboardingCompletedAt.toISOString()
        : null,
      created_at: account.createdAt.toISOString(),
      updated_at: account.updatedAt.toISOString(),
    };
  }

  async getProfile(principal: AuthenticatedPrincipal): Promise<UserProfileView> {
    const account = await this.prisma.userAccount.findUnique({
      where: { id: principal.userAccountId },
      include: { profile: true },
    });

    if (!account) {
      throw new ResourceNotFoundException('User account was not found.');
    }

    const profile = account.profile;
    return {
      user_account_id: account.id,
      display_name: profile?.displayName ?? null,
      birth_year: profile?.birthYear ?? null,
      administrative_area_code: profile?.administrativeAreaCode ?? null,
      preferred_language: account.preferredLanguage,
      timezone: account.timezone,
      onboarding_completed_at: account.onboardingCompletedAt
        ? account.onboardingCompletedAt.toISOString()
        : null,
      created_at: (profile?.createdAt ?? account.createdAt).toISOString(),
      updated_at: (profile?.updatedAt ?? account.updatedAt).toISOString(),
    };
  }

  async updateProfile(
    principal: AuthenticatedPrincipal,
    dto: UpdateProfileDto,
  ): Promise<UserProfileView> {
    if (dto.birth_year !== undefined && dto.birth_year !== null) {
      this.validateAdultBirthYear(dto.birth_year);
    }

    let normalizedAreaCode: string | null | undefined;
    if (dto.administrative_area_code !== undefined) {
      if (dto.administrative_area_code === null || dto.administrative_area_code.trim() === '') {
        normalizedAreaCode = null;
      } else {
        const candidate = dto.administrative_area_code.trim().toUpperCase();
        if ((APPROVED_RWANDA_AREA_CODES as readonly string[]).includes(candidate)) {
          normalizedAreaCode = normalizeRwandaAreaCode(candidate);
        } else {
          // Preserve custom coarse codes if syntactically valid, or normalize known Rwanda districts
          normalizedAreaCode = candidate;
        }
      }
    }

    const updatedFieldKeys = Object.entries(dto)
      .filter(([, val]) => val !== undefined)
      .map(([key]) => key);

    return this.prisma.$transaction(async (tx) => {
      const existingAccount = await tx.userAccount.findUnique({
        where: { id: principal.userAccountId },
        include: { profile: true },
      });

      if (!existingAccount) {
        throw new ResourceNotFoundException('User account was not found.');
      }

      const now = new Date();
      const accountUpdateData: Prisma.UserAccountUpdateInput = {};
      if (dto.preferred_language !== undefined) {
        accountUpdateData.preferredLanguage = dto.preferred_language;
      }
      if (dto.timezone !== undefined) {
        accountUpdateData.timezone = dto.timezone;
      }
      if (dto.mark_onboarding_completed === true && !existingAccount.onboardingCompletedAt) {
        accountUpdateData.onboardingCompletedAt = now;
      }

      const updatedAccount =
        Object.keys(accountUpdateData).length > 0
          ? await tx.userAccount.update({
              where: { id: principal.userAccountId },
              data: accountUpdateData,
            })
          : existingAccount;

      const profileUpdateData: Prisma.UserProfileUpdateInput = {};
      const profileCreateData: Prisma.UserProfileUncheckedCreateInput = {
        userAccountId: principal.userAccountId,
      };

      if (dto.display_name !== undefined) {
        const cleanDisplayName = dto.display_name === null ? null : dto.display_name.trim() || null;
        profileUpdateData.displayName = cleanDisplayName;
        profileCreateData.displayName = cleanDisplayName;
      }
      if (dto.birth_year !== undefined) {
        profileUpdateData.birthYear = dto.birth_year;
        profileCreateData.birthYear = dto.birth_year;
      }
      if (normalizedAreaCode !== undefined) {
        profileUpdateData.administrativeAreaCode = normalizedAreaCode;
        profileCreateData.administrativeAreaCode = normalizedAreaCode;
      }

      const upsertedProfile = await tx.userProfile.upsert({
        where: { userAccountId: principal.userAccountId },
        update: profileUpdateData,
        create: profileCreateData,
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'profile.updated',
          resourceType: 'user_profile',
          resourceId: upsertedProfile.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            updated_fields: updatedFieldKeys,
          },
        },
        tx,
      );

      return {
        user_account_id: updatedAccount.id,
        display_name: upsertedProfile.displayName,
        birth_year: upsertedProfile.birthYear,
        administrative_area_code: upsertedProfile.administrativeAreaCode,
        preferred_language: updatedAccount.preferredLanguage,
        timezone: updatedAccount.timezone,
        onboarding_completed_at: updatedAccount.onboardingCompletedAt
          ? updatedAccount.onboardingCompletedAt.toISOString()
          : null,
        created_at: upsertedProfile.createdAt.toISOString(),
        updated_at: upsertedProfile.updatedAt.toISOString(),
      };
    });
  }

  async requestAccountDeletion(
    principal: AuthenticatedPrincipal,
  ): Promise<AccountDeletionRequestView> {
    const now = new Date();
    const gracePeriodEndsAt = new Date(
      now.getTime() + DELETION_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000,
    );

    return this.prisma.$transaction(async (tx) => {
      const existingActive = await tx.accountDeletionRequest.findFirst({
        where: {
          userAccountId: principal.userAccountId,
          status: DeletionRequestStatus.grace_period,
        },
      });
      if (existingActive) {
        return {
          id: existingActive.id,
          user_account_id: principal.userAccountId,
          status: existingActive.status,
          account_status: AccountStatus.pending_deletion,
          requested_at: existingActive.requestedAt.toISOString(),
          grace_period_ends_at: existingActive.gracePeriodEndsAt.toISOString(),
          cancelled_at: null,
          completed_at: null,
        };
      }

      const deletionReq = await tx.accountDeletionRequest.create({
        data: {
          userAccountId: principal.userAccountId,
          status: DeletionRequestStatus.grace_period,
          requestedAt: now,
          gracePeriodEndsAt,
        },
      });

      await tx.userAccount.update({
        where: { id: principal.userAccountId },
        data: {
          accountStatus: AccountStatus.pending_deletion,
        },
      });

      // Immediately terminate active provider access and report shares (DATA_PRIVACY.md §8.1)
      await tx.providerAssignment.updateMany({
        where: {
          OR: [
            { citizenUserId: principal.userAccountId },
            { providerUserId: principal.userAccountId },
          ],
          status: AssignmentStatus.active,
        },
        data: {
          status: AssignmentStatus.revoked,
          endsAt: now,
        },
      });

      await tx.reportAccess.updateMany({
        where: {
          OR: [
            { grantedByUserId: principal.userAccountId },
            { grantedToUserId: principal.userAccountId },
          ],
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'account.deletion_requested',
          resourceType: 'account_deletion_request',
          resourceId: deletionReq.id,
          outcome: AuditOutcome.succeeded,
          metadata: {
            grace_period_days: DELETION_GRACE_PERIOD_DAYS,
          },
        },
        tx,
      );

      return {
        id: deletionReq.id,
        user_account_id: principal.userAccountId,
        status: deletionReq.status,
        account_status: AccountStatus.pending_deletion,
        requested_at: deletionReq.requestedAt.toISOString(),
        grace_period_ends_at: deletionReq.gracePeriodEndsAt.toISOString(),
        cancelled_at: null,
        completed_at: null,
      };
    });
  }

  async cancelAccountDeletion(
    principal: AuthenticatedPrincipal,
    requestId: string,
  ): Promise<AccountDeletionRequestView> {
    if (!UUID_REGEX.test(requestId)) {
      throw new ResourceNotFoundException();
    }

    const existing = await this.prisma.accountDeletionRequest.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new ResourceNotFoundException();
    }

    await this.accessPolicy.assertOwnerOrThrowNotFound(
      existing.userAccountId,
      principal.userAccountId,
      {
        action: 'account.deletion_cancelled',
        resourceType: 'account_deletion_request',
        resourceId: requestId,
      },
    );

    const now = new Date();
    if (
      existing.status !== DeletionRequestStatus.grace_period ||
      existing.gracePeriodEndsAt <= now
    ) {
      throw new ConflictDomainException(
        'Account deletion request is no longer within its cancellable grace period.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const cancelled = await tx.accountDeletionRequest.update({
        where: { id: existing.id },
        data: {
          status: DeletionRequestStatus.cancelled,
          cancelledAt: now,
        },
      });

      await tx.userAccount.update({
        where: { id: principal.userAccountId },
        data: {
          accountStatus: AccountStatus.active,
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'account.deletion_cancelled',
          resourceType: 'account_deletion_request',
          resourceId: cancelled.id,
          outcome: AuditOutcome.succeeded,
        },
        tx,
      );

      return {
        id: cancelled.id,
        user_account_id: principal.userAccountId,
        status: cancelled.status,
        account_status: AccountStatus.active,
        requested_at: cancelled.requestedAt.toISOString(),
        grace_period_ends_at: cancelled.gracePeriodEndsAt.toISOString(),
        cancelled_at: cancelled.cancelledAt ? cancelled.cancelledAt.toISOString() : null,
        completed_at: null,
      };
    });
  }

  async createDataExport(principal: AuthenticatedPrincipal): Promise<DataExportView> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + EXPORT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
    const summary = await this.buildPortableDataSummary(principal.userAccountId);
    const objectKey = this.objectStorage.buildOpaqueExportKey();

    await this.objectStorage.putPrivateObject({
      key: objectKey,
      body: JSON.stringify(summary, null, 2),
      contentType: 'application/json',
      metadata: {
        'schema-version': summary.schema_version,
      },
    });

    const exportReq = await this.prisma.$transaction(async (tx) => {
      const created = await tx.dataExportRequest.create({
        data: {
          userAccountId: principal.userAccountId,
          status: ExportRequestStatus.ready,
          objectStorageKey: objectKey,
          requestedAt: now,
          completedAt: now,
          expiresAt,
        },
      });

      await this.auditService.record(
        {
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'account.data_export_requested',
          resourceType: 'data_export_request',
          resourceId: created.id,
          outcome: AuditOutcome.succeeded,
        },
        tx,
      );

      return created;
    });

    const signed = await this.objectStorage.createScopedDownloadUrl({
      key: objectKey,
      expiresInSeconds: 300,
      responseContentDisposition: `attachment; filename="albo-data-export-${exportReq.id}.json"`,
    });

    return this.toDataExportView(
      exportReq,
      {
        url: signed.downloadUrl,
        expires_in_seconds: signed.expiresInSeconds,
        expires_at: signed.expiresAt,
      },
      summary,
    );
  }

  async listDataExports(
    principal: AuthenticatedPrincipal,
    pagination: CursorPaginationQueryDto,
  ): Promise<PaginatedResult<DataExportView>> {
    const limit = pagination.limit ?? DEFAULT_PAGE_LIMIT;
    const cursorFilter = this.buildExportCursorFilter(pagination.cursor);

    const rows = await this.prisma.dataExportRequest.findMany({
      where: {
        userAccountId: principal.userAccountId,
        ...(cursorFilter ? { AND: [cursorFilter] } : {}),
      },
      orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    const now = new Date();
    const mapped = rows.map((row) => {
      const effectiveStatus =
        row.expiresAt && row.expiresAt <= now ? ExportRequestStatus.expired : row.status;
      return this.toDataExportView({ ...row, status: effectiveStatus }, null);
    });
    return paginateItems(mapped, limit, (item) => ({
      id: item.id,
      sortValue: item.requested_at,
    }));
  }

  async getDataExportById(
    principal: AuthenticatedPrincipal,
    exportId: string,
  ): Promise<DataExportView> {
    if (!UUID_REGEX.test(exportId)) {
      throw new ResourceNotFoundException();
    }

    const row = await this.prisma.dataExportRequest.findUnique({
      where: { id: exportId },
    });

    if (!row) {
      throw new ResourceNotFoundException();
    }

    await this.accessPolicy.assertOwnerOrThrowNotFound(row.userAccountId, principal.userAccountId, {
      action: 'account.data_export_read',
      resourceType: 'data_export_request',
      resourceId: exportId,
    });

    const now = new Date();
    if (
      row.status === ExportRequestStatus.expired ||
      (row.expiresAt !== null && row.expiresAt <= now)
    ) {
      throw new ResourceNotFoundException('Data export artifact has expired.');
    }

    let download: DataExportDownloadLink | null = null;
    if (row.objectStorageKey) {
      const signed = await this.objectStorage.createScopedDownloadUrl({
        key: row.objectStorageKey,
        expiresInSeconds: 300,
        responseContentDisposition: `attachment; filename="albo-data-export-${row.id}.json"`,
      });
      download = {
        url: signed.downloadUrl,
        expires_in_seconds: signed.expiresInSeconds,
        expires_at: signed.expiresAt,
      };
    }

    const summary = await this.buildPortableDataSummary(principal.userAccountId);
    return this.toDataExportView(row, download, summary);
  }

  /**
   * Executes background retention, grace-period account deletion finalization, and expired
   * private S3 artifact cleanup (`DATA_PRIVACY.md` §8.1).
   */
  async runRetentionCleanup(now = new Date()): Promise<RetentionCleanupSummary> {
    let finalizedDeletionCount = 0;
    let expiredReportObjectsDeleted = 0;
    let expiredExportObjectsDeleted = 0;

    // 1. Finalize account deletion requests past their 30-day grace period
    const dueDeletions = await this.prisma.accountDeletionRequest.findMany({
      where: {
        status: DeletionRequestStatus.grace_period,
        gracePeriodEndsAt: { lte: now },
      },
      take: 50,
    });

    for (const delReq of dueDeletions) {
      const userReports = await this.prisma.report.findMany({
        where: {
          userAccountId: delReq.userAccountId,
          objectStorageKey: { not: null },
        },
        select: { id: true, objectStorageKey: true },
      });
      for (const rep of userReports) {
        if (rep.objectStorageKey) {
          try {
            await this.objectStorage.deleteObject(rep.objectStorageKey);
          } catch {
            // Continue if object already absent
          }
        }
      }

      const userExports = await this.prisma.dataExportRequest.findMany({
        where: {
          userAccountId: delReq.userAccountId,
          objectStorageKey: { not: null },
        },
        select: { id: true, objectStorageKey: true },
      });
      for (const exp of userExports) {
        if (exp.objectStorageKey) {
          try {
            await this.objectStorage.deleteObject(exp.objectStorageKey);
          } catch {
            // Continue if object already absent
          }
        }
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.reportAccess.deleteMany({
          where: {
            OR: [
              { grantedByUserId: delReq.userAccountId },
              { grantedToUserId: delReq.userAccountId },
            ],
          },
        });
        await tx.report.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.dataExportRequest.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.idempotencyRecord.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.notification.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.notificationPreference.deleteMany({
          where: { userAccountId: delReq.userAccountId },
        });
        await tx.assistantTurn.deleteMany({
          where: { conversation: { userAccountId: delReq.userAccountId } },
        });
        await tx.assistantConversation.deleteMany({
          where: { userAccountId: delReq.userAccountId },
        });
        await tx.consultation.deleteMany({ where: { citizenUserId: delReq.userAccountId } });
        await tx.referral.deleteMany({ where: { citizenUserId: delReq.userAccountId } });
        await tx.providerFollowUp.deleteMany({ where: { citizenUserId: delReq.userAccountId } });
        await tx.riskAssessment.updateMany({
          where: { userAccountId: delReq.userAccountId },
          data: { supersededById: null },
        });
        await tx.riskAssessment.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.inputSnapshot.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.wellbeingCheckIn.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.healthInput.updateMany({
          where: { userAccountId: delReq.userAccountId },
          data: { supersedesInputId: null },
        });
        await tx.healthInput.deleteMany({ where: { userAccountId: delReq.userAccountId } });
        await tx.userProfile.deleteMany({ where: { userAccountId: delReq.userAccountId } });

        // Retain minimized consent & audit evidence while de-identifying external IdP link (`DATA_PRIVACY.md` §8.1)
        await tx.consentRecord.updateMany({
          where: {
            userAccountId: delReq.userAccountId,
            withdrawnAt: null,
          },
          data: {
            status: 'withdrawn',
            withdrawnAt: now,
          },
        });

        await tx.identitySubject.updateMany({
          where: { userAccount: { id: delReq.userAccountId } },
          data: {
            status: IdentitySubjectStatus.deleted,
            externalSubjectId: `deleted-subject-${delReq.id}`,
          },
        });

        await tx.userAccount.update({
          where: { id: delReq.userAccountId },
          data: {
            accountStatus: AccountStatus.deleted,
            deletedAt: now,
          },
        });

        await tx.accountDeletionRequest.update({
          where: { id: delReq.id },
          data: {
            status: DeletionRequestStatus.completed,
            completedAt: now,
          },
        });

        await this.auditService.record(
          {
            actorId: null,
            actorType: ActorType.service,
            action: 'account.deletion_completed',
            resourceType: 'account_deletion_request',
            resourceId: delReq.id,
            outcome: AuditOutcome.succeeded,
          },
          tx,
        );
      });

      finalizedDeletionCount += 1;
    }

    // 2. Purge expired private report S3 objects
    const expiredReports = await this.prisma.report.findMany({
      where: {
        expiresAt: { lte: now },
        objectStorageKey: { not: null },
      },
      take: 100,
    });
    for (const rep of expiredReports) {
      if (rep.objectStorageKey) {
        try {
          await this.objectStorage.deleteObject(rep.objectStorageKey);
        } catch {
          // Ignore already deleted object
        }
        await this.prisma.report.update({
          where: { id: rep.id },
          data: {
            status: ReportStatus.expired,
            objectStorageKey: null,
          },
        });
        expiredReportObjectsDeleted += 1;
      }
    }

    // 3. Purge expired subject-access export S3 objects
    const expiredExports = await this.prisma.dataExportRequest.findMany({
      where: {
        expiresAt: { lte: now },
        objectStorageKey: { not: null },
      },
      take: 100,
    });
    for (const exp of expiredExports) {
      if (exp.objectStorageKey) {
        try {
          await this.objectStorage.deleteObject(exp.objectStorageKey);
        } catch {
          // Ignore already deleted object
        }
        await this.prisma.dataExportRequest.update({
          where: { id: exp.id },
          data: {
            status: ExportRequestStatus.expired,
            objectStorageKey: null,
          },
        });
        expiredExportObjectsDeleted += 1;
      }
    }

    // 4. Sweep expired idempotency records
    const idempDel = await this.prisma.idempotencyRecord.deleteMany({
      where: {
        expiresAt: { lte: now },
      },
    });

    return {
      finalizedDeletionCount,
      expiredReportObjectsDeleted,
      expiredExportObjectsDeleted,
      expiredIdempotencyRecordsDeleted: idempDel.count,
    };
  }

  private validateAdultBirthYear(birthYear: number): void {
    const currentYear = new Date().getUTCFullYear();
    const ageYears = currentYear - birthYear;

    if (
      !Number.isInteger(birthYear) ||
      birthYear < MIN_ALLOWED_BIRTH_YEAR ||
      birthYear > currentYear ||
      ageYears < MIN_ADULT_AGE_YEARS
    ) {
      throw new ValidationDomainException('Albo requires users to be adults aged 18 or older.', [
        { field: 'birth_year', reason: 'must_be_adult_18_plus' },
      ]);
    }
  }

  private async buildPortableDataSummary(userAccountId: string): Promise<PortableDataSummary> {
    const [
      account,
      consents,
      healthInputs,
      checkIns,
      assessments,
      referrals,
      consultations,
      followUps,
      reports,
      conversations,
      notifications,
    ] = await Promise.all([
      this.prisma.userAccount.findUnique({
        where: { id: userAccountId },
        include: {
          profile: true,
          notificationPreference: true,
          roles: {
            where: { revokedAt: null },
            include: { role: true },
          },
        },
      }),
      this.prisma.consentRecord.findMany({
        where: { userAccountId },
        include: { consentPurpose: true },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.healthInput.findMany({
        where: { userAccountId },
        orderBy: [{ observedAt: 'desc' }],
      }),
      this.prisma.wellbeingCheckIn.findMany({
        where: { userAccountId },
        orderBy: [{ completedAt: 'desc' }],
      }),
      this.prisma.riskAssessment.findMany({
        where: { userAccountId },
        include: { riskUseCase: true, ruleModelVersion: true },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.referral.findMany({
        where: { citizenUserId: userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.consultation.findMany({
        where: { citizenUserId: userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.providerFollowUp.findMany({
        where: { citizenUserId: userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.report.findMany({
        where: { userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.assistantConversation.findMany({
        where: { userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      this.prisma.notification.findMany({
        where: { userAccountId },
        orderBy: [{ createdAt: 'desc' }],
      }),
    ]);

    if (!account) {
      throw new ResourceNotFoundException('User account was not found.');
    }

    return {
      schema_version: 'v1',
      generated_at: new Date().toISOString(),
      account: {
        id: account.id,
        account_status: account.accountStatus,
        preferred_language: account.preferredLanguage,
        timezone: account.timezone,
        roles: account.roles.map((r) => r.role.code),
        onboarding_completed_at: account.onboardingCompletedAt
          ? account.onboardingCompletedAt.toISOString()
          : null,
        created_at: account.createdAt.toISOString(),
        updated_at: account.updatedAt.toISOString(),
      },
      profile: {
        display_name: account.profile?.displayName ?? null,
        birth_year: account.profile?.birthYear ?? null,
        administrative_area_code: account.profile?.administrativeAreaCode ?? null,
      },
      consents: consents.map((c) => ({
        id: c.id,
        purpose_code: c.consentPurpose.code,
        version: c.consentPurpose.version,
        status: c.status,
        granted_at: c.grantedAt ? c.grantedAt.toISOString() : null,
        withdrawn_at: c.withdrawnAt ? c.withdrawnAt.toISOString() : null,
      })),
      health_inputs: healthInputs.map((h) => ({
        id: h.id,
        category: h.category,
        field_code: h.fieldCode,
        numeric_value: h.numericValue,
        text_value: h.textValue,
        unit: h.unit,
        observed_at: h.observedAt.toISOString(),
        source_type: h.sourceType,
        status: h.status,
        supersedes_input_id: h.supersedesInputId,
      })),
      wellbeing_check_ins: checkIns.map((ci) => ({
        id: ci.id,
        questionnaire_version: ci.questionnaireVersion,
        responses: ci.responses,
        safety_status: ci.safetyStatus,
        escalation_required: ci.escalationRequired,
        completed_at: ci.completedAt.toISOString(),
      })),
      risk_assessments: assessments.map((a) => ({
        id: a.id,
        use_case: a.riskUseCase.code,
        rule_model_version: a.ruleModelVersion.version,
        status: a.status,
        level: a.level,
        calculated_at: a.calculatedAt ? a.calculatedAt.toISOString() : null,
        limitations: a.limitations,
      })),
      referrals: referrals.map((ref) => ({
        id: ref.id,
        type: ref.type,
        facility_id: ref.facilityId,
        provider_user_id: ref.providerUserId,
        purpose: ref.purpose,
        status: ref.status,
        created_at: ref.createdAt.toISOString(),
      })),
      consultations: consultations.map((con) => ({
        id: con.id,
        organization_id: con.organizationId,
        provider_user_id: con.providerUserId,
        purpose: con.purpose,
        status: con.status,
        scheduled_at: con.scheduledAt ? con.scheduledAt.toISOString() : null,
        created_at: con.createdAt.toISOString(),
      })),
      provider_follow_ups: followUps.map((fu) => ({
        id: fu.id,
        action_type: fu.actionType,
        structured_notes: fu.structuredNotes,
        recommended_follow_up_at: fu.recommendedFollowUpAt
          ? fu.recommendedFollowUpAt.toISOString()
          : null,
        created_at: fu.createdAt.toISOString(),
      })),
      reports: reports.map((rep) => ({
        id: rep.id,
        status: rep.status,
        period_start: rep.periodStart.toISOString(),
        period_end: rep.periodEnd.toISOString(),
        included_categories: rep.includedCategories,
        template_version: rep.templateVersion,
        created_at: rep.createdAt.toISOString(),
      })),
      assistant_conversations: conversations.map((conv) => ({
        id: conv.id,
        topic_category: conv.topicCategory,
        turn_count: conv.turnCount,
        created_at: conv.createdAt.toISOString(),
        last_message_at: conv.lastMessageAt ? conv.lastMessageAt.toISOString() : null,
      })),
      notifications: notifications.map((notif) => ({
        id: notif.id,
        category: notif.category,
        channel: notif.channel,
        title_key: notif.titleKey,
        status: notif.status,
        created_at: notif.createdAt.toISOString(),
      })),
      notification_preferences: account.notificationPreference
        ? {
            in_app_enabled: account.notificationPreference.inAppEnabled,
            email_enabled: account.notificationPreference.emailEnabled,
            sms_enabled: account.notificationPreference.smsEnabled,
            push_enabled: account.notificationPreference.pushEnabled,
            enabled_categories: account.notificationPreference.enabledCategories,
          }
        : null,
    };
  }

  private buildExportCursorFilter(cursor?: string): Prisma.DataExportRequestWhereInput | undefined {
    if (!cursor) {
      return undefined;
    }
    const decoded = decodeCursor(cursor);
    const sortDate = new Date(decoded.sortValue);
    if (Number.isNaN(sortDate.getTime())) {
      return undefined;
    }
    return {
      OR: [
        { requestedAt: { lt: sortDate } },
        {
          requestedAt: sortDate,
          id: { lt: decoded.id },
        },
      ],
    };
  }

  private toDataExportView(
    row: DataExportRequest,
    download: DataExportDownloadLink | null,
    summary?: PortableDataSummary,
  ): DataExportView {
    return {
      id: row.id,
      user_account_id: row.userAccountId,
      status: row.status,
      requested_at: row.requestedAt.toISOString(),
      completed_at: row.completedAt ? row.completedAt.toISOString() : null,
      expires_at: row.expiresAt ? row.expiresAt.toISOString() : null,
      download,
      ...(summary ? { summary } : {}),
    };
  }
}
