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

    const orgRes = await api.adminCreateOrganization({
      name: "Demo Preventive Clinic",
      type: "clinic",
      administrative_area: "Demo District West",
    });
    expect(orgRes.organization.name).toBe("Demo Preventive Clinic");
    expect(orgRes.official_email).toContain("demo-preventive-clinic");
    expect(orgRes.temporary_password.length).toBeGreaterThanOrEqual(8);
    expect(orgRes.invite_code).toMatch(/^ALBO-ORG-/);

    const toggledOrg = await api.adminToggleOrganizationStatus(orgRes.organization.id);
    expect(toggledOrg.status).toBe("inactive");

    const rules = await api.adminListRuleVersions();
    const updatedRule = await api.adminUpdateRuleVersionStatus(rules[0].id, "retired");
    expect(updatedRule.status).toBe("retired");

    const ingest = await api.adminTriggerEnvironmentIngest();
    expect(ingest.ingested).toBeGreaterThan(0);

    const audits = await api.adminListAuditEvents();
    expect(audits.some((e) => e.event_type === "admin.environment.ingest")).toBe(true);
    expect(audits.some((e) => e.event_type === "admin.organization.status.inactive")).toBe(true);
    expect(audits.some((e) => e.event_type === "admin.rule_version.retired")).toBe(true);
  });

  it("records provider observations with separate provenance without modifying citizen self-reported inputs (ADR-021, FR-040)", async () => {
    const db = createMockDb();
    const api = createMockApi(db, 0);
    setMockPersona("provider");
    const beforeInputs = (await api.getCitizenOverview("usr_synthetic_101")).health_inputs.length;

    const obs = await api.createProviderObservation("usr_synthetic_101", {
      condition_domain: "respiratory_air_quality",
      observation_summary: "Observed mild seasonal cough during clinic visit.",
    });
    expect(obs.source).toBe("provider_recorded");

    const overview = await api.getCitizenOverview("usr_synthetic_101");
    expect(overview.health_inputs.length).toBe(beforeInputs);
    expect(overview.provider_observations?.some((o) => o.id === obs.id)).toBe(true);
  });

  it("fuses clinic area signals into regional advisories while preserving k-anonymity suppression (ADR-021, FR-041)", async () => {
    const api = createMockApi(createMockDb(), 0);
    setMockPersona("provider");

    await api.submitFacilityAreaObservation({
      area_code: "DD-N",
      condition_domain: "respiratory_air_quality",
      case_count: 5,
      facility_name: "Demo Hills Health Centre",
      facility_type: "health_center",
    });

    const advisories = await api.listAreaAdvisories();
    const north = advisories.find((a) => a.area_code === "DD-N");
    const west = advisories.find((a) => a.area_code === "DD-W");

    expect(north?.advisory_level).toBe("elevated");
    expect(north?.provider_institution_count).toBeGreaterThanOrEqual(14);
    expect(west?.suppressed).toBe(true);
    expect(west?.advisory_level).toBeNull();
    expect(west?.provider_institution_count).toBeNull();
  });

  it("triggers a non-diagnostic area-entry notification only when environmental_context consent is active (ADR-021, FR-042)", async () => {
    const db = createMockDb();
    const api = createMockApi(db, 0);
    setMockPersona("citizen");

    const beforeCount = (await api.listNotifications()).length;
    const hit = await api.checkAreaEntryAdvisory("DD-E");
    expect(hit.consent_required).toBe(false);
    expect(hit.notified).toBe(true);
    expect(hit.advisory?.disclaimer.toLowerCase()).toContain("not a diagnosis");
    expect((await api.listNotifications()).length).toBe(beforeCount + 1);

    const envConsent = (await api.listConsents()).find((c) => c.purpose_code === "environmental_context");
    expect(envConsent).toBeDefined();
    await api.withdrawConsent(envConsent!.id);

    const blocked = await api.checkAreaEntryAdvisory("DD-E");
    expect(blocked.consent_required).toBe(true);
    expect(blocked.notified).toBe(false);
  });

  it("registers providers under an admin-approved organization and validates anonymized CSV batch uploads (ADR-022, FR-043, FR-044)", async () => {
    const api = createMockApi(createMockDb(), 0);
    setMockPersona("facility_user");

    const staff = await api.registerOrganizationProvider({
      display_name: "Dr. Synthetic Test",
      handle: "dr_synthetic_test",
      role: "provider",
      specialty: "Preventive Care",
    });
    expect(staff.provider.organization_name).toBe("Demo Hills Health Centre");
    expect(staff.onboarding_email).toContain("dr_synthetic_test");
    expect(staff.temporary_password.length).toBeGreaterThanOrEqual(8);
    expect(staff.invite_code).toMatch(/^ALBO-INV-/);

    const activity = await api.listFacilityStaffActivity();
    expect(activity.some((ev) => ev.action_type === "facility.provider_invited" && ev.provider_handle === "dr_synthetic_test")).toBe(true);

    // Reject CSV containing personal identity columns
    await expect(
      api.uploadFacilityAreaCsvBatch({
        csvText: "patient_name,area_code,condition_domain,case_count\nJane Doe,DD-E,malaria_vector_borne,3",
        facility_name: "Demo Hills Health Centre",
        facility_type: "health_center",
      }),
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" });

    // Accept anonymized area batch and fuse into regional advisories
    const batch = await api.uploadFacilityAreaCsvBatch({
      csvText: "area_code,condition_domain,case_count\nDD-S,water_hygiene,12",
      facility_name: "Demo Hills Health Centre",
      facility_type: "health_center",
    });
    expect(batch.accepted_rows).toBe(1);
    const south = (await api.listAreaAdvisories()).find((a) => a.area_code === "DD-S");
    expect(south?.advisory_level).toBe("elevated");
  });

  it("lets citizens explicitly confirm or revoke assigned healthcare providers (ADR-022, FR-045)", async () => {
    const api = createMockApi(createMockDb(), 0);
    setMockPersona("citizen");

    const list = await api.listCitizenProviderConfirmations();
    const pending = list.find((c) => c.confirmation_status === "pending");
    expect(pending).toBeDefined();

    const confirmed = await api.respondCitizenProviderConfirmation(pending!.assignment_id, "confirmed");
    expect(confirmed.confirmation_status).toBe("confirmed");

    const revoked = await api.respondCitizenProviderConfirmation(pending!.assignment_id, "revoked");
    expect(revoked.confirmation_status).toBe("revoked");
  });

  it("lets a standalone citizen scan a clinic QR code, choose a provider from that clinic, and connect with explicit scopes (ADR-024, FR-046)", async () => {
    const api = createMockApi(createMockDb(), 0);
    setMockPersona("citizen");

    const clinic = await api.lookupClinicByCode("albo://clinic-checkin/ALBO-DHHC-4821");
    expect(clinic.organization_name).toBe("Demo Hills Health Centre");
    expect(clinic.providers.length).toBeGreaterThan(0);

    // Reject connection without explicit sharing scopes
    await expect(
      api.connectCitizenToClinicProvider({
        clinic_code: clinic.clinic_code,
        provider_id: clinic.providers[0].id,
        allowed_scopes: [],
      }),
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" });

    // Confirm connection with selected doctor/nurse and explicit scopes
    const chosen = clinic.providers[0];
    const connected = await api.connectCitizenToClinicProvider({
      clinic_code: clinic.clinic_code,
      provider_id: chosen.id,
      allowed_scopes: ["health_inputs", "risk_assessments"],
    });
    expect(connected.confirmation_status).toBe("confirmed");
    expect(connected.provider_name).toBe(chosen.display_name);
    expect(connected.organization_name).toBe(clinic.organization_name);

    // Metadata-only check-in event is recorded for the health center
    const staffActivity = await api.listFacilityStaffActivity();
    expect(staffActivity.some((ev) => ev.action_type === "citizen.clinic_checkin" && ev.provider_handle === chosen.handle)).toBe(true);
  });
});
