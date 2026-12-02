-- 1. Preserve historical `level` on `superseded` risk assessments while keeping `level IS NULL`
--    mandatory for `queued`, `processing`, `limited`, and `failed` statuses (ADR-014, SYSTEM_DESIGN.md §12).
ALTER TABLE "risk_assessments"
  DROP CONSTRAINT IF EXISTS "risk_assessments_status_level_chk";

ALTER TABLE "risk_assessments"
  ADD CONSTRAINT "risk_assessments_status_level_chk"
  CHECK (
    ("status" IN ('complete', 'superseded') AND "level" IS NOT NULL)
    OR ("status" IN ('queued', 'processing', 'limited', 'failed') AND "level" IS NULL)
  );

-- 2. Enforce at least one typed value column on `health_inputs` (CODING_STANDARDS.md §5).
ALTER TABLE "health_inputs"
  DROP CONSTRAINT IF EXISTS "health_inputs_value_present_chk";

ALTER TABLE "health_inputs"
  ADD CONSTRAINT "health_inputs_value_present_chk"
  CHECK ("numeric_value" IS NOT NULL OR "text_value" IS NOT NULL);

-- 3. Idempotent bootstrap of non-PII governance reference catalogs (`roles`, `consent_purposes` v1,
--    `risk_use_cases`, and `rule_model_versions`) so fresh `staging`, `production`, and `docker compose up`
--    deployments always have valid governance FK rows without running synthetic test seeds.
INSERT INTO "roles" ("id", "code", "description")
VALUES
  (gen_random_uuid(), 'citizen'::"RoleCode", 'Adult citizen managing personal preventive-health profile, consents, and indicators'),
  (gen_random_uuid(), 'provider'::"RoleCode", 'Authorized healthcare professional viewing scoped records of assigned citizens with consent'),
  (gen_random_uuid(), 'facility_user'::"RoleCode", 'Authorized healthcare facility or pharmacy representative managing approved facility workflows'),
  (gen_random_uuid(), 'community_health_worker'::"RoleCode", 'Approved community health worker supporting assigned citizens within consented scope'),
  (gen_random_uuid(), 'platform_admin'::"RoleCode", 'Platform operator managing configuration and account status without automatic health-record access')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "consent_purposes" ("id", "code", "version", "title", "description", "data_categories", "is_required_for_onboarding", "status")
VALUES
  (gen_random_uuid(), 'health_input_storage', 'v1', 'Store self-reported lifestyle and health inputs', 'Allows Albo to store your approved self-reported lifestyle and preventive health inputs.', ARRAY['lifestyle', 'activity', 'diet', 'sleep', 'health_history']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'preventive_risk_calculation', 'v1', 'Calculate non-diagnostic preventive risk indicators', 'Allows Albo to evaluate your consented inputs using approved deterministic rules to generate non-diagnostic preventive risk indicators.', ARRAY['lifestyle', 'activity', 'diet', 'sleep', 'derived_risk_indicators']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'wellbeing_check_ins', 'v1', 'Store and safety-screen wellbeing check-ins', 'Allows Albo to store structured wellbeing check-in responses and run deterministic safety screening.', ARRAY['wellbeing_check_ins']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'environmental_context', 'v1', 'Use area-level location for environmental context', 'Allows Albo to link your administrative area with regional weather and air-quality observations.', ARRAY['area_location', 'environmental_observations']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'facility_location_search', 'v1', 'Search nearby healthcare facilities', 'Allows Albo to use bounded search coordinates to locate nearby verified healthcare facilities.', ARRAY['bounded_search_location']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'provider_data_sharing', 'v1', 'Share permitted preventive data with assigned providers', 'Allows an actively assigned healthcare provider or community health worker to view scoped preventive records.', ARRAY['lifestyle', 'derived_risk_indicators', 'provider_follow_ups']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'notifications_delivery', 'v1', 'Receive preventive reminders and notifications', 'Allows Albo to deliver opt-in preventive reminders and status notifications via your selected channels.', ARRAY['notification_preferences']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'report_generation', 'v1', 'Generate personal preventive health summary reports', 'Allows Albo to compile your consented records into downloadable personal summary reports.', ARRAY['lifestyle', 'derived_risk_indicators', 'reports']::TEXT[], false, 'active'::"ConsentPurposeStatus"),
  (gen_random_uuid(), 'assistant_conversations', 'v1', 'Use the safety-gated preventive health assistant', 'Allows Albo to process bounded preventive health questions and explanations through the safety-screened assistant.', ARRAY['assistant_conversations', 'derived_risk_indicators']::TEXT[], false, 'active'::"ConsentPurposeStatus")
ON CONFLICT ("code", "version") DO NOTHING;

