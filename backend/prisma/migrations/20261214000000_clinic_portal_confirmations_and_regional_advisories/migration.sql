-- Albo ADR-021, ADR-022, ADR-024 & ADR-027 Migration:
-- 1. Citizen provider confirmation state on provider_assignments (FR-045)
-- 2. Organization administrative_area_code and clinic QR checkin_code (FR-043, FR-046)
-- 3. Provenance-isolated provider_observations and zero-PII facility_area_observations (FR-040, FR-044)

-- Extend DataSourceType with facility_reported
ALTER TYPE "DataSourceType" ADD VALUE IF NOT EXISTS 'facility_reported';

-- Create ProviderConfirmationStatus enum
DO $$ BEGIN
  CREATE TYPE "ProviderConfirmationStatus" AS ENUM ('pending', 'confirmed', 'declined', 'revoked');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create PreventiveConditionDomain enum
DO $$ BEGIN
  CREATE TYPE "PreventiveConditionDomain" AS ENUM (
    'respiratory_air_quality',
    'malaria_vector_borne',
    'water_hygiene',
    'lifestyle_ncd'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Extend organizations with administrative_area_code & checkin_code
ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "administrative_area_code" TEXT NOT NULL DEFAULT 'RW-01-GASABO',
  ADD COLUMN IF NOT EXISTS "checkin_code" TEXT;

-- Populate deterministic unique checkin_code for any existing organizations without one
UPDATE "organizations"
SET "checkin_code" = 'ALBO-ORG-' || UPPER(SUBSTRING(REPLACE("id"::text, '-', '') FROM 1 FOR 8))
WHERE "checkin_code" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "organizations_checkin_code_key" ON "organizations"("checkin_code");
CREATE INDEX IF NOT EXISTS "organizations_administrative_area_code_idx" ON "organizations"("administrative_area_code");

-- Extend provider_assignments with confirmation_status & responded_at (FR-045)
ALTER TABLE "provider_assignments"
  ADD COLUMN IF NOT EXISTS "confirmation_status" "ProviderConfirmationStatus" NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "responded_at" TIMESTAMPTZ(6);

DROP INDEX IF EXISTS "provider_assignments_provider_user_id_citizen_user_id_statu_idx";
DROP INDEX IF EXISTS "provider_assignments_citizen_user_id_status_idx";

CREATE INDEX IF NOT EXISTS "provider_assignments_provider_user_id_citizen_user_id_stat_idx"
  ON "provider_assignments"("provider_user_id", "citizen_user_id", "status", "confirmation_status");
CREATE INDEX IF NOT EXISTS "provider_assignments_citizen_user_id_status_confirmation_s_idx"
  ON "provider_assignments"("citizen_user_id", "status", "confirmation_status");

-- Create provider_observations table (provenance-isolated from citizen health_inputs, FR-040)
CREATE TABLE IF NOT EXISTS "provider_observations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "assignment_id" UUID NOT NULL,
  "provider_user_id" UUID NOT NULL,
  "citizen_user_id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "area_code" TEXT NOT NULL,
  "condition_domain" "PreventiveConditionDomain" NOT NULL,
  "observation_summary" TEXT NOT NULL,
  "source_type" "DataSourceType" NOT NULL DEFAULT 'provider_recorded',
  "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "provider_observations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_observations_summary_len_chk" CHECK (char_length("observation_summary") BETWEEN 3 AND 500),
  CONSTRAINT "provider_observations_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "provider_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provider_observations_provider_user_id_fkey" FOREIGN KEY ("provider_user_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provider_observations_citizen_user_id_fkey" FOREIGN KEY ("citizen_user_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provider_observations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "provider_observations_citizen_user_id_recorded_at_idx"
  ON "provider_observations"("citizen_user_id", "recorded_at");
CREATE INDEX IF NOT EXISTS "provider_observations_area_code_condition_domain_recorded__idx"
  ON "provider_observations"("area_code", "condition_domain", "recorded_at");
CREATE INDEX IF NOT EXISTS "provider_observations_organization_id_recorded_at_idx"
  ON "provider_observations"("organization_id", "recorded_at");

-- Create facility_area_observations table (zero-PII anonymized area counts, FR-040 & FR-044)
CREATE TABLE IF NOT EXISTS "facility_area_observations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "submitted_by_id" UUID NOT NULL,
  "area_code" TEXT NOT NULL,
  "condition_domain" "PreventiveConditionDomain" NOT NULL,
  "case_count" INTEGER NOT NULL,
  "facility_name" TEXT NOT NULL,
  "facility_type" TEXT NOT NULL,
  "batch_reference" TEXT,
  "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "facility_area_observations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "facility_area_observations_case_count_chk" CHECK ("case_count" >= 1 AND "case_count" <= 10000),
  CONSTRAINT "facility_area_observations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "facility_area_observations_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "facility_area_observations_area_code_condition_domain_subm_idx"
  ON "facility_area_observations"("area_code", "condition_domain", "submitted_at");
CREATE INDEX IF NOT EXISTS "facility_area_observations_organization_id_submitted_at_idx"
  ON "facility_area_observations"("organization_id", "submitted_at");

-- Seed regional fusion draft rule metadata into risk_use_cases & rule_model_versions (idempotent, non-PII)
INSERT INTO "risk_use_cases" (
  "id",
  "code",
  "name",
  "description",
  "intended_use",
  "excluded_use",
  "required_input_categories",
  "status",
  "clinical_review_status",
  "updated_at"
)
VALUES (
  'b0000000-0000-4000-8000-000000000006',
  'regional_area_advisory_fusion',
  'De-identified regional preventive advisory fusion (Draft)',
  'Non-diagnostic k-anonymity-enforced regional preventive advisory fusion combining area syndromic counts and meteorological/air-quality observations (ADR-021).',
  'De-identified district/area preventive advisory generation above k-anonymity threshold.',
  'Never an individual medical diagnosis or official Ministry of Health / RBC outbreak declaration.',
  ARRAY['environmental_exposure']::TEXT[],
  'draft',
  'draft',
  CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "rule_model_versions" (
  "id",
  "risk_use_case_id",
  "version",
  "implementation_type",
  "configuration_reference",
  "approval_status",
  "limitations",
  "evaluation_reference"
)
SELECT
  'c0000000-0000-4000-8000-000000000006',
  ruc."id",
  'regional-fusion-v0.1.0-draft',
  'rule',
  'ai-services/risk_engine/regional_fusion.py',
  'draft',
  ARRAY['Non-diagnostic area preventive advisory; enforces k-anonymity suppression and never constitutes an official Ministry of Health or RBC outbreak declaration.']::TEXT[],
  'docs/06-technical-decisions/DECISIONS.md#adr-021'
FROM "risk_use_cases" ruc
WHERE ruc."code" = 'regional_area_advisory_fusion'
ON CONFLICT ("risk_use_case_id", "version") DO NOTHING;
