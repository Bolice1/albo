import { clearAccessToken, getAccessToken, isAuthenticated, setAccessToken } from "@/lib/auth/auth";
import { createLiveApi } from "@/lib/api/client";
import { mapRiskAssessment } from "@/lib/api/live-mappers";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("live API contract, DTO mapping, and in-memory session boundary", () => {
  afterEach(() => {
    clearAccessToken();
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it("keeps OIDC access tokens strictly in memory with zero web-storage persistence", () => {
    expect(isAuthenticated()).toBe(false);
    expect(getAccessToken()).toBeNull();

    setAccessToken("synthetic-jwt-token-001", 3600);
    expect(isAuthenticated()).toBe(true);
    expect(getAccessToken()).toBe("synthetic-jwt-token-001");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    clearAccessToken();
    expect(isAuthenticated()).toBe(false);
    expect(getAccessToken()).toBeNull();
  });

  it("attaches Bearer token, X-Request-Id, Idempotency-Key, and NestJS DTO shapes", async () => {
    setAccessToken("jwt_live_test_token", 3600);

    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      calls.push({ url, method: init?.method ?? "GET", headers, body });

      if (url.endsWith("/me/health-inputs")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "hi_1",
              field_code: body.field_code,
              numeric_value: body.numeric_value,
              text_value: body.text_value,
              unit: body.unit ?? null,
              source_type: "self_reported",
              status: "active",
              observed_at: body.observed_at,
              created_at: body.observed_at,
            },
          }),
          { status: 201 },
        );
      }
      if (url.endsWith("/me/consents")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "con_1",
              purpose_code: body.purpose_code,
              version: body.version,
              status: "granted",
              granted_at: "2026-12-01T10:00:00.000Z",
              withdrawn_at: null,
            },
          }),
          { status: 201 },
        );
      }
      if (url.endsWith("/me/risk-assessments")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "ra_1",
              use_case_code: body.use_case_code,
              rule_model_version: "rules-v1.0.0",
              status: "complete",
              level: "low",
              summary: "Synthetic calm summary",
              calculated_at: "2026-12-01T10:00:00.000Z",
              contributing_factors: [],
              missing_inputs: [],
            },
          }),
          { status: 201 },
        );
      }
      if (url.endsWith("/me/reports")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "rep_1",
              period_start: body.period_start,
              period_end: body.period_end,
              format: body.format,
              status: "queued",
              requested_at: "2026-12-01T10:00:00.000Z",
            },
          }),
          { status: 202 },
        );
      }
      if (url.endsWith("/admin/environment/ingest")) {
        return new Response(
          JSON.stringify({
            data: {
              persisted_count: 3,
              area_code: body.area_code,
              fetched_at: "2026-12-01T10:00:00.000Z",
            },
          }),
          { status: 201 },
        );
      }
      return new Response(JSON.stringify({ data: {} }), { status: 200 });
    });

    vi.stubGlobal("fetch", fetchMock);
    const liveApi = createLiveApi("https://api.albo.test/");

    const hiNum = await liveApi.createHealthInput({
      field_code: "daily_steps",
      value: 8200,
      unit: "steps",
      observed_at: "2026-12-01T08:00:00.000Z",
    });
    expect(hiNum.value).toBe(8200);

    const hiText = await liveApi.createHealthInput({
      field_code: "physical_activity_level",
      value: "moderate",
      unit: null,
      observed_at: "2026-12-01T08:00:00.000Z",
    });
    expect(hiText.value).toBe("moderate");

    const consent = await liveApi.grantConsent("risk_estimation", "v1");
    expect(consent.purpose_code).toBe("risk_estimation");
    expect(consent.version).toBe("v1");

    await liveApi.requestRiskAssessment();
    await liveApi.requestReport({ start: "2026-11-01", end: "2026-12-01", format: "pdf" });
    const ingest = await liveApi.adminTriggerEnvironmentIngest("RW-01-GASABO");
    expect(ingest.ingested).toBe(3);

    expect(calls).toHaveLength(6);
    for (const c of calls) {
      expect(c.headers.Authorization).toBe("Bearer jwt_live_test_token");
      expect(c.headers["X-Request-Id"]).toBeTruthy();
      expect(c.headers["Idempotency-Key"]).toBeTruthy();
    }

    expect(calls[0].url).toBe("https://api.albo.test/api/v1/me/health-inputs");
    expect(calls[0].body).toMatchObject({ field_code: "daily_steps", numeric_value: 8200 });
    expect(calls[1].body).toMatchObject({ field_code: "physical_activity_level", text_value: "moderate" });
    expect(calls[2].url).toBe("https://api.albo.test/api/v1/me/consents");
    expect(calls[2].body).toEqual({ purpose_code: "risk_estimation", version: "v1" });
    expect(calls[3].url).toBe("https://api.albo.test/api/v1/me/risk-assessments");
    expect(calls[3].body).toEqual({ use_case_code: "lifestyle_ncd_preventive" });
    expect(calls[4].url).toBe("https://api.albo.test/api/v1/me/reports");
    expect(calls[4].body).toMatchObject({ format: "pdf" });
    expect(calls[5].url).toBe("https://api.albo.test/api/v1/admin/environment/ingest");
    expect(calls[5].body).toEqual({ area_code: "RW-01-GASABO" });
  });

  it("enforces ADR-014 boundary: non-complete risk assessments always normalize level to null", () => {
    const nonCompleteStatuses = ["limited", "queued", "processing", "failed", "superseded"] as const;
    for (const status of nonCompleteStatuses) {
      const mapped = mapRiskAssessment({
        id: `ra_${status}`,
        use_case_code: "lifestyle_ncd_preventive",
        rule_model_version: "rules-v1.0.0",
        status,
        level: "high",
        calculated_at: "2026-12-01T10:00:00.000Z",
      });
      expect(mapped.status).toBe(status);
      expect(mapped.level).toBeNull();
    }

    const complete = mapRiskAssessment({
      id: "ra_complete",
      use_case_code: "lifestyle_ncd_preventive",
      rule_model_version: "rules-v1.0.0",
      status: "complete",
      level: "moderate",
      calculated_at: "2026-12-01T10:00:00.000Z",
    });
    expect(complete.level).toBe("moderate");
  });

  it("reconciles runtime /features, admin lifecycle DTOs, strict FR-045 confirmations, clinic check-in, and regional advisories", async () => {
    setAccessToken("jwt_live_admin_and_clinic_token", 3600);

    const calls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      calls.push({ url, method, body });

      if (url.endsWith("/features")) {
        return new Response(
          JSON.stringify({
            data: {
              checkins: true,
              assistant: true,
              provider_portal: true,
              consultations: true,
              later_previews: true,
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/accounts/acc_1/status")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "acc_1",
              handle: "citizen_syn",
              display_name: "Citizen Syn",
              account_status: body.account_status,
              roles: ["citizen"],
              created_at: "2026-12-01T10:00:00.000Z",
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/accounts")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "11111111-1111-4111-8111-111111111111", handle: "dr_jean", display_name: "Dr. Jean Habimana (Synthetic)", account_status: "active", roles: ["provider"] },
              { id: "22222222-2222-4222-8222-222222222222", handle: "amina_syn", display_name: "Amina Uwase (Synthetic)", account_status: "active", roles: ["citizen"] },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/organizations") && method === "GET") {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "33333333-3333-4333-8333-333333333333",
                name: "Synthetic Gasabo Community Health Centre",
                organization_type: "health_center",
                administrative_area_code: "RW-01-GASABO",
                member_count: 2,
                status: "active",
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/organizations/33333333-3333-4333-8333-333333333333/status")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "33333333-3333-4333-8333-333333333333",
              name: "Synthetic Gasabo Community Health Centre",
              organization_type: "health_center",
              administrative_area_code: "RW-01-GASABO",
              member_count: 2,
              status: body.status,
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/provider-assignments") && method === "POST") {
        return new Response(
          JSON.stringify({
            data: {
              id: "asg_live_1",
              provider_name: "Dr. Jean Habimana (Synthetic)",
              citizen_handle: "amina_syn",
              organization_name: "Synthetic Gasabo Community Health Centre",
              status: "active",
              confirmation_status: "pending",
              allowed_scopes: body.allowed_scopes,
              starts_at: "2026-12-14T10:00:00.000Z",
              ends_at: null,
            },
          }),
          { status: 201 },
        );
      }
      if (url.endsWith("/admin/rule-versions/rule_1/status")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "rule_1",
              use_case_code: "regional_area_advisory_fusion",
              version: "regional-fusion-v0.1.0-draft",
              approval_status: "approved",
              effective_from: "2026-12-14T10:00:00.000Z",
              retired_at: null,
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/provider/patients/cit_1/overview")) {
        return new Response(
          JSON.stringify({
            data: {
              assignment_id: "asg_live_1",
              citizen_user_id: "cit_1",
              organization_name: "Synthetic Gasabo Community Health Centre",
              allowed_scopes: ["view_summary"],
              profile: { display_name: "Amina Uwase (Synthetic)", administrative_area_code: "RW-01-GASABO", birth_year: 1994 },
              latest_risk_assessment: null,
              provider_observations: [
                {
                  id: "obs_1",
                  citizen_user_id: "cit_1",
                  area_code: "RW-01-GASABO",
                  condition_domain: "malaria_vector_borne",
                  observation_summary: "Synthetic observation note",
                  source: "provider_recorded",
                  organization_name: "Synthetic Gasabo Community Health Centre",
                  recorded_by: "Dr. Jean Habimana (Synthetic)",
                  recorded_at: "2026-12-14T10:00:00.000Z",
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/regional/advisories")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                area_code: "RW-01-GASABO",
                area_name: "Gasabo District, City of Kigali",
                condition_domain: "malaria_vector_borne",
                advisory_level: "elevated",
                suppressed: false,
                headline: "Preventive malaria advisory",
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    vi.stubGlobal("fetch", fetchMock);
    const liveApi = createLiveApi("https://api.albo.test");

    const flags = await liveApi.getFeatures();
    expect(flags.later_previews).toBe(true);
    expect(flags.provider_portal).toBe(true);

    const suspended = await liveApi.adminUpdateAccountStatus("acc_1", "suspended");
    expect(suspended.status).toBe("suspended");
    expect(calls.find((c) => c.url.endsWith("/admin/accounts/acc_1/status"))?.body).toEqual({
      account_status: "suspended",
    });

    const toggledOrg = await liveApi.adminToggleOrganizationStatus("33333333-3333-4333-8333-333333333333");
    expect(toggledOrg.status).toBe("inactive");
    expect(toggledOrg.administrative_area).toBe("Gasabo District, City of Kigali");

    const assignment = await liveApi.adminCreateAssignment({
      provider_name: "Dr. Jean Habimana (Synthetic)",
      citizen_handle: "amina_syn",
      organization_name: "Synthetic Gasabo Community Health Centre",
      allowed_scopes: ["risk_assessments", "follow_ups"],
    });
    expect(assignment.confirmation_status).toBe("pending");
    const postAsg = calls.find((c) => c.url.endsWith("/admin/provider-assignments") && c.method === "POST");
    expect(postAsg?.body).toEqual({
      provider_user_id: "11111111-1111-4111-8111-111111111111",
      citizen_user_id: "22222222-2222-4222-8222-222222222222",
      organization_id: "33333333-3333-4333-8333-333333333333",
      allowed_scopes: ["view_summary", "view_risk_assessments", "record_follow_up"],
    });

    const rule = await liveApi.adminUpdateRuleVersionStatus("rule_1", "active");
    expect(rule.status).toBe("active");

    const overview = await liveApi.getCitizenOverview("cit_1");
    expect(overview.citizen.organization_name).toBe("Synthetic Gasabo Community Health Centre");
    expect(overview.provider_observations).toHaveLength(1);

    const indicators = await liveApi.listRegionalIndicators();
    expect(indicators).toHaveLength(7);
    const gasabo = indicators.find((i) => i.area_code === "RW-01-GASABO");
    expect(gasabo?.suppressed).toBe(false);
    expect(gasabo?.elevated_share).toBe(0.34);
  });

  it("wires live governance sign-offs (OPEN-006..OPEN-013) and admin feature switches", async () => {
    setAccessToken("jwt_live_gov_admin_token", 3600);
    const calls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      calls.push({ url, method, body });

      if (url.endsWith("/admin/governance-signoffs")) {
        return new Response(
          JSON.stringify({
            data: {
              governance_enforced: true,
              signoffs: [
                {
                  id: "gov_1",
                  code: "OPEN-006",
                  title: "Clinical reviewers & Rwanda emergency directory",
                  category: "clinical_safety",
                  description: "Clinical safety sign-off",
                  status: "pending",
                  required_for_features: ["checkins", "assistant"],
                  reviewer_name: null,
                  reviewer_role: null,
                  reviewer_org: null,
                  evidence_reference: null,
                  notes: null,
                  approved_at: null,
                  approved_by_account_id: null,
                  revoked_at: null,
                  updated_at: "2026-12-14T12:00:00.000Z",
                },
              ],
              feature_readiness: [
                {
                  feature_key: "assistant",
                  env_enabled: true,
                  db_enabled: false,
                  effective_enabled: false,
                  all_signoffs_approved: false,
                  blocking_signoff_codes: ["OPEN-006"],
                },
              ],
            },
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/admin/governance-signoffs/OPEN-006")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "gov_1",
              code: "OPEN-006",
              title: "Clinical reviewers & Rwanda emergency directory",
              category: "clinical_safety",
              description: "Clinical safety sign-off",
              status: body.status,
              required_for_features: ["checkins", "assistant"],
              reviewer_name: body.reviewer_name,
              reviewer_role: body.reviewer_role,
              reviewer_org: body.reviewer_org ?? null,
              evidence_reference: body.evidence_reference,
              notes: body.notes ?? null,
              approved_at: "2026-12-14T12:05:00.000Z",
              approved_by_account_id: "admin_1",
              revoked_at: null,
              updated_at: "2026-12-14T12:05:00.000Z",
            },
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/admin/features/provider_portal")) {
        return new Response(
          JSON.stringify({
            data: {
              checkins: false,
              assistant: false,
              provider_portal: Boolean(body.enabled),
              consultations: Boolean(body.enabled),
              later_previews: false,
            },
          }),
          { status: 200 },
        );
      }

      return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: url } }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const liveApi = createLiveApi("http://localhost:4000");
    const overview = await liveApi.adminListGovernanceSignoffs();
    expect(overview.governance_enforced).toBe(true);
    expect(overview.signoffs[0]?.code).toBe("OPEN-006");

    const approved = await liveApi.adminUpdateGovernanceSignoff("OPEN-006", {
      status: "approved",
      reviewer_name: "Dr. Synthetic Reviewer",
      reviewer_role: "Clinical Safety Lead",
      evidence_reference: "SYN-CLIN-006",
    });
    expect(approved.status).toBe("approved");
    expect(approved.evidence_reference).toBe("SYN-CLIN-006");

    const updatedFlags = await liveApi.setFeature("provider_portal", true);
    expect(updatedFlags.provider_portal).toBe(true);
    expect(calls.find((c) => c.url.endsWith("/admin/features/provider_portal"))?.method).toBe("PATCH");
  });
});
