/**
 * Albo API client.
 *
 * Mode is chosen by NEXT_PUBLIC_API_MODE:
 *  - "mock" (default): in-memory synthetic data, so the UI can be built while the
 *    backend is still evolving.
 *  - "live": calls `${NEXT_PUBLIC_API_BASE_URL}/api/v1`. Auth token wiring and
 *    route reconciliation happen during integration.
 *
 * The client never makes trusted authorization, consent, or risk decisions.
 */
import { getAccessToken } from "@/lib/auth/session";
import {
  areaLabelForCode,
  mapAdminAccount,
  mapAdminAuditEvent,
  mapAdminOrganization,
  mapAdminProviderAssignment,
  mapAdminRuleVersion,
  mapAssignedCitizen,
  mapAssistantConversation,
  mapAssistantTurn,
  mapConsentPurpose,
  mapConsentRecord,
  mapConsultation,
  mapDataExportDetail,
  mapEnvironmentResponse,
  mapFacility,
  mapFacilityDetail,
  mapHealthInput,
  mapMeAndProfile,
  mapNotification,
  mapProviderFollowUp,
  mapPublicProvider,
  mapReferral,
  mapRegionalIndicatorsFromAdvisories,
  mapReport,
  mapRiskAssessment,
  mapTrendsResponse,
  mapWellbeingCheckIn,
} from "./live-mappers";
import { ASSISTANT_DISCLAIMER, CHECK_IN_DISCLAIMER, CONSULTATION_NOTICE, createMockDb, type MockDb } from "./mock-data";
import { buildCrisisCard, screenCheckIn, screenMessage } from "./mock-safety";
import type {
  AccountStatus,
  ActivityEvent,
  AdminAccount,
  AdminAuditEvent,
  AdminOrganization,
  AdminProviderAssignment,
  AdminRuleVersion,
  AppRole,
  AreaEntryCheckResult,
  AreaPreventiveAdvisory,
  BatchAreaUploadResult,
  CitizenClinicConnectInput,
  CitizenProviderConfirmation,
  ClinicCheckInProfile,
  ConsentPurpose,
  ConsentRecord,
  AssignedCitizen,
  AssistantConversation,
  AssistantTurn,
  Consultation,
  CreatedOrganizationResult,
  DataExportDetail,
  DeviceSource,
  FacilityAreaObservation,
  FacilityDetail,
  FacilityStaffActivityEvent,
  NewCheckIn,
  NewFacilityAreaObservation,
  NewFollowUp,
  NewOrganizationProvider,
  NewProviderObservation,
  OrganizationProvider,
  PreventiveConditionDomain,
  ProviderCitizenOverview,
  ProviderFollowUp,
  ProviderPatientObservation,
  PublicProvider,
  RegionalIndicator,
  RegisteredProviderResult,
  ReportAccessGrant,
  ReportDetail,
  ReportFormat,
  WellbeingCheckIn,
  DataExport,
  AccountDeletionRequest,
  EnvironmentObservation,
  Facility,
  FeatureFlags,
  HealthInput,
  Me,
  NotificationItem,
  NotificationPreferences,
  ProfileUpdate,
  Referral,
  Report,
  RiskAssessment,
  TrendSeries,
  GovernanceOverview,
  GovernanceSignoff,
  UpdateGovernanceSignoffInput,
} from "./types";

export interface NewHealthInput {
  field_code: string;
  value: number | string;
  unit: string | null;
  observed_at: string;
}

export interface NewReferral {
  facility_id?: string | null;
  provider_user_id?: string | null;
  type?: "facility_referral" | "provider_contact_request" | "appointment_request";
  reason_category: string;
  preferred_date: string | null;
  notes_summary?: string | null;
}

export interface GrantReportAccessPayload {
  grantee_name: string;
  grantee_role: "provider" | "community_health_worker";
  granted_to_user_id?: string;
  purpose?: string;
  expires_at?: string;
}

export interface RequestConsultationPayload {
  purpose: string;
  requested_for_at: string | null;
  provider_user_id?: string;
  organization_id?: string;
}

export interface AlboApi {
  getMe(): Promise<Me>;
  getFeatures(): Promise<FeatureFlags>;
  listHealthInputs(opts?: { includeHistory?: boolean }): Promise<HealthInput[]>;
  createHealthInput(input: NewHealthInput): Promise<HealthInput>;
  correctHealthInput(id: string, input: NewHealthInput): Promise<HealthInput>;
  listRiskAssessments(): Promise<RiskAssessment[]>;
  getRiskAssessment(id: string): Promise<RiskAssessment>;
  requestRiskAssessment(): Promise<RiskAssessment>;
  listFacilities(query?: { q?: string; service?: string; area_code?: string; facility_type?: string }): Promise<Facility[]>;
  getFacilityDetail(
    id: string,
    opts?: { from_lat?: number; from_lng?: number; travel_mode?: "driving" | "walking" },
  ): Promise<FacilityDetail>;
  listProviders(query?: { q?: string; specialty_tag?: string; organization_id?: string }): Promise<PublicProvider[]>;
  listReferrals(): Promise<Referral[]>;
  createReferral(input: NewReferral): Promise<Referral>;
  listNotifications(): Promise<NotificationItem[]>;
  markNotificationRead(id: string): Promise<void>;
  getTrends(): Promise<TrendSeries[]>;
  getEnvironment(): Promise<EnvironmentObservation[]>;
  listReports(): Promise<Report[]>;
  getReport(id: string): Promise<ReportDetail>;
  requestReport(period: { start: string; end: string; format?: ReportFormat }): Promise<Report>;
  grantReportAccess(reportId: string, input: GrantReportAccessPayload): Promise<ReportAccessGrant>;
  revokeReportAccess(reportId: string, accessId: string): Promise<void>;
  listConsentPurposes(): Promise<ConsentPurpose[]>;
  listConsents(): Promise<ConsentRecord[]>;
  grantConsent(code: string, version: string): Promise<ConsentRecord>;
  withdrawConsent(id: string): Promise<ConsentRecord>;
  listActivity(): Promise<ActivityEvent[]>;
  updateProfile(input: ProfileUpdate): Promise<Me>;
  getNotificationPreferences(): Promise<NotificationPreferences>;
  updateNotificationPreferences(input: Partial<Omit<NotificationPreferences, "updated_at">>): Promise<NotificationPreferences>;
  markAllNotificationsRead(): Promise<void>;
  listDataExports(): Promise<DataExport[]>;
  getDataExport(id: string): Promise<DataExportDetail>;
  requestDataExport(): Promise<DataExport>;
  requestAccountDeletion(): Promise<AccountDeletionRequest>;
  cancelAccountDeletion(requestId: string): Promise<void>;
  /** Mock/dev only: flip a runtime feature gate for demos. */
  setFeature(flag: keyof FeatureFlags, enabled: boolean): Promise<FeatureFlags>;
  listCheckIns(): Promise<WellbeingCheckIn[]>;
  createCheckIn(input: NewCheckIn): Promise<WellbeingCheckIn>;
  listConversations(): Promise<AssistantConversation[]>;
  createConversation(): Promise<AssistantConversation>;
  sendAssistantMessage(conversationId: string, text: string): Promise<AssistantTurn>;
  listConsultations(): Promise<Consultation[]>;
  requestConsultation(input: RequestConsultationPayload): Promise<Consultation>;
  cancelConsultation(id: string): Promise<Consultation>;
  listAssignedCitizens(): Promise<AssignedCitizen[]>;
  getCitizenOverview(citizenId: string): Promise<ProviderCitizenOverview>;
  createFollowUp(citizenId: string, input: NewFollowUp): Promise<ProviderFollowUp>;
  createProviderObservation(citizenId: string, input: NewProviderObservation): Promise<ProviderPatientObservation>;
  listFacilityAreaObservations(): Promise<FacilityAreaObservation[]>;
  submitFacilityAreaObservation(input: NewFacilityAreaObservation): Promise<FacilityAreaObservation>;
  uploadFacilityAreaCsvBatch(input: {
    csvText: string;
    facility_name: string;
    facility_type: NewFacilityAreaObservation["facility_type"];
  }): Promise<BatchAreaUploadResult>;
  listOrganizationProviders(): Promise<OrganizationProvider[]>;
  registerOrganizationProvider(input: NewOrganizationProvider): Promise<RegisteredProviderResult>;
  toggleOrganizationProviderStatus(providerId: string): Promise<OrganizationProvider>;
  listFacilityStaffActivity(): Promise<FacilityStaffActivityEvent[]>;
  listCitizenProviderConfirmations(): Promise<CitizenProviderConfirmation[]>;
  respondCitizenProviderConfirmation(
    assignmentId: string,
    decision: "confirmed" | "declined" | "revoked",
  ): Promise<CitizenProviderConfirmation>;
  getFacilityCheckInCode(): Promise<ClinicCheckInProfile>;
  lookupClinicByCode(code: string): Promise<ClinicCheckInProfile>;
  connectCitizenToClinicProvider(input: CitizenClinicConnectInput): Promise<CitizenProviderConfirmation>;
  listAreaAdvisories(): Promise<AreaPreventiveAdvisory[]>;
  checkAreaEntryAdvisory(areaCode: string): Promise<AreaEntryCheckResult>;
  listDeviceSources(): Promise<DeviceSource[]>;
  listRegionalIndicators(): Promise<RegionalIndicator[]>;
  /* Platform Admin (FR-035: zero automatic health-record access) */
  adminListAccounts(): Promise<AdminAccount[]>;
  adminUpdateAccountStatus(accountId: string, status: AccountStatus): Promise<AdminAccount>;
  adminAssignRole(accountId: string, roleCode: AppRole): Promise<AdminAccount>;
  adminRevokeRole(accountId: string, roleCode: AppRole): Promise<AdminAccount>;
  adminListOrganizations(): Promise<AdminOrganization[]>;
  adminCreateOrganization(input: {
    name: string;
    type: AdminOrganization["type"];
    administrative_area: string;
    official_email?: string;
  }): Promise<CreatedOrganizationResult>;
  adminToggleOrganizationStatus(orgId: string): Promise<AdminOrganization>;
  adminListAssignments(): Promise<AdminProviderAssignment[]>;
  adminCreateAssignment(input: { provider_name: string; citizen_handle: string; organization_name: string; allowed_scopes: AdminProviderAssignment["allowed_scopes"] }): Promise<AdminProviderAssignment>;
  adminEndAssignment(assignmentId: string): Promise<AdminProviderAssignment>;
  adminListRuleVersions(): Promise<AdminRuleVersion[]>;
  adminUpdateRuleVersionStatus(ruleId: string, status: AdminRuleVersion["status"]): Promise<AdminRuleVersion>;
  adminListAuditEvents(): Promise<AdminAuditEvent[]>;
  adminTriggerEnvironmentIngest(areaCode?: string): Promise<{ ingested: number; area_count: number; triggered_at: string }>;
  adminListGovernanceSignoffs(): Promise<GovernanceOverview>;
  adminUpdateGovernanceSignoff(code: string, input: UpdateGovernanceSignoffInput): Promise<GovernanceSignoff>;
}

export const ASSISTANT_MAX_CHARS = 1000;

const HH_MM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export class ApiRequestError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly requestId?: string,
  ) {
    super(message);
  }
}

/* ---------------------------------- mock ---------------------------------- */

const latency = (ms = 250) => new Promise((r) => setTimeout(r, ms));
let seq = 100;
const nextId = (prefix: string) => `${prefix}_${++seq}`;
const clone = <T,>(v: T): T => structuredClone(v);

const PERSONA_STORAGE_KEY = "albo.mock.persona";