INSERT INTO "risk_use_cases" ("id", "code", "name", "description", "intended_use", "excluded_use", "required_input_categories", "status", "clinical_review_status", "updated_at")
VALUES
  (gen_random_uuid(), 'lifestyle_ncd_preventive', 'Preventive lifestyle and NCD risk-factor awareness indicator', 'Deterministic weighted lifestyle indicator summarizing modifiable physical activity, tobacco, sleep, and nutrition habits.', 'Personal preventive awareness and lifestyle reflection for authenticated adult citizens (18+) in Rwanda.', 'Never for clinical diagnosis, 10-year event probability, medication prescribing, emergency triage, or denial of care.', ARRAY['activity', 'lifestyle']::TEXT[], 'approved'::"UseCaseStatus", 'under_review'::"ClinicalReviewStatus", CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'malaria_exposure_preventive', 'Preventive malaria environmental and habit exposure indicator (Draft)', 'Draft weighted exposure rubric combining regional rainfall/temperature context with preventive habits.', 'Preventive vector-exposure awareness (draft only).', 'Never a malaria diagnosis or substitute for parasitological testing.', ARRAY['environmental_exposure', 'lifestyle']::TEXT[], 'draft'::"UseCaseStatus", 'draft'::"ClinicalReviewStatus", CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'respiratory_air_quality_preventive', 'Preventive respiratory and air-quality exposure indicator (Draft)', 'Draft weighted exposure rubric combining regional air-quality observations with smoke/outdoor exposure habits.', 'Preventive air-quality exposure awareness (draft only).', 'Never a diagnosis of asthma, COPD, or acute respiratory infection.', ARRAY['environmental_exposure', 'lifestyle']::TEXT[], 'draft'::"UseCaseStatus", 'draft'::"ClinicalReviewStatus", CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'water_hygiene_preventive', 'Preventive water safety and hygiene exposure indicator (Draft)', 'Draft deterministic rule set for preventive waterborne and hygiene exposure awareness.', 'Preventive water-safety and hygiene awareness (draft only).', 'Never a diagnosis of cholera or acute gastrointestinal illness.', ARRAY['environmental_exposure', 'lifestyle']::TEXT[], 'draft'::"UseCaseStatus", 'draft'::"ClinicalReviewStatus", CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'wellbeing_checkin_screener', 'Structured wellbeing check-in safety and stress screener (Draft)', 'Deterministic safety and stress-pattern screener for structured wellbeing check-ins.', 'Safety-gated check-in reflection and crisis escalation routing.', 'Never a psychiatric or psychological diagnosis.', ARRAY['lifestyle']::TEXT[], 'draft'::"UseCaseStatus", 'draft'::"ClinicalReviewStatus", CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "rule_model_versions" ("id", "risk_use_case_id", "version", "implementation_type", "configuration_reference", "effective_from", "approval_status", "limitations", "evaluation_reference")
SELECT
  gen_random_uuid(),
  uc."id",
  v."version",
  v."implementation_type"::"ImplementationType",
  v."configuration_reference",
  v."effective_from",
  v."approval_status"::"ClinicalReviewStatus",
  v."limitations",
  v."evaluation_reference"
FROM (
  VALUES
    ('lifestyle_ncd_preventive', 'rules-v1.0.0', 'weighted_score', 'ai-services/risk_engine/rules/lifestyle_ncd_v1_0_0.py', TIMESTAMPTZ '2026-11-19T00:00:00Z', 'under_review', ARRAY['This is a preventive risk indicator based on self-reported lifestyle information, not a medical diagnosis.', 'Inputs were self-reported by the citizen and were not independently verified by a clinical measurement.']::TEXT[], 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#61'),
    ('malaria_exposure_preventive', 'rules-v0.1.0-draft', 'weighted_score', 'ai-services/risk_engine/rules/malaria_exposure_v0_1_0.py', NULL::TIMESTAMPTZ, 'draft', ARRAY['Draft preventive exposure indicator; not clinically approved for production use.']::TEXT[], 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6'),
    ('respiratory_air_quality_preventive', 'rules-v0.1.0-draft', 'weighted_score', 'ai-services/risk_engine/rules/respiratory_air_quality_v0_1_0.py', NULL::TIMESTAMPTZ, 'draft', ARRAY['Draft preventive air-quality indicator; not clinically approved for production use.']::TEXT[], 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6'),
    ('water_hygiene_preventive', 'rules-v0.1.0-draft', 'rule', 'ai-services/risk_engine/rules/water_hygiene_v0_1_0.py', NULL::TIMESTAMPTZ, 'draft', ARRAY['Draft preventive water/hygiene indicator; not clinically approved for production use.']::TEXT[], 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6'),
    ('wellbeing_checkin_screener', 'rules-v0.1.0-draft', 'rule', 'ai-services/risk_engine/rules/wellbeing_checkin_v0_1_0.py', NULL::TIMESTAMPTZ, 'draft', ARRAY['Deterministic wellbeing check-in screener; not a mental-health diagnosis.']::TEXT[], 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6')
) AS v("use_case_code", "version", "implementation_type", "configuration_reference", "effective_from", "approval_status", "limitations", "evaluation_reference")
JOIN "risk_use_cases" uc ON uc."code" = v."use_case_code"
ON CONFLICT ("risk_use_case_id", "version") DO NOTHING;
