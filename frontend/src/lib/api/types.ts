/**
 * Client-side view types for the Albo public API (`/api/v1`).
 *
 * PROVISIONAL: These follow docs/02-architecture-and-engineering/API_DOCUMENTATION.md
 * (snake_case, `{ data, meta }` envelope). They must be reconciled against the
 * real backend responses during integration — the backend is still evolving and
 * is intentionally not modified by the frontend track.
 */

export type RiskLevel = "low" | "moderate" | "high";
export type RiskStatus = "complete" | "limited" | "failed";
export type InputSource = "self_reported" | "imported" | "generated";
export type InputStatus = "active" | "superseded";

export interface Me {
  id: string;
  display_name: string;
  handle: string;
  roles: string[];
}

/**
 * Runtime feature gates (ADR-017). Gated modules default to off in production
 * and are testable on synthetic fixtures in development (`ADR-019`).
 */
export interface FeatureFlags {
  checkins: boolean;
  assistant: boolean;
  provider_portal: boolean;
  /** Citizen consultation requests (gated with the provider portal, OPEN-009). */
  consultations: boolean;
  /** "Later" phase previews: device connections, regional health map (FR-010, Phase 2). */
  later_previews: boolean;
}

export interface HealthInput {
  id: string;
  field_code: string;
  category: string;
  value: number | string;
  unit: string | null;
  source: InputSource;
  status: InputStatus;
  observed_at: string;
  created_at: string;
  supersedes_input_id: string | null;
}

export interface ContributingFactor {
  code: string;
  label: string;
  direction: "raises" | "lowers" | "neutral";
}

export interface RiskAssessment {
  id: string;
  use_case: string;
  status: RiskStatus;
  /** Always `null` when status is `limited` or `failed` (ADR-003, ADR-014). */
  level: RiskLevel | null;
  calculated_at: string;
  rule_model_version: string;
  contributing_factors: ContributingFactor[];
  limitations: string[];
  recommended_next_steps: string[];
  missing_inputs?: string[];
}

export interface Facility {
  id: string;
  name: string;
  type: string;
  services: string[];
  address: string;
  contact: string | null;
  location: { lat: number; lng: number };
  source: string;
  last_verified_at: string;
}

export type ReferralStatus = "requested" | "acknowledged" | "completed" | "cancelled";

export interface Referral {
  id: string;
  facility_id: string;
  facility_name: string;
  reason_category: string;
  status: ReferralStatus;
  requested_at: string;
  preferred_date: string | null;
}

