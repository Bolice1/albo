# Albo architectural and technical decisions

**Status:** Approved — active decision log and single source of truth for architectural, product-boundary, security, privacy, and AI governance decisions  
**Owner:** Shared engineering, architecture, security, and clinical governance team (Apex Phantoms)  
**Related:** [Changelog](CHANGELOG.md), [AGENTS.md](../../AGENTS.md), [Project status](../PROJECT_STATUS.md), [Architecture](../02-architecture-and-engineering/ARCHITECTURE.md), [Tech stack](../02-architecture-and-engineering/TECH_STACK.md), [Access control](../03-security-and-privacy/ACCESS_CONTROL.md), [Data privacy](../03-security-and-privacy/DATA_PRIVACY.md), [AI architecture](../04-artificial-intelligence/AI_ARCHITECTURE.md), [AI safety](../04-artificial-intelligence/AI_SAFETY.md)

## 1. Purpose and governance rule

Rule 5 of [AGENTS.md](../../AGENTS.md) states:

> *Record significant decisions in `docs/06-technical-decisions/DECISIONS.md`.*

This document records the Architecture Decision Records (ADRs) established during the Albo project foundation and tracks the open decisions (`OPEN-*`) that must be resolved before specific features or production health data are enabled.

- **`Accepted (Baseline)`**: Agreed foundation principles recorded in `AGENTS.md`, `PROJECT_SCOPE.md`, `REQUIREMENTS.md`, and `ARCHITECTURE.md`. Code and documentation must enforce these invariants.
- **`Proposed`**: Documented as the recommended engineering direction in `docs/` (`01` through `05`) and ready for team sign-off.
- **`Open / To Decide`**: Requires an explicit selection (e.g., vendor, hosting region, clinical reviewer, or retention period) before the affected module is built or enabled in production.
- **`Superseded`**: Replaced by a newer ADR (never deleted, so historical reasoning remains clear).

## 2. How to add or update a decision

When making or resolving a decision:

1. Add a new `ADR-0XX` section (or promote an `OPEN-0XX` item to an `ADR-0XX`).
2. Record the **Status**, **Date**, **Deciders / Owner**, **Context**, **Decision**, **Consequences**, and **Related documents**.
3. Update the affected contract files in `docs/` (`01`–`05`) in the same pull request.
4. Log the update in [CHANGELOG.md](CHANGELOG.md).

---

## 3. Architecture decision records (ADRs)

### ADR-001 — Modular monolith core backend with a separate internal AI service

- **Status:** Accepted (Baseline — AGENTS.md Rules 2 & 3, ARCHITECTURE §2)
- **Date:** 2026-11-14
- **Context:** Albo needs strong transactional consistency across identity mapping, consent, health inputs, provider assignments, and audit events, while also supporting Python-based risk scoring, analytics, and future machine-learning workflows. Premature microservices would add distributed-systems overhead and increase the risk of authorization bypasses.
- **Decision:** Build the core application backend as a **NestJS (TypeScript) modular monolith** (`backend/`) and isolate specialized rule/AI computation in an **internal-only Python/FastAPI service** (`ai-services/`). The core API is the sole system of record for users, consent, authorization, persistence, and public `/api/v1` routes. The AI service receives only minimum necessary, pre-authorized, PII-free input snapshots from the core API.
- **Consequences:**
  - Single authorization and consent enforcement boundary in NestJS.
  - Python data/ML dependencies remain isolated in `ai-services/`.
  - `ai-services/` must never authenticate end users, check consent, or write directly to client-facing database tables.
- **Related:** [ARCHITECTURE.md](../02-architecture-and-engineering/ARCHITECTURE.md), [SYSTEM_DESIGN.md](../02-architecture-and-engineering/SYSTEM_DESIGN.md), [AI_ARCHITECTURE.md](../04-artificial-intelligence/AI_ARCHITECTURE.md)

### ADR-002 — Deterministic rules and weighted scoring before machine-learning models

- **Status:** Accepted (Baseline — PROJECT_SCOPE §3.2, §4, FR-016, FR-020, AI-006)
- **Date:** 2026-11-14
- **Context:** The proposal outlines a phased transition from rule-based and weighted scoring systems (Stage 3) to machine-learning models as structured data accumulates (Stage 3/5). Deploying unvalidated ML models or training a proprietary LLM without clinical validation and representative Rwandan datasets would create unacceptable safety and fairness risks.
- **Decision:** The first release uses **deterministic, explainable, version-pinned rules and weighted scoring** (`ai-services/risk_engine/`). Machine-learning models (`scikit-learn`, `XGBoost`, etc.) are deferred to Phase 3 (`Later`) and require representative data, clinical validation, calibration, subgroup fairness review, drift monitoring, and instant rollback to rules. Albo will not train a proprietary large language model.
- **Consequences:**
  - Every first-release risk indicator is 100% reproducible (`FR-019`) and inspectable line by line by clinical reviewers.
  - Every calculation records its `rule_model_version` and immutable `input_snapshot`.
- **Related:** [RISK_SCORING.md](../04-artificial-intelligence/RISK_SCORING.md), [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md)

### ADR-003 — Non-diagnostic framing and safe degradation (`limited` status) on missing or stale data

- **Status:** Accepted (Baseline — AGENTS.md Rule 10, FR-012 to FR-014, FR-018, NFR-005)
- **Date:** 2026-11-14 (expanded 2026-11-19)
- **Context:** A preventive digital-health tool can cause severe harm if a user interprets a risk score as a medical diagnosis or if missing/stale inputs default to a reassuring "low risk" result (`HAZ-01`, `T-037`).
- **Decision:**
  1. All outputs are framed and structured strictly as **preventive risk indicators** (`low`, `moderate`, `high`), never as diagnoses or prescriptions.
  2. Every completed indicator returns contributing factors, data provenance, calculation timestamp, rule version, mandatory non-diagnostic limitations, and approved preventive next steps.
  3. Whenever required inputs are missing, older than `max_age_hours`, invalid, or from an unavailable source, the system returns `status: "limited"` and `level: null`—never `"low"`.
- **Consequences:**
  - UI components require limitation and provenance fields as mandatory props and render `limited` states with neutral (non-green) styling.
- **Related:** [UI_UX.md](../02-architecture-and-engineering/UI_UX.md), [RISK_SCORING.md](../04-artificial-intelligence/RISK_SCORING.md), [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md)

### ADR-004 — Deny-by-default, relationship- and consent-aware access control

- **Status:** Accepted (Approved in ACCESS_CONTROL.md — FR-003, FR-031, FR-035, DP-002)
- **Date:** 2026-11-18
- **Context:** Albo serves citizens, healthcare providers, facility users, community health workers, and platform administrators. Standard role-based access control (RBAC) where any "provider" or "admin" can read all patient records violates privacy and least privilege.
- **Decision:**
  1. Enforce an 8-step server-side authorization pipeline: authenticate token → verify active account → check role permission → verify ownership or active assignment/organization membership → verify active consent for the specific purpose and version → verify operation rules → filter response fields → write redacted audit event.
  2. Platform administrators manage configuration and accounts without automatic health-record access (`FR-035`).
  3. Cross-user access failures return `404 NOT_FOUND` so record existence is never confirmed (`T-003`).
  4. Emergency "break-glass" override access to another person's health records is **not approved** unless a separate procedure is reviewed and adopted.
- **Consequences:**
  - Every sensitive query filters by authenticated owner or active assignment + consent before pagination.
- **Related:** [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md), [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md)

### ADR-005 — Standards-based external identity provider with isolated application accounts

- **Status:** Accepted (Baseline — DP-003, DATABASE_SCHEMA §4.1–4.2, TECH_STACK §7)
- **Date:** 2026-11-14
- **Context:** Implementing custom password hashing, recovery flows, and token issuance inside Albo increases attack surface, while exposing identity-provider internal tables directly to clients creates tight coupling and data-leakage risk.
- **Decision:** Delegate authentication and token issuance to a standards-based identity provider (managed OIDC, Keycloak, or a strictly bounded Supabase Auth instance — final selection in `OPEN-002`). Albo stores only the immutable `identity_subject_id` mapped 1:1 to a controlled application `user_account` record. Roles, organization memberships, provider assignments, and consent remain inside Albo's PostgreSQL schema.
- **Consequences:**
  - No passwords or recovery secrets in Albo application tables.
  - Identity provider tables are never exposed to the browser client.
