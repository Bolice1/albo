import { Injectable } from '@nestjs/common';
import { ActorType, AuditOutcome, GovernanceGateStatus, GovernanceSignoff } from '@prisma/client';
import { AuthenticatedPrincipal } from '@common/decorators/authenticated-principal.interface';
import {
  ConflictDomainException,
  ResourceNotFoundException,
  ValidationDomainException,
} from '@common/errors/app.exception';
import { AppConfigService } from '@config/app-config.service';
import { PrismaService } from '@database/prisma.service';
import {
  GOVERNANCE_RUNTIME_FEATURES,
  GovernanceFeatureKey,
} from '@database/seeds/seed-reference-catalogs';
import { AuditService } from '@modules/audit/audit.service';
import { UpdateGovernanceSignoffDto } from './dto/admin.dto';

export interface GovernanceSignoffView {
  id: string;
  code: string;
  title: string;
  category: string;
  description: string;
  status: GovernanceGateStatus;
  required_for_features: string[];
  reviewer_name: string | null;
  reviewer_role: string | null;
  reviewer_org: string | null;
  evidence_reference: string | null;
  notes: string | null;
  approved_at: string | null;
  approved_by_account_id: string | null;
  revoked_at: string | null;
  updated_at: string;
}

export interface FeatureReadinessView {
  feature_key: GovernanceFeatureKey;
  env_enabled: boolean;
  db_enabled: boolean;
  effective_enabled: boolean;
  all_signoffs_approved: boolean;
  blocking_signoff_codes: string[];
}

export interface GovernanceOverviewView {
  governance_enforced: boolean;
  signoffs: GovernanceSignoffView[];
  feature_readiness: FeatureReadinessView[];
}

export interface EffectiveRuntimeFeatures {
  checkins: boolean;
  assistant: boolean;
  provider_portal: boolean;
  consultations: boolean;
  later_previews: boolean;
  governance_enforced: boolean;
}

const FEATURE_KEY_ALIASES: Record<string, GovernanceFeatureKey> = {
  checkins: 'checkins',
  assistant: 'assistant',
  provider_portal: 'provider_portal',
  consultations: 'provider_portal',
  regional_advisories: 'regional_advisories',
  later_previews: 'regional_advisories',
};