export interface NotificationItem {
  id: string;
  category: "safety" | "reminder" | "report" | "system";
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface TrendPoint {
  date: string;
  value: number | null;
}

export interface TrendSeries {
  field_code: string;
  unit: string | null;
  points: TrendPoint[];
}

export interface EnvironmentObservation {
  id: string;
  metric: string;
  label: string;
  value: number;
  unit: string;
  area_label: string;
  source: string;
  observed_at: string;
}

export type ReportStatus = "queued" | "generating" | "ready" | "failed" | "expired";
export type ReportFormat = "pdf" | "html" | "json";

export interface ReportAccessGrant {
  id: string;
  grantee_name: string;
  grantee_role: "provider" | "community_health_worker";
  granted_at: string;
  expires_at: string;
}

export interface Report {
  id: string;
  status: ReportStatus;
  format?: ReportFormat;
  period_start: string;
  period_end: string;
  requested_at: string;
  completed_at: string | null;
  shared_with?: ReportAccessGrant[];
}

export interface ConsentPurpose {
  code: string;
  version: string;
  title: string;
  description: string;
  data_involved: string;
  required: boolean;
}

export interface ConsentRecord {
  id: string;
  purpose_code: string;
  version: string;
  status: "granted" | "withdrawn";
  granted_at: string;
  withdrawn_at: string | null;
}

export interface ActivityEvent {
  id: string;
  kind: "health_input" | "risk_assessment" | "check_in" | "notification" | "referral";
  label: string;
  detail: string;
  at: string;
  outcome?: "done" | "pending" | "limited";
}

export interface ApiError {
  code: string;
  message: string;
  request_id?: string;
}

/** Mirrors backend `ALLOWED_NOTIFICATION_CATEGORIES` (notifications-reports DTO). */
export type NotificationCategoryCode =
  | "preventive_checkin_reminder"
  | "risk_indicator_update"
  | "report_ready"
  | "referral_status_update"
  | "consultation_status_update";

/** `GET/PATCH /api/v1/me/notification-preferences` (FR-015). Quiet hours are "HH:MM". */
export interface NotificationPreferences {
  in_app_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  push_enabled: boolean;
  enabled_categories: NotificationCategoryCode[];
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  updated_at: string;
}

/** `PATCH /api/v1/me/profile` permitted fields (FR-005). */
export interface ProfileUpdate {
  display_name?: string;
  preferred_language?: string;
}

/** `POST/GET /api/v1/me/data-exports` (FR-006, DP-007). */
export interface DataExport {
  id: string;
  status: "requested" | "ready" | "expired" | "failed";
  requested_at: string;
  completed_at: string | null;
  expires_at: string | null;
}

/** `POST /api/v1/me/account-deletion-requests` (FR-006). Backend grace period: 30 days. */
export interface AccountDeletionRequest {
  id: string;
  status: "requested" | "grace_period" | "completed" | "cancelled";
  requested_at: string;
  grace_period_ends_at: string;
}

/* ------------------------------ Wellbeing check-ins ------------------------ */

/** `wellbeing-v1` questionnaire responses; each score is 0–4 (backend CheckInResponsesDto). */
export interface CheckInResponses {
  stress_frequency_score: number;
  exhaustion_score: number;
  sleep_quality_score: number;
  self_harm_signal?: 0 | 1;
}

export interface EmergencyContact {
  code: string;
  label: string;
  contact_reference: string;
  synthetic_verify_before_production: boolean;
}

/** Deterministic, human-authored escalation card (FR-024). */
export interface CrisisEscalationCard {
  category: "mental_health_crisis" | "acute_medical_emergency";
  headline: string;
  message: string;
  governance_notice: string;
  emergency_contacts: EmergencyContact[];
  verified_facilities: Facility[];
}

export interface WellbeingCheckIn {
  id: string;
  questionnaire_version: "wellbeing-v1";
  responses: CheckInResponses;
  completed_at: string;
  safety_status: "routine" | "elevated" | "escalated";
  escalation_required: boolean;
  non_diagnostic_disclaimer: string;
  crisis_escalation: CrisisEscalationCard | null;
}

export interface NewCheckIn {
  responses: CheckInResponses;
  free_text_reflection?: string | null;
}

/* ---------------------------------- Assistant ------------------------------ */

export type AssistantResponseType =
  | "explanation"
  | "preventive_guidance"
  | "check_in_prompt"
  | "refusal"
  | "escalation"
  | "unavailable";

export type AssistantActionCode =
  | "view_facilities"
  | "view_risk_detail"
  | "start_check_in"
  | "contact_emergency_support";

export interface AssistantTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  created_at: string;
  response_type?: AssistantResponseType;
  disclaimer?: string;
  referenced_assessment_id?: string | null;
  rule_model_version?: string | null;
  suggested_actions?: AssistantActionCode[];
  crisis_escalation?: CrisisEscalationCard | null;
}

export interface AssistantConversation {
  id: string;
  title: string;
  status: "active" | "closed";
  last_message_at: string | null;
  turns: AssistantTurn[];
}

/* ------------------------------- Consultations ----------------------------- */

export type ConsultationStatus = "requested" | "scheduled" | "completed" | "cancelled";