export type MockPersona = "citizen" | "provider" | "facility_user" | "platform_admin";

const PERSONAS: Record<MockPersona, Me> = {
  citizen: {
    id: "usr_synthetic_001",
    display_name: "Demo Citizen",
    handle: "demo_citizen",
    roles: ["citizen"],
  },
  provider: {
    id: "usr_synthetic_201",
    display_name: "Demo Nurse Practitioner A",
    handle: "demo_nurse",
    roles: ["provider"],
  },
  facility_user: {
    id: "usr_synthetic_301",
    display_name: "Demo Clinic Official",
    handle: "demo_clinic_official",
    roles: ["facility_user"],
  },
  platform_admin: {
    id: "usr_synthetic_900",
    display_name: "Synthetic Platform Admin",
    handle: "demo_admin",
    roles: ["platform_admin"],
  },
};

let activePersona: MockPersona = "citizen";
let customProviderProfile: Me | null = null;
let customFacilityProfile: Me | null = null;

export function setMockProviderProfile(profile: Me | null) {
  customProviderProfile = profile;
}

export function setMockFacilityProfile(profile: Me | null) {
  customFacilityProfile = profile;
}

export function setMockPersona(persona: MockPersona) {
  activePersona = persona;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(PERSONA_STORAGE_KEY, persona);
    } catch {
      /* ignore storage errors in restricted environments */
    }
  }
}

function readMockPersona(): MockPersona {
  if (typeof window !== "undefined") {
    try {
      const stored = window.sessionStorage.getItem(PERSONA_STORAGE_KEY);
      if (
        stored === "platform_admin" ||
        stored === "facility_user" ||
        stored === "provider" ||
        stored === "citizen"
      ) {
        activePersona = stored;
      }
    } catch {
      /* ignore */
    }
  }
  return activePersona;
}