- **Related:** [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [SECURITY.md](../03-security-and-privacy/SECURITY.md)

### ADR-006 — Deterministic emergency, severe-symptom, and self-harm escalation

- **Status:** Accepted (Baseline — FR-024, FR-025, AI_SAFETY §4)
- **Date:** 2026-11-14 (expanded 2026-11-19)
- **Context:** Users completing wellbeing check-ins or interacting with the AI assistant may express intentional self-harm, suicidal ideation, or acute physical danger signs. Generative language models cannot be trusted to improvise crisis counseling or invent hotline numbers (`HAZ-02`, `HAZ-04`, `T-041`).
- **Decision:** All check-in submissions and assistant turns pass through a deterministic pre-model safety and crisis screener first. When an emergency or self-harm signal is detected, generative AI and routine scoring halt immediately, and the system returns a pre-approved, clinically reviewed escalation card with verified Rwanda emergency/crisis contacts and nearby verified facilities from the core API database. The assistant and mental-wellness hub remain gated behind feature flags until the escalation directory is approved (`OPEN-006`).
- **Consequences:**
  - Crisis escalation works deterministically even if an external AI provider is offline.
  - Zero hallucinated facility names or phone numbers.
- **Related:** [AI_ASSISTANT.md](../04-artificial-intelligence/AI_ASSISTANT.md), [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md)

### ADR-007 — Synthetic-only data in development/testing and zero sensitive-payload logging

- **Status:** Accepted (Baseline — AGENTS.md Rules 7–9 & 12, DP-004, DP-005, DP-008, FR-039)
- **Date:** 2026-11-11 (expanded 2026-11-19)
- **Context:** Real patient records or sensitive health inputs in development environments, test fixtures, CI logs, or audit events create unacceptable breach risks.
- **Decision:**
  1. All non-production environments (`development`, `test`, `staging`), seed scripts, unit tests, AI evaluation sets, and screenshots use **100% synthetic data**.
  2. Application logs, OpenTelemetry traces, Pydantic/DTO validation error logs, and `audit_event` records use strict field allowlists and never store raw health input values, check-in responses, precise GPS coordinates, bearer tokens, or raw AI prompts/responses.
- **Consequences:**
  - Custom validation exception handlers and redaction tests are required in both NestJS and FastAPI.
- **Related:** [CODING_STANDARDS.md](../05-development-standards/CODING_STANDARDS.md), [TESTING_STRATEGY.md](../05-development-standards/TESTING_STRATEGY.md), [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md)

### ADR-008 — PostgreSQL/PostGIS primary store, Redis/BullMQ for jobs only, and Docker packaging without initial Kubernetes

- **Status:** Accepted (ARCHITECTURE §10, §12, DATABASE_SCHEMA §2, TECH_STACK §6, §11)
- **Date:** 2026-11-14
- **Context:** The team needs reliable relational constraints and spatial facility queries without premature infrastructure complexity.
- **Decision:**
  1. Use **PostgreSQL** as the sole durable source of truth for application records, enabling **PostGIS** only for approved facility/spatial queries.
  2. Use **Redis + BullMQ** strictly for cache, rate limits, and idempotent background jobs—never as durable health-record storage.
  3. Package services as hardened multi-stage **Docker** containers (`frontend`, `core-api`, `job-worker`, `ai-services`) without Kubernetes for the initial deployment.
- **Consequences:**
  - Simple local and staging orchestration via Docker Compose / managed containers.
- **Related:** [TECH_STACK.md](../02-architecture-and-engineering/TECH_STACK.md), [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md)

### ADR-009 — First implementation target is a single citizen vertical slice

- **Status:** Accepted (SYSTEM_DESIGN §20, PROJECT_STATUS §10)
- **Date:** 2026-11-14
- **Context:** Attempting to build all disease use cases, external weather/map integrations, provider portals, and the AI assistant simultaneously risks integration failure and unverified safety boundaries.
- **Decision:** Implement and verify **one complete end-to-end citizen vertical slice** first:
  1. Citizen signs in → core API creates/retrieves `user_account`.
  2. Citizen grants consent for health-input storage and risk calculation.
  3. Citizen submits one approved synthetic health/lifestyle input stored with provenance.
  4. Core API creates an immutable `input_snapshot` and calls `ai-services/` (`rules-v1.0.0`) for one non-diagnostic risk indicator.
  5. Dashboard renders the risk level, contributing factor, limitation, and next step (and `limited` state when missing/stale).
  6. Automated tests verify cross-user `404 NOT_FOUND` isolation and redacted audit events.
- **Consequences:**
  - Proves the entire stack (`Next.js` ↔ `NestJS` ↔ `PostgreSQL` ↔ `FastAPI`) before expanding to multiple use cases or external adapters.
- **Related:** [SYSTEM_DESIGN.md](../02-architecture-and-engineering/SYSTEM_DESIGN.md), [TESTING_STRATEGY.md](../05-development-standards/TESTING_STRATEGY.md)

---

### ADR-010 — First vertical-slice geography, target population, and risk use case (`lifestyle_ncd_preventive`, `rules-v1.0.0`)

- **Status:** Accepted (Resolves `OPEN-001` for first vertical slice)
- **Date:** 2026-11-19
- **Context:** The first vertical slice must prove the full end-to-end flow (sign-in → consent → health input → risk calculation → dashboard explanation → audit & authorization isolation) without blocking on external third-party meteorological or air-quality API contracts. In the proposal, NCDs account for 46–61.2% of deaths in Rwanda and depend on modifiable lifestyle inputs that a citizen can self-report directly.
- **Decision:**
  1. **Target geography and users:** First release targets **adult citizens in Rwanda (`18+`)**, avoiding minor/guardian consent flows in Slice 1 (`DATA_PRIVACY.md` §10).
  2. **Languages:** Launch Slice 1 in **English** while using structured localization keys (`explanation_key`, `action_code`) so **Kinyarwanda** and **French** translations can be plugged in without changing backend or AI-service contracts.
  3. **First vertical-slice risk use case:** Approve `lifestyle_ncd_preventive` (`rules-v1.0.0`), evaluating four allowlisted self-reported inputs (freshness window `max_age_hours: 720` / 30 days):
     - `physical_activity_minutes_per_week` (integer, `0`–`5040`, unit `min/week`; required)
     - `tobacco_use_status` (enum: `never`, `former`, `current`; required)
     - `sleep_hours_avg` (numeric, `0`–`24`, unit `hours/day`; optional)
     - `diet_fruit_veg_servings_per_day` (integer, `0`–`20`, unit `servings/day`; optional)
- **Consequences:**
  - Slice 1 is 100% self-contained and deterministic.
  - Missing or stale required inputs (`physical_activity_minutes_per_week` or `tobacco_use_status`) return `status: "limited"` and `level: null`.
- **Related:** [RISK_SCORING.md](../04-artificial-intelligence/RISK_SCORING.md), [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md), [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md)

### ADR-011 — Standards-based OIDC / JWT authentication boundary (Supabase Auth & local OIDC compatible) and removal of `support_operator`

- **Status:** Accepted (Resolves `OPEN-002` and the two discrepancies in `ACCESS_CONTROL.md` §20)
- **Date:** 2026-11-19
- **Context:** Requirement `DP-003` references Supabase/Auth-managed identity data, while `TECH_STACK.md` §7 allows a standards-based OIDC provider, Keycloak, or Supabase Auth boundary. In addition, `API_DOCUMENTATION.md` §4.2 listed `support_operator` as a candidate role even though `REQUIREMENTS.md` §2 never defined it as an actor.
- **Decision:**
  1. **OIDC/JWT verification boundary:** The NestJS core API validates standard signed JWT access tokens (`iss`, `aud`, `exp`, `sub`, signature via JWKS/secret). **Supabase Auth** is the default managed identity boundary for cloud staging/production (satisfying `DP-003`), while local development and CI tests use a deterministic OIDC-compatible JWT signer with identical claims so tests run 100% offline.
  2. **Role consolidation:** Remove the undefined `support_operator` candidate role. The approved role enum is strictly: `citizen`, `provider`, `facility_user`, `community_health_worker`, and `platform_admin`. Citizen vertical-slice `/me/*` routes serve `citizen` callers, administrative routes (`/api/v1/admin/*`) serve `platform_admin` callers (with zero automatic health-record access per `FR-035`), and provider, community-health-worker, and facility workflows remain runtime-gated behind `FEATURE_PROVIDER_PORTAL_ENABLED` pending `OPEN-009` (see `ADR-015` and `ADR-017`).
- **Consequences:**
  - Resolves both discrepancies in `ACCESS_CONTROL.md` §20.
  - Local tests and CI never depend on internet connectivity to an external auth cloud.
- **Related:** [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md), [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md), [TECH_STACK.md](../02-architecture-and-engineering/TECH_STACK.md)

### ADR-012 — Prisma ORM + Prisma Migrate with `user_accounts` domain table naming

- **Status:** Accepted (Resolves `OPEN-003`)
- **Date:** 2026-11-19
- **Context:** `DATABASE_SCHEMA.md` §18 left the choice of TypeScript ORM, migration tool, and account table naming (`users`, `profiles`, or `user_accounts`) open.
- **Decision:**
  1. Adopt **Prisma ORM** and **Prisma Migrate** (`prisma migrate deploy` in production, never `db push`) for the NestJS core API against PostgreSQL/PostGIS.
  2. Standardize the primary application account table name as **`user_accounts`** (matching `DATABASE_SCHEMA.md` §4.2), keeping public API routes under `/api/v1/me` and `/api/v1/me/profile`.
- **Consequences:**
  - End-to-end compile-time type safety between PostgreSQL schema, NestJS repositories, and versioned SQL migrations.
- **Related:** [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [TECH_STACK.md](../02-architecture-and-engineering/TECH_STACK.md), [CODING_STANDARDS.md](../05-development-standards/CODING_STANDARDS.md)

### ADR-013 — Synchronous internal HTTP call (`<= 2000ms` timeout) with signed service authentication for Slice 1 risk calculation

- **Status:** Accepted (Resolves `OPEN-004`)
- **Date:** 2026-11-19
- **Context:** Deterministic rule evaluation in `ai-services/risk_engine/` takes single-digit milliseconds in memory. Requiring Redis/BullMQ queue polling for a single user-triggered rule calculation in Slice 1 adds unnecessary latency and moving parts, whereas batch/ingestion recalculations and reports still benefit from asynchronous queues later.
- **Decision:**
  1. For the first vertical slice (`POST /api/v1/me/risk-assessments`), the NestJS core API calls `ai-services` (`POST /internal/v1/risk-assessments/calculate`) **synchronously over the private network** with a strict **`2000ms` timeout**.
  2. Internal requests are authenticated with a dedicated **`X-Internal-Service-Token`** (shared high-entropy secret / HMAC verified in constant time by FastAPI middleware) plus `X-Request-Id` propagation.
  3. If `ai-services` times out or is unreachable, the core API records and returns a safe `failed`/unavailable status—never inferring low risk.
- **Consequences:**
  - Immediate response for citizen-triggered rule assessments in Slice 1 while preserving the exact internal contract for future BullMQ workers.
- **Related:** [AI_ARCHITECTURE.md](../04-artificial-intelligence/AI_ARCHITECTURE.md), [SYSTEM_DESIGN.md](../02-architecture-and-engineering/SYSTEM_DESIGN.md), [SECURITY.md](../03-security-and-privacy/SECURITY.md)

### ADR-014 — Standardized discrete risk-level vocabulary (`low`, `moderate`, `high`, and `null` when `limited` or `failed`)

- **Status:** Accepted (Resolves `OPEN-005`)
- **Date:** 2026-11-19
- **Context:** `UI_UX.md` §6, `DATABASE_SCHEMA.md` §18, and `RISK_SCORING.md` §5.4 required final sign-off on the risk-level vocabulary and whether raw numeric point totals are exposed to citizens.
- **Decision:**
  1. Standardize `risk_assessment.status` as `queued | processing | complete | limited | failed | superseded`.
  2. Standardize `risk_assessment.level` as **`low | moderate | high`** when `status === "complete"`, and **`null`** whenever `status` is `"limited"`, `"failed"`, `"queued"`, or `"processing"`.
  3. Do **not** display raw numerical weight sums or percentages in the citizen UI; display the discrete level (`low`, `moderate`, `high`), ordered contributing factors, provenance timestamp, rule version, mandatory non-diagnostic limitations, and preventive next steps.
- **Consequences:**
  - Prevents false clinical precision and prevents clinical staging confusion (`mild`, `severe`, `positive`, `diagnosed` are forbidden).
- **Related:** [RISK_SCORING.md](../04-artificial-intelligence/RISK_SCORING.md), [UI_UX.md](../02-architecture-and-engineering/UI_UX.md), [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md)

### ADR-015 — Resolution of Phase 1 contract discrepancies

- **Status:** Accepted (Synchronizes Phase 1 API, schema, security, privacy, and AI contracts)
- **Date:** 2026-11-25
- **Deciders / Owner:** Architecture, Core API, Security/Privacy, and AI Governance leads (Apex Phantoms)
- **Context:** Pre-implementation contract verification surfaced minor field-naming, consent-code, role-wording, open-decision, and phase cross-reference discrepancies across `docs/` that would otherwise force engineers or AI agents to invent conventions in violation of `AGENTS.md` Rule 1.
- **Decision:**
  1. **Standardize `rule_model_version` with full semver:** Use `rule_model_version` (e.g., `"rules-v1.0.0"`) uniformly across public `/api/v1` responses, internal `/internal/v1` AI-service contracts, and PostgreSQL records—replacing `rule_set_version: "rules-v1"` in `API_DOCUMENTATION.md` §8.4 and `CODING_STANDARDS.md` §3.1.
  2. **Standardize use-case code without version suffix:** Use `lifestyle_ncd_preventive` everywhere (removing `_v1` in `RISK_SCORING.md` §5.1) because semantic version metadata always travels separately in `rule_model_version`.
  3. **Canonical versioned (`v1`) consent purpose codes:** Standardize the nine machine-readable `consent_purpose.code` identifiers (at `version: "v1"`) derived from `DATA_PRIVACY.md` §6 for backend enforcement:
     - `health_input_storage` — storing approved self-reported health and lifestyle inputs
     - `preventive_risk_calculation` — calculating non-diagnostic preventive risk indicators
     - `wellbeing_check_ins` — storing and safety-screening structured wellbeing check-ins
     - `environmental_context` — using area-level location for environmental observations
     - `facility_location_search` — using bounded location criteria for healthcare facility discovery
     - `provider_data_sharing` — scoped sharing of permitted records with an assigned provider or CHW
     - `notifications_delivery` — opt-in preventive reminders and notifications
     - `report_generation` — generating personal printable trend and risk reports
     - `assistant_conversations` — safety-gated AI assistant turns and explanations
     *(Approved for synthetic development and automated testing; final production legal wording and retention periods remain gated on `OPEN-007` and `OPEN-008`.)*
  4. **Close resolved open-decision bullets:** Mark items already settled by `ADR-010`–`ADR-014` (and `ADR-015`–`ADR-017`) as resolved with explicit ADR links across `SECURITY.md` §20, `AI_ARCHITECTURE.md` §13, `ARCHITECTURE.md` §17, `TECH_STACK.md` §16, `SYSTEM_DESIGN.md` §22, `DATABASE_SCHEMA.md` §18, `RISK_SCORING.md` §13, `MODEL_DOCUMENTATION.md` §8, and `API_DOCUMENTATION.md` §13.
  5. **Align active role scoping:** Across `ACCESS_CONTROL.md` §17 and `ADR-011`, the role enum is `citizen`, `provider`, `facility_user`, `community_health_worker`, and `platform_admin`. Citizen vertical-slice `/me/*` routes serve `citizen` callers, administrative routes (`/api/v1/admin/*`) serve `platform_admin` callers (with zero automatic health-record access per `FR-035`), and provider/CHW/facility workflows remain runtime-gated behind `FEATURE_PROVIDER_PORTAL_ENABLED` pending `OPEN-009`.
  6. **Cross-reference and rule-card clarifications:**
     - Fix phase/section cross-references in `RISK_SCORING.md` §10 ("Phase 7" → Roadmap Phase 6), `AI_ASSISTANT.md` §1 (mental-wellness hub → Roadmap Phase 5 / Scope Phase 2), `DECISIONS.md` `OPEN-009` ("Phase 4" → Roadmap Phase 3), and `TESTING_STRATEGY.md` §6 (`PROJECT_STATUS.md` §9 → §10).
     - Add a disambiguation note in `ROADMAP.md` §1 clarifying that the "Phase 1–3" labels in `AI_ARCHITECTURE.md` §5 denote AI-evolution stages rather than product delivery roadmap phases.
     - Explicitly note in `MODEL_DOCUMENTATION.md` §6.1 (`lifestyle_ncd_preventive` — `rules-v1.0.0`) that `diet_fruit_veg_servings_per_day` of `2`–`4` servings/day is neutral (`+0` points, emitting no `contributing_factors` entry) pending clinical reviewer sign-off under `OPEN-006`.
- **Consequences:**
  - Eliminates naming drift between NestJS DTOs, Prisma models, and FastAPI Pydantic schemas.
  - Provides deterministic, seeded consent purpose codes for authorization integration tests without pre-empting legal/privacy production review.
- **Related documents:** [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md), [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md), [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md), [RISK_SCORING.md](../04-artificial-intelligence/RISK_SCORING.md), [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md), [AI_ASSISTANT.md](../04-artificial-intelligence/AI_ASSISTANT.md), [CODING_STANDARDS.md](../05-development-standards/CODING_STANDARDS.md), [TESTING_STRATEGY.md](../05-development-standards/TESTING_STRATEGY.md), [ROADMAP.md](../01-project-foundation/ROADMAP.md)

### ADR-016 — Backend-only onboarding boundary and toolchain selection (Bun + Python 3.12 / `uv` + Docker + GitHub Actions)

- **Status:** Accepted (Supersedes initial `pnpm`/`Node` assumption and scopes engineering onboarding boundary)
- **Date:** 2026-11-25
- **Deciders / Owner:** Project Owner and Lead Engineering / Architecture Team (Apex Phantoms)
- **Context:** To establish rock-solid domain, authorization, persistence, and AI safety boundaries first without coupling backend velocity to UI scaffolding, project leadership directed that initial repository onboarding focus exclusively on `backend/`, `ai-services/`, `infrastructure/`, and CI. In addition, the team required fast, deterministic lockfile-enforced package managers across TypeScript and Python.
- **Decision:**
  1. **Backend and AI onboarding scope boundary:** Initial engineering onboarding implements **`backend/`** (NestJS modular monolith + BullMQ job worker), **`ai-services/`** (FastAPI deterministic risk engine, safety screeners, and bounded adapters), **`infrastructure/`** (Docker Compose and container hardening), and **CI**. The **`frontend/`** Next.js web application remains part of the target product architecture (`ADR-008`, `TECH_STACK.md` §3, `UI_UX.md`) but is **explicitly deferred** to a separate frontend onboarding track.
  2. **Bun for `backend/`:** Adopt **Bun** (`bun.lock`, `bun install --frozen-lockfile`, `bun run ...`) in place of `npm` or `pnpm` as the JavaScript/TypeScript package manager, script runner, and container build/runtime toolchain for `backend/`.
  3. **Python 3.12 + `uv` for `ai-services/`:** Standardize on **Python 3.12** (`python:3.12-slim` container base) managed by **`uv`** (`pyproject.toml` + committed `uv.lock`, `uv sync --frozen`) with `ruff`, `mypy --strict`, and `pytest`.
  4. **Local infrastructure and CI:** Standardize local/test orchestration in `docker-compose.yml` using `postgis/postgis:16-3.4`, `redis:7-alpine`, and `minio/minio` (S3-compatible private object storage), and adopt **GitHub Actions** (`.github/workflows/ci.yml`) for automated pull-request verification (while cloud hosting and production CD remain tracked under `OPEN-012`).
- **Consequences:**
  - Zero `frontend/` files, `package-lock.json`, or `pnpm-lock.yaml` are created during backend/AI onboarding; API contracts and UI safety fields (`limitations`, `contributing_factors`, `calculated_at`, `recommended_next_steps`) are verified end-to-end via integration and OpenAPI contract tests.
  - Fast, reproducible dependency resolution in local development, Docker multi-stage builds, and GitHub Actions CI via `bun install --frozen-lockfile` and `uv sync --frozen`.
- **Related documents:** [TECH_STACK.md](../02-architecture-and-engineering/TECH_STACK.md), [ARCHITECTURE.md](../02-architecture-and-engineering/ARCHITECTURE.md), [SYSTEM_DESIGN.md](../02-architecture-and-engineering/SYSTEM_DESIGN.md), [CODING_STANDARDS.md](../05-development-standards/CODING_STANDARDS.md), [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md), [TESTING_STRATEGY.md](../05-development-standards/TESTING_STRATEGY.md)

### ADR-017 — Runtime governance circuit breakers, supersession semantics, and complete backend domain contracts

- **Status:** Accepted (Governs safe coexistence of complete backend/AI domain code with `OPEN-006`–`OPEN-012` pre-production gates)
- **Date:** 2026-11-25
- **Deciders / Owner:** Architecture, Security/Privacy, and AI Safety leads (Apex Phantoms)
- **Context:** Onboarding the complete backend and AI domain surface (`identity-access`, `consent`, `health-profile`, `risk-assessment`, `facilities-care`, `notifications-reports`, `assistant`, `consultations`, `admin`, and `audit`) requires strict technical enforcement so features gated on clinical, legal, or vendor sign-off (`OPEN-006`–`OPEN-012`) cannot be accidentally exposed in production while still remaining 100% testable on synthetic data in `development` and `test`. In addition, health-input rectification (`FR-005`, `FR-008`, `SYSTEM_DESIGN.md` §7, `DATA_PRIVACY.md` §9) and external integration/storage ports needed explicit implementation semantics.
- **Decision:**
  1. **Runtime governance circuit breakers (feature flags):** Enforce startup-validated runtime flags across `backend/`:
     - `FEATURE_PROVIDER_PORTAL_ENABLED` — gates `/api/v1/provider/*` and provider-initiated consultation workflows (`OPEN-009`)
     - `FEATURE_ASSISTANT_ENABLED` — gates `/api/v1/assistant/*` (`OPEN-006`, `OPEN-011`)
     - `FEATURE_CHECKINS_ENABLED` — gates `/api/v1/me/check-ins` (`OPEN-006`)
     - `APPROVED_RISK_RULE_VERSIONS` — explicit allowlist of permitted `use_case_code:rule_model_version` pairs (defaulting to `lifestyle_ncd_preventive:rules-v1.0.0`)
     In `production`, gated flags default conservatively to `false` (returning a safe `503 FEATURE_DISABLED` / `unavailable` state when disabled), while `development` and `test` environments enable full automated verification exclusively against synthetic fixtures.
  2. **Immutable health-input supersession (`PATCH /api/v1/me/health-inputs/:inputId`):** Correcting a health input never overwrites historical values in place. Inside a single database transaction, the existing `health_inputs` row is marked `status = 'superseded'` and a new `status = 'active'` row is inserted with `supersedes_input_id` pointing to the prior row, preserving auditability and `input_snapshot` reproducibility (`SYSTEM_DESIGN.md` §7, `DATA_PRIVACY.md` §9).
  3. **Typed integration adapters and private report object storage:** External weather/environmental feeds, map/routing lookups, and notification delivery channels are isolated behind typed adapter interfaces in `backend/src/integrations/` backed by deterministic synthetic/sandbox implementations until `OPEN-010` vendor contracts are approved. Generated personal reports (`POST /api/v1/me/reports`) are stored in private S3-compatible object storage (`minio/minio` in local/test environments) and accessed exclusively via short-lived, owner-authorized presigned URLs (`INTEGRATIONS.md` §14).
- **Consequences:**
  - Full domain logic, authorization matrices, consent withdrawal, crisis escalation, and adapter fallbacks are continuously verified in CI without violating clinical or regulatory pre-production gates.
  - Historical risk assessments remain 100% reproducible even after a citizen corrects a self-reported health input.
- **Related documents:** [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md), [SYSTEM_DESIGN.md](../02-architecture-and-engineering/SYSTEM_DESIGN.md), [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [INTEGRATIONS.md](../02-architecture-and-engineering/INTEGRATIONS.md), [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md), [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md), [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md)

### ADR-018 — Production-grade protocol adapters, Stage-2 grounded LLM adapter, printable PDF/HTML/JSON reports, S3 subject-access exports, and governance catalog bootstrap

- **Status:** Accepted (Upgrades runtime integration adapters, report/export artifacts, retention worker, and AI resilience to zero-mock production standards)
- **Date:** 2026-12-01
- **Deciders / Owner:** Lead Engineering, Architecture, Security/Privacy, and AI Safety Team (Apex Phantoms)
- **Context:** A comprehensive pre-production audit against `docs/` and `AGENTS.md` identified places where initial Slice-1 onboarding relied on runtime sandbox stubs, JSON-only report payloads, synchronous inline-only data exports, nulled `level` columns on `superseded` assessments, and non-production-only catalog seeding. Eliminating all runtime mock data while preserving 100% synthetic test/seed governance (`AGENTS.md` Rules 8–9) required explicit architectural decisions.
- **Decision:**
  1. **Real protocol integration adapters with honest degraded states (`NFR-005`, `INTEGRATIONS.md` §10 & §15):** Replace all runtime `Sandbox*` classes with configurable protocol adapters:
     - `HttpEnvironmentalProviderAdapter` (`WEATHER_API_BASE_URL`, `AIR_QUALITY_API_BASE_URL`) speaking Open-Meteo `/v1/forecast` and `/v1/air-quality` over bounded-timeout HTTP with canonical Rwanda area codes (`RW-01-GASABO`, etc., plus backward-compatible `RW-KGL-*` query aliases).
     - `HttpDirectionsAdapter` (`ROUTING_API_BASE_URL`) speaking OSRM `/route/v1/{profile}/{lon},{lat};{lon},{lat}` over HTTP.
     - `RealExternalNotificationAdapter` (`SMTP_HOST`/`SMTP_PORT` via `nodemailer` and `SMS_WEBHOOK_URL`/`PUSH_WEBHOOK_URL` via HTTP `POST`) that reports `delivered: true` **only** when the upstream SMTP server or HTTP webhook gateway confirms receipt (`INTEGRATIONS.md` §10).
     When provider URLs are unconfigured or unreachable, adapters return explicit `unavailable` / `EXTERNAL_CHANNEL_NOT_CONFIGURED` / `DIRECTIONS_NOT_CONFIGURED` states without fabricating observations, routes, or deliveries.
  2. **Stage-2 configurable grounded LLM adapter (`ASSISTANT_PROVIDER`):** Keep deterministic `TemplateGuidedAssistantAdapter` (`assistant-stage1-kb-v1.0.0`) as the default while adding `OpenAICompatibleAssistantAdapter` (`assistant-stage2-llm-kb-v1.0.0`) for residency-compliant OpenAI-compatible `/chat/completions` endpoints (`LLM_API_BASE_URL`, `LLM_MODEL_ID`). Both adapters are wrapped by identical deterministic pre-input screening (two-category crisis escalation + single- and multi-turn prompt-injection blocking), curated knowledge-base citation attachment (`citations`), and post-output diagnostic/prescription/unverified-facility validation, degrading safely to Stage-1 if the upstream LLM fails.
  3. **Offline Core API crisis fallback (`HAZ-02`, `AI_ARCHITECTURE.md` §9):** Whenever `ai-services` times out or is unreachable during `POST /api/v1/me/check-ins` or `POST /api/v1/assistant/conversations/:id/messages`, Core API executes deterministic local crisis screening (`screenOfflineCrisisFallback`) so Category A/B emergency escalation cards and verified PostgreSQL facility listings remain available during AI service outages.
  4. **Printable PDF/HTML/JSON reports, S3 subject-access exports, and BullMQ retention worker:**
     - `POST /api/v1/me/reports` accepts `format: "pdf" | "html" | "json"` (rendering printable `%PDF-1.7` via `pdf-lib` and printable self-contained HTML alongside JSON), includes consented `environmental_context` observations, automatically enqueues `defer_generation: true` jobs to BullMQ via `QueueProducerService`, and signs presigned URLs against `S3_PUBLIC_ENDPOINT` when internal container DNS differs from client-reachable endpoints.
     - `POST /api/v1/me/exports` and `GET /api/v1/me/exports/:exportId` persist full portable subject-access summaries in private S3 (`exports/<uuid>.json`) with `<= 300s` presigned URLs and 7-day expiry; `POST /api/v1/me/deletion-requests/:requestId/cancel` supports 30-day grace-period cancellation; and a 5th BullMQ `retention-cleanup` worker deletes expired S3 objects and finalizes past-due account erasures.
  5. **Schema invariants, per-use-case input minimization, and production catalog bootstrap:** Migration `20261201000000_hardening_constraints_and_governance_catalogs` updates `risk_assessments_status_level_chk` so `superseded` assessments retain their historical `level` (`FR-036`), adds `health_inputs_value_present_chk`, and idempotently bootstraps non-PII governance catalogs (`roles`, `consent_purposes` `v1`, `risk_use_cases`, `rule_model_versions`) alongside `bun run seed:reference`. `RiskAssessmentService` filters `InputSnapshot` health inputs strictly to each use case's allowlisted fields (`AI-002`).
- **Consequences:**
  - Zero mock or hardcoded observation/delivery data exists in runtime application code; automated tests verify real HTTP, SMTP (`axllent/mailpit:v1.21.8`), S3 (`minio`), Redis/BullMQ, RS256 JWKS, and PostGIS protocols using 100% synthetic fixtures.
- **Related documents:** [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md), [INTEGRATIONS.md](../02-architecture-and-engineering/INTEGRATIONS.md), [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md), [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md), [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md)

### ADR-019 — Gated and later-phase frontend modules built behind runtime feature flags

- **Status:** Proposed (frontend onboarding track)
- **Date:** 2026-11-27
- **Deciders / Owner:** Frontend track
- **Context:** The team asked for a frontend covering every project feature. Check-ins, the assistant, consultations and the provider portal are gated (`ADR-017`, `OPEN-006`, `OPEN-009`, `OPEN-011`). Device connections and regional maps are "Later" (FR-010, Phase 2). `AGENTS.md` and `UI_UX.md` §5 forbid shipping these as committed scope before approval.
- **Decision:**
  1. All modules are built in `frontend/` but render only when their flag in `FeatureFlags` is on (`checkins`, `assistant`, `consultations`, `provider_portal`, `later_previews`). When a flag is off, the module shows a safe "not available yet" state and is hidden from navigation.
  2. Matching `ADR-017`, the mock (development) data enables these flags so they can be tested on synthetic data. Settings → Feature previews can switch them off. That panel is hidden when `NEXT_PUBLIC_API_MODE=live`, where flags come from the backend.
  3. Every gated screen shows a preview banner. Later-phase screens are read-only previews: no device is connected and no regional data is real.
  4. The mock assistant is a Stage 1 template assistant (`AI_ASSISTANT.md` §9). A deterministic screener (`frontend/src/lib/api/mock-safety.ts`) checks crisis signals first and escalates conservatively. It refuses diagnosis, prescription, other-person and prompt-injection requests. In live mode, every safety decision is made by the backend and `ai-services/`. The client only renders the result.
  5. Escalation cards use only synthetic placeholder contacts flagged `synthetic_verify_before_production` (`OPEN-006`).
  6. Provider views show only active assignments and allowed scopes. Unknown and unassigned people return the same "not available" state, and follow-ups are append-only.
- **Consequences:** Stakeholders can review complete journeys before approval. Enabling any module in production still requires its `OPEN-*` gate to be resolved and the backend flag to be turned on. The mock screener is not a substitute for the backend safety suites.
- **Related documents:** [AI assistant](../04-artificial-intelligence/AI_ASSISTANT.md), [AI safety](../04-artificial-intelligence/AI_SAFETY.md), [UI/UX](../02-architecture-and-engineering/UI_UX.md) §5, [Access control](../03-security-and-privacy/ACCESS_CONTROL.md), [Requirements](../01-project-foundation/REQUIREMENTS.md) FR-010, FR-021–FR-025, FR-029–FR-034

### ADR-020 — Frontend visual direction, auth adapter boundary, and mock-first citizen screens

- **Status:** Proposed (frontend onboarding track, `ADR-016`)
- **Date:** 2026-11-27
- **Deciders / Owner:** Frontend track
- **Context:** `frontend/` is being built before integration. The visual identity was an open design decision (`UI_UX.md` §21), and sign-in, onboarding and notification settings were first-release screens without an implementation.
- **Decision:**
  1. Adopt the provided Albo mark (`frontend/public/albo-mark.png`) and a lavender, card-based layout inspired by the Pillio healthcare reference. Medication and refill concepts from the reference are **not** adopted; layouts are mapped to Albo scope (inputs, indicators, referrals, find care).
  2. Authentication goes through a client `AuthAdapter` (`frontend/src/lib/auth/auth.ts`). Pages never import an identity-provider SDK. Only a mock adapter exists until Supabase Auth integration (`ADR-011`). Sign-in errors and password-reset responses never reveal whether an account exists.
  3. Onboarding (`/onboarding`) explains purpose, data use, AI limits and emergency boundaries (FR-002), then asks for consent with **nothing preselected**. Only `required` purposes block progress. Purposes for gated features are hidden while the feature flag is off.
  4. Notification settings (`/settings/notifications`) use the backend `notification_preferences` contract. Email, SMS and push require `notifications_delivery` consent. In-app delivery does not.
  5. The client password minimum (8 characters, a letter and a number) is provisional. The identity provider's policy is authoritative.
- **Consequences:** Screens can be reviewed with synthetic data before integration. During integration, the mock adapter is replaced by a Supabase Auth adapter, and route protection plus an onboarding-completed signal must be added. Visual direction still needs design review before release.
- **Related documents:** [UI/UX](../02-architecture-and-engineering/UI_UX.md) §5, §9, §21; [API documentation](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8.1, §8.6; [Requirements](../01-project-foundation/REQUIREMENTS.md) FR-001–FR-005, FR-015

### ADR-021 — Provider & health-institution intake, de-identified area environmental fusion, and area-entry preventive advisories

- **Status:** Proposed (Phase 2/3 governance-gated contract; synthetic frontend preview only until `OPEN-013` approval)
- **Date:** 2026-12-12
- **Deciders / Owner:** Product, Architecture, Security/Privacy, and AI Safety Team (Apex Phantoms)
- **Context:** Preventive health in Rwanda benefits when healthcare providers, clinics, hospitals, pharmacies, and approved health institutions can contribute structured clinical/syndromic observations alongside citizen lifestyle inputs and area environmental conditions (rainfall, air quality, temperature). When de-identified area-level patterns consistently align with environmental risk factors, citizens entering that administrative area should receive timely preventive guidance—without exposing individual patient identities, without continuous GPS tracking (`T-036`), and without declaring unverified outbreaks or medical diagnoses (`AI-001`–`AI-005`).
- **Decision:**
  1. **Provenance-isolated provider & institution intake (`FR-040`):** Authorized `provider`, `facility_user`, and `community_health_worker` actors may submit allowlisted structured observations (`source: "provider_recorded" | "facility_reported"`) either for an actively assigned citizen (with `provider_data_sharing` consent) or as anonymized area-level syndromic/preventive counts for their organization's administrative area. Provider/facility records are stored separately from citizen self-reported inputs and **never** overwrite citizen source data (`FR-033`).
  2. **De-identified area aggregation + environmental fusion (`FR-041`):** `ai-services` computes **area-level preventive advisories** by combining (a) de-identified, aggregated citizen lifestyle/wellbeing inputs, (b) de-identified provider/institution area observations, and (c) area-level environmental observations (weather, rainfall, AQI). Any area below the minimum privacy threshold (`k`-anonymity suppression) is strictly suppressed (`suppressed: true`, no counts or rates exposed).
  3. **Consent-aware coarse area-entry preventive notifications (`FR-042`):** When a citizen with active `environmental_context` and `notifications_delivery` consent checks into or enters a coarse administrative area (sector/district grid—never continuous precise GPS coordinates, `T-036`) that has an active preventive advisory, Core API delivers a calm, non-diagnostic **Area Preventive Advisory** notification containing the combined area + environmental drivers, practical preventive actions, and nearby verified facilities.
  4. **AI safety & non-diagnostic boundary:** Area advisories are explicitly framed as *preventive area advisories* with source attribution, rule/model version, and limitations—never as clinical diagnoses or official Ministry of Health / RBC outbreak declarations.
  5. **Runtime circuit breaker (`OPEN-013`):** All live endpoints and background fusion jobs remain disabled behind `FEATURE_REGIONAL_ADVISORIES_ENABLED` (frontend preview flag `later_previews`) until `OPEN-013` is approved.
- **Consequences:**
  - Backend, AI, and frontend engineers share one documented, privacy-preserving contract for provider/clinic intake and area-entry preventive alerts.
  - Citizens gain actionable area-level prevention when travelling between areas while preserving strict `k`-anonymity, consent, and provenance guarantees.
- **Related documents:** [REQUIREMENTS.md](../01-project-foundation/REQUIREMENTS.md) FR-040–FR-042, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §6, [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8.5, [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md) §7, [THREAT_MODEL.md](../03-security-and-privacy/THREAT_MODEL.md) T-036, [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md)

### ADR-022 — Hierarchical organization onboarding, delegated provider registration, anonymized CSV/spreadsheet batch intake, and citizen provider confirmation

- **Status:** Proposed (Phase 2/3 governance-gated contract; synthetic frontend preview only until `OPEN-009` & `OPEN-013` approval)
- **Date:** 2026-12-12
- **Deciders / Owner:** Product, Architecture, Security/Privacy, and AI Safety Team (Apex Phantoms)
- **Context:** Real healthcare delivery requires a verifiable chain of trust: the Platform Administrator registers approved health centers, clinics, hospitals, and pharmacies; each organization's authorized official (`facility_user`) registers its own doctors, nurses, and CHWs so no unverified provider can operate outside an approved organization; organizations need a practical way to upload batched clinic/hospital encounter summaries (CSV/spreadsheet exports) alongside single entries; and citizens must explicitly confirm which assigned providers may view their personal health information before data sharing activates.
- **Decision:**
  1. **Mandatory organization membership (`FR-043`):** Only Platform Administrators (`platform_admin`) may register and activate healthcare organizations (`health_center`, `clinic`, `hospital`, `pharmacy`, `public_health_program`) and designate an organization official (`facility_user`). Every `provider` or `community_health_worker` account must belong to an active, admin-registered organization (`organization_membership`).
  2. **Delegated organization staff registration & one-time onboarding credentials (`FR-043`):** An authorized `facility_user` may register and deactivate doctors, nurses, and CHWs strictly within their own organization (`POST /api/v1/facility/providers`), audited under `facility.provider.registered`. Registration issues a single-use invite code / temporary onboarding credential (shown once, forced password change on first sign-in in production) so providers cannot self-register without an approved organization and clinic officials cannot impersonate active provider accounts.
  3. **Metadata-only facility staff activity monitoring (`FR-038`, `FR-039`, `FR-043`):** Organization officials may monitor operational activity of staff within their own organization (`GET /api/v1/facility/activity` — sign-ins, follow-ups recorded, observations submitted, area signals uploaded, and denied access attempts) strictly as redacted metadata with **zero** citizen health payloads or identifiers.
  4. **Anonymized CSV / spreadsheet batch intake (`FR-044`):** Authorized organizations (`facility_user`) and providers may upload structured CSV/spreadsheet summaries (`POST /api/v1/facility/area-observations/batch`) containing **de-identified area-level counts only** (`area_code, condition_domain, case_count`). Files containing prohibited PII column headers (`name`, `email`, `phone`, `national_id`, `nid`, `dob`, `address`) are rejected client- and server-side to uphold `DP-001` and `AGENTS.md` Rule 8.
  5. **Explicit citizen provider confirmation (`FR-045`):** New provider assignments start in `pending_citizen_confirmation` status until the citizen explicitly confirms the provider and sharing scopes (`POST /api/v1/me/provider-confirmations/{assignmentId}/confirm` or `/decline`). Citizens may also revoke a confirmed provider at any time, immediately halting provider access (`FR-031`, `DP-002`).
- **Consequences:**
  - Establishes an auditable trust hierarchy: `platform_admin` → `organization` → `facility_user` → `provider` → `citizen (explicit confirmation)`.
  - Enables clinics and hospitals to contribute batched area disease patterns safely without uploading identifiable patient records.
- **Related documents:** [REQUIREMENTS.md](../01-project-foundation/REQUIREMENTS.md) FR-031, FR-040–FR-045, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §6–§7, [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8.5, [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md) §6–§8

### ADR-023 — Role-aware Albo AI Copilot with strict role isolation and human-in-the-loop guided actions

- **Status:** Proposed (frontend preview; live backend/AI orchestration pending `OPEN-011`)
- **Date:** 2026-12-13
- **Deciders / Owner:** Product, Architecture, Security/Privacy, and AI Safety Team (Apex Phantoms)
- **Context:** Every Albo user role (`citizen`, `provider`, `facility_user`, `platform_admin`) benefits from an interactive AI assistant that understands their workspace and guides their next actions. However, AI must never cross role boundaries, expose patient PHI to clinic/admin operators, or silently execute privileged state changes without human confirmation.
- **Decision:**
  1. **Role-isolated AI context (`FR-031`, `FR-035`, `FR-039`, `AI-002`):** Provide a slide-over **Albo AI Copilot** across all 4 authenticated workspaces. Each persona receives strictly scoped context: citizens see only their own consented data; providers see only actively assigned/consented summaries; `facility_user` sees only anonymized area counts and metadata-only staff activity (zero PHI); `platform_admin` sees only governance/audit metadata (zero health records).
  2. **Human-in-the-loop guided actions:** The Copilot recommends and prepares **explicit 1-click action links/prompts** for the human user to review and confirm. The AI never directly mutates records, approves/suspends accounts, bypasses consent, diagnoses, or prescribes.
  3. **Deterministic crisis screening preserved (`FR-024`):** Emergency and self-harm messages always route through the deterministic escalation screener before any assistant reply.
- **Consequences:**
  - Every role gets contextual, interactive AI guidance directly in their workflow while upholding Albo's non-diagnostic, least-privilege, and auditability guarantees.
- **Related documents:** [AI_ASSISTANT.md](../04-artificial-intelligence/AI_ASSISTANT.md), [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md), [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md)

### ADR-024 — Citizen-only self-registration and clinic QR / code check-in for provider selection

- **Status:** Proposed (frontend preview; backend endpoints pending Phase 2/3 implementation)
- **Date:** 2026-12-13
- **Deciders / Owner:** Product, Architecture, Security/Privacy Team (Apex Phantoms)
- **Context:** Citizens use Albo independently every day to track their preventive health, risk indicators, and local environmental/disease advisories without needing a hospital or clinic affiliation. Only citizens may self-register on Albo (`/sign-up`); organizations are registered by `platform_admin` and doctors/nurses/CHWs are registered by their organization's `facility_user` (`ADR-022`). When a citizen visits an Albo-enabled health center, they need a fast, consent-first way to connect to that clinic and select the specific healthcare official caring for them.
- **Decision:**
  1. **Citizen-only self-registration (`FR-046`):** Public self-sign-up (`/sign-up`) creates `citizen` accounts only. Healthcare facilities and clinical staff never self-register; they receive one-time onboarding credentials from `platform_admin` or their verified `facility_user` (`ADR-022`).
  2. **Clinic Check-In QR & Short Join Code (`FR-046`):** Every active, admin-verified organization has a unique clinic check-in QR payload and short human-readable join code (e.g., `ALBO-DHHC-4821`) displayed inside the Health Center Portal (`/facility`) for reception or consultation desks.
  3. **Citizen-initiated scan & provider selection (`FR-045`, `FR-046`):** When an authenticated citizen scans the clinic QR or enters its join code (`GET /api/v1/clinics/by-code/{code}`), Albo displays the verified clinic details and its active roster of doctors, nurses, and CHWs. The citizen selects the specific provider taking care of them, explicitly chooses which sharing scopes to grant (`health_inputs`, `risk_assessments`, `follow_ups`), and confirms (`POST /api/v1/me/clinic-connect`).
  4. **Immediate auditability & revocability (`FR-031`, `FR-038`, `DP-002`):** Confirming creates a `confirmed` provider assignment and emits a metadata-only event in the clinic's staff activity feed (zero citizen health data exposed). The citizen can revoke access at any time from **Settings → Consent & privacy**, and continues using Albo independently before, during, and after any clinic connection.
- **Consequences:**
  - Zero friction for standalone citizens while enabling instant, consent-verified clinic-to-provider linking at the point of care.
  - Preserves the verified chain of trust: `platform_admin` → `organization (QR/code)` → `facility_user` → `provider` ← `citizen (scan + explicit consent)`.
- **Related documents:** [REQUIREMENTS.md](../01-project-foundation/REQUIREMENTS.md) FR-031, FR-043–FR-046, [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8.5, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §6

### ADR-025 — Live frontend-to-backend integration, in-memory OIDC session boundary, precision-first UI system, and Bun Docker runtime alias resolution

- **Status:** Accepted (`frontend/` + `backend/` runtime/CI/UI alignment)
- **Date:** 2026-12-13
- **Deciders / Owner:** Frontend, Backend, Architecture, and Security Engineering
- **Context:** Integrating the Next.js frontend with the NestJS core API required resolving compiled `@config/*` path-alias failures in `backend/Dockerfile`, reconciling mocked vs. live DTO shapes (`ADR-010`, `ADR-014`), establishing OIDC/dev-JWT authentication without persisting tokens in browser web storage, upgrading card/animation craftsmanship for clarity and calm restraint, and gating frontend lint/typecheck/tests/builds in CI.
- **Decision:**
  1. **Backend Bun Docker runtime alias resolution:** Added `backend/tsconfig.runtime.json` mapping compiled `dist/*` path aliases (`@common/*`, `@config/*`, `@database/*`, `@modules/*`, `@integrations/*`, `@jobs/*`) and copied it into the `runtime` stage of `backend/Dockerfile` (`bun --tsconfig-override=tsconfig.runtime.json` / `./tsconfig.json`) so NestJS API and BullMQ worker containers resolve `@config/*` natively in Bun.
  2. **Strict in-memory auth session (`session.ts` + `auth.ts` + `/api/dev-auth/token`):** Access tokens are held exclusively in module memory (`frontend/src/lib/auth/session.ts`) and never written to `localStorage` or `sessionStorage`. Live mode supports Supabase OIDC (`createSupabaseAuth`) or a server-side non-production HS256 JWT helper (`POST /api/dev-auth/token`, strictly returning `404` when `NODE_ENV === "production"` or `ALBO_ALLOW_DEV_JWT === "false"`).
  3. **Reconciled live API client & normalizers (`client.ts` + `live-mappers.ts`):** `createLiveApi` attaches `Bearer` tokens, `X-Request-Id`, and `Idempotency-Key` headers; maps NestJS DTO payloads (`numeric_value`/`text_value`, `purpose_code`, `use_case_code`, `area_code`); preserves the `ADR-014` invariant (`level: null` whenever `status !== "complete"`); and wires opt-in facility directions (`FR-028`), report preview/downloads with non-diagnostic disclaimers, data export downloads, and Rwanda district-scoped admin ingest.
  4. **Precision-first motion & engineered card system:** Uses crisp `2px` sky top accent hairlines on flat `#ffffff`/`#eef6ff` surfaces (`Card` variants `surface`, `hairline`, `interactive`, `callout`, `StatCard` with bounded progress bar), one-shot (`once = true`) micro-travel `<Reveal>` (`360ms`, `--ease-precision`), one-shot `<ScrollLine />` sweeps (`680ms`), `150ms` tactile feedback, and full `prefers-reduced-motion: reduce` support.
  5. **Security headers & CI parity:** Added Next.js response security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`), `/api/health` container probe, and a dedicated `frontend` job + `albo-frontend:ci` Docker build in `.github/workflows/ci.yml`.
- **Consequences:**
  - `backend/` and `frontend/` build cleanly under Bun with frozen lockfiles and unified CI verification.
  - Refreshing the browser clears in-memory tokens by design (`SECURITY.md` §8.3), preventing web-storage token exfiltration until an HTTP-only BFF session layer is introduced if desired later.
- **Related documents:** [UI_UX.md](../02-architecture-and-engineering/UI_UX.md) §17, [SECURITY.md](../03-security-and-privacy/SECURITY.md) §8.3, [PROJECT_STATUS.md](../PROJECT_STATUS.md) §8–10

### ADR-026 — Cross-platform iOS & Android mobile client with React Native / Expo (`../albo-mobile/`)

- **Status:** Proposed (synthetic preview matching web `frontend/` contracts; live `/api/v1` binding follows web integration)
- **Date:** 2026-12-13
- **Deciders / Owner:** Product, Architecture, Mobile & Security/Privacy Team (Apex Phantoms)
- **Context:** Albo must run natively on both **iOS** and **Android** (including local testing in Android Studio emulators and physical phones via Expo Go) while maintaining 100% behavioral, privacy, and visual parity with the Next.js web platform across all 4 roles (`Wellbeing`, `Care Desk`, `Clinic Hub`, `Command`), Clinic QR Check-In (`ADR-024`), and Role-Aware Albo AI (`ADR-023`).
- **Decision:**
  1. **React Native + Expo (TypeScript) in sibling repository `albo-mobile/`:** Adopt Expo SDK (managed workflow with TypeScript) in a dedicated sibling folder (`../albo-mobile/`) for a single cross-platform iOS and Android codebase sharing Albo's exact design tokens, domain types, safety guardrails (`FR-024`), and `/api/v1` contract.
  2. **Role & privacy parity:** Enforce the exact same role boundaries as `frontend/`—citizen-only self-registration (`FR-046`), explicit consent scopes, zero-PII CSV validation (`FR-044`), metadata-only facility staff monitoring (`FR-043`), and strict Rwanda Law N° 058/2021 admin health-record isolation (`FR-035`).
  3. **Synthetic-first development (`AGENTS.md` Rule 8–9):** Default to an in-memory synthetic store until production backend auth & endpoints are wired.
- **Consequences:**
  - Developers can run Albo natively in Android Studio (`npx expo start --android`) and on iOS/Android devices via Expo Go (`npx expo start`) without maintaining separate Swift and Kotlin codebases.
- **Related documents:** [DECISIONS.md](./DECISIONS.md) ADR-021–ADR-025, [REQUIREMENTS.md](../01-project-foundation/REQUIREMENTS.md) FR-035–FR-046

### ADR-027 — Full-stack live web, backend, and AI integration across ADR-021–ADR-025 (strict FR-045 confirmations, Clinic Portal, QR Check-In, and feature-gated Regional Preventive Advisories)

- **Status:** Accepted (`frontend/` + `backend/` + `ai-services/` + `docker-compose.yml` + CI)
- **Date:** 2026-12-14
- **Deciders / Owner:** Lead Engineering, Architecture, Security/Privacy, and AI Safety Team
- **Context:** Following the merge of `frontend/` (`ADR-019`–`ADR-025`) onto `main`, full-stack live execution (`NEXT_PUBLIC_API_MODE=live`) required reconciling runtime feature-flag discovery, admin lifecycle endpoints, strict `FR-045` citizen confirmation before provider visibility, Clinic Portal (`ADR-022`), Citizen QR/Code Check-In (`ADR-024`), and feature-gated `k`-anonymity Regional Preventive Advisories (`ADR-021`) across Prisma/PostGIS, NestJS, FastAPI `ai-services`, Next.js, and Docker Compose.
- **Decision:**
  1. **Strict `FR-045` provider confirmation boundary:** Added `provider_assignments.confirmation_status` (`pending | confirmed | declined | revoked`, default `pending`) and `responded_at`. Admin-created provider assignments start in `pending` and are denied (`404 NOT_FOUND`, audited with `reason: "awaiting_citizen_confirmation"`) in `AccessPolicyService.verifyProviderAccessToCitizen` until the citizen confirms via `POST /api/v1/me/provider-confirmations/{assignmentId}` (`decision: "confirmed"`). Citizen-initiated clinic QR/code connections (`POST /api/v1/me/clinic-connect`) represent direct affirmative citizen action and are created with `confirmation_status = "confirmed"` (and ensure active `provider_data_sharing` v1 consent). Declining or revoking immediately ends provider access.
  2. **Clinic Portal & reception QR check-in (`ADR-022`, `ADR-024`, gated by `FEATURE_PROVIDER_PORTAL_ENABLED`):** Added `organizations.administrative_area_code` and unique `checkin_code` (`ALBO-<SLUG>-<4HEX>`), `FacilityOrganizationController` (`/api/v1/facility/{checkin-code,providers,providers/:providerId,activity}` restricted to active `facility_user` members of active organizations with zero-PHI metadata activity), `ClinicCheckInDirectoryController` (`GET /api/v1/clinics/by-code/:code`), and `MeClinicConnectionsController` (`/api/v1/me/{provider-confirmations,clinic-connect}`).
  3. **Provenance-isolated observations & `k`-anonymity Regional Preventive Advisories (`ADR-021`, `ADR-022`, gated by `FEATURE_REGIONAL_ADVISORIES_ENABLED`, default `false` pending `OPEN-013`):**
     - Added `provider_observations` (strictly isolated from citizen self-reported `health_inputs`) and zero-PII `facility_area_observations` (`POST /api/v1/facility/area-observations` and `POST /api/v1/facility/area-observations/batch`, rejecting any CSV containing PII headers or email/phone cells without echoing raw values).
     - Added `POST /internal/v1/regional/advisories/evaluate` in `ai-services/` (`regional_area_advisory_fusion`, `regional-fusion-v0.1.0-draft`), enforcing `effective_k = max(requested_k, K_ANONYMITY_MIN_CONTRIBUTORS, 3)` (default `5`), fusing de-identified area signals with normalized environmental metrics, and filtering all advisory copy through `OutputGuard` so outputs never claim a diagnosis or official outbreak declaration.
     - Exposed `GET /api/v1/regional/advisories` and `POST /api/v1/me/area-check` (gated on `environmental_context` consent, returning `consent_required: true` when unconsented).
  4. **Runtime feature discovery, Admin lifecycle parity & live AI Copilot (`ADR-023`, `ADR-025`):** Added public `GET /api/v1/features`; added `GET /api/v1/admin/provider-assignments`, `PATCH /api/v1/admin/organizations/:orgId/status`, `PATCH /api/v1/admin/rule-versions/:ruleId/status`, and `{ status | account_status }` compatibility on `PATCH /api/v1/admin/accounts/:accountId/status`; role-gated `AiCopilot` & `RoleAssistantWorkspace` queries to eliminate cross-role requests and wired live citizen Copilot turns to `/api/v1/assistant/conversations` when consented; added idempotent non-production `seedSyntheticDevPersonas` matching `/api/dev-auth/token` subjects; and defaulted `docker-compose.yml` + CI `frontend` builds to `NEXT_PUBLIC_API_MODE=live`.
- **Consequences:**
  - All four workspaces (Citizen, Provider, Clinic Official, Platform Admin) operate end-to-end against live PostgreSQL/PostGIS, Redis, MinIO, Mailpit, NestJS, and FastAPI services with zero runtime mock shortcuts while keeping gated modules default-off in production (`OPEN-006`–`OPEN-013`).
- **Related documents:** [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8, [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md) §4.3 & §6, [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md) §6, [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md) §2–4, [PROJECT_STATUS.md](../PROJECT_STATUS.md) §8–10

---

### ADR-028 — Enforceable Clinical, Legal & Public-Health Sign-Off Gates (`OPEN-006`–`OPEN-013`) and Fail-Closed Feature Switches

- **Status:** Accepted (Implemented 2026-12-14)
- **Context:** Gated modules (`checkins`, `assistant`, `provider_portal`, `regional_advisories`) must remain default-off in production until formal clinical review & Rwanda emergency directory (`OPEN-006`), Rwanda Law N° 058/2021 & NCSA compliance (`OPEN-007`), retention & withdrawal rules (`OPEN-008`), provider portal release scope (`OPEN-009`), Rwanda vendor contracts (`OPEN-010`), AI assistant stage selection (`OPEN-011`), production infrastructure (`OPEN-012`), and MoH/RBC public-health governance (`OPEN-013`) are formally approved with auditable evidence.
- **Decision:**
  1. Persist the 8 canonical `OPEN-006`–`OPEN-013` gates in `governance_signoffs` (seeded `pending` by `seedReferenceCatalogs`, never auto-approved) and database-backed runtime toggles in `runtime_feature_flags` (seeded `false`).
  2. Enforce `GovernanceGateService` across `/api/v1/features`, `AccessPolicyService`, `AssistantService`, `HealthProfileService`, `FacilitiesCareService`, `ClinicPortalService`, and `RegionalAdvisoriesService`. In `NODE_ENV=production` (or when `GOVERNANCE_ENFORCE_SIGNOFFS=true`), a gated feature is active **only** if its environment kill switch is `true`, its database toggle is `true`, and **every** required `OPEN-006`–`OPEN-013` sign-off is `approved`.
  3. Expose `platform_admin`-only endpoints `GET /api/v1/admin/governance-signoffs`, `PATCH /api/v1/admin/governance-signoffs/:code` (requiring `reviewer_name`, `reviewer_role`, and `evidence_reference` for approval; revoking any gate immediately auto-disables dependent features in the same transaction), and `PATCH /api/v1/admin/features/:featureKey` (rejecting enablement with `409 CONFLICT` if any required sign-off is unapproved, while always allowing immediate disablement). Every transition writes an immutable audit event.
  4. Integrate the live sign-off register, blocking gate indicators, and reviewer evidence modal into the Admin Governance console (`frontend/src/app/admin/page.tsx`) and remove the `setFeature` placeholder in `createLiveApi`.
- **Consequences:** Gated production features cannot be accidentally enabled without documented, auditable clinical, legal, and public-health sign-offs, and revoking any approval acts as an instant fail-closed kill switch.
- **Related documents:** [API_DOCUMENTATION.md](../02-architecture-and-engineering/API_DOCUMENTATION.md) §8.8, [DATABASE_SCHEMA.md](../02-architecture-and-engineering/DATABASE_SCHEMA.md) §6.6, [PROJECT_STATUS.md](../PROJECT_STATUS.md) §8–10

---

## 4. Remaining open decisions register (`OPEN-006` to `OPEN-013` — post-Slice 1 & pre-production gates)

The Phase 1 foundation, toolchain, first vertical-slice, and production-hardening technical decisions (`OPEN-001` through `OPEN-005` plus contract and adapter alignments) are **resolved and recorded in `ADR-010` through `ADR-018` above**. The remaining operational, clinical, vendor, and regulatory decisions below apply before enabling gated modules in production or collecting live citizen data:

| ID | Decision topic | Candidate options / recommendation | Blocking milestone | Primary doc references |
|---|---|---|---|---|
| **OPEN-006** | **Clinical reviewers and Rwanda emergency / self-harm escalation directory (FR-024)** | Name the qualified health/clinical reviewer(s) for production rule sign-off (including reviewing whether `2`–`4` fruit/veg servings/day in `rules-v1.0.0` remains silent/neutral) and approve the verified Rwanda emergency, ambulance, and mental-health helpline contacts for the escalation card. | Before enabling `FEATURE_CHECKINS_ENABLED`, `FEATURE_ASSISTANT_ENABLED`, or production clinical release | [AI_SAFETY.md](../04-artificial-intelligence/AI_SAFETY.md) §4, §10, [MODEL_DOCUMENTATION.md](../04-artificial-intelligence/MODEL_DOCUMENTATION.md) §6.1, §8 |
| **OPEN-007** | **Rwanda Law N° 058/2021 compliance, NCSA registration, and hosting residency** | Confirm legal controller entity, Data Protection Officer/owner, NCSA registration, final production consent wording, 48-hour breach procedure, and hosting region (local Rwanda hosting vs. NCSA-authorized cloud region). Genetic data mentioned in the proposal remains permanently excluded unless separately approved. | Before collecting any real personal data in production | [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md) §3.1, §6, §12, §18–19 |
| **OPEN-008** | **Data retention periods, deletion grace period, and consent-withdrawal effects** | Approve exact retention durations per data category, backup expiry cycle, and confirm the conservative consent-withdrawal rule (immediately stop future processing and provider access). | Before production launch | [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md) §7.3, §8, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §8.1 |
| **OPEN-009** | **First-release provider portal inclusion vs. facility discovery only** | Decide whether the first public release includes only citizen facility discovery/directions (`FR-026` to `FR-028`) or also enables `FEATURE_PROVIDER_PORTAL_ENABLED` for provider assignment and portal access (`FR-031` to `FR-034`). | Roadmap Phase 3 (First preventive-health release scope) | [PROJECT_SCOPE.md](../01-project-foundation/PROJECT_SCOPE.md) §7, [ROADMAP.md](../01-project-foundation/ROADMAP.md) §3, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §17, §19 |
| **OPEN-010** | **Rwanda facility, map, weather, air-quality, and notification vendor contracts** | Select production Rwanda facility dataset (e.g., MoH/RBC registry), OSRM/routing endpoint, meteorological/air-quality endpoints, and SMTP/SMS/push gateway credentials to configure the live HTTP/SMTP/webhook adapters (`ADR-018`). | Before enabling live environmental risk use cases, external maps, and external alerts in production | [INTEGRATIONS.md](../02-architecture-and-engineering/INTEGRATIONS.md) §19 |
| **OPEN-011** | **AI assistant first-release inclusion and Stage-1 vs. Stage-2 provider selection** | Decide whether the assistant (`Should`, gated behind `FEATURE_ASSISTANT_ENABLED`) launches on `ASSISTANT_PROVIDER=template_stage1` or a residency-approved `ASSISTANT_PROVIDER=openai_compatible` endpoint (`ADR-018`). | AI Evolution Stage 2 / Roadmap Phase 5 (Assistant activation) | [AI_ASSISTANT.md](../04-artificial-intelligence/AI_ASSISTANT.md) §9–12 |
| **OPEN-012** | **Production hosting infrastructure, CD target, observability backend, and RPO/RTO targets** | Select production container hosting platform, production S3/object-storage vendor, secret manager, OpenTelemetry/Grafana observability target, and backup recovery targets (RPO/RTO). *(GitHub Actions is adopted for CI per `ADR-016`.)* | Staging and production deployment setup | [DEPLOYMENT.md](../05-development-standards/DEPLOYMENT.md) §11, [SECURITY.md](../03-security-and-privacy/SECURITY.md) §20 |
| **OPEN-013** | **Public-health governance, `k`-anonymity threshold, and provider/clinic intake approval (`ADR-021`)** | Approve the clinical/public-health governance policy with MoH/RBC, minimum area aggregation threshold (`k`), allowlisted syndromic/preventive condition codes for `provider`/`facility_user` intake, and validated environmental–area fusion rules before enabling `FEATURE_REGIONAL_ADVISORIES_ENABLED` in production. | Phase 2/3 (Regional advisories & clinic intake activation) | [REQUIREMENTS.md](../01-project-foundation/REQUIREMENTS.md) FR-040–FR-042, [ACCESS_CONTROL.md](../03-security-and-privacy/ACCESS_CONTROL.md) §6, [DATA_PRIVACY.md](../03-security-and-privacy/DATA_PRIVACY.md) §7 |