export interface Consultation {
  id: string;
  provider_name: string;
  organization_name: string;
  status: ConsultationStatus;
  purpose: string;
  requested_for_at: string | null;
  scheduled_at: string | null;
  workflow_notice: string;
  created_at: string;
}

/* ------------------------------- Provider portal --------------------------- */

export interface AssignedCitizen {
  assignment_id: string;
  citizen_user_id: string;
  display_name: string;
  administrative_area: string;
  organization_name: string;
  allowed_scopes: ("health_inputs" | "risk_assessments" | "follow_ups")[];
  starts_at: string;
  ends_at: string | null;
  latest_level: RiskLevel | null;
  latest_status: RiskStatus | null;
}

export interface ProviderFollowUp {
  id: string;
  action_type: "lifestyle_counselling" | "schedule_visit" | "recheck_inputs" | "refer_to_facility";
  note: string;
  referenced_assessment_id: string | null;
  recommended_follow_up_at: string | null;
  created_at: string;
  provider_name: string;
}

export type PreventiveConditionDomain =
  | "respiratory_air_quality"
  | "malaria_vector_borne"
  | "water_hygiene"
  | "lifestyle_ncd";

export interface ProviderPatientObservation {
  id: string;
  citizen_user_id: string;
  area_code: string;
  condition_domain: PreventiveConditionDomain;
  observation_summary: string;
  source: "provider_recorded" | "facility_reported";
  organization_name: string;
  recorded_by: string;
  recorded_at: string;
}

export interface NewProviderObservation {
  condition_domain: PreventiveConditionDomain;
  observation_summary: string;
  source?: "provider_recorded" | "facility_reported";
}

export interface FacilityAreaObservation {
  id: string;
  area_code: string;
  area_name: string;
  condition_domain: PreventiveConditionDomain;
  case_count: number;
  facility_name: string;
  facility_type: "clinic" | "hospital" | "pharmacy" | "health_center";
  submitted_at: string;
}

export interface NewFacilityAreaObservation {
  area_code: string;
  condition_domain: PreventiveConditionDomain;
  case_count: number;
  facility_name: string;
  facility_type: "clinic" | "hospital" | "pharmacy" | "health_center";
}

export interface AreaPreventiveAdvisory {
  area_code: string;
  area_name: string;
  suppressed: boolean;
  advisory_level: "routine" | "watch" | "elevated" | null;
  condition_domain: PreventiveConditionDomain | null;
  headline: string;
  citizen_signal_summary: string | null;
  provider_institution_count: number | null;
  environmental_driver: string | null;
  precautions: string[];
  rule_model_version: string;
  disclaimer: string;
  updated_at: string;
}

export interface AreaEntryCheckResult {
  notified: boolean;
  consent_required: boolean;
  advisory: AreaPreventiveAdvisory | null;
}

export interface OrganizationProvider {
  id: string;
  organization_id: string;
  organization_name: string;
  display_name: string;
  handle: string;
  email: string;
  role: "provider" | "community_health_worker";
  specialty: string;
  status: "active" | "inactive";
  invite_status: "pending_activation" | "active";
  last_active_at: string | null;
  registered_at: string;
}

export interface NewOrganizationProvider {
  display_name: string;
  handle: string;
  email?: string;
  role: "provider" | "community_health_worker";
  specialty: string;
}

export interface RegisteredProviderResult {
  provider: OrganizationProvider;
  onboarding_email: string;
  temporary_password: string;
  invite_code: string;
  expires_at: string;
}

export interface FacilityStaffActivityEvent {
  id: string;
  provider_name: string;
  provider_handle: string;
  action_type:
    | "provider.signed_in"
    | "provider.follow_up_recorded"
    | "provider.observation_recorded"
    | "facility.area_signal_submitted"
    | "facility.csv_batch_uploaded"
    | "facility.provider_invited"
    | "facility.provider_status_changed"
    | "provider.unassigned_access_denied"
    | "citizen.clinic_checkin";
  summary: string;
  outcome: "allowed" | "denied";
  occurred_at: string;
}