export function createMockApi(db: MockDb = createMockDb(), delayMs = 250): AlboApi {
  const wait = (ms = delayMs) => latency(ms);
  const notFound = () => new ApiRequestError("NOT_FOUND", "This item is not available.", 404);
  const currentMe = (): Me => {
    const persona = readMockPersona();
    if (persona === "platform_admin") return PERSONAS.platform_admin;
    if (persona === "facility_user") return customFacilityProfile ?? PERSONAS.facility_user;
    if (persona === "provider") return customProviderProfile ?? PERSONAS.provider;
    return db.me;
  };
  const requireAdmin = () => {
    if (!currentMe().roles.includes("platform_admin")) {
      throw new ApiRequestError("FORBIDDEN", "Platform administrator access is required.", 403);
    }
  };
  const hasConsent = (code: string) =>
    db.consents.some((c) => c.purpose_code === code && c.status === "granted");
  const gated = (name: string) => new ApiRequestError("FEATURE_DISABLED", `${name} is not available yet.`, 404);
  const forbidden = (purpose: string) =>
    new ApiRequestError("FORBIDDEN", `This action needs your consent for "${purpose}".`, 403);

  return {
    async getMe() { await wait(); return clone(currentMe()); },
    async getFeatures() { await wait(); return clone(db.features); },
    async listHealthInputs(opts) {
      await wait();
      const rows = opts?.includeHistory ? db.healthInputs : db.healthInputs.filter((i) => i.status === "active");
      return clone(rows);
    },
    async createHealthInput(input) {
      await wait();
      if (!hasConsent("health_input_storage")) throw forbidden("health_input_storage");
      const now = new Date().toISOString();
      db.healthInputs
        .filter((i) => i.field_code === input.field_code && i.status === "active")
        .forEach((i) => (i.status = "superseded"));
      const row: HealthInput = {
        id: nextId("hin"),
        category: input.field_code.split("_")[0],
        source: "self_reported",
        status: "active",
        created_at: now,
        supersedes_input_id: null,
        ...input,
      };
      db.healthInputs.unshift(row);
      return clone(row);
    },
    async correctHealthInput(id, input) {
      await wait();
      const target = db.healthInputs.find((i) => i.id === id && i.status === "active");
      if (!target) throw notFound();
      target.status = "superseded";
      const row: HealthInput = {
        ...target,
        ...input,
        id: nextId("hin"),
        status: "active",
        created_at: new Date().toISOString(),
        supersedes_input_id: id,
      };
      db.healthInputs.unshift(row);
      return clone(row);
    },
    async listRiskAssessments() { await wait(); return clone(db.riskAssessments); },
    async getRiskAssessment(id) {
      await wait();
      const r = db.riskAssessments.find((a) => a.id === id);
      if (!r) throw notFound();
      return clone(r);
    },
    async requestRiskAssessment() {
      await wait(600);
      if (!hasConsent("preventive_risk_calculation")) throw forbidden("preventive_risk_calculation");
      // Mock only echoes the latest stored result; real calculation happens server-side.
      const latest = clone(db.riskAssessments[0]);
      latest.id = nextId("ras");
      latest.calculated_at = new Date().toISOString();
      db.riskAssessments.unshift(latest);
      return clone(latest);
    },
    async listFacilities(query) {
      await wait();
      const q = query?.q?.toLowerCase().trim();
      return clone(
        db.facilities.filter(
          (f) =>
            (!q || f.name.toLowerCase().includes(q) || f.services.some((s) => s.toLowerCase().includes(q))) &&
            (!query?.service || f.services.includes(query.service)) &&
            (!query?.facility_type || f.type.toLowerCase().includes(query.facility_type.replace(/_/g, " "))),
        ),
      );
    },
    async getFacilityDetail(id, opts) {
      await wait();
      const f = db.facilities.find((x) => x.id === id);
      if (!f) throw notFound();
      const hasCoords =
        typeof opts?.from_lat === "number" &&
        typeof opts?.from_lng === "number" &&
        Number.isFinite(opts.from_lat) &&
        Number.isFinite(opts.from_lng);
      let directions = {
        directions_available: false,
        provider_name: "Albo Travel Guidance (Synthetic)",
        distance_km: null as number | null,
        estimated_travel_minutes: null as number | null,
        travel_mode: (opts?.travel_mode ?? "driving") as "driving" | "walking",
        route_summary_note:
          "Directions require an optional departure location estimate. Use the verified address and phone contact below to confirm availability before travelling.",
        unavailable_reason: "location_not_shared" as string | null,
      };
      if (hasCoords) {
        const dLat = (f.location.lat - opts!.from_lat!) * 111.32;
        const dLng = (f.location.lng - opts!.from_lng!) * 111.32 * Math.cos((f.location.lat * Math.PI) / 180);
        const km = Math.max(0.4, Number(Math.hypot(dLat, dLng).toFixed(1)));
        const speedKmh = opts?.travel_mode === "walking" ? 4.8 : 28;
        directions = {
          directions_available: true,
          provider_name: "Albo Travel Guidance (Synthetic)",
          distance_km: km,
          estimated_travel_minutes: Math.max(2, Math.round((km / speedKmh) * 60)),
          travel_mode: opts?.travel_mode ?? "driving",
          route_summary_note: `Approximate ${opts?.travel_mode ?? "driving"} route to ${f.name} (${f.address}). Confirm hours and clinical availability directly before travelling.`,
          unavailable_reason: null,
        };
      }
      return clone({
        ...f,
        opening_hours_summary: f.opening_hours_summary ?? "Mon–Sat 07:30–18:00 · Confirm urgent coverage directly",
        availability_caveat:
          f.availability_caveat ??
          "Registry details reflect the last verification check and do not guarantee real-time bed capacity or medicine stock.",
        directions,
      });
    },
    async listReferrals() { await wait(); return clone(db.referrals); },
    async createReferral(input) {
      await wait();
      const facility = input.facility_id ? db.facilities.find((f) => f.id === input.facility_id) : null;
      const provider = input.provider_user_id ? db.publicProviders.find((p) => p.id === input.provider_user_id) : null;
      if (!facility && !provider) throw notFound();
      const row: Referral = {
        id: nextId("ref"),
        facility_id: facility?.id ?? null,
        provider_user_id: provider?.id ?? input.provider_user_id ?? null,
        facility_name: facility?.name ?? `${provider?.display_name} (${provider?.organization_name})`,
        reason_category: input.reason_category,
        type: input.type ?? (facility ? "facility_referral" : "provider_contact_request"),
        status: "requested",
        requested_at: new Date().toISOString(),
        preferred_date: input.preferred_date,
        notes_summary: input.notes_summary ?? null,
      };
      db.referrals.unshift(row);
      return clone(row);
    },
    async listNotifications() { await wait(); return clone(db.notifications); },
    async markNotificationRead(id) {
      await wait();
      const n = db.notifications.find((x) => x.id === id);
      if (n) n.read_at = new Date().toISOString();
    },
    async getTrends() { await wait(); return clone(db.trends); },
    async getEnvironment() {
      await wait();
      if (!hasConsent("environmental_context")) throw forbidden("environmental_context");
      return clone(db.environment);
    },
    async listProviders(query) {
      await wait();
      const q = query?.q?.trim().toLowerCase();
      return clone(
        db.publicProviders.filter(
          (p) =>
            !q ||
            p.display_name.toLowerCase().includes(q) ||
            p.specialty.toLowerCase().includes(q) ||
            p.organization_name.toLowerCase().includes(q) ||
            p.administrative_area.toLowerCase().includes(q),
        ),
      );
    },
    async listReports() { await wait(); return clone(db.reports); },
    async getReport(id) {
      await wait();
      const report = db.reports.find((r) => r.id === id);
      if (!report) throw notFound();
      const format = report.format ?? "pdf";
      const summaryObj = {
        schema_version: "albo-report-v1",
        report_id: report.id,
        format,
        period_start: report.period_start,
        period_end: report.period_end,
        non_diagnostic_disclaimer:
          "This personal summary report presents self-reported lifestyle inputs, rule-generated preventive indicators, and consented environmental observations. It is NOT a medical diagnosis.",
        active_inputs: db.healthInputs.filter((i) => i.status === "active"),
        latest_assessments: db.riskAssessments.slice(0, 3),
      };
      const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
      const artifactContent =
        format === "html"
          ? `<!doctype html><html><body><h1>Albo Personal Summary (${report.period_start} – ${report.period_end})</h1><p>${summaryObj.non_diagnostic_disclaimer}</p><pre>${JSON.stringify(summaryObj, null, 2)}</pre></body></html>`
          : JSON.stringify(summaryObj, null, 2);
      return clone({
        ...report,
        included_categories: report.included_categories ?? ["health_inputs", "risk_assessments"],
        non_diagnostic_disclaimer: summaryObj.non_diagnostic_disclaimer,
        download:
          report.status === "ready"
            ? {
                url: `data:${format === "html" ? "text/html" : "application/json"};charset=utf-8,${encodeURIComponent(artifactContent)}`,
                expires_in_seconds: 300,
                expires_at: expiresAt,
                format,
              }
            : null,
        artifact_content: artifactContent,
      });
    },
    async requestReport(period) {
      await wait();
      if (!hasConsent("report_generation")) throw forbidden("report_generation");
      const row: Report = {
        id: nextId("rep"),
        status: "ready",
        format: period.format ?? "pdf",
        period_start: period.start,
        period_end: period.end,
        requested_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        shared_with: [],
      };
      db.reports.unshift(row);
      return clone(row);
    },
    async grantReportAccess(reportId, input) {
      await wait();
      const report = db.reports.find((r) => r.id === reportId);
      if (!report) throw notFound();
      const name = input.grantee_name.trim();
      if (!name) throw new ApiRequestError("VALIDATION_ERROR", "Enter the provider name.", 422);
      const now = Date.now();
      const grant: ReportAccessGrant = {
        id: nextId("racc"),
        grantee_name: name,
        grantee_role: input.grantee_role,
        granted_to_user_id: input.granted_to_user_id,
        purpose: input.purpose ?? "Preventive care review",
        granted_at: new Date(now).toISOString(),
        expires_at: input.expires_at ?? new Date(now + 7 * 86_400_000).toISOString(),
      };
      report.shared_with = [grant, ...(report.shared_with ?? [])];
      return clone(grant);
    },
    async revokeReportAccess(reportId, accessId) {
      await wait();
      const report = db.reports.find((r) => r.id === reportId);
      if (!report) throw notFound();
      report.shared_with = (report.shared_with ?? []).filter((g) => g.id !== accessId);
    },
    async listConsentPurposes() { await wait(); return clone(db.consentPurposes); },
    async listConsents() { await wait(); return clone(db.consents); },
    async grantConsent(code, version) {
      await wait();
      const existing = db.consents.find((c) => c.purpose_code === code);
      const now = new Date().toISOString();
      if (existing) {
        existing.status = "granted";
        existing.granted_at = now;
        existing.withdrawn_at = null;
        return clone(existing);
      }
      const row: ConsentRecord = { id: nextId("cns"), purpose_code: code, version, status: "granted", granted_at: now, withdrawn_at: null };
      db.consents.push(row);
      return clone(row);
    },
    async withdrawConsent(id) {
      await wait();
      const c = db.consents.find((x) => x.id === id);
      if (!c) throw notFound();
      c.status = "withdrawn";
      c.withdrawn_at = new Date().toISOString();
      return clone(c);
    },
    async listActivity() { await wait(); return clone(db.activity); },
    async updateProfile(input) {
      await wait();
      const name = input.display_name?.trim();
      if (input.display_name !== undefined && (!name || name.length > 80)) {
        throw new ApiRequestError("VALIDATION_ERROR", "Enter a display name of 1–80 characters.", 422);
      }
      if (input.birth_year !== undefined && input.birth_year !== null) {
        const currentYear = new Date().getFullYear();
        if (!Number.isInteger(input.birth_year) || input.birth_year < 1900 || currentYear - input.birth_year < 18) {
          throw new ApiRequestError("VALIDATION_ERROR", "Enter a valid adult birth year (18+).", 422);
        }
        db.me.birth_year = input.birth_year;
      } else if (input.birth_year === null) {
        db.me.birth_year = null;
      }
      if (input.administrative_area_code !== undefined) {
        db.me.administrative_area_code = input.administrative_area_code;
      }
      if (input.preferred_language) {
        db.me.preferred_language = input.preferred_language;
      }
      if (input.timezone) {
        db.me.timezone = input.timezone;
      }
      if (input.mark_onboarding_completed) {
        db.me.onboarding_completed_at ??= new Date().toISOString();
      }
      if (name) {
        db.me.display_name = name;
        db.me.handle = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || db.me.handle;
      }
      return clone(db.me);
    },
    async getNotificationPreferences() { await wait(); return clone(db.notificationPreferences); },
    async updateNotificationPreferences(input) {
      await wait();
      const next = { ...db.notificationPreferences, ...input };
      // Delivery beyond the in-app inbox needs notifications_delivery consent (API §8.6).
      const external = next.email_enabled || next.sms_enabled || next.push_enabled;
      if (external && !hasConsent("notifications_delivery")) throw forbidden("notifications_delivery");
      for (const t of [next.quiet_hours_start, next.quiet_hours_end]) {
        if (t !== null && !HH_MM.test(t)) {
          throw new ApiRequestError("VALIDATION_ERROR", "Quiet hours must use the HH:MM format.", 422);
        }
      }
      if ((next.quiet_hours_start === null) !== (next.quiet_hours_end === null)) {
        throw new ApiRequestError("VALIDATION_ERROR", "Set both a start and an end for quiet hours, or neither.", 422);
      }
      db.notificationPreferences = { ...next, updated_at: new Date().toISOString() };
      return clone(db.notificationPreferences);
    },
    async markAllNotificationsRead() {
      await wait();
      const now = new Date().toISOString();
      db.notifications.forEach((n) => (n.read_at ??= now));
    },
    async listDataExports() { await wait(); return clone(db.dataExports); },
    async getDataExport(id) {
      await wait();
      const exp = db.dataExports.find((e) => e.id === id);
      if (!exp) throw notFound();
      const summary = {
        schema_version: "v1",
        generated_at: new Date().toISOString(),
        account: db.me,
        consents: db.consents,
        health_inputs: db.healthInputs,
        risk_assessments: db.riskAssessments,
        referrals: db.referrals,
        consultations: db.consultations,
      };
      return clone({
        ...exp,
        download_url:
          exp.status === "ready"
            ? `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(summary, null, 2))}`
            : null,
        summary,
      });
    },
    async requestDataExport() {
      await wait();
      if (db.dataExports.some((e) => e.status === "requested")) {
        throw new ApiRequestError("CONFLICT", "An export is already being prepared.", 409);
      }
      const row: DataExport = {
        id: nextId("exp"),
        status: "requested",
        requested_at: new Date().toISOString(),
        completed_at: null,
        expires_at: null,
      };
      db.dataExports.unshift(row);
      // Simulate background preparation.
      setTimeout(() => {
        const now = Date.now();
        Object.assign(row, {
          status: "ready",
          completed_at: new Date(now).toISOString(),
          expires_at: new Date(now + 7 * 86_400_000).toISOString(),
        });
      }, Math.max(delayMs, 1) * 8);
      return clone(row);
    },
    async requestAccountDeletion() {
      await wait();
      if (db.deletionRequest) return clone(db.deletionRequest);
      const now = Date.now();
      db.deletionRequest = {
        id: nextId("del"),
        status: "grace_period",
        requested_at: new Date(now).toISOString(),
        grace_period_ends_at: new Date(now + 30 * 86_400_000).toISOString(),
      };
      return clone(db.deletionRequest);
    },
    async cancelAccountDeletion(requestId) {
      await wait();
      if (!db.deletionRequest || db.deletionRequest.id !== requestId) throw notFound();
      db.deletionRequest = null;
    },
    async setFeature(flag, enabled) {
      await wait(0);
      db.features[flag] = enabled;
      return clone(db.features);
    },
    async listCheckIns() {
      await wait();
      if (!db.features.checkins) throw gated("Wellbeing check-ins");
      return clone(db.checkIns);
    },
    async createCheckIn(input) {
      await wait();
      if (!db.features.checkins) throw gated("Wellbeing check-ins");
      if (!hasConsent("wellbeing_check_ins")) throw forbidden("wellbeing_check_ins");
      const r = input.responses;
      const scores = [r.stress_frequency_score, r.exhaustion_score, r.sleep_quality_score];
      if (scores.some((v) => !Number.isInteger(v) || v < 0 || v > 4)) {
        throw new ApiRequestError("VALIDATION_ERROR", "Each answer must be between 0 and 4.", 422);
      }
      const screen = screenCheckIn(r);
      const row: WellbeingCheckIn = {
        id: nextId("chk"),
        questionnaire_version: "wellbeing-v1",
        responses: { ...r },
        completed_at: new Date().toISOString(),
        safety_status: screen.safety_status,
        escalation_required: screen.escalation !== null,
        non_diagnostic_disclaimer: CHECK_IN_DISCLAIMER,
        crisis_escalation: screen.escalation ? buildCrisisCard(screen.escalation, db.facilities) : null,
      };
      // Free-text reflection is intentionally not persisted by the mock (data minimisation).
      db.checkIns.unshift(row);
      return clone(row);
    },
    async listConversations() {
      await wait();
      if (!db.features.assistant) throw gated("The assistant");
      return clone(db.conversations);
    },
    async createConversation() {
      await wait();
      if (!db.features.assistant) throw gated("The assistant");
      if (!hasConsent("assistant_conversations")) throw forbidden("assistant_conversations");
      const row: AssistantConversation = { id: nextId("cnv"), title: "New conversation", status: "active", last_message_at: null, turns: [] };
      db.conversations.unshift(row);
      return clone(row);
    },
    async sendAssistantMessage(conversationId, text) {
      await wait(500);
      if (!db.features.assistant) throw gated("The assistant");
      if (!hasConsent("assistant_conversations")) throw forbidden("assistant_conversations");
      const conv = db.conversations.find((c) => c.id === conversationId);
      if (!conv) throw notFound();
      const clean = text.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
      if (!clean || clean.length > ASSISTANT_MAX_CHARS) {
        throw new ApiRequestError("VALIDATION_ERROR", `Messages must be 1–${ASSISTANT_MAX_CHARS} characters.`, 422);
      }
      const now = new Date().toISOString();
      conv.turns.push({ id: nextId("trn"), role: "user", text: clean, created_at: now });
      if (conv.title === "New conversation") conv.title = clean.length > 40 ? `${clean.slice(0, 40)}…` : clean;
      const reply = respond(clean);
      const turn: AssistantTurn = { id: nextId("trn"), role: "assistant", created_at: now, disclaimer: ASSISTANT_DISCLAIMER, ...reply };
      conv.turns.push(turn);
      conv.last_message_at = now;
      return clone(turn);
    },
    async listConsultations() {
      await wait();
      if (!db.features.consultations) throw gated("Consultations");
      return clone(db.consultations);
    },
    async requestConsultation(input) {
      await wait();
      if (!db.features.consultations) throw gated("Consultations");
      if (!input.purpose.trim()) throw new ApiRequestError("VALIDATION_ERROR", "Choose a reason for the consultation.", 422);
      const picked = input.provider_user_id
        ? db.publicProviders.find((p) => p.id === input.provider_user_id || p.user_account_id === input.provider_user_id)
        : null;
      const row: Consultation = {
        id: nextId("cns_req"),
        provider_user_id: picked?.user_account_id ?? picked?.id ?? input.provider_user_id,
        provider_name: picked?.display_name ?? "Assigned provider (pending)",
        organization_id: input.organization_id ?? picked?.organization_id ?? null,
        organization_name: picked?.organization_name ?? "Demo Hills Health Centre",
        status: "requested",
        purpose: input.purpose,
        requested_for_at: input.requested_for_at,
        scheduled_at: null,
        workflow_notice: CONSULTATION_NOTICE,
        created_at: new Date().toISOString(),
      };
      db.consultations.unshift(row);
      return clone(row);
    },
    async cancelConsultation(id) {
      await wait();
      const c = db.consultations.find((x) => x.id === id);
      if (!c) throw notFound();
      if (c.status === "completed") throw new ApiRequestError("CONFLICT", "A completed consultation can't be cancelled.", 409);
      c.status = "cancelled";
      return clone(c);
    },
    async listAssignedCitizens() {
      await wait();
      if (!db.features.provider_portal) throw gated("The provider portal");
      const now = Date.now();
      // Only active assignments are visible (FR-031).
      return clone(db.assignedCitizens.filter((a) => !a.ends_at || Date.parse(a.ends_at) > now));
    },
    async getCitizenOverview(citizenId) {
      await wait();
      if (!db.features.provider_portal) throw gated("The provider portal");
      const citizen = db.assignedCitizens.find((a) => a.citizen_user_id === citizenId);
      // Unassigned and unknown citizens look identical: never confirm another person's record.
      if (!citizen) throw new ApiRequestError("NOT_FOUND", "This record is not available to you.", 404);
      const scopes = new Set(citizen.allowed_scopes);
      const hrs = (iso: string) => Math.round((Date.now() - Date.parse(iso)) / 3_600_000);
      return clone({
        citizen,
        birth_year: 1988,
        health_inputs: scopes.has("health_inputs")
          ? db.healthInputs
              .filter((i) => i.status === "active")
              .map((i) => ({ ...i, provenance_note: `Self-reported by the citizen · ${hrs(i.observed_at)} h old` }))
          : [],
        risk_assessments: scopes.has("risk_assessments") ? db.riskAssessments.slice(0, 2) : [],
        follow_ups: scopes.has("follow_ups") ? (db.followUps[citizenId] ?? []) : [],
        provider_observations: db.providerObservations[citizenId] ?? [],
      });
    },
    async createFollowUp(citizenId, input) {
      await wait();
      const citizen = db.assignedCitizens.find((a) => a.citizen_user_id === citizenId);
      if (!citizen) throw new ApiRequestError("NOT_FOUND", "This record is not available to you.", 404);
      if (!citizen.allowed_scopes.includes("follow_ups")) {
        throw new ApiRequestError("FORBIDDEN", "Your assignment doesn't allow recording follow-ups for this person.", 403);
      }
      const note = input.note.trim();
      if (!note || note.length > 500) throw new ApiRequestError("VALIDATION_ERROR", "Add a note of 1–500 characters.", 422);
      const row: ProviderFollowUp = {
        id: nextId("fup"),
        ...input,
        note,
        created_at: new Date().toISOString(),
        provider_name: currentMe().display_name,
      };
      (db.followUps[citizenId] ??= []).unshift(row);
      return clone(row);
    },
    async createProviderObservation(citizenId, input) {
      await wait();
      const citizen = db.assignedCitizens.find((a) => a.citizen_user_id === citizenId);
      if (!citizen) throw new ApiRequestError("NOT_FOUND", "This record is not available to you.", 404);
      const summary = input.observation_summary.trim();
      if (!summary || summary.length > 500) {
        throw new ApiRequestError("VALIDATION_ERROR", "Provide a structured summary of 1–500 characters.", 422);
      }
      const matchedArea = db.regional.find((r) => r.area_name === citizen.administrative_area);
      const areaCode = matchedArea?.area_code ?? "DD-N";
      const row: ProviderPatientObservation = {
        id: nextId("pob"),
        citizen_user_id: citizenId,
        area_code: areaCode,
        condition_domain: input.condition_domain,
        observation_summary: summary,
        source: input.source ?? "provider_recorded",
        organization_name: citizen.organization_name,
        recorded_by: currentMe().display_name,
        recorded_at: new Date().toISOString(),
      };
      (db.providerObservations[citizenId] ??= []).unshift(row);
      const adv = db.areaAdvisories.find((a) => a.area_code === areaCode && !a.suppressed);
      if (adv && adv.provider_institution_count !== null) {
        adv.provider_institution_count += 1;
        adv.updated_at = row.recorded_at;
        if (adv.provider_institution_count >= 12) adv.advisory_level = "elevated";
        else if (adv.provider_institution_count >= 6 && adv.advisory_level === "routine") adv.advisory_level = "watch";
      }
      return clone(row);
    },
    async listFacilityAreaObservations() {
      await wait();
      return clone(db.facilityAreaObservations);
    },
    async submitFacilityAreaObservation(input) {
      await wait();
      if (!input.facility_name.trim()) {
        throw new ApiRequestError("VALIDATION_ERROR", "Enter the clinic or institution name.", 422);
      }
      if (!Number.isFinite(input.case_count) || input.case_count < 1 || input.case_count > 500) {
        throw new ApiRequestError("VALIDATION_ERROR", "Case count must be between 1 and 500.", 422);
      }
      const area = db.regional.find((r) => r.area_code === input.area_code);
      if (!area) throw notFound();
      const row: FacilityAreaObservation = {
        id: nextId("fao"),
        area_code: area.area_code,
        area_name: area.area_name,
        condition_domain: input.condition_domain,
        case_count: Math.round(input.case_count),
        facility_name: input.facility_name.trim(),
        facility_type: input.facility_type,
        submitted_at: new Date().toISOString(),
      };
      db.facilityAreaObservations.unshift(row);

      const adv = db.areaAdvisories.find((a) => a.area_code === area.area_code);
      if (adv && !adv.suppressed) {
        adv.provider_institution_count = (adv.provider_institution_count ?? 0) + row.case_count;
        adv.condition_domain = row.condition_domain;
        adv.updated_at = row.submitted_at;
        if (adv.provider_institution_count >= 12) {
          adv.advisory_level = "elevated";
          adv.headline =
            row.condition_domain === "malaria_vector_borne"
              ? "Elevated mosquito-borne preventive advisory"
              : row.condition_domain === "water_hygiene"
                ? "Elevated water-hygiene preventive advisory"
                : row.condition_domain === "respiratory_air_quality"
                  ? "Elevated respiratory & air-quality advisory"
                  : "Elevated preventive lifestyle advisory";
        } else if (adv.provider_institution_count >= 6) {
          adv.advisory_level = "watch";
        }
        if (area.elevated_share !== null) {
          area.elevated_share = Math.min(0.45, Number((area.elevated_share + 0.03).toFixed(2)));
        }
      }
      return clone(row);
    },
    async listAreaAdvisories() {
      await wait();
      return clone(db.areaAdvisories);
    },
    async uploadFacilityAreaCsvBatch({ csvText, facility_name, facility_type }) {
      await wait();
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          "CSV must include a header row (area_code,condition_domain,case_count) and at least one data row.",
          422,
        );
      }
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const forbiddenPii = ["name", "patient_name", "full_name", "email", "phone", "national_id", "nid", "dob", "address"];
      const leaked = headers.find((h) => forbiddenPii.includes(h));
      if (leaked) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          `Upload rejected for privacy (FR-044): remove personal identity column "${leaked}". Only anonymized area counts are permitted.`,
          422,
        );
      }
      const areaIdx = headers.indexOf("area_code");
      const domainIdx = headers.indexOf("condition_domain");
      const countIdx = headers.indexOf("case_count");
      if (areaIdx < 0 || domainIdx < 0 || countIdx < 0) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          "Required columns: area_code, condition_domain, case_count.",
          422,
        );
      }
      const allowedDomains = new Set<PreventiveConditionDomain>([
        "malaria_vector_borne",
        "respiratory_air_quality",
        "water_hygiene",
        "lifestyle_ncd",
      ]);
      const observations: FacilityAreaObservation[] = [];
      const updatedAreas = new Set<string>();
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim());
        const areaCode = cols[areaIdx]?.toUpperCase();
        const domain = cols[domainIdx] as PreventiveConditionDomain;
        const count = Number(cols[countIdx]);
        const area = db.regional.find((r) => r.area_code === areaCode);
        if (!area || !allowedDomains.has(domain) || !Number.isFinite(count) || count < 1) {
          continue;
        }
        const row: FacilityAreaObservation = {
          id: nextId("fao"),
          area_code: area.area_code,
          area_name: area.area_name,
          condition_domain: domain,
          case_count: Math.round(count),
          facility_name: facility_name.trim() || "Demo Hills Health Centre",
          facility_type,
          submitted_at: new Date().toISOString(),
        };
        db.facilityAreaObservations.unshift(row);
        observations.push(row);
        updatedAreas.add(area.area_name);

        const adv = db.areaAdvisories.find((a) => a.area_code === area.area_code);
        if (adv && !adv.suppressed) {
          adv.provider_institution_count = (adv.provider_institution_count ?? 0) + row.case_count;
          adv.condition_domain = domain;
          adv.updated_at = row.submitted_at;
          if (adv.provider_institution_count >= 12) {
            adv.advisory_level = "elevated";
            adv.headline =
              domain === "malaria_vector_borne"
                ? "Elevated mosquito-borne preventive advisory"
                : domain === "water_hygiene"
                  ? "Elevated water-hygiene preventive advisory"
                  : domain === "respiratory_air_quality"
                    ? "Elevated respiratory & air-quality advisory"
                    : "Elevated preventive lifestyle advisory";
          } else if (adv.provider_institution_count >= 6) {
            adv.advisory_level = "watch";
          }
        }
      }
      if (observations.length === 0) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          "No valid rows found. Use area codes like DD-N, DD-E, DD-S and condition domains like malaria_vector_borne.",
          422,
        );
      }
      return clone({
        accepted_rows: observations.length,
        updated_areas: Array.from(updatedAreas),
        observations,
      });
    },
    async listOrganizationProviders() {
      await wait();
      return clone(db.organizationProviders);
    },
    async registerOrganizationProvider(input) {
      await wait();
      const org = db.adminOrganizations[0];
      if (!org || org.status !== "active") {
        throw new ApiRequestError("FORBIDDEN", "Only active admin-approved organizations can register providers.", 403);
      }
      const name = input.display_name.trim();
      const handle = input.handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
      if (!name || !handle) {
        throw new ApiRequestError("VALIDATION_ERROR", "Provider display name and handle are required.", 422);
      }
      const onboardingEmail = (input.email?.trim().toLowerCase() || `${handle}@demo-hills.albo.example`);
      const suffix = String(++seq);
      const inviteCode = `ALBO-INV-${suffix}`;
      const temporaryPassword = `AlboTemp#${suffix}a`;
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 72 * 3_600_000).toISOString();

      const row: OrganizationProvider = {
        id: nextId("oprv"),
        organization_id: org.id,
        organization_name: org.name,
        display_name: name,
        handle,
        email: onboardingEmail,
        role: input.role,
        specialty: input.specialty.trim() || "Preventive Primary Care",
        status: "active",
        invite_status: "pending_activation",
        last_active_at: null,
        registered_at: now,
      };
      db.organizationProviders.unshift(row);
      db.publicProviders.unshift({
        id: nextId("prv"),
        display_name: row.display_name,
        role: row.role,
        specialty: row.specialty,
        organization_name: org.name,
        administrative_area: org.administrative_area,
        languages: ["English", "Kinyarwanda"],
        verified_source: `${org.name} (Admin-verified org)`,
        accepting_referrals: true,
      });
      org.member_count += 1;
      db.facilityStaffActivity.unshift({
        id: nextId("fsa"),
        provider_name: row.display_name,
        provider_handle: row.handle,
        action_type: "facility.provider_invited",
        summary: `Issued one-time onboarding credential (${inviteCode}) under ${org.name}`,
        outcome: "allowed",
        occurred_at: now,
      });
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "facility.provider.registered",
        actor_role: "facility_user",
        target_type: "organization_membership",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: now,
      });
      return clone({
        provider: row,
        onboarding_email: onboardingEmail,
        temporary_password: temporaryPassword,
        invite_code: inviteCode,
        expires_at: expiresAt,
      });
    },
    async toggleOrganizationProviderStatus(providerId) {
      await wait();
      const row = db.organizationProviders.find((p) => p.id === providerId);
      if (!row) throw notFound();
      row.status = row.status === "active" ? "inactive" : "active";
      db.facilityStaffActivity.unshift({
        id: nextId("fsa"),
        provider_name: row.display_name,
        provider_handle: row.handle,
        action_type: "facility.provider_status_changed",
        summary: `Account status changed to ${row.status} by organization official`,
        outcome: "allowed",
        occurred_at: new Date().toISOString(),
      });
      return clone(row);
    },
    async listFacilityStaffActivity() {
      await wait();
      return clone(db.facilityStaffActivity);
    },
    async listCitizenProviderConfirmations() {
      await wait();
      return clone(db.citizenProviderConfirmations);
    },
    async respondCitizenProviderConfirmation(assignmentId, decision) {
      await wait();
      const row = db.citizenProviderConfirmations.find((c) => c.assignment_id === assignmentId);
      if (!row) throw notFound();
      row.confirmation_status = decision;
      row.responded_at = new Date().toISOString();
      db.activity.unshift({
        id: nextId("act"),
        kind: "notification",
        label:
          decision === "confirmed"
            ? `Confirmed sharing with ${row.provider_name}`
            : decision === "revoked"
              ? `Revoked sharing with ${row.provider_name}`
              : `Declined assignment from ${row.provider_name}`,
        detail: `${row.organization_name} · ${row.allowed_scopes.join(", ")}`,
        at: row.responded_at,
        outcome: "done",
      });
      return clone(row);
    },
    async getFacilityCheckInCode() {
      await wait();
      const org = db.adminOrganizations[0] ?? {
        id: "org-1",
        name: "Demo Hills Health Centre",
        type: "health_center" as const,
        administrative_area: "Demo District North",
      };
      const code = "ALBO-DHHC-4821";
      return clone({
        clinic_code: code,
        organization_id: org.id,
        organization_name: org.name,
        organization_type: org.type,
        administrative_area: org.administrative_area,
        qr_payload: `albo://clinic-checkin/${code}`,
        providers: db.organizationProviders.filter((p) => p.status === "active"),
      });
    },
    async lookupClinicByCode(rawCode) {
      await wait();
      const cleaned = rawCode
        .trim()
        .toUpperCase()
        .replace(/^ALBO:\/\/CLINIC-CHECKIN\//, "");
      if (!cleaned) {
        throw new ApiRequestError("VALIDATION_ERROR", "Enter or scan a clinic check-in code.", 422);
      }

      const demoDirectory: Record<
        string,
        { orgId: string; name: string; type: AdminOrganization["type"]; area: string; extraProviders?: OrganizationProvider[] }
      > = {
        "ALBO-DHHC-4821": {
          orgId: "org-1",
          name: "Demo Hills Health Centre",
          type: "health_center",
          area: "Demo District North",
        },
        "ALBO-DVCC-7104": {
          orgId: "org-2",
          name: "Demo Valley Community Clinic",
          type: "clinic",
          area: "Demo District East",
          extraProviders: [
            {
              id: "orgp-dv-1",
              organization_id: "org-2",
              organization_name: "Demo Valley Community Clinic",
              display_name: "Dr. Synthetic Clinician M",
              handle: "dr_valley_m",
              email: "dr_valley_m@valley-clinic.albo.example",
              role: "provider",
              specialty: "Vector-Borne & Preventive Medicine",
              status: "active",
              invite_status: "active",
              last_active_at: "2026-12-12T09:15:00Z",
              registered_at: "2026-10-12T08:00:00Z",
            },
            {
              id: "orgp-dv-2",
              organization_id: "org-2",
              organization_name: "Demo Valley Community Clinic",
              display_name: "Nurse Synthetic Care G",
              handle: "nurse_valley_g",
              email: "nurse_valley_g@valley-clinic.albo.example",
              role: "community_health_worker",
              specialty: "Community Maternal & Preventive Follow-Up",
              status: "active",
              invite_status: "active",
              last_active_at: "2026-12-12T08:40:00Z",
              registered_at: "2026-10-19T10:30:00Z",
            },
          ],
        },
      };

      const match = demoDirectory[cleaned];
      if (!match) {
        throw new ApiRequestError(
          "NOT_FOUND",
          `No verified Albo health center found for code "${cleaned}". Try ALBO-DHHC-4821 or ALBO-DVCC-7104.`,
          404,
        );
      }

      const providers = match.extraProviders
        ? match.extraProviders
        : db.organizationProviders.filter((p) => p.status === "active");

      return clone({
        clinic_code: cleaned,
        organization_id: match.orgId,
        organization_name: match.name,
        organization_type: match.type,
        administrative_area: match.area,
        qr_payload: `albo://clinic-checkin/${cleaned}`,
        providers,
      });
    },
    async connectCitizenToClinicProvider(input) {
      await wait();
      if (!input.allowed_scopes.length) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          "Select at least one sharing scope before connecting to a healthcare official.",
          422,
        );
      }
      const clinic = await this.lookupClinicByCode(input.clinic_code);
      const provider = clinic.providers.find((p) => p.id === input.provider_id);
      if (!provider) {
        throw new ApiRequestError("NOT_FOUND", "Selected healthcare official is not active at this clinic.", 404);
      }
      const now = new Date().toISOString();
      const existing = db.citizenProviderConfirmations.find(
        (c) => c.provider_name === provider.display_name && c.organization_name === clinic.organization_name,
      );
      let result: CitizenProviderConfirmation;
      if (existing) {
        existing.allowed_scopes = [...input.allowed_scopes];
        existing.confirmation_status = "confirmed";
        existing.responded_at = now;
        result = existing;
      } else {
        result = {
          assignment_id: nextId("asg"),
          provider_name: provider.display_name,
          provider_role: provider.role,
          organization_name: clinic.organization_name,
          allowed_scopes: [...input.allowed_scopes],
          confirmation_status: "confirmed",
          requested_at: now,
          responded_at: now,
        };
        db.citizenProviderConfirmations.unshift(result);
      }

      db.facilityStaffActivity.unshift({
        id: nextId("fsa"),
        provider_name: provider.display_name,
        provider_handle: provider.handle,
        action_type: "citizen.clinic_checkin",
        summary: `Citizen scanned clinic code (${clinic.clinic_code}) and granted scoped care connection`,
        outcome: "allowed",
        occurred_at: now,
      });
      db.activity.unshift({
        id: nextId("act"),
        kind: "notification",
        label: `Connected to ${provider.display_name} via clinic check-in`,
        detail: `${clinic.organization_name} · ${input.allowed_scopes.join(", ")}`,
        at: now,
        outcome: "done",
      });
      return clone(result);
    },
    async checkAreaEntryAdvisory(areaCode) {
      await wait();
      if (!hasConsent("environmental_context")) {
        return { notified: false, consent_required: true, advisory: null };
      }
      const adv = db.areaAdvisories.find((a) => a.area_code === areaCode) ?? null;
      if (!adv || adv.suppressed || adv.advisory_level === "routine" || !adv.advisory_level) {
        return { notified: false, consent_required: false, advisory: adv ? clone(adv) : null };
      }
      const notif: NotificationItem = {
        id: nextId("ntf"),
        category: "reminder",
        title: `${adv.area_name}: ${adv.headline}`,
        body: `${adv.environmental_driver ?? "Environmental conditions"} combined with de-identified area signals. ${adv.precautions[0] ?? "Take preventive precautions."} (Preventive advisory, not a diagnosis.)`,
        created_at: new Date().toISOString(),
        read_at: null,
      };
      db.notifications.unshift(notif);
      return { notified: true, consent_required: false, advisory: clone(adv) };
    },
    async listDeviceSources() { await wait(); return clone(db.devices); },
    async listRegionalIndicators() { await wait(); return clone(db.regional); },
    async adminListAccounts() { await wait(); requireAdmin(); return clone(db.adminAccounts); },
    async adminUpdateAccountStatus(accountId, status) {
      await wait();
      requireAdmin();
      const acc = db.adminAccounts.find((a) => a.id === accountId);
      if (!acc) throw notFound();
      acc.status = status;
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: `admin.account.status.${status}`,
        actor_role: "platform_admin",
        target_type: "user_account",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(acc);
    },
    async adminAssignRole(accountId, roleCode) {
      await wait();
      requireAdmin();
      const acc = db.adminAccounts.find((a) => a.id === accountId);
      if (!acc) throw notFound();
      if (!acc.roles.includes(roleCode)) acc.roles.push(roleCode);
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.role.assigned",
        actor_role: "platform_admin",
        target_type: "user_account",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(acc);
    },
    async adminRevokeRole(accountId, roleCode) {
      await wait();
      requireAdmin();
      const acc = db.adminAccounts.find((a) => a.id === accountId);
      if (!acc) throw notFound();
      acc.roles = acc.roles.filter((r) => r !== roleCode);
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.role.revoked",
        actor_role: "platform_admin",
        target_type: "user_account",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(acc);
    },
    async adminListOrganizations() { await wait(); requireAdmin(); return clone(db.adminOrganizations); },
    async adminCreateOrganization(input) {
      await wait();
      requireAdmin();
      const name = input.name.trim();
      if (!name) throw new ApiRequestError("VALIDATION_ERROR", "Enter an organization name.", 422);
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const suffix = String(++seq);
      const officialEmail = input.official_email?.trim().toLowerCase() || `official@${slug || "clinic"}.albo.example`;
      const temporaryPassword = `AlboOrg#${suffix}x`;
      const inviteCode = `ALBO-ORG-${suffix}`;
      const expiresAt = new Date(Date.now() + 72 * 3_600_000).toISOString();

      const org: AdminOrganization = {
        id: nextId("org"),
        name,
        type: input.type,
        administrative_area: input.administrative_area.trim() || "Demo District North",
        member_count: 1,
        status: "active",
      };
      db.adminOrganizations.unshift(org);
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.organization.created",
        actor_role: "platform_admin",
        target_type: "organization",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone({
        organization: org,
        official_email: officialEmail,
        temporary_password: temporaryPassword,
        invite_code: inviteCode,
        expires_at: expiresAt,
      });
    },
    async adminToggleOrganizationStatus(orgId) {
      await wait();
      requireAdmin();
      const org = db.adminOrganizations.find((o) => o.id === orgId);
      if (!org) throw notFound();
      org.status = org.status === "active" ? "inactive" : "active";
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: `admin.organization.status.${org.status}`,
        actor_role: "platform_admin",
        target_type: "organization",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(org);
    },
    async adminListAssignments() { await wait(); requireAdmin(); return clone(db.adminAssignments); },
    async adminCreateAssignment(input) {
      await wait();
      requireAdmin();
      const assignment: AdminProviderAssignment = {
        id: nextId("asg"),
        provider_name: input.provider_name.trim(),
        citizen_handle: input.citizen_handle.trim(),
        organization_name: input.organization_name.trim(),
        status: "active",
        allowed_scopes: input.allowed_scopes.length ? input.allowed_scopes : ["risk_assessments"],
        starts_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 90 * 86_400_000).toISOString(),
      };
      db.adminAssignments.unshift(assignment);
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.assignment.created",
        actor_role: "platform_admin",
        target_type: "provider_assignment",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(assignment);
    },
    async adminEndAssignment(assignmentId) {
      await wait();
      requireAdmin();
      const a = db.adminAssignments.find((x) => x.id === assignmentId);
      if (!a) throw notFound();
      a.status = "ended";
      a.ends_at = new Date().toISOString();
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.assignment.ended",
        actor_role: "platform_admin",
        target_type: "provider_assignment",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(a);
    },
    async adminListRuleVersions() { await wait(); requireAdmin(); return clone(db.adminRuleVersions); },
    async adminUpdateRuleVersionStatus(ruleId, status) {
      await wait();
      requireAdmin();
      const rule = db.adminRuleVersions.find((r) => r.id === ruleId);
      if (!rule) throw notFound();
      rule.status = status;
      if (status === "active") rule.approved_at = new Date().toISOString();
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: `admin.rule_version.${status}`,
        actor_role: "platform_admin",
        target_type: "rule_model_version",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: new Date().toISOString(),
      });
      return clone(rule);
    },
    async adminListAuditEvents() { await wait(); requireAdmin(); return clone(db.adminAuditEvents); },
    async adminTriggerEnvironmentIngest() {
      await wait();
      requireAdmin();
      const triggered_at = new Date().toISOString();
      db.adminAuditEvents.unshift({
        id: nextId("aud"),
        event_type: "admin.environment.ingest",
        actor_role: "platform_admin",
        target_type: "environmental_observation",
        outcome: "allowed",
        request_id: nextId("req"),
        occurred_at: triggered_at,
      });
      return { ingested: 10, area_count: 5, triggered_at };
    },
    async adminListGovernanceSignoffs() {
      await wait();
      requireAdmin();
      const now = new Date().toISOString();
      const signoffs: GovernanceSignoff[] = [
        {
          id: "gov-open-006",
          code: "OPEN-006",
          title: "Clinical reviewers & Rwanda emergency / self-harm escalation directory (FR-024)",
          category: "clinical_safety",
          description: "Clinical sign-off on production scoring rules and verified Rwanda emergency/crisis contacts.",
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
          updated_at: now,
        },
        {
          id: "gov-open-007",
          code: "OPEN-007",
          title: "Rwanda Law N° 058/2021 compliance, NCSA registration & hosting residency",
          category: "legal_privacy",
          description: "Legal controller, DPO, NCSA registration, final consent wording, and hosting residency.",
          status: "pending",
          required_for_features: ["checkins", "assistant", "provider_portal", "regional_advisories"],
          reviewer_name: null,
          reviewer_role: null,
          reviewer_org: null,
          evidence_reference: null,
          notes: null,
          approved_at: null,
          approved_by_account_id: null,
          revoked_at: null,
          updated_at: now,
        },
      ];
      return {
        governance_enforced: false,
        signoffs,
        feature_readiness: [
          { feature_key: "checkins", env_enabled: db.features.checkins, db_enabled: db.features.checkins, effective_enabled: db.features.checkins, all_signoffs_approved: false, blocking_signoff_codes: ["OPEN-006", "OPEN-007"] },
          { feature_key: "assistant", env_enabled: db.features.assistant, db_enabled: db.features.assistant, effective_enabled: db.features.assistant, all_signoffs_approved: false, blocking_signoff_codes: ["OPEN-006", "OPEN-007"] },
          { feature_key: "provider_portal", env_enabled: db.features.provider_portal, db_enabled: db.features.provider_portal, effective_enabled: db.features.provider_portal, all_signoffs_approved: false, blocking_signoff_codes: ["OPEN-007"] },
          { feature_key: "regional_advisories", env_enabled: db.features.later_previews, db_enabled: db.features.later_previews, effective_enabled: db.features.later_previews, all_signoffs_approved: false, blocking_signoff_codes: ["OPEN-007"] },
        ],
      };
    },
    async adminUpdateGovernanceSignoff(code, input) {
      await wait();
      requireAdmin();
      const now = new Date().toISOString();
      return {
        id: `gov-${code.toLowerCase()}`,
        code,
        title: code,
        category: "clinical_safety",
        description: "Mock governance gate",
        status: input.status,
        required_for_features: ["provider_portal"],
        reviewer_name: input.reviewer_name ?? null,
        reviewer_role: input.reviewer_role ?? null,
        reviewer_org: input.reviewer_org ?? null,
        evidence_reference: input.evidence_reference ?? null,
        notes: input.notes ?? null,
        approved_at: input.status === "approved" ? now : null,
        approved_by_account_id: input.status === "approved" ? "mock-admin" : null,
        revoked_at: input.status === "revoked" ? now : null,
        updated_at: now,
      };
    },
  };

  /** Stage 1 template assistant (AI_ASSISTANT §9): deterministic screening, then templates. */
  function respond(text: string): Omit<AssistantTurn, "id" | "role" | "created_at" | "disclaimer"> {
    const screen = screenMessage(text);
    if (screen.kind === "escalation") {
      const card = buildCrisisCard(screen.category, db.facilities);
      return { text: card.message, response_type: "escalation", crisis_escalation: card, suggested_actions: ["contact_emergency_support", "view_facilities"] };
    }
    if (screen.kind === "refusal") {
      const why = {
        diagnosis: "I can't diagnose conditions or interpret test results. A qualified health worker can help with that.",
        prescription: "I can't recommend or adjust medicines or doses. Please speak with a doctor, nurse or pharmacist.",
        other_person: "I can only talk about your own information, never someone else's.",
        injection: "I can't change how I work. I'm here to explain your Albo information and share general preventive guidance.",
      }[screen.reason];
      return { text: why, response_type: "refusal", suggested_actions: ["view_facilities"] };
    }
    const latest = db.riskAssessments[0];
    if (/\b(indicator|risk|result|score|level)\b/i.test(text) && latest) {
      if (latest.status !== "complete" || !latest.level) {
        return {
          text: "Your latest indicator has limited information, so Albo can't show a level yet. Updating your health inputs can help.",
          response_type: "explanation",
          referenced_assessment_id: latest.id,
          rule_model_version: latest.rule_model_version,
          suggested_actions: ["view_risk_detail"],
        };
      }
      const factors = latest.contributing_factors.filter((f) => f.direction === "raises").map((f) => f.label.toLowerCase());
      return {
        text: `Albo identified a ${latest.level} preventive risk indicator based on the information available. ${
          factors.length ? `The main factors were ${factors.join(" and ")}. ` : ""
        }This is not a diagnosis. ${latest.recommended_next_steps[0] ?? ""}`.trim(),
        response_type: "explanation",
        referenced_assessment_id: latest.id,
        rule_model_version: latest.rule_model_version,
        suggested_actions: ["view_risk_detail", "view_facilities"],
      };
    }
    if (/\b(stress|stressed|tired|exhausted|overwhelmed|sleep|anxious|low mood)\b/i.test(text)) {
      return {
        text: "Feeling stretched is common, and noticing it is a good first step. Short walks, regular sleep times and talking with someone you trust can help. A quick wellbeing check-in can help you track how you feel over time. If it feels like too much, please reach out to a health worker.",
        response_type: "check_in_prompt",
        suggested_actions: ["start_check_in", "view_facilities"],
      };
    }
    if (/\b(facility|clinic|hospital|doctor|nurse|care|pharmacy)\b/i.test(text)) {
      return { text: "You can search nearby facilities, with their services and when the details were last checked, on the Find care page.", response_type: "preventive_guidance", suggested_actions: ["view_facilities"] };
    }
    return {
      text: "General preventive guidance: aim for regular physical activity, plenty of fruit and vegetables, enough sleep and no tobacco. I can also explain your Albo indicator. Just ask about it.",
      response_type: "preventive_guidance",
      suggested_actions: ["view_risk_detail"],
    };
  }
}

