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
});