@Injectable()
export class GovernanceGateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly auditService: AuditService,
  ) {}

  normalizeFeatureKey(rawKey: string): GovernanceFeatureKey {
    const normalized = FEATURE_KEY_ALIASES[rawKey.trim().toLowerCase()];
    if (!normalized) {
      throw new ValidationDomainException('Unsupported feature key.', [
        { field: 'featureKey', reason: 'unsupported_feature_key' },
      ]);
    }
    return normalized;
  }

  private getEnvEnabled(featureKey: GovernanceFeatureKey): boolean {
    switch (featureKey) {
      case 'checkins':
        return this.config.featureCheckinsEnabled;
      case 'assistant':
        return this.config.featureAssistantEnabled;
      case 'provider_portal':
        return this.config.featureProviderPortalEnabled;
      case 'regional_advisories':
        return this.config.featureRegionalAdvisoriesEnabled;
    }
  }

  private toSignoffView(row: GovernanceSignoff): GovernanceSignoffView {
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      category: row.category,
      description: row.description,
      status: row.status,
      required_for_features: row.requiredForFeatures,
      reviewer_name: row.reviewerName,
      reviewer_role: row.reviewerRole,
      reviewer_org: row.reviewerOrg,
      evidence_reference: row.evidenceReference,
      notes: row.notes,
      approved_at: row.approvedAt ? row.approvedAt.toISOString() : null,
      approved_by_account_id: row.approvedByAccountId,
      revoked_at: row.revokedAt ? row.revokedAt.toISOString() : null,
      updated_at: row.updatedAt.toISOString(),
    };
  }

  async isFeatureEnabled(featureKey: GovernanceFeatureKey): Promise<boolean> {
    const envEnabled = this.getEnvEnabled(featureKey);
    if (!envEnabled) {
      return false;
    }

    const dbFlag = await this.prisma.runtimeFeatureFlag.findUnique({
      where: { featureKey },
    });

    if (!this.config.governanceEnforceSignoffs) {
      // In non-production without strict sign-off enforcement, honor explicit admin runtime
      // overrides once set; otherwise preserve env flag behavior for dev/test workflows.
      if (dbFlag && dbFlag.updatedByAccountId !== null) {
        return dbFlag.enabled;
      }
      return true;
    }

    // Production / strict governance enforcement: fail-closed unless DB toggle is enabled AND
    // every required OPEN-006..OPEN-013 sign-off is approved.
    if (!dbFlag || !dbFlag.enabled) {
      return false;
    }

    const blockingCount = await this.prisma.governanceSignoff.count({
      where: {
        requiredForFeatures: { has: featureKey },
        status: { not: GovernanceGateStatus.approved },
      },
    });

    const totalRequired = await this.prisma.governanceSignoff.count({
      where: {
        requiredForFeatures: { has: featureKey },
      },
    });

    return totalRequired > 0 && blockingCount === 0;
  }

  async getEffectiveFeatures(): Promise<EffectiveRuntimeFeatures> {
    const [checkins, assistant, providerPortal, regionalAdvisories] = await Promise.all([
      this.isFeatureEnabled('checkins'),
      this.isFeatureEnabled('assistant'),
      this.isFeatureEnabled('provider_portal'),
      this.isFeatureEnabled('regional_advisories'),
    ]);

    return {
      checkins,
      assistant,
      provider_portal: providerPortal,
      consultations: providerPortal,
      later_previews: regionalAdvisories,
      governance_enforced: this.config.governanceEnforceSignoffs,
    };
  }

  async listGovernanceOverview(): Promise<GovernanceOverviewView> {
    const [signoffs, dbFlags] = await Promise.all([
      this.prisma.governanceSignoff.findMany({
        orderBy: { code: 'asc' },
      }),
      this.prisma.runtimeFeatureFlag.findMany(),
    ]);

    const flagMap = new Map(dbFlags.map((flag) => [flag.featureKey, flag]));
    const enforced = this.config.governanceEnforceSignoffs;

    const featureReadiness: FeatureReadinessView[] = GOVERNANCE_RUNTIME_FEATURES.map(
      (featureKey) => {
        const required = signoffs.filter((s) => s.requiredForFeatures.includes(featureKey));
        const blocking = required
          .filter((s) => s.status !== GovernanceGateStatus.approved)
          .map((s) => s.code);
        const allApproved = required.length > 0 && blocking.length === 0;
        const envEnabled = this.getEnvEnabled(featureKey);
        const dbFlag = flagMap.get(featureKey);
        const dbEnabled = dbFlag?.enabled ?? false;

        let effectiveEnabled = false;
        if (envEnabled) {
          if (enforced) {
            effectiveEnabled = dbEnabled && allApproved;
          } else if (dbFlag && dbFlag.updatedByAccountId !== null) {
            effectiveEnabled = dbEnabled;
          } else {
            effectiveEnabled = true;
          }
        }

        return {
          feature_key: featureKey,
          env_enabled: envEnabled,
          db_enabled: dbEnabled,
          effective_enabled: effectiveEnabled,
          all_signoffs_approved: allApproved,
          blocking_signoff_codes: blocking,
        };
      },
    );

    return {
      governance_enforced: enforced,
      signoffs: signoffs.map((row) => this.toSignoffView(row)),
      feature_readiness: featureReadiness,
    };
  }

  async updateSignoff(
    principal: AuthenticatedPrincipal,
    rawCode: string,
    dto: UpdateGovernanceSignoffDto,
  ): Promise<GovernanceSignoffView> {
    const code = rawCode.trim().toUpperCase();
    const existing = await this.prisma.governanceSignoff.findUnique({
      where: { code },
    });
    if (!existing) {
      throw new ResourceNotFoundException('Governance sign-off gate was not found.');
    }

    if (dto.status === GovernanceGateStatus.approved) {
      const missing: Array<{ field: string; reason: string }> = [];
      if (!dto.reviewer_name?.trim()) {
        missing.push({ field: 'reviewer_name', reason: 'required_for_approval' });
      }
      if (!dto.reviewer_role?.trim()) {
        missing.push({ field: 'reviewer_role', reason: 'required_for_approval' });
      }
      if (!dto.evidence_reference?.trim()) {
        missing.push({ field: 'evidence_reference', reason: 'required_for_approval' });
      }
      if (missing.length > 0) {
        throw new ValidationDomainException(
          'Approving a governance gate requires reviewer_name, reviewer_role, and evidence_reference.',
          missing,
        );
      }
    }

    const now = new Date();
    const autoDisabledFeatures: string[] = [];

    const updated = await this.prisma.$transaction(async (tx) => {
      const record = await tx.governanceSignoff.update({
        where: { id: existing.id },
        data: {
          status: dto.status,
          reviewerName:
            dto.reviewer_name !== undefined
              ? dto.reviewer_name.trim() || null
              : existing.reviewerName,
          reviewerRole:
            dto.reviewer_role !== undefined
              ? dto.reviewer_role.trim() || null
              : existing.reviewerRole,
          reviewerOrg:
            dto.reviewer_org !== undefined ? dto.reviewer_org.trim() || null : existing.reviewerOrg,
          evidenceReference:
            dto.evidence_reference !== undefined
              ? dto.evidence_reference.trim() || null
              : existing.evidenceReference,
          notes: dto.notes !== undefined ? dto.notes.trim() || null : existing.notes,
          approvedAt: dto.status === GovernanceGateStatus.approved ? now : null,
          approvedByAccountId:
            dto.status === GovernanceGateStatus.approved ? principal.userAccountId : null,
          revokedAt: dto.status === GovernanceGateStatus.revoked ? now : null,
        },
      });

      // Fail-closed kill switch: revoking or resetting a gate immediately disables any
      // runtime feature flags that depend on it.
      if (dto.status !== GovernanceGateStatus.approved && existing.requiredForFeatures.length > 0) {
        const disabled = await tx.runtimeFeatureFlag.updateMany({
          where: {
            featureKey: { in: existing.requiredForFeatures },
            enabled: true,
          },
          data: {
            enabled: false,
            updatedByAccountId: principal.userAccountId,
          },
        });
        if (disabled.count > 0) {
          autoDisabledFeatures.push(...existing.requiredForFeatures);
        }
      }

      return record;
    });

    const action =
      dto.status === GovernanceGateStatus.approved
        ? 'governance.signoff_approved'
        : dto.status === GovernanceGateStatus.revoked
          ? 'governance.signoff_revoked'
          : 'governance.signoff_reset';

    await this.auditService.record({
      actorId: principal.userAccountId,
      actorType: ActorType.user,
      action,
      resourceType: 'governance_signoff',
      resourceId: updated.id,
      outcome: AuditOutcome.succeeded,
      metadata: {
        code: updated.code,
        status: updated.status,
        reviewer_role: updated.reviewerRole,
        evidence_reference: updated.evidenceReference,
        auto_disabled_features: autoDisabledFeatures,
      },
    });

    return this.toSignoffView(updated);
  }

  async setRuntimeFeature(
    principal: AuthenticatedPrincipal,
    rawKey: string,
    enabled: boolean,
  ): Promise<EffectiveRuntimeFeatures> {
    const featureKey = this.normalizeFeatureKey(rawKey);

    if (enabled) {
      const requiredGates = await this.prisma.governanceSignoff.findMany({
        where: {
          requiredForFeatures: { has: featureKey },
        },
        orderBy: { code: 'asc' },
      });

      const blocking = requiredGates
        .filter((gate) => gate.status !== GovernanceGateStatus.approved)
        .map((gate) => gate.code);

      if (requiredGates.length === 0 || blocking.length > 0) {
        await this.auditService.record({
          actorId: principal.userAccountId,
          actorType: ActorType.user,
          action: 'governance.feature_enable_blocked',
          resourceType: 'runtime_feature_flag',
          resourceId: featureKey,
          outcome: AuditOutcome.denied,
          metadata: {
            feature_key: featureKey,
            blocking_signoff_codes: blocking,
          },
        });

        throw new ConflictDomainException(
          `Cannot enable ${featureKey}: required clinical, legal, or public-health sign-offs are not approved (${blocking.join(', ')}).`,
          blocking.map((code) => ({
            field: 'governance_signoff',
            reason: `pending_or_revoked:${code}`,
          })),
        );
      }
    }

    await this.prisma.runtimeFeatureFlag.upsert({
      where: { featureKey },
      update: {
        enabled,
        updatedByAccountId: principal.userAccountId,
      },
      create: {
        featureKey,
        enabled,
        updatedByAccountId: principal.userAccountId,
      },
    });

    await this.auditService.record({
      actorId: principal.userAccountId,
      actorType: ActorType.user,
      action: enabled ? 'governance.feature_enabled' : 'governance.feature_disabled',
      resourceType: 'runtime_feature_flag',
      resourceId: featureKey,
      outcome: AuditOutcome.succeeded,
      metadata: {
        feature_key: featureKey,
        enabled,
      },
    });

    return this.getEffectiveFeatures();
  }
}
