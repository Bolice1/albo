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
  DeviceSource,
  FacilityAreaObservation,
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
} from "./types";

export interface NewHealthInput {
  field_code: string;
  value: number | string;
  unit: string | null;
  observed_at: string;
}

export interface NewReferral {
  facility_id: string;
  reason_category: string;
  preferred_date: string | null;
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
  listFacilities(query?: { q?: string; service?: string }): Promise<Facility[]>;
  listProviders(query?: { q?: string }): Promise<PublicProvider[]>;
  listReferrals(): Promise<Referral[]>;
  createReferral(input: NewReferral): Promise<Referral>;
  listNotifications(): Promise<NotificationItem[]>;
  markNotificationRead(id: string): Promise<void>;
  getTrends(): Promise<TrendSeries[]>;
  getEnvironment(): Promise<EnvironmentObservation[]>;
  listReports(): Promise<Report[]>;
  requestReport(period: { start: string; end: string; format?: ReportFormat }): Promise<Report>;
  grantReportAccess(reportId: string, input: { grantee_name: string; grantee_role: "provider" | "community_health_worker" }): Promise<ReportAccessGrant>;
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
  requestConsultation(input: { purpose: string; requested_for_at: string | null }): Promise<Consultation>;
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
  adminTriggerEnvironmentIngest(): Promise<{ ingested: number; area_count: number; triggered_at: string }>;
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
            (!query?.service || f.services.includes(query.service)),
        ),
      );
    },
    async listReferrals() { await wait(); return clone(db.referrals); },
    async createReferral(input) {
      await wait();
      const facility = db.facilities.find((f) => f.id === input.facility_id);
      if (!facility) throw notFound();
      const row: Referral = {
        id: nextId("ref"),
        facility_name: facility.name,
        status: "requested",
        requested_at: new Date().toISOString(),
        ...input,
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
        granted_at: new Date(now).toISOString(),
        expires_at: new Date(now + 7 * 86_400_000).toISOString(),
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
      const row: Consultation = {
        id: nextId("cns_req"),
        provider_name: "Assigned provider (pending)",
        organization_name: "Demo Hills Health Centre",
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

function createLiveApi(baseUrl: string): AlboApi {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${baseUrl}/api/v1${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
      credentials: "include",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const err = body?.error;
      throw new ApiRequestError(err?.code ?? "INTERNAL_ERROR", err?.message ?? "Something went wrong.", res.status, err?.request_id);
    }
    return body?.data as T;
  }
  const notYet = (name: string) => () =>
    Promise.reject(new ApiRequestError("NOT_INTEGRATED", `${name} is not integrated yet.`, 501));

  // Routes below follow API_DOCUMENTATION.md; reconcile during integration (plan §6).
  return {
    getMe: () => request("/me"),
    getFeatures: notYet("Feature flags"),
    listHealthInputs: (o) => request(`/me/health-inputs${o?.includeHistory ? "?include_history=true" : ""}`),
    createHealthInput: (i) => request("/me/health-inputs", { method: "POST", body: JSON.stringify(i) }),
    correctHealthInput: (id, i) => request(`/me/health-inputs/${id}`, { method: "PATCH", body: JSON.stringify(i) }),
    listRiskAssessments: () => request("/me/risk-assessments"),
    getRiskAssessment: (id) => request(`/me/risk-assessments/${id}`),
    requestRiskAssessment: () =>
      request("/me/risk-assessments", { method: "POST", body: JSON.stringify({ use_case: "lifestyle_ncd_preventive" }) }),
    listFacilities: (q) => request(`/facilities?${new URLSearchParams(q as Record<string, string>)}`),
    listProviders: (q) => request(`/providers?${new URLSearchParams(q as Record<string, string>)}`),
    listReferrals: () => request("/referrals"),
    createReferral: (i) => request("/referrals", { method: "POST", body: JSON.stringify(i) }),
    listNotifications: () => request("/me/notifications"),
    markNotificationRead: (id) => request(`/me/notifications/${id}/read`, { method: "POST" }),
    getTrends: () => request("/me/trends"),
    getEnvironment: () => request("/environment/observations"),
    listReports: () => request("/me/reports"),
    requestReport: (p) => request("/me/reports", { method: "POST", body: JSON.stringify(p) }),
    grantReportAccess: (id, input) => request(`/me/reports/${id}/access`, { method: "POST", body: JSON.stringify(input) }),
    revokeReportAccess: (id, accessId) => request(`/me/reports/${id}/access/${accessId}`, { method: "DELETE" }),
    listConsentPurposes: () => request("/me/consent-purposes"),
    listConsents: () => request("/me/consents"),
    grantConsent: (code, version) => request("/me/consents", { method: "POST", body: JSON.stringify({ code, version }) }),
    withdrawConsent: (id) => request(`/me/consents/${id}/withdraw`, { method: "POST" }),
    listActivity: notYet("Activity feed"),
    updateProfile: (i) => request("/me/profile", { method: "PATCH", body: JSON.stringify(i) }),
    getNotificationPreferences: () => request("/me/notification-preferences"),
    markAllNotificationsRead: notYet("Mark all notifications read"),
    setFeature: notYet("Feature toggles"),
    listCheckIns: () => request("/me/check-ins"),
    createCheckIn: (i) =>
      request("/me/check-ins", { method: "POST", body: JSON.stringify({ questionnaire_version: "wellbeing-v1", ...i }) }),
    listConversations: () => request("/assistant/conversations"),
    createConversation: () => request("/assistant/conversations", { method: "POST", body: "{}" }),
    sendAssistantMessage: (id, text) =>
      request(`/assistant/conversations/${id}/messages`, { method: "POST", body: JSON.stringify({ message: text }) }),
    listConsultations: () => request("/consultations"),
    requestConsultation: (i) => request("/consultations", { method: "POST", body: JSON.stringify(i) }),
    cancelConsultation: (id) => request(`/consultations/${id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) }),
    listAssignedCitizens: () => request("/provider/assigned-citizens"),
    getCitizenOverview: (id) => request(`/provider/citizens/${id}/overview`),
    createFollowUp: (id, i) => request(`/provider/citizens/${id}/follow-ups`, { method: "POST", body: JSON.stringify(i) }),
    createProviderObservation: (id, i) =>
      request(`/provider/patients/${id}/observations`, { method: "POST", body: JSON.stringify(i) }),
    listFacilityAreaObservations: notYet("Facility area observations"),
    submitFacilityAreaObservation: (i) =>
      request("/facility/area-observations", { method: "POST", body: JSON.stringify(i) }),
    uploadFacilityAreaCsvBatch: (i) =>
      request("/facility/area-observations/batch", { method: "POST", body: JSON.stringify(i) }),
    listOrganizationProviders: () => request("/facility/providers"),
    registerOrganizationProvider: (i) =>
      request("/facility/providers", { method: "POST", body: JSON.stringify(i) }),
    toggleOrganizationProviderStatus: (id) =>
      request(`/facility/providers/${id}`, { method: "PATCH" }),
    listFacilityStaffActivity: () => request("/facility/activity"),
    listCitizenProviderConfirmations: () => request("/me/provider-confirmations"),
    respondCitizenProviderConfirmation: (id, decision) =>
      request(`/me/provider-confirmations/${id}`, { method: "POST", body: JSON.stringify({ decision }) }),
    getFacilityCheckInCode: () => request("/facility/checkin-code"),
    lookupClinicByCode: (code) => request(`/clinics/by-code/${encodeURIComponent(code)}`),
    connectCitizenToClinicProvider: (i) =>
      request("/me/clinic-connect", { method: "POST", body: JSON.stringify(i) }),
    listAreaAdvisories: () => request("/regional/advisories"),
    checkAreaEntryAdvisory: (areaCode) =>
      request("/me/area-check", { method: "POST", body: JSON.stringify({ area_code: areaCode }) }),
    listDeviceSources: notYet("Device connections"),
    listRegionalIndicators: notYet("Regional health map"),
    listDataExports: () => request("/me/data-exports"),
    requestDataExport: () => request("/me/data-exports", { method: "POST" }),
    requestAccountDeletion: () =>
      request("/me/deletion-requests", { method: "POST", body: JSON.stringify({ confirm: true }) }),
    cancelAccountDeletion: (id) =>
      request(`/me/deletion-requests/${id}/cancel`, { method: "POST" }),
    updateNotificationPreferences: (i) =>
      request("/me/notification-preferences", { method: "PATCH", body: JSON.stringify(i) }),
    adminListAccounts: () => request("/admin/accounts"),
    adminUpdateAccountStatus: (id, status) =>
      request(`/admin/accounts/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    adminAssignRole: (id, roleCode) =>
      request(`/admin/accounts/${id}/roles`, { method: "POST", body: JSON.stringify({ role_code: roleCode }) }),
    adminRevokeRole: (id, roleCode) =>
      request(`/admin/accounts/${id}/roles/${roleCode}`, { method: "DELETE" }),
    adminListOrganizations: () => request("/admin/organizations"),
    adminCreateOrganization: (i) =>
      request("/admin/organizations", { method: "POST", body: JSON.stringify(i) }),
    adminToggleOrganizationStatus: (id) =>
      request(`/admin/organizations/${id}/status`, { method: "PATCH" }),
    adminListAssignments: notYet("Admin assignments listing"),
    adminCreateAssignment: (i) =>
      request("/admin/provider-assignments", { method: "POST", body: JSON.stringify(i) }),
    adminEndAssignment: (id) =>
      request(`/admin/provider-assignments/${id}`, { method: "PATCH", body: JSON.stringify({ status: "ended" }) }),
    adminListRuleVersions: () => request("/admin/rule-versions"),
    adminUpdateRuleVersionStatus: (id, status) =>
      request(`/admin/rule-versions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    adminListAuditEvents: () => request("/admin/audit-events"),
    adminTriggerEnvironmentIngest: () =>
      request("/admin/environment/ingest", { method: "POST" }),
  };
}

export const api: AlboApi =
  process.env.NEXT_PUBLIC_API_MODE === "live"
    ? createLiveApi(process.env.NEXT_PUBLIC_API_BASE_URL ?? "")
    : createMockApi();
