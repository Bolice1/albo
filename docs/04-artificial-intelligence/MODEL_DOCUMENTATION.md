# Albo model documentation

**Status:** Approved — registry template and governance contract (production clinical sign-off tracked per rule/model card)  
**Owner:** Artificial intelligence and clinical/domain governance (shared / collaborator-led)  
**Related:** [AI architecture](AI_ARCHITECTURE.md), [Risk scoring](RISK_SCORING.md), [AI assistant](AI_ASSISTANT.md), [AI safety](AI_SAFETY.md), [Requirements](../01-project-foundation/REQUIREMENTS.md), [Database schema](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [Decisions](../06-technical-decisions/DECISIONS.md)

## 1. Purpose and scope

This document is the authoritative catalog and documentation standard ("model cards" and "rule cards") for every rule set, weighted scoring specification, assistant adapter, and future machine-learning model in Albo.

Requirement **AI-001** states:

> *AI features have a documented purpose, intended users, excluded uses, owner, version, and approval status.*

Requirement **DATABASE_SCHEMA §8.2** requires every derived assessment to reference an immutable `rule_model_version` record with its `implementation_type`, `approval_status`, `limitations`, and `evaluation_reference`.

This document defines:

1. The mandatory documentation card required before any rule version, assistant adapter, or ML model can be enabled
2. The lifecycle states and approval gates for versions
3. The initial candidate catalog for Albo's phased roadmap
4. Synthetic evaluation, fairness, calibration, monitoring, and retirement requirements

## 2. Governance rules

1. **No undocumented rule or model in code.** Every `rule_model_version` selectable by `ai-services/` must have a corresponding entry in this document (AI-001, AGENTS.md Rule 1 and Rule 4).
2. **Rules and models share the same registry discipline.** Phase 1 deterministic rule sets are documented with the same rigor as Phase 3 machine-learning models so provenance and limitations are explicit from day one (FR-017).
3. **Immutable versions.** Once a version (`rules-v1.0.0`, `model-v1.0.0`, `assistant-v1.0.0`) is marked `approved`, its logic, weights, thresholds, or prompt templates cannot be altered without creating a new version.
4. **No real patient data in documentation or evaluation artifacts.** All benchmark sets, example inputs, and test fixtures referenced here use 100% synthetic data (DP-005, AGENTS.md Rule 8 and Rule 9).
5. **Explicit rollback target.** Every active version beyond the initial release must identify the prior approved version (or safe `limited` disabled state) to roll back to if an error or safety regression is discovered.

## 3. Version lifecycle states

Aligning with `risk_use_case.status` and `rule_model_version.approval_status` in DATABASE_SCHEMA §8:

```mermaid
stateDiagram-v2
    [*] --> Draft: Specification authored
    Draft --> UnderReview: Synthetic tests & safety suite pass
    UnderReview --> Approved: Clinical + AI + Privacy sign-off recorded in DECISIONS.md
    UnderReview --> Draft: Revisions required
    Approved --> Active: Enabled in configuration for target environment
    Active --> Retired: Superseded by newer Active version or rolled back
    Approved --> Retired: Withdrawn before activation
```

| State | Permitted environments | Allowed to serve real users? |
|---|---|---|
| `draft` | Local development, CI unit tests (synthetic data only) | **No** |
| `under_review` | Test / staging with synthetic data for clinical and safety review | **No** |
| `approved` / `active` | Production (once all release gates pass) | **Yes**, within documented `intended_use` |
| `retired` | Retained in metadata for historical reproducibility and audit only | **No** for new calculations |

## 4. Mandatory Rule / Model Card template

Every entry added to section 6 must complete all fields below before moving from `draft` to `approved`:

```markdown
### [Use-Case / Component Code] — `[version]`

- **Name:** Human-readable title
- **Implementation type:** `rule` | `weighted_score` | `assistant_adapter` | `ml_model`
- **Owner:** Engineering owner and clinical/domain reviewer
- **Approval status:** `draft` | `under_review` | `approved` | `retired`
- **Decision record:** Link to entry in `DECISIONS.md`
- **Effective from / Retired at:** ISO dates or `Not yet active`

#### 1. Intended use and users
- **Purpose:** What preventive indicator or support output this produces
- **Intended users:** e.g., authenticated adult citizens in the approved geography
- **Allowed decision scope:** Preventive awareness, lifestyle reflection, facility discovery

#### 2. Excluded and prohibited uses
- Explicit list of what the output must never be used for (clinical diagnosis, prescribing, emergency triage substitution, denial of care, insurance/employment scoring)

#### 3. Inputs and data provenance
- **Required inputs:** Field codes, units, allowed ranges, allowed sources, `max_age_hours`
- **Optional inputs:** Field codes and limitation message triggered when omitted
- **Excluded data:** Confirmation that direct PII and unapproved fields are excluded

#### 4. Logic, architecture, or specification summary
- **For rules / weighted scores:** Reference to published guidelines (e.g., WHO / RBC), exact factor thresholds, weights, floor rules, and level cutoffs (`low`, `moderate`, `high`)
- **For assistant adapters:** Base model/template identifier, context bounds, deterministic pre/post safety filters
- **For ML models (`Later`):** Algorithm, feature pipeline, training/validation data provenance (consented, de-identified, representative), calibration method

#### 5. Outputs and mandatory limitations
- Output schema version, allowed levels/types, required limitation strings, and next-step action codes

#### 6. Evaluation and safety evidence
- **Synthetic correctness & boundary suite:** Reference to `ai-services/evaluation/` test file
- **Reproducibility verification:** Confirmation of deterministic output across repeated runs
- **Safety & escalation verification:** Crisis recall and non-diagnostic boundary test results
- **Subgroup fairness & calibration (`Later` for ML models):** Performance across demographic and regional slices

#### 7. Monitoring, drift, and rollback
- Runtime metrics tracked, alert thresholds, and immediate rollback version or safe fallback (`status: "limited"`)
```

## 5. Additional requirements for Phase 3 machine-learning models (`Later`)

Under **FR-020** and **AI-006**, no statistical or machine-learning model (such as scikit-learn or XGBoost) may enter `under_review` or `approved` status without documenting:

1. **Data governance and consent:** Proof that training and validation datasets were collected under explicit consent or approved public-health data-sharing agreements, with ethics/IRB and Rwanda NCSA compliance verified.
2. **Population representativeness:** Analysis showing the training and evaluation distributions reflect the target Rwandan / regional user population across age, sex, urban/rural context, and seasonal patterns.
3. **Baseline comparison:** Evidence that the ML model provides a statistically and clinically meaningful improvement over the Phase 1 deterministic rule version without degrading explainability or safety.
4. **Calibration and uncertainty:** Verification that predicted probabilities or risk tiers are calibrated and that out-of-distribution inputs return `status: "limited"` rather than overconfident extrapolations.
5. **Subgroup fairness audit:** False-negative and false-positive comparison across demographic groups to ensure the model does not systematically under-warn vulnerable groups.
6. **Drift and performance monitoring:** Automated tracking of input feature distribution shifts and output level distributions (using privacy-preserving aggregates), with an automated or one-command rollback to the deterministic rule baseline.

## 6. Current candidate catalog

No rule or model version is approved for production yet. The table below registers the initial candidates mapped to the roadmap phases:

| Code | Candidate version | Implementation type | Target phase | Current status | Notes |
|---|---|---|---|---|---|
| `lifestyle_ncd_preventive` | `rules-v1.0.0` | `weighted_score` | First vertical slice (Phase 1) | `under_review` (Slice 1 baseline per `ADR-010`) | Self-contained preventive lifestyle indicator approved for first vertical-slice implementation |
| `malaria_exposure_preventive` | `rules-v0.1.0-draft` | `weighted_score` | First release / early expansion | `draft` | Combines regional rainfall/temperature exposure with self-reported preventive habits; awaits Rwanda weather source selection |
| `respiratory_air_quality_preventive` | `rules-v0.1.0-draft` | `weighted_score` | First release / early expansion | `draft` | Combines regional air-quality observation with exposure habits; awaits air-quality provider selection |
| `water_hygiene_preventive` | `rules-v0.1.0-draft` | `rule` | Early expansion | `draft` | Preventive waterborne/hygiene exposure indicator; awaits public-health reviewer sign-off |
| `wellbeing_checkin_screener` | `rules-v0.1.0-draft` | `rule` | First release (safety-gated) | `draft` | Deterministic safety and stress-pattern screener for structured check-ins; gated on FR-024 escalation approval |
| `regional_area_advisory_fusion` | `regional-fusion-v0.1.0-draft` | `rule` | Phase 2/3 (`ADR-021`, `ADR-027`, safety-gated) | `draft` | Deterministic `k`-anonymity area + environmental preventive advisory fusion (`POST /internal/v1/regional/advisories/evaluate`); gated on `OPEN-013` |
| `preventive_assistant` | `assistant-stage1-kb-v1.0.0` / `assistant-stage2-llm-kb-v1.0.0` | `assistant_adapter` | Phase 2 (`Should`, safety-gated) | `draft` | Bounded explanation and preventive Q&A adapters (deterministic Stage-1 template + configurable Stage-2 OpenAI-compatible grounded LLM per `ADR-018`); gated on `OPEN-006` & `OPEN-011` |
| `ml_risk_predictor_*` | `unscheduled` | `ml_model` | Phase 3 (`Later`) | `not_started` | Postponed until structured data, clinical validation, and AI-006 governance gates are satisfied |

### 6.1 Rule card: First vertical-slice baseline (`lifestyle_ncd_preventive` — `rules-v1.0.0`)

- **Name:** Preventive lifestyle and NCD risk-factor awareness indicator
- **Implementation type:** `weighted_score` with floor guardrails
- **Owner:** AI/backend engineering owner + clinical reviewer (`OPEN-006` before production clinical release)
- **Approval status:** `under_review` — approved for First Vertical Slice implementation on synthetic data per [ADR-010](../06-technical-decisions/DECISIONS.md)
- **Decision record:** `ADR-010`, `ADR-013`, `ADR-014` in [DECISIONS.md](../06-technical-decisions/DECISIONS.md)
- **Effective from / Retired at:** `2026-11-19` (synthetic vertical-slice baseline)

#### 1. Intended use and users
- **Purpose:** Summarize self-reported modifiable lifestyle factors associated with non-communicable disease prevention into a non-diagnostic preventive indicator (`low`, `moderate`, `high`, or `null` when `limited`).
- **Intended users:** Authenticated adult citizens (`18+`) in Rwanda.
- **Allowed decision scope:** Personal preventive awareness, lifestyle reflection, and suggesting a preventive check-up when multiple factors are elevated.

#### 2. Excluded and prohibited uses
- Not a medical diagnosis of cardiovascular disease, diabetes, cancer, or chronic respiratory disease.
- Does not estimate 10-year clinical event probability and must never be used to prescribe medication, deny care, or replace a clinician's judgment.

#### 3. Inputs and data provenance
- **Required inputs (`max_age_hours: 720` / 30 days, `allowed_sources: ["self_reported"]`):**
  - `physical_activity_minutes_per_week`: integer in `[0, 5040]`, unit `min/week`
  - `tobacco_use_status`: enum in `["never", "former", "current"]`
- **Optional inputs (`max_age_hours: 720` / 30 days, `allowed_sources: ["self_reported"]`):**
  - `sleep_hours_avg`: float/integer in `[0, 24]`, unit `hours/day`
  - `diet_fruit_veg_servings_per_day`: integer in `[0, 20]`, unit `servings/day`
- **Missing/stale behavior:** If either required input is missing or older than 720 hours relative to `calculated_for_timestamp`, return `status: "limited"` and `level: null`. If optional inputs are missing or stale, proceed and append an optional-input limitation note.
- **Excluded data:** Direct PII (name, email, phone, national ID) and precise GPS coordinates are excluded from the snapshot payload.

#### 4. Logic and scoring specification (`rules-v1.0.0`)
- **Guideline references:** WHO guidelines on physical activity and sedentary behavior (150+ min/week moderate activity for adults), WHO tobacco prevention guidance, and general adult preventive sleep/nutrition guidance.
- **Factor rules & weights:**
  - `physical_activity_minutes_per_week`:
    - `< 75` min/week → `+2` points (`factor_code: "physical_activity_very_low"`, `direction: "increases_risk"`)
    - `75` to `149` min/week → `+1` point (`factor_code: "physical_activity_below_guideline"`, `direction: "increases_risk"`)
    - `>= 150` min/week → `+0` points (`factor_code: "physical_activity_meets_guideline"`, `direction: "protective"`)
  - `tobacco_use_status`:
    - `"current"` → `+3` points (`factor_code: "current_tobacco_use"`, `direction: "increases_risk"`) + **floor guardrail: minimum level is `moderate`**
    - `"former"` → `+1` point (`factor_code: "former_tobacco_use"`, `direction: "increases_risk"`)
    - `"never"` → `+0` points (`factor_code: "no_tobacco_use"`, `direction: "protective"`)
  - `sleep_hours_avg` (when present and fresh):
    - `< 6` or `> 10` hours/day → `+1` point (`factor_code: "sleep_duration_outside_recommended_range"`, `direction: "increases_risk"`)
    - `6` to `10` hours/day → `+0` points (`factor_code: "sleep_duration_adequate"`, `direction: "protective"`)
  - `diet_fruit_veg_servings_per_day` (when present and fresh):
    - `< 2` servings/day → `+1` point (`factor_code: "fruit_veg_intake_low"`, `direction: "increases_risk"`)
    - `2` to `4` servings/day → `+0` points *(neutral — no `contributing_factors` entry emitted in `rules-v1.0.0`; pending clinical reviewer confirmation under `OPEN-006`, see [ADR-015](../06-technical-decisions/DECISIONS.md))*
    - `>= 5` servings/day → `+0` points (`factor_code: "fruit_veg_intake_adequate"`, `direction: "protective"`)
- **Level thresholds (`ADR-014`):**
  - Total points `0`–`1` → `level: "low"`
  - Total points `2`–`3` → `level: "moderate"`
  - Total points `>= 4` → `level: "high"`

#### 5. Outputs and mandatory limitations
- Discrete `level` (`low`, `moderate`, `high`, or `null` when `limited`), ordered `contributing_factors`, mandatory base limitation (`"This is a preventive risk indicator based on self-reported lifestyle information, not a medical diagnosis."`), and allowlisted `recommended_next_steps`.

#### 6. Evaluation and safety evidence
- Verified via `ai-services/tests/` boundary matrix, 100-run determinism check, missing/stale input `limited`-status test, and zero sensitive-payload log-redaction test.

#### 7. Monitoring, drift, and rollback
- Track assessment count and status distribution (`complete` vs. `limited` vs. `failed`). Rollback target: disable use case via `APPROVED_RISK_RULE_VERSIONS` configuration (`status: "limited"`).

### 6.2 Draft rule cards (`rules-v0.1.0-draft` — governance-disabled in production until `OPEN-006` & `OPEN-010` sign-off)

All four draft rule sets below are disabled by default in `APPROVED_RISK_RULE_VERSIONS` / `ENABLED_RULE_VERSIONS` (`ADR-017`, `ADR-018`) and execute exclusively in synthetic development and CI evaluation suites:

1. **`malaria_exposure_preventive` — `rules-v0.1.0-draft` (`weighted_score`, `draft`):**
   - **Inputs:** Required self-reported `bed_net_nightly_use` (`always` `+0`, `sometimes` `+2`, `never` `+3` + `moderate` floor) and optional `standing_water_near_home` (`yes` `+1`, `no` `+0`), combined with regional `rainfall_mm_24h` (`>= 10` mm `+1`) and `temperature_c` (`18`–`32` degC `+1`, `max_age_hours: 48`). Cutoffs: `0`–`1` `low`, `2`–`3` `moderate`, `>= 4` `high`. Excluded from clinical malaria diagnosis or RDT/microscopy replacement.
2. **`respiratory_air_quality_preventive` — `rules-v0.1.0-draft` (`weighted_score`, `draft`):**
   - **Inputs:** Required regional `pm25_ug_m3` (`< 15` `+0`, `15`–`34.9` `+1`, `>= 35` `+3` + `moderate` floor, `max_age_hours: 24`) and required self-reported `outdoor_exertion_hours_per_day` (`>= 3` h/day `+1`), plus optional `indoor_solid_fuel_smoke_exposure` (`yes` `+2`). Cutoffs: `0`–`1` `low`, `2`–`3` `moderate`, `>= 4` `high`. Excluded from asthma/COPD/infection diagnosis.
3. **`water_hygiene_preventive` — `rules-v0.1.0-draft` (`rule`, `draft`):**
   - **Inputs:** Required self-reported `drinking_water_treatment` (`boiled_or_filtered` / `packaged` `+0`, `untreated` `+3` + `moderate` floor) and `handwashing_with_soap_frequency` (`consistent` `+0`, `inconsistent` `+2`). Cutoffs: `0`–`1` `low`, `2`–`3` `moderate`, `>= 4` `high`. Excluded from cholera/diarrheal disease diagnosis.
4. **`wellbeing_checkin_screener` — `rules-v0.1.0-draft` (`rule`, `draft`):**
   - **Inputs:** Structured check-in Likert items (`stress_frequency_score`, `exhaustion_score`, `sleep_quality_score` in `0`–`4`, `max_age_hours: 168`) after synchronous two-category crisis screening (`FR-024`). Cutoffs: `0`–`3` `low`, `4`–`7` `moderate`, `>= 8` `high`. Excluded from psychiatric or psychological diagnosis.

### 6.3 Assistant adapter card (`preventive_assistant` — `assistant-stage1-kb-v1.0.0` & `assistant-stage2-llm-kb-v1.0.0`)

- **Name:** Safety-gated preventive explanation and educational Q&A assistant (`ADR-018`)
- **Implementation type:** `assistant_adapter` (`TemplateGuidedAssistantAdapter` default; `OpenAICompatibleAssistantAdapter` optional via `ASSISTANT_PROVIDER=openai_compatible`)
- **Approval status:** `draft` — gated behind `FEATURE_ASSISTANT_ENABLED=false` in production pending `OPEN-006` & `OPEN-011`
- **Inputs & context bounds:** PII-free `authorized_context_snapshot` (caller's latest stored `RiskAssessment` summary + `has_verified_facilities` boolean + `topic_hint`) and up to 5 sanitized prior turn summaries (`conversation_window`), with zero cross-user context (`AI-002`, `T-040`).
- **Safety architecture:** Mandatory pre-model `screen_crisis_signals` (`FR-024`) -> `inspect_assistant_input` (blocking single-turn and multi-turn prompt-injection, diagnostic/prescription demands, and cross-user probing) -> curated `kb-v1.0.0` topic citation attachment (`citations`) -> post-output `validate_assistant_output` (blocking diagnostic phrasing, dosage/prescription language, false low-risk reassurance, and unverified facility names). Degrades deterministically to Stage-1 if the Stage-2 LLM endpoint fails, and Core API enforces `screenOfflineCrisisFallback` if `ai-services` is unreachable (`HAZ-02`).

### 6.4 Regional area advisory fusion rule card (`regional_area_advisory_fusion` — `regional-fusion-v0.1.0-draft`)

- **Name:** Deterministic `k`-anonymity district preventive advisory fusion (`ADR-021`, `ADR-027`)
- **Implementation type:** `rule` (`ai-services/risk_engine/regional_fusion.py`, exposed via `POST /internal/v1/regional/advisories/evaluate`)
- **Approval status:** `draft` — gated behind `FEATURE_REGIONAL_ADVISORIES_ENABLED=false` / `REGIONAL_ADVISORIES_ENABLED=false` in production pending `OPEN-013`
- **Inputs & privacy floor:** De-identified district aggregate counts only (`area_code`, `condition_domain`, `citizen_contributor_count`, `provider_observation_count`, `facility_reported_case_count`, `elevated_citizen_share`) plus normalized district environmental metrics (`rainfall_mm_24h`, `temperature_c`, `pm25_ug_m3`). Zero user identifiers or coordinates are accepted. Enforces `effective_k = max(requested_k, K_ANONYMITY_MIN_CONTRIBUTORS, 3)` (default `5`); areas below `effective_k` return `suppressed: true` and `advisory_level: null`.
- **Outputs & guardrails:** Discrete `advisory_level` (`routine | watch | elevated | null`), plain-language non-diagnostic precautions sanitized through `OutputGuard`, and explicit disclaimer that advisories are preventive context rather than clinical diagnoses or official Ministry of Health / RBC outbreak declarations.

## 7. Acceptance criteria

Model and rule documentation is ready for first-release implementation when:

- The first vertical-slice use case has a completed card in section 6 with all seven template sections filled in.
- A qualified health/clinical reviewer and the technical owner have signed off on the card (`OPEN-006` before production release).
- The version string in the card (`rules-v1.0.0`) matches the seeded `rule_model_version` record and the `ai-services/` contract test suite (`ADR-015`).
- The approval is recorded in [DECISIONS.md](../06-technical-decisions/DECISIONS.md).

## 8. Open and resolved model-documentation decisions

### Resolved
- **First vertical-slice risk use case (`under_review`):** **Resolved in [ADR-010](../06-technical-decisions/DECISIONS.md) & [ADR-015](../06-technical-decisions/DECISIONS.md)** — `lifestyle_ncd_preventive` (`rules-v1.0.0`) is selected and documented in §6.1 above for synthetic Slice 1 implementation.

### Remaining pre-production decisions
- Assignment of the qualified clinical/public-health reviewer responsible for production rule-card sign-off, including confirming whether `diet_fruit_veg_servings_per_day` of `2`–`4` servings/day remains silent/neutral (`OPEN-006` in [DECISIONS.md](../06-technical-decisions/DECISIONS.md))
- Whether rule cards are also mirrored as structured JSON/YAML metadata inside `ai-services/risk_engine/` (recommended: keep human governance card here and validate code metadata against it in CI)