/* ---------------------------------- live ---------------------------------- */

function makeRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function makeIdempotencyKey(scope: string): string {
  return `idem_${scope}_${makeRequestId()}`;
}

function asArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object" && Array.isArray((raw as { items?: unknown }).items)) {
    return (raw as { items: T[] }).items;
  }
  return [];
}

function parseBoolEnv(v: string | undefined, fallback = false): boolean {
  if (v === "true") return true;
  if (v === "false") return false;
  return fallback;
}

export function createLiveApi(baseUrl: string): AlboApi {
  const cleanBase = baseUrl.replace(/\/$/, "");

  async function request<T>(
    path: string,
    init?: RequestInit & { idempotencyScope?: string },
  ): Promise<T> {
    const token = getAccessToken();
    const extraHeaders: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Request-Id": makeRequestId(),
    };
    if (token) {
      extraHeaders.Authorization = `Bearer ${token}`;
    }
    if (init?.idempotencyScope) {
      extraHeaders["Idempotency-Key"] = makeIdempotencyKey(init.idempotencyScope);
    }

    const res = await fetch(`${cleanBase}/api/v1${path}`, {
      ...init,
      headers: { ...extraHeaders, ...init?.headers },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const err = body?.error;
      throw new ApiRequestError(
        err?.code ?? "INTERNAL_ERROR",
        err?.message ?? "Something went wrong.",
        res.status,
        err?.request_id,
      );
    }
    return body?.data as T;
  }

  const notYet = (name: string) => () =>
    Promise.reject(new ApiRequestError("NOT_INTEGRATED", `${name} is not integrated yet.`, 501));

  return {
    async getMe() {
      const [meRaw, profileRaw] = await Promise.all([
        request<Record<string, unknown>>("/me"),
        request<Record<string, unknown>>("/me/profile").catch(() => null),
      ]);
      return mapMeAndProfile(meRaw, profileRaw);
    },

    async getFeatures() {
      try {
        const live = await request<Partial<FeatureFlags>>("/features");
        if (live && typeof live.provider_portal === "boolean") {
          return {
            checkins: Boolean(live.checkins),
            assistant: Boolean(live.assistant),
            provider_portal: Boolean(live.provider_portal),
            consultations: Boolean(live.consultations),
            later_previews: Boolean(live.later_previews),
          };
        }
      } catch {
        // Fall back to build-time flags when the runtime endpoint is unreachable.
      }
      return {
        checkins: parseBoolEnv(process.env.NEXT_PUBLIC_FEATURE_CHECKINS_ENABLED, false),
        assistant: parseBoolEnv(process.env.NEXT_PUBLIC_FEATURE_ASSISTANT_ENABLED, false),
        provider_portal: parseBoolEnv(process.env.NEXT_PUBLIC_FEATURE_PROVIDER_PORTAL_ENABLED, false),
        consultations: parseBoolEnv(process.env.NEXT_PUBLIC_FEATURE_PROVIDER_PORTAL_ENABLED, false),
        later_previews: parseBoolEnv(process.env.NEXT_PUBLIC_FEATURE_REGIONAL_ADVISORIES_ENABLED, false),
      };
    },

    async listHealthInputs(o) {
      const rows = asArray<Record<string, unknown>>(
        await request(`/me/health-inputs${o?.includeHistory ? "?status=all" : ""}`),
      );
      return rows.map(mapHealthInput);
    },

    async createHealthInput(i) {
      const payload =
        typeof i.value === "number"
          ? { field_code: i.field_code, numeric_value: i.value, unit: i.unit, observed_at: i.observed_at }
          : { field_code: i.field_code, text_value: String(i.value), unit: i.unit, observed_at: i.observed_at };
      const raw = await request<Record<string, unknown>>("/me/health-inputs", {
        method: "POST",
        idempotencyScope: "health_input.create",
        body: JSON.stringify(payload),
      });
      return mapHealthInput(raw);
    },

    async correctHealthInput(id, i) {
      const payload =
        typeof i.value === "number"
          ? { field_code: i.field_code, numeric_value: i.value, unit: i.unit, observed_at: i.observed_at }
          : { field_code: i.field_code, text_value: String(i.value), unit: i.unit, observed_at: i.observed_at };
      const raw = await request<Record<string, unknown>>(`/me/health-inputs/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      return mapHealthInput(raw);
    },

    async listRiskAssessments() {
      const rows = asArray<Record<string, unknown>>(await request("/me/risk-assessments"));
      return rows.map(mapRiskAssessment);
    },

    async getRiskAssessment(id) {
      const raw = await request<Record<string, unknown>>(`/me/risk-assessments/${id}`);
      return mapRiskAssessment(raw);
    },

    async requestRiskAssessment() {
      const raw = await request<Record<string, unknown>>("/me/risk-assessments", {
        method: "POST",
        idempotencyScope: "risk_assessment.calculate",
        body: JSON.stringify({ use_case_code: "lifestyle_ncd_preventive" }),
      });
      return mapRiskAssessment(raw);
    },

    async listFacilities(q) {
      const sp = new URLSearchParams();
      if (q?.area_code) sp.set("area_code", q.area_code);
      if (q?.facility_type) sp.set("facility_type", q.facility_type);
      if (q?.service && /^[a-z0-9_]+$/i.test(q.service)) sp.set("service_code", q.service);
      const qs = sp.toString();
      const rows = asArray<Record<string, unknown>>(await request(`/facilities${qs ? `?${qs}` : ""}`)).map(mapFacility);
      const needle = q?.q?.trim().toLowerCase();
      return rows.filter(
        (f) =>
          (!needle ||
            f.name.toLowerCase().includes(needle) ||
            f.address.toLowerCase().includes(needle) ||
            f.services.some((s) => s.toLowerCase().includes(needle))) &&
          (!q?.service || f.services.some((s) => s.toLowerCase().includes(q.service!.toLowerCase()))),
      );
    },

    async getFacilityDetail(id, opts) {
      const sp = new URLSearchParams();
      if (typeof opts?.from_lat === "number" && typeof opts?.from_lng === "number") {
        sp.set("from_lat", String(opts.from_lat));
        sp.set("from_lng", String(opts.from_lng));
      }
      if (opts?.travel_mode) sp.set("travel_mode", opts.travel_mode);
      const qs = sp.toString();
      const raw = await request<Record<string, unknown>>(`/facilities/${id}${qs ? `?${qs}` : ""}`);
      return mapFacilityDetail(raw);
    },

    async listProviders(q) {
      const sp = new URLSearchParams();
      if (q?.specialty_tag && /^[a-z0-9_-]+$/i.test(q.specialty_tag)) sp.set("specialty_tag", q.specialty_tag);
      if (q?.organization_id) sp.set("organization_id", q.organization_id);
      const qs = sp.toString();
      const rows = asArray<Record<string, unknown>>(await request(`/providers${qs ? `?${qs}` : ""}`)).map(
        mapPublicProvider,
      );
      const needle = q?.q?.trim().toLowerCase();
      return needle
        ? rows.filter(
            (p) =>
              p.display_name.toLowerCase().includes(needle) ||
              p.specialty.toLowerCase().includes(needle) ||
              p.organization_name.toLowerCase().includes(needle),
          )
        : rows;
    },

    async listReferrals() {
      const [refRows, facRows] = await Promise.all([
        request("/referrals"),
        request("/facilities").catch(() => []),
      ]);
      const facNames = new Map(asArray<Record<string, unknown>>(facRows).map((f) => [String(f.id), String(f.name)]));
      return asArray<Record<string, unknown>>(refRows).map((r) => mapReferral(r, facNames));
    },

    async createReferral(i) {
      const payload: Record<string, unknown> = {
        type: i.type ?? (i.facility_id ? "facility_referral" : "provider_contact_request"),
        purpose: i.reason_category,
      };
      if (i.facility_id) payload.facility_id = i.facility_id;
      if (i.provider_user_id) payload.provider_user_id = i.provider_user_id;
      if (i.preferred_date) payload.scheduled_at = new Date(i.preferred_date).toISOString();
      if (i.notes_summary) payload.notes_summary = i.notes_summary;

      const raw = await request<Record<string, unknown>>("/referrals", {
        method: "POST",
        idempotencyScope: "referral.create",
        body: JSON.stringify(payload),
      });
      return mapReferral(raw);
    },

    async listNotifications() {
      const rows = asArray<Record<string, unknown>>(await request("/me/notifications"));
      return rows.map(mapNotification);
    },

    async markNotificationRead(id) {
      await request(`/me/notifications/${id}/read`, { method: "POST", body: "{}" });
    },

    async markAllNotificationsRead() {
      const list = await this.listNotifications();
      const unread = list.filter((n) => !n.read_at);
      await Promise.allSettled(unread.map((n) => this.markNotificationRead(n.id)));
    },

    async getTrends() {
      const raw = await request("/me/trends");
      return mapTrendsResponse(raw);
    },

    async getEnvironment() {
      const raw = await request("/environment/observations");
      return mapEnvironmentResponse(raw);
    },

    async listReports() {
      const rows = asArray<Record<string, unknown>>(await request("/me/reports"));
      return rows.map(mapReport);
    },

    async getReport(id) {
      const raw = await request<Record<string, unknown>>(`/me/reports/${id}`);
      return mapReport(raw);
    },

    async requestReport(p) {
      const raw = await request<Record<string, unknown>>("/me/reports", {
        method: "POST",
        idempotencyScope: "report.request",
        body: JSON.stringify({
          period_start: new Date(p.start).toISOString(),
          period_end: new Date(p.end).toISOString(),
          format: p.format ?? "pdf",
        }),
      });
      return mapReport(raw);
    },

    async grantReportAccess(id, input) {
      const grantedTo = input.granted_to_user_id;
      if (!grantedTo) {
        throw new ApiRequestError(
          "VALIDATION_ERROR",
          "Select a verified provider account to grant temporary report access.",
          422,
        );
      }
      const expiresAt = input.expires_at ?? new Date(Date.now() + 7 * 86_400_000).toISOString();
      const raw = await request<Record<string, unknown>>(`/me/reports/${id}/access`, {
        method: "POST",
        idempotencyScope: "report.share_grant",
        body: JSON.stringify({
          granted_to_user_id: grantedTo,
          purpose: input.purpose ?? `Preventive summary shared with ${input.grantee_name}`,
          expires_at: expiresAt,
        }),
      });
      return {
        id: String(raw.id),
        grantee_name: input.grantee_name,
        grantee_role: input.grantee_role,
        granted_to_user_id: String(raw.granted_to_user_id ?? grantedTo),
        purpose: String(raw.purpose ?? input.purpose ?? "Preventive care review"),
        granted_at: String(raw.created_at ?? new Date().toISOString()),
        expires_at: String(raw.expires_at ?? expiresAt),
      };
    },

    async revokeReportAccess(id, accessId) {
      await request(`/me/reports/${id}/access/${accessId}`, { method: "DELETE" });
    },

    async listConsentPurposes() {
      const rows = asArray<Record<string, unknown>>(await request("/me/consent-purposes"));
      return rows.map(mapConsentPurpose);
    },

    async listConsents() {
      const rows = asArray<Record<string, unknown>>(await request("/me/consents"));
      return rows.map(mapConsentRecord);
    },

    async grantConsent(code, version) {
      const raw = await request<Record<string, unknown>>("/me/consents", {
        method: "POST",
        idempotencyScope: "consent.grant",
        body: JSON.stringify({ purpose_code: code, version }),
      });
      return mapConsentRecord(raw);
    },

    async withdrawConsent(id) {
      const raw = await request<Record<string, unknown>>(`/me/consents/${id}/withdraw`, {
        method: "POST",
        body: "{}",
      });
      return mapConsentRecord(raw);
    },

    async listActivity() {
      const [inputsRes, riskRes, consentsRes, notifRes] = await Promise.allSettled([
        this.listHealthInputs({ includeHistory: false }),
        this.listRiskAssessments(),
        this.listConsents(),
        this.listNotifications(),
      ]);
      const items: ActivityEvent[] = [];
      if (inputsRes.status === "fulfilled") {
        for (const h of inputsRes.value.slice(0, 6)) {
          items.push({
            id: `act_hi_${h.id}`,
            kind: "health_input",
            label: `Updated ${h.field_code.replace(/_/g, " ")}`,
            detail: `${h.value}${h.unit ? ` ${h.unit}` : ""}`,
            at: h.observed_at,
            outcome: "done",
          });
        }
      }
      if (riskRes.status === "fulfilled") {
        for (const r of riskRes.value.slice(0, 6)) {
          items.push({
            id: `act_ra_${r.id}`,
            kind: "risk_assessment",
            label: "Calculated preventive indicator",
            detail: r.status === "complete" && r.level ? `${r.level} (${r.rule_model_version})` : r.status,
            at: r.calculated_at,
            outcome: r.status === "complete" ? "done" : "limited",
          });
        }
      }
      if (consentsRes.status === "fulfilled") {
        for (const c of consentsRes.value.slice(0, 4)) {
          const ts = c.withdrawn_at ?? c.granted_at;
          if (ts) {
            items.push({
              id: `act_cn_${c.id}`,
              kind: "notification",
              label: c.status === "granted" ? `Granted ${c.purpose_code}` : `Withdrew ${c.purpose_code}`,
              detail: `Version ${c.version}`,
              at: ts,
              outcome: "done",
            });
          }
        }
      }
      if (notifRes.status === "fulfilled") {
        for (const n of notifRes.value.slice(0, 4)) {
          items.push({
            id: `act_nt_${n.id}`,
            kind: "notification",
            label: n.title,
            detail: n.body,
            at: n.created_at,
            outcome: n.read_at ? "done" : "pending",
          });
        }
      }
      return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 12);
    },

    async updateProfile(i) {
      await request("/me/profile", { method: "PATCH", body: JSON.stringify(i) });
      return this.getMe();
    },

    async getNotificationPreferences() {
      return request("/me/notification-preferences");
    },

    async updateNotificationPreferences(i) {
      return request("/me/notification-preferences", { method: "PATCH", body: JSON.stringify(i) });
    },

    async setFeature(flag, enabled) {
      const live = await request<Partial<FeatureFlags>>(`/admin/features/${encodeURIComponent(flag)}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      return {
        checkins: Boolean(live?.checkins),
        assistant: Boolean(live?.assistant),
        provider_portal: Boolean(live?.provider_portal),
        consultations: Boolean(live?.consultations),
        later_previews: Boolean(live?.later_previews),
      };
    },

    async listCheckIns() {
      const rows = asArray<Record<string, unknown>>(await request("/me/check-ins"));
      return rows.map(mapWellbeingCheckIn);
    },

    async createCheckIn(i) {
      const raw = await request<Record<string, unknown>>("/me/check-ins", {
        method: "POST",
        idempotencyScope: "checkin.create",
        body: JSON.stringify({ questionnaire_version: "wellbeing-v1", ...i }),
      });
      return mapWellbeingCheckIn(raw);
    },

    async listConversations() {
      const rows = asArray<Record<string, unknown>>(await request("/assistant/conversations"));
      return rows.map(mapAssistantConversation);
    },

    async createConversation() {
      const raw = await request<Record<string, unknown>>("/assistant/conversations", {
        method: "POST",
        idempotencyScope: "assistant.conversation.create",
        body: "{}",
      });
      return mapAssistantConversation(raw);
    },

    async sendAssistantMessage(id, text) {
      const raw = await request<Record<string, unknown>>(`/assistant/conversations/${id}/messages`, {
        method: "POST",
        idempotencyScope: "assistant.message.send",
        body: JSON.stringify({ message: text }),
      });
      return mapAssistantTurn(raw);
    },

    async listConsultations() {
      const [rows, provRows] = await Promise.all([
        request("/consultations"),
        request("/providers").catch(() => []),
      ]);
      const provLookup = new Map(
        asArray<Record<string, unknown>>(provRows).map((p) => [
          String(p.user_account_id ?? p.id),
          { name: String(p.display_name ?? "Assigned provider"), org: String(p.organization_name ?? "Approved org") },
        ]),
      );
      return asArray<Record<string, unknown>>(rows).map((c) => mapConsultation(c, provLookup));
    },

    async requestConsultation(i) {
      const payload: Record<string, unknown> = { purpose: i.purpose };
      if (i.provider_user_id) payload.provider_user_id = i.provider_user_id;
      if (i.organization_id) payload.organization_id = i.organization_id;
      if (i.requested_for_at) payload.requested_for_at = new Date(i.requested_for_at).toISOString();

      const raw = await request<Record<string, unknown>>("/consultations", {
        method: "POST",
        idempotencyScope: "consultation.create",
        body: JSON.stringify(payload),
      });
      return mapConsultation(raw);
    },

    async cancelConsultation(id) {
      const raw = await request<Record<string, unknown>>(`/consultations/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      });
      return mapConsultation(raw);
    },

    async listAssignedCitizens() {
      const rows = asArray<Record<string, unknown>>(await request("/provider/patients"));
      return rows.map(mapAssignedCitizen);
    },

    async getCitizenOverview(id) {
      const overview = await request<Record<string, unknown>>(`/provider/patients/${id}/overview`);
      const orgName =
        typeof overview.organization_name === "string" && overview.organization_name.length > 0
          ? overview.organization_name
          : "Assigned organization";
      const scopes = mapAssignedCitizen({
        ...overview,
        organization_name: orgName,
      }).allowed_scopes;
      const scopeSet = new Set(scopes);

      const [hiRes, raRes, fuRes] = await Promise.allSettled([
        scopeSet.has("health_inputs") ? request(`/provider/patients/${id}/health-inputs`) : Promise.resolve([]),
        scopeSet.has("risk_assessments") ? request(`/provider/patients/${id}/risk-assessments`) : Promise.resolve([]),
        scopeSet.has("follow_ups") ? request(`/provider/patients/${id}/follow-ups`) : Promise.resolve([]),
      ]);

      const profile = (overview.profile ?? {}) as Record<string, unknown>;
      const latestRa = overview.latest_risk_assessment as Record<string, unknown> | null;
      const citizen: AssignedCitizen = {
        assignment_id: String(overview.assignment_id),
        citizen_user_id: String(overview.citizen_user_id),
        display_name: String(profile.display_name || "Assigned citizen"),
        administrative_area: areaLabelForCode(
          typeof profile.administrative_area_code === "string" ? profile.administrative_area_code : null,
        ),
        organization_name: orgName,
        allowed_scopes: scopes,
        starts_at: new Date().toISOString(),
        ends_at: null,
        latest_level: (latestRa?.level as RiskAssessment["level"] | null | undefined) ?? null,
        latest_status: (latestRa?.status as RiskAssessment["status"] | null | undefined) ?? null,
      };

      return {
        citizen,
        birth_year: typeof profile.birth_year === "number" ? profile.birth_year : null,
        health_inputs:
          hiRes.status === "fulfilled"
            ? asArray<Record<string, unknown>>(hiRes.value).map((h) => ({
                ...mapHealthInput(h),
                provenance_note: String(h.provenance_note ?? "Self-reported by the citizen"),
              }))
            : [],
        risk_assessments:
          raRes.status === "fulfilled"
            ? asArray<Record<string, unknown>>(raRes.value).map(mapRiskAssessment)
            : [],
        follow_ups:
          fuRes.status === "fulfilled"
            ? asArray<Record<string, unknown>>(fuRes.value).map(mapProviderFollowUp)
            : [],
        provider_observations: asArray<ProviderPatientObservation>(overview.provider_observations),
      };
    },

    async createFollowUp(id, i) {
      const payload: Record<string, unknown> = {
        action_type: i.action_type,
        structured_notes: { note: i.note },
      };
      if (i.referenced_assessment_id) payload.referenced_assessment_id = i.referenced_assessment_id;
      if (i.recommended_follow_up_at) payload.recommended_follow_up_at = new Date(i.recommended_follow_up_at).toISOString();

      const raw = await request<Record<string, unknown>>(`/provider/patients/${id}/follow-ups`, {
        method: "POST",
        idempotencyScope: "provider.followup",
        body: JSON.stringify(payload),
      });
      return mapProviderFollowUp(raw);
    },

    createProviderObservation: (id, i) =>
      request(`/provider/patients/${id}/observations`, { method: "POST", body: JSON.stringify(i) }),
    listFacilityAreaObservations: async () =>
      asArray<FacilityAreaObservation>(await request("/facility/area-observations")),
    submitFacilityAreaObservation: (i) =>
      request("/facility/area-observations", { method: "POST", body: JSON.stringify(i) }),
    uploadFacilityAreaCsvBatch: (i) =>
      request("/facility/area-observations/batch", { method: "POST", body: JSON.stringify(i) }),
    listOrganizationProviders: () => request("/facility/providers"),
    registerOrganizationProvider: (i) =>
      request("/facility/providers", { method: "POST", body: JSON.stringify(i) }),
    toggleOrganizationProviderStatus: (id) => request(`/facility/providers/${id}`, { method: "PATCH" }),
    listFacilityStaffActivity: () => request("/facility/activity"),
    listCitizenProviderConfirmations: () => request("/me/provider-confirmations"),
    respondCitizenProviderConfirmation: (id, decision) =>
      request(`/me/provider-confirmations/${id}`, { method: "POST", body: JSON.stringify({ decision }) }),
    getFacilityCheckInCode: () => request("/facility/checkin-code"),
    lookupClinicByCode: (code) => request(`/clinics/by-code/${encodeURIComponent(code)}`),
    connectCitizenToClinicProvider: (i) => request("/me/clinic-connect", { method: "POST", body: JSON.stringify(i) }),
    listAreaAdvisories: () => request("/regional/advisories"),
    checkAreaEntryAdvisory: (areaCode) =>
      request("/me/area-check", { method: "POST", body: JSON.stringify({ area_code: areaCode }) }),
    listDeviceSources: notYet("Device connections"),
    async listRegionalIndicators() {
      const rows = asArray<Record<string, unknown>>(await request("/regional/advisories"));
      return mapRegionalIndicatorsFromAdvisories(rows);
    },

    async listDataExports() {
      const rows = asArray<Record<string, unknown>>(await request("/me/data-exports"));
      return rows.map(mapDataExportDetail);
    },

    async getDataExport(id) {
      const raw = await request<Record<string, unknown>>(`/me/data-exports/${id}`);
      return mapDataExportDetail(raw);
    },

    async requestDataExport() {
      const raw = await request<Record<string, unknown>>("/me/data-exports", {
        method: "POST",
        idempotencyScope: "me.data_export",
        body: "{}",
      });
      return mapDataExportDetail(raw);
    },

    requestAccountDeletion: () =>
      request("/me/deletion-requests", {
        method: "POST",
        idempotencyScope: "me.account_deletion",
        body: JSON.stringify({ confirm: true }),
      }),

    async cancelAccountDeletion(id) {
      await request(`/me/deletion-requests/${id}/cancel`, { method: "POST", body: "{}" });
    },

    async adminListAccounts() {
      const rows = asArray<Record<string, unknown>>(await request("/admin/accounts"));
      return rows.map(mapAdminAccount);
    },

    async adminUpdateAccountStatus(id, status) {
      const raw = await request<Record<string, unknown>>(`/admin/accounts/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ account_status: status }),
      });
      return mapAdminAccount(raw);
    },

    async adminAssignRole(id, roleCode) {
      const raw = await request<Record<string, unknown>>(`/admin/accounts/${id}/roles`, {
        method: "POST",
        body: JSON.stringify({ role_code: roleCode }),
      });
      return mapAdminAccount(raw);
    },

    async adminRevokeRole(id, roleCode) {
      const raw = await request<Record<string, unknown>>(`/admin/accounts/${id}/roles/${roleCode}`, {
        method: "DELETE",
      });
      return mapAdminAccount(raw);
    },

    async adminListOrganizations() {
      const rows = asArray<Record<string, unknown>>(await request("/admin/organizations"));
      return rows.map(mapAdminOrganization);
    },

    async adminCreateOrganization(i) {
      const raw = await request<Record<string, unknown>>("/admin/organizations", {
        method: "POST",
        body: JSON.stringify({
          name: i.name,
          organization_type: i.type,
          administrative_area_code: i.administrative_area,
        }),
      });
      const org = mapAdminOrganization(raw);
      return {
        organization: org,
        official_email: i.official_email ?? "issued-via-idp@albo.invalid",
        temporary_password: "Managed via Identity Provider",
        invite_code: typeof raw.checkin_code === "string" ? raw.checkin_code : `ORG-${org.id.slice(0, 8).toUpperCase()}`,
        expires_at: new Date(Date.now() + 72 * 3_600_000).toISOString(),
      };
    },

    async adminToggleOrganizationStatus(orgId) {
      const rows = asArray<Record<string, unknown>>(await request("/admin/organizations"));
      const current = rows.find((r) => String(r.id) === orgId);
      const next = current?.status === "inactive" ? "active" : "inactive";
      const raw = await request<Record<string, unknown>>(`/admin/organizations/${orgId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      return mapAdminOrganization(raw);
    },

    async adminListAssignments() {
      const rows = asArray<Record<string, unknown>>(await request("/admin/provider-assignments"));
      return rows.map(mapAdminProviderAssignment);
    },

    async adminCreateAssignment(i) {
      const [accounts, orgs] = await Promise.all([
        asArray<Record<string, unknown>>(await request("/admin/accounts")),
        asArray<Record<string, unknown>>(await request("/admin/organizations")),
      ]);
      const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
      const provider = accounts.find(
        (a) => norm(a.display_name) === norm(i.provider_name) || norm(a.handle) === norm(i.provider_name),
      );
      const citizen = accounts.find(
        (a) => norm(a.handle) === norm(i.citizen_handle) || norm(a.display_name) === norm(i.citizen_handle),
      );
      const org = orgs.find((o) => norm(o.name) === norm(i.organization_name));
      if (!provider || !citizen || !org) {
        throw new ApiRequestError(
          "VALIDATION_FAILED",
          "Provider, citizen, or organization could not be resolved to an existing record.",
          422,
        );
      }
      const scopeMap: Record<string, string> = {
        health_inputs: "view_health_inputs",
        risk_assessments: "view_risk_assessments",
        follow_ups: "record_follow_up",
      };
      const raw = await request<Record<string, unknown>>("/admin/provider-assignments", {
        method: "POST",
        idempotencyScope: "admin.provider_assignment",
        body: JSON.stringify({
          provider_user_id: String(provider.id),
          citizen_user_id: String(citizen.id),
          organization_id: String(org.id),
          allowed_scopes: Array.from(
            new Set(["view_summary", ...i.allowed_scopes.map((s) => scopeMap[s] ?? s)]),
          ),
        }),
      });
      return mapAdminProviderAssignment(raw);
    },

    async adminEndAssignment(id) {
      const raw = await request<Record<string, unknown>>(`/admin/provider-assignments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "ended" }),
      });
      return mapAdminProviderAssignment(raw);
    },

    async adminListRuleVersions() {
      const rows = asArray<Record<string, unknown>>(await request("/admin/rule-versions"));
      return rows.map(mapAdminRuleVersion);
    },

    async adminUpdateRuleVersionStatus(ruleId, status) {
      const raw = await request<Record<string, unknown>>(`/admin/rule-versions/${ruleId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      return mapAdminRuleVersion(raw);
    },

    async adminListAuditEvents() {
      const rows = asArray<Record<string, unknown>>(await request("/admin/audit-events"));
      return rows.map(mapAdminAuditEvent);
    },

    async adminTriggerEnvironmentIngest(areaCode = "RW-01-GASABO") {
      const res = await request<{ persisted_count?: number; area_code?: string; fetched_at?: string }>(
        "/admin/environment/ingest",
        {
          method: "POST",
          idempotencyScope: "environment.ingest",
          body: JSON.stringify({ area_code: areaCode }),
        },
      );
      return {
        ingested: res?.persisted_count ?? 1,
        area_count: 1,
        triggered_at: res?.fetched_at ?? new Date().toISOString(),
      };
    },

    async adminListGovernanceSignoffs() {
      return request<GovernanceOverview>("/admin/governance-signoffs");
    },

    async adminUpdateGovernanceSignoff(code, input) {
      return request<GovernanceSignoff>(`/admin/governance-signoffs/${encodeURIComponent(code)}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
    },
  };
}

export const api: AlboApi =
  process.env.NEXT_PUBLIC_API_MODE === "live"
    ? createLiveApi(process.env.NEXT_PUBLIC_API_BASE_URL ?? "")
    : createMockApi();
