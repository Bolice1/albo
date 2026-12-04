import { createMockApi, setMockPersona } from "@/lib/api/client";
import { createMockDb } from "@/lib/api/mock-data";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => {
  setMockPersona("citizen");
});

describe("backend feature parity in frontend API client", () => {
  it("lists public providers and filters by specialty or name", async () => {
    const api = createMockApi(createMockDb(), 0);
    const all = await api.listProviders();
    expect(all.length).toBeGreaterThan(0);
    const filtered = await api.listProviders({ q: "ncd" });
    expect(filtered.every((p) => p.specialty.toLowerCase().includes("ncd"))).toBe(true);
  });

  it("supports report format selection (pdf/html/json) and report access grant/revoke", async () => {
    const api = createMockApi(createMockDb(), 0);
    const report = await api.requestReport({ start: "2026-09-01", end: "2026-12-01", format: "html" });
    expect(report.format).toBe("html");

    const grant = await api.grantReportAccess(report.id, {
      grantee_name: "Demo Nurse Practitioner A",
      grantee_role: "provider",
    });
    expect(grant.grantee_name).toBe("Demo Nurse Practitioner A");

    await api.revokeReportAccess(report.id, grant.id);
    const reports = await api.listReports();
    const updated = reports.find((r) => r.id === report.id);
    expect(updated?.shared_with).toEqual([]);
  });

  it("cancels a pending account deletion request during grace period", async () => {
    const api = createMockApi(createMockDb(), 0);
    const req = await api.requestAccountDeletion();
    expect(req.status).toBe("grace_period");
    await expect(api.cancelAccountDeletion(req.id)).resolves.toBeUndefined();
  });

  it("blocks citizen callers from admin endpoints with 403 and allows platform_admin", async () => {
    const api = createMockApi(createMockDb(), 0);
    setMockPersona("citizen");
    await expect(api.adminListAccounts()).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    setMockPersona("platform_admin");
    const accounts = await api.adminListAccounts();
    expect(accounts.length).toBeGreaterThan(0);

    const suspended = await api.adminUpdateAccountStatus(accounts[0].id, "suspended");
    expect(suspended.status).toBe("suspended");

    const withRole = await api.adminAssignRole(accounts[0].id, "provider");
    expect(withRole.roles).toContain("provider");

    const withoutRole = await api.adminRevokeRole(accounts[0].id, "provider");
    expect(withoutRole.roles).not.toContain("provider");

    const org = await api.adminCreateOrganization({
      name: "Demo Preventive Clinic",
      type: "clinic",
      administrative_area: "Demo District West",
    });
    expect(org.name).toBe("Demo Preventive Clinic");

    const ingest = await api.adminTriggerEnvironmentIngest();
    expect(ingest.ingested).toBeGreaterThan(0);

    const audits = await api.adminListAuditEvents();
    expect(audits.some((e) => e.event_type === "admin.environment.ingest")).toBe(true);
  });
});
