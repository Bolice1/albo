-- ADR-028: Pre-Production Clinical, Legal & Public-Health Sign-Offs (OPEN-006..OPEN-013)
-- and database-persisted runtime feature gate switches (fail-closed by default).

CREATE TYPE "GovernanceGateStatus" AS ENUM ('pending', 'approved', 'revoked');

CREATE TABLE "governance_signoffs" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "GovernanceGateStatus" NOT NULL DEFAULT 'pending',
    "required_for_features" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "reviewer_name" TEXT,
    "reviewer_role" TEXT,
    "reviewer_org" TEXT,
    "evidence_reference" TEXT,
    "notes" TEXT,
    "approved_at" TIMESTAMPTZ(6),
    "approved_by_account_id" UUID,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "governance_signoffs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "runtime_feature_flags" (
    "feature_key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by_account_id" UUID,

    CONSTRAINT "runtime_feature_flags_pkey" PRIMARY KEY ("feature_key")
);

CREATE UNIQUE INDEX "governance_signoffs_code_key" ON "governance_signoffs"("code");
CREATE INDEX "governance_signoffs_status_idx" ON "governance_signoffs"("status");
CREATE INDEX "governance_signoffs_category_idx" ON "governance_signoffs"("category");

ALTER TABLE "governance_signoffs"
  ADD CONSTRAINT "governance_signoffs_approved_by_account_id_fkey"
  FOREIGN KEY ("approved_by_account_id") REFERENCES "user_accounts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "runtime_feature_flags"
  ADD CONSTRAINT "runtime_feature_flags_updated_by_account_id_fkey"
  FOREIGN KEY ("updated_by_account_id") REFERENCES "user_accounts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