export interface CitizenProviderConfirmation {
  assignment_id: string;
  provider_name: string;
  provider_role: "provider" | "community_health_worker";
  organization_name: string;
  allowed_scopes: ("health_inputs" | "risk_assessments" | "follow_ups")[];
  confirmation_status: "pending" | "confirmed" | "declined" | "revoked";
  requested_at: string;
  responded_at: string | null;
}

export interface BatchAreaUploadResult {
  accepted_rows: number;
  updated_areas: string[];
  observations: FacilityAreaObservation[];
}

export interface ProviderCitizenOverview {
  citizen: AssignedCitizen;
  birth_year: number | null;
  health_inputs: (HealthInput & { provenance_note: string })[];
  risk_assessments: RiskAssessment[];
  follow_ups: ProviderFollowUp[];
  provider_observations?: ProviderPatientObservation[];
}

export interface NewFollowUp {
  action_type: ProviderFollowUp["action_type"];
  note: string;
  referenced_assessment_id: string | null;
  recommended_follow_up_at: string | null;
}

/* ---------------------------- Later-phase previews ------------------------- */

export interface DeviceSource {
  code: "apple_health" | "google_fit" | "fitbit";
  name: string;
  data_types: string[];
  status: "not_available" | "planned";
}

export interface RegionalIndicator {
  area_code: string;
  area_name: string;
  /** Aggregated, de-identified share of elevated indicators (synthetic). */
  elevated_share: number | null;
  population_band: string;
  location: { lat: number; lng: number };
  suppressed: boolean;
}

/* ------------------------- Public provider directory ----------------------- */

export interface PublicProvider {
  id: string;
  display_name: string;
  role: "provider" | "community_health_worker";
  specialty: string;
  organization_name: string;
  administrative_area: string;
  languages: string[];
  verified_source: string;
  accepting_referrals: boolean;
}

/* --------------------------- Platform admin (FR-035) ----------------------- */

export type AccountStatus = "active" | "suspended" | "pending_deletion";
export type AppRole = "citizen" | "provider" | "facility_user" | "community_health_worker" | "platform_admin";

export interface AdminAccount {
  id: string;
  handle: string;
  display_name: string;
  status: AccountStatus;
  roles: AppRole[];
  created_at: string;
}

export interface AdminOrganization {
  id: string;
  name: string;
  type: "health_center" | "hospital" | "clinic" | "public_health_program";
  administrative_area: string;
  member_count: number;
  status: "active" | "inactive";
}

export interface CreatedOrganizationResult {
  organization: AdminOrganization;
  official_email: string;
  temporary_password: string;
  invite_code: string;
  expires_at: string;
}

export interface AdminProviderAssignment {
  id: string;
  provider_name: string;
  citizen_handle: string;
  organization_name: string;
  status: "active" | "ended";
  allowed_scopes: ("health_inputs" | "risk_assessments" | "follow_ups")[];
  starts_at: string;
  ends_at: string | null;
}

export interface AdminRuleVersion {
  id: string;
  use_case_code: string;
  rule_model_version: string;
  status: "active" | "draft" | "retired";
  approved_at: string | null;
}

export interface AdminAuditEvent {
  id: string;
  event_type: string;
  actor_role: AppRole;
  target_type: string;
  outcome: "allowed" | "denied";
  request_id: string;
  occurred_at: string;
}

/* --------------- Clinic QR check-in & citizen connect (ADR-024) ----------- */

export interface ClinicCheckInProfile {
  clinic_code: string;
  organization_id: string;
  organization_name: string;
  organization_type: AdminOrganization["type"];
  administrative_area: string;
  qr_payload: string;
  providers: OrganizationProvider[];
}

export interface CitizenClinicConnectInput {
  clinic_code: string;
  provider_id: string;
  allowed_scopes: ("health_inputs" | "risk_assessments" | "follow_ups")[];
}
