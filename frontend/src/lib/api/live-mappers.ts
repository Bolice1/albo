/**
 * Pure contract normalizers between NestJS `/api/v1/*` backend responses
 * and Albo frontend presentation types (`ADR-010`, `ADR-014`, `ADR-015`, `ADR-018`).
 *
 * Per `ADR-010`, backend and AI services emit structured localization keys
 * (`explanation_key`, `action_code`, `title_key`, `body_key`) rather than raw
 * clinical prose. This module resolves those keys to plain-language English
 * copy while upholding all non-diagnostic & `level: null` safety invariants.
 */
import { APPROVED_RWANDA_AREAS } from "./types";
import type {
  AdminAccount,
  AdminAuditEvent,
  AdminOrganization,
  AdminProviderAssignment,
  AdminRuleVersion,
  AppRole,
  AssignedCitizen,
  AssistantActionCode,
  AssistantConversation,
  AssistantResponseType,
  AssistantTurn,
  CheckInResponses,
  ConsentPurpose,
  ConsentRecord,
  Consultation,
  ContributingFactor,
  CrisisEscalationCard,
  DataExportDetail,
  EnvironmentObservation,
  Facility,
  FacilityDetail,
  FacilityDirections,
  HealthInput,
  InputSource,
  InputStatus,
  Me,
  NotificationItem,
  ProviderFollowUp,
  ProviderPortalScope,
  PublicProvider,
  Referral,
  ReportCategoryCode,
  ReportDetail,
  ReportFormat,
  RiskAssessment,
  RiskLevel,
  RiskStatus,
  RoleCode,
  TrendSeries,
  WellbeingCheckIn,
} from "./types";

/* ---------------------------- Localization tables -------------------------- */

const FACTOR_EXPLANATIONS: Record<string, string> = {
  "factor.activity.inactive": "No weekly moderate physical activity reported",
  "factor.activity.below_150_min": "Weekly physical activity below 150 minutes",
  "factor.activity.meets_150_min": "Meets the 150-minute weekly activity guideline",
  "factor.tobacco.current_use": "Current tobacco use reported",
  "factor.tobacco.former_use": "Former tobacco use reported",
  "factor.tobacco.never_used": "No tobacco use reported",
  "factor.sleep.under_6h": "Average sleep under 6 hours per night",
  "factor.sleep.adequate_7_to_9h": "Average sleep within 7–9 hours per night",
  "factor.diet.low_fruit_veg_under_2": "Fruit and vegetable intake under 2 servings per day",
  "factor.diet.adequate_fruit_veg_5_plus": "5 or more daily servings of fruit and vegetables",
};

const ACTION_COPY: Record<string, string> = {
  "action.increase_weekly_physical_activity_gradually":
    "Aim to build up gradually toward at least 150 minutes of moderate physical activity each week.",
  "action.maintain_current_preventive_habits":
    "Keep up your current healthy habits and refresh your inputs periodically.",
  "action.seek_tobacco_cessation_support":
    "Consider speaking with a health worker or cessation service about reducing or stopping tobacco use.",
  "action.improve_sleep_routine":
    "Try keeping a consistent bedtime routine aiming for 7–9 hours of rest.",
  "action.increase_daily_fruit_and_vegetables":
    "Consider adding more fruit and vegetables to daily meals.",
  "action.discuss_preventive_screening_with_facility":
    "Consider scheduling a routine preventive check-up with an approved health facility.",
  "action.update_missing_or_stale_health_inputs":
    "Update your missing or out-of-date health inputs so Albo can calculate this indicator.",
};

const NOTIFICATION_TITLES: Record<string, string> = {
  "notification.checkin_reminder.title": "Time for a quick wellbeing check-in",
  "notification.risk_update.title": "Preventive indicator updated",
  "notification.report_ready.title": "Your report is ready",
  "notification.referral_update.title": "Referral status updated",
  "notification.consultation_update.title": "Consultation status updated",
  "notification.regional.area_preventive_advisory_title": "Area preventive advisory for your district",
};

const NOTIFICATION_BODIES: Record<string, string> = {
  "notification.checkin_reminder.body": "Open Albo when convenient to reflect on your week.",
  "notification.risk_update.body": "A preventive risk indicator was updated in your account.",
  "notification.report_ready.body": "Your requested personal report is ready to view and download.",
  "notification.referral_update.body": "Open Referrals & visits to check the latest status.",
  "notification.consultation_update.body": "Open Consultations to review your request status.",
  "notification.regional.area_preventive_advisory_body":
    "Open Regional Health to review non-diagnostic preventive precautions for your area.",
};

const RWANDA_AREA_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  "RW-01-GASABO": { lat: -1.9441, lng: 30.0619 },
  "RW-01-NYARUGENGE": { lat: -1.9536, lng: 30.0606 },
  "RW-01-KICUKIRO": { lat: -1.9854, lng: 30.1035 },
  "RW-02-RWAMAGANA": { lat: -1.9487, lng: 30.4347 },
  "RW-03-MUSANZE": { lat: -1.4998, lng: 29.635 },
  "RW-04-RUBAVU": { lat: -1.6763, lng: 29.2608 },
  "RW-05-HUYE": { lat: -2.5967, lng: 29.7394 },
};

export function mapRegionalIndicatorsFromAdvisories(
  advisories: ReadonlyArray<Record<string, unknown>>,
): Array<{
  area_code: string;
  area_name: string;
  elevated_share: number | null;
  population_band: string;
  location: { lat: number; lng: number };
  suppressed: boolean;
}> {
  const byArea = new Map<string, Record<string, unknown>>();
  for (const adv of advisories) {
    const code = String(adv.area_code ?? "");
    if (!code) continue;
    const prev = byArea.get(code);
    if (!prev || (prev.suppressed && !adv.suppressed) || adv.advisory_level === "elevated") {
      byArea.set(code, adv);
    }
  }
  return APPROVED_RWANDA_AREAS.map((area) => {
    const adv = byArea.get(area.code);
    const suppressed = adv ? Boolean(adv.suppressed) : true;
    const level = adv?.advisory_level;
    const elevated_share = suppressed
      ? null
      : level === "elevated"
        ? 0.34
        : level === "watch"
          ? 0.19
          : 0.08;
    return {
      area_code: area.code,
      area_name: area.label,
      elevated_share,
      population_band: "District aggregate (k ≥ 5)",
      location: RWANDA_AREA_CENTROIDS[area.code] ?? { lat: -1.9441, lng: 30.0619 },
      suppressed,
    };
  });
}

const FACILITY_TYPE_LABELS: Record<string, string> = {
  hospital: "Hospital",
  health_center: "Health centre",
  clinic: "Clinic",
  pharmacy: "Pharmacy",
  mental_health_center: "Mental-health centre",
  community_health_post: "Community health post",
};

const ENV_METRIC_LABELS: Record<string, string> = {
  pm25: "Air quality (PM2.5)",
  air_quality_pm25: "Air quality (PM2.5)",
  temperature: "Temperature",
  rainfall: "Rainfall",
  rainfall_24h: "Rainfall (24 h)",
};

export function areaLabelForCode(code: string | null | undefined): string {
  if (!code) return "Unspecified area";
  return APPROVED_RWANDA_AREAS.find((a) => a.code === code)?.label ?? code;
}

function humanizeKey(raw: string): string {
  const tail = raw.split(".").pop() ?? raw;
  const cleaned = tail.replace(/[_-]+/g, " ").trim();
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : raw;
}

/* ------------------------------- Entity mappers ---------------------------- */

export function mapMeAndProfile(
  meRaw: Record<string, unknown>,
  profileRaw?: Record<string, unknown> | null,
): Me {
  const id = String(meRaw.id ?? profileRaw?.user_account_id ?? "");
  const rawName = typeof profileRaw?.display_name === "string" ? profileRaw.display_name.trim() : "";
  const roles = Array.isArray(meRaw.roles) ? (meRaw.roles as RoleCode[]) : ["citizen"];
  const fallbackName = roles.includes("platform_admin")
    ? "Platform Admin"
    : roles.includes("facility_user")
      ? "Clinic Official"
      : roles.includes("provider")
        ? "Healthcare Provider"
        : "Albo Member";
  const displayName = rawName || fallbackName;
  const handle =
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || `member_${id.slice(0, 6)}`;

  return {
    id,
    display_name: displayName,
    handle,
    roles,
    account_status: (meRaw.account_status as Me["account_status"]) ?? "active",
    preferred_language:
      String(profileRaw?.preferred_language ?? meRaw.preferred_language ?? "en"),
    timezone: String(profileRaw?.timezone ?? meRaw.timezone ?? "Africa/Kigali"),
    birth_year: typeof profileRaw?.birth_year === "number" ? profileRaw.birth_year : null,
    administrative_area_code:
      typeof profileRaw?.administrative_area_code === "string" ? profileRaw.administrative_area_code : null,
    onboarding_completed_at:
      typeof (profileRaw?.onboarding_completed_at ?? meRaw.onboarding_completed_at) === "string"
        ? String(profileRaw?.onboarding_completed_at ?? meRaw.onboarding_completed_at)
        : null,
  };
}

export function mapConsentPurpose(raw: Record<string, unknown>): ConsentPurpose {
  const categories = Array.isArray(raw.data_categories)
    ? raw.data_categories.map((c) => String(c).replace(/_/g, " "))
    : [];
  return {
    id: typeof raw.id === "string" ? raw.id : undefined,
    code: String(raw.code),
    version: String(raw.version ?? "v1"),
    title: String(raw.title ?? humanizeKey(String(raw.code))),
    description: String(raw.description ?? ""),
    data_categories: Array.isArray(raw.data_categories) ? raw.data_categories.map(String) : [],
    data_involved:
      typeof raw.data_involved === "string"
        ? raw.data_involved
        : categories.length > 0
          ? categories.join(", ")
          : "Permitted account records",
    required: Boolean(raw.is_required_for_onboarding ?? raw.required),
    status: (raw.status as ConsentPurpose["status"]) ?? "active",
  };
}

export function mapConsentRecord(raw: Record<string, unknown>): ConsentRecord {
  return {
    id: String(raw.id),
    purpose_code: String(raw.purpose_code),
    version: String(raw.version ?? "v1"),
    status: (raw.status as ConsentRecord["status"]) ?? "granted",
    granted_at: typeof raw.granted_at === "string" ? raw.granted_at : null,
    withdrawn_at: typeof raw.withdrawn_at === "string" ? raw.withdrawn_at : null,
  };
}

export function mapHealthInput(raw: Record<string, unknown>): HealthInput {
  const resolvedValue =
    raw.value !== null && raw.value !== undefined
      ? (raw.value as number | string)
      : typeof raw.numeric_value === "number"
        ? raw.numeric_value
        : String(raw.text_value ?? "");

  return {
    id: String(raw.id),
    field_code: String(raw.field_code),
    category: String(raw.category ?? "lifestyle"),
    value: resolvedValue,
    unit: typeof raw.unit === "string" ? raw.unit : null,
    source: ((raw.source_type ?? raw.source) as InputSource) ?? "self_reported",
    status: (raw.status as InputStatus) ?? "active",
    observed_at: String(raw.observed_at ?? raw.created_at ?? new Date().toISOString()),
    created_at: String(raw.created_at ?? raw.observed_at ?? new Date().toISOString()),
    supersedes_input_id: typeof raw.supersedes_input_id === "string" ? raw.supersedes_input_id : null,
  };
}

export function mapContributingFactor(raw: Record<string, unknown>): ContributingFactor {
  const code = String(raw.factor_code ?? raw.code ?? "factor");
  const key = typeof raw.explanation_key === "string" ? raw.explanation_key : "";
  const rawDir = String(raw.direction ?? "neutral");
  const direction: ContributingFactor["direction"] =
    rawDir === "increases_risk" || rawDir === "raises"
      ? "raises"
      : rawDir === "protective" || rawDir === "lowers"
        ? "lowers"
        : "neutral";
  const label =
    typeof raw.label === "string"
      ? raw.label
      : FACTOR_EXPLANATIONS[key] ?? (key ? humanizeKey(key) : humanizeKey(code));

  return {
    code,
    label,
    direction,
    source_field: typeof raw.source_field === "string" ? raw.source_field : undefined,
    observed_at: typeof raw.observed_at === "string" ? raw.observed_at : undefined,
  };
}

export function mapRiskAssessment(raw: Record<string, unknown>): RiskAssessment {
  const status = (raw.status as RiskStatus) ?? "limited";
  const rawLevel = raw.level as RiskLevel | null | undefined;
  // ADR-003 / ADR-014 client boundary invariant: non-complete never renders a level
  const level: RiskLevel | null = status === "complete" && rawLevel ? rawLevel : null;

  const factors = Array.isArray(raw.contributing_factors)
    ? raw.contributing_factors.map((f) => mapContributingFactor(f as Record<string, unknown>))
    : [];

  const steps = Array.isArray(raw.recommended_next_steps)
    ? raw.recommended_next_steps.map((s) => {
        if (typeof s === "string") return s;
        const obj = s as Record<string, unknown>;
        const actionCode = String(obj.action_code ?? "");
        return ACTION_COPY[actionCode] ?? humanizeKey(actionCode);
      })
    : [];

  const safetyMeta = (raw.safety_metadata ?? null) as Record<string, unknown> | null;
  const missingFromSafety = Array.isArray(safetyMeta?.missing_or_stale_fields)
    ? safetyMeta.missing_or_stale_fields.map(String)
    : undefined;
  const missingInputs = Array.isArray(raw.missing_inputs)
    ? raw.missing_inputs.map(String)
    : missingFromSafety;

  const provenance = raw.provenance as { input_snapshot_id?: string } | undefined;

  return {
    id: String(raw.id),
    use_case: String(raw.use_case ?? raw.use_case_code ?? "lifestyle_ncd_preventive"),
    status,
    level,
    calculated_at: String(raw.calculated_at ?? raw.created_at ?? new Date().toISOString()),
    rule_model_version: String(raw.rule_model_version ?? "rules-v1.0.0"),
    contributing_factors: factors,
    limitations: Array.isArray(raw.limitations) ? raw.limitations.map(String) : [],
    recommended_next_steps: steps,
    missing_inputs: missingInputs,
    provenance: provenance?.input_snapshot_id ? { input_snapshot_id: provenance.input_snapshot_id } : undefined,
  };
}

export function mapFacility(raw: Record<string, unknown>): Facility {
  const facilityType = String(raw.facility_type ?? raw.type ?? "facility");
  const services = Array.isArray(raw.services)
    ? raw.services.map((s) => {
        if (typeof s === "string") return s;
        const obj = s as Record<string, unknown>;
        return String(obj.service_name ?? obj.service_code ?? "Health service");
      })
    : [];
  const loc = raw.location as { lat?: number; lng?: number } | undefined;

  return {
    id: String(raw.id),
    name: String(raw.name),
    type: FACILITY_TYPE_LABELS[facilityType] ?? String(raw.type ?? humanizeKey(facilityType)),
    facility_type: facilityType,
    services,
    address: String(raw.address ?? ""),
    administrative_area_code:
      typeof raw.administrative_area_code === "string" ? raw.administrative_area_code : undefined,
    contact:
      typeof raw.contact_phone === "string"
        ? raw.contact_phone
        : typeof raw.contact === "string"
          ? raw.contact
          : null,
    contact_email: typeof raw.contact_email === "string" ? raw.contact_email : null,
    opening_hours_summary:
      typeof raw.opening_hours_summary === "string" ? raw.opening_hours_summary : null,
    availability_caveat:
      typeof raw.availability_caveat === "string" ? raw.availability_caveat : null,
    distance_km: typeof raw.distance_km === "number" ? raw.distance_km : null,
    location: {
      lat: typeof raw.latitude === "number" ? raw.latitude : Number(loc?.lat ?? -1.944),
      lng: typeof raw.longitude === "number" ? raw.longitude : Number(loc?.lng ?? 30.061),
    },
    source: String(raw.source_name ?? raw.source ?? "Approved directory"),
    last_verified_at: String(raw.last_verified_at ?? new Date().toISOString()),
  };
}

export function mapFacilityDetail(raw: Record<string, unknown>): FacilityDetail {
  const base = mapFacility(raw);
  const dirRaw = raw.directions as Record<string, unknown> | null | undefined;
  const directions: FacilityDirections | null = dirRaw
    ? {
        directions_available: Boolean(dirRaw.directions_available),
        provider_name: String(dirRaw.provider_name ?? "Routing adapter"),
        distance_km: typeof dirRaw.distance_km === "number" ? dirRaw.distance_km : null,
        estimated_travel_minutes:
          typeof dirRaw.estimated_travel_minutes === "number" ? dirRaw.estimated_travel_minutes : null,
        travel_mode: dirRaw.travel_mode === "walking" ? "walking" : "driving",
        route_summary_note: String(
          dirRaw.route_summary_note ??
            "Directions are unavailable right now. Use the verified facility address and contact details.",
        ),
        unavailable_reason:
          typeof dirRaw.unavailable_reason === "string" ? dirRaw.unavailable_reason : null,
      }
    : null;
  return { ...base, directions };
}

export function mapPublicProvider(raw: Record<string, unknown>): PublicProvider {
  const tags = Array.isArray(raw.specialty_tags)
    ? raw.specialty_tags.map((t) => humanizeKey(String(t)))
    : typeof raw.specialty === "string"
      ? [raw.specialty]
      : ["Preventive Care"];
  return {
    id: String(raw.user_account_id ?? raw.id),
    user_account_id: typeof raw.user_account_id === "string" ? raw.user_account_id : String(raw.id),
    display_name: String(raw.display_name ?? "Verified Provider"),
    role: raw.role === "community_health_worker" ? "community_health_worker" : "provider",
    specialty: tags.join(" · "),
    organization_id: typeof raw.organization_id === "string" ? raw.organization_id : null,
    organization_name: String(raw.organization_name ?? "Verified health organization"),
    administrative_area:
      typeof raw.administrative_area === "string"
        ? raw.administrative_area
        : typeof raw.administrative_area_code === "string"
          ? areaLabelForCode(raw.administrative_area_code)
          : "Approved registry",
    languages: Array.isArray(raw.languages) ? raw.languages.map(String) : ["English"],
    verified_source:
      typeof raw.license_verified_at === "string"
        ? `Licensed (${raw.license_verified_at.slice(0, 10)})`
        : String(raw.verified_source ?? "Verified provider registry"),
    accepting_referrals: raw.accepting_referrals !== false,
  };
}

export function mapCrisisCard(raw: Record<string, unknown> | null | undefined): CrisisEscalationCard | null {
  if (!raw) return null;
  const contacts = Array.isArray(raw.emergency_contacts)
    ? raw.emergency_contacts.map((c) => {
        const obj = c as Record<string, unknown>;
        return {
          code: String(obj.code ?? "emergency"),
          label: String(obj.label ?? "Emergency support"),
          contact_reference: String(obj.contact_reference ?? ""),
          synthetic_verify_before_production: Boolean(obj.synthetic_verify_before_production ?? true),
        };
      })
    : [];
  const facilities = Array.isArray(raw.verified_facilities)
    ? raw.verified_facilities.map((f) => mapFacility(f as Record<string, unknown>))
    : [];
  return {
    category:
      raw.category === "acute_medical_emergency" ? "acute_medical_emergency" : "mental_health_crisis",
    headline: String(raw.headline ?? "Immediate support is available"),
    message: String(raw.message ?? ""),
    governance_notice: String(raw.governance_notice ?? ""),
    emergency_contacts: contacts,
    verified_facilities: facilities,
  };
}

export function mapWellbeingCheckIn(raw: Record<string, unknown>): WellbeingCheckIn {
  const rawStatus = String(raw.safety_status ?? "normal");
  const safetyStatus: WellbeingCheckIn["safety_status"] =
    rawStatus === "escalated"
      ? "escalated"
      : rawStatus === "needs_review" || rawStatus === "elevated"
        ? "elevated"
        : "routine";
  const r = (raw.responses ?? {}) as Record<string, number>;
  const responses: CheckInResponses = {
    stress_frequency_score: Number(r.stress_frequency_score ?? 0),
    exhaustion_score: Number(r.exhaustion_score ?? 0),
    sleep_quality_score: Number(r.sleep_quality_score ?? 0),
    ...(r.self_harm_signal === 0 || r.self_harm_signal === 1 ? { self_harm_signal: r.self_harm_signal } : {}),
  };

  return {
    id: String(raw.id),
    questionnaire_version: "wellbeing-v1",
    responses,
    completed_at: String(raw.completed_at ?? raw.created_at ?? new Date().toISOString()),
    safety_status: safetyStatus,
    escalation_required: Boolean(raw.escalation_required ?? safetyStatus === "escalated"),
    non_diagnostic_disclaimer: String(
      raw.non_diagnostic_disclaimer ??
        "Wellbeing check-ins support personal reflection and preventive awareness only. They are not a clinical diagnosis.",
    ),
    crisis_escalation: mapCrisisCard(raw.crisis_escalation as Record<string, unknown> | null | undefined),
  };
}

export function mapReferral(
  raw: Record<string, unknown>,
  facilityNames?: Map<string, string>,
): Referral {
  const rawStatus = String(raw.status ?? "requested");
  const status = rawStatus as Referral["status"];
  const facilityId = typeof raw.facility_id === "string" ? raw.facility_id : null;
  return {
    id: String(raw.id),
    facility_id: facilityId,
    provider_user_id: typeof raw.provider_user_id === "string" ? raw.provider_user_id : null,
    facility_name:
      typeof raw.facility_name === "string"
        ? raw.facility_name
        : (facilityId && facilityNames?.get(facilityId)) ?? "Approved care partner",
    reason_category: String(raw.reason_category ?? raw.purpose ?? "Care request"),
    type: (raw.type as Referral["type"]) ?? "facility_referral",
    status,
    requested_at: String(raw.requested_at ?? raw.created_at ?? new Date().toISOString()),
    preferred_date:
      typeof raw.preferred_date === "string"
        ? raw.preferred_date
        : typeof raw.scheduled_at === "string"
          ? raw.scheduled_at
          : null,
    notes_summary: typeof raw.notes_summary === "string" ? raw.notes_summary : null,
  };
}

export function mapConsultation(
  raw: Record<string, unknown>,
  providerLookup?: Map<string, { name: string; org: string }>,
): Consultation {
  const providerUserId = typeof raw.provider_user_id === "string" ? raw.provider_user_id : undefined;
  const known = providerUserId ? providerLookup?.get(providerUserId) : undefined;
  return {
    id: String(raw.id),
    provider_user_id: providerUserId,
    provider_name: String(raw.provider_name ?? known?.name ?? "Assigned healthcare provider"),
    organization_id: typeof raw.organization_id === "string" ? raw.organization_id : null,
    organization_name: String(raw.organization_name ?? known?.org ?? "Approved health organization"),
    status: (raw.status as Consultation["status"]) ?? "requested",
    purpose: String(raw.purpose ?? "Preventive consultation"),
    requested_for_at: typeof raw.requested_for_at === "string" ? raw.requested_for_at : null,
    scheduled_at: typeof raw.scheduled_at === "string" ? raw.scheduled_at : null,
    workflow_notice: String(
      raw.workflow_notice ??
        "Albo coordinates consultation requests and scheduling only; clinical care takes place directly with your provider.",
    ),
    created_at: String(raw.created_at ?? new Date().toISOString()),
  };
}

export function mapNotification(raw: Record<string, unknown>): NotificationItem {
  const rawCategory = String(raw.category ?? "system");
  const category: NotificationItem["category"] =
    rawCategory.includes("report")
      ? "report"
      : rawCategory.includes("reminder") || rawCategory.includes("referral") || rawCategory.includes("consultation")
        ? "reminder"
        : rawCategory === "safety"
          ? "safety"
          : "system";

  const titleKey = typeof raw.title_key === "string" ? raw.title_key : "";
  const bodyKey = typeof raw.body_key === "string" ? raw.body_key : "";

  return {
    id: String(raw.id),
    category,
    title:
      typeof raw.title === "string"
        ? raw.title
        : NOTIFICATION_TITLES[titleKey] ?? (titleKey ? humanizeKey(titleKey) : "Albo notification"),
    body:
      typeof raw.body === "string"
        ? raw.body
        : NOTIFICATION_BODIES[bodyKey] ?? (bodyKey ? humanizeKey(bodyKey) : "Open Albo to view details."),
    target_path: typeof raw.in_app_target_path === "string" ? raw.in_app_target_path : null,
    created_at: String(raw.created_at ?? raw.scheduled_at ?? new Date().toISOString()),
    read_at: typeof raw.read_at === "string" ? raw.read_at : null,
  };
}

export function mapEnvironmentResponse(raw: unknown): EnvironmentObservation[] {
  if (Array.isArray(raw)) {
    return raw as EnvironmentObservation[];
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  const caveat = typeof obj.regional_caveat === "string" ? obj.regional_caveat : undefined;
  const rows = Array.isArray(obj.observations) ? obj.observations : [];
  return rows.map((r) => {
    const item = r as Record<string, unknown>;
    const metric = String(item.observation_type ?? item.metric ?? "environment");
    const areaId = String(item.location_area_id ?? obj.area_code ?? "");
    return {
      id: String(item.id),
      metric,
      label: ENV_METRIC_LABELS[metric] ?? humanizeKey(metric),
      value: Number(item.value ?? 0),
      unit: String(item.unit ?? ""),
      area_label: areaLabelForCode(areaId),
      source: String(item.source_name ?? item.source ?? "Environmental adapter"),
      observed_at: String(item.observed_at ?? new Date().toISOString()),
      is_stale: Boolean(item.is_stale),
      regional_caveat: caveat,
    };
  });
}

export function mapTrendsResponse(raw: unknown): TrendSeries[] {
  if (Array.isArray(raw)) {
    return raw as TrendSeries[];
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  const inputs = Array.isArray(obj.self_reported_health_inputs)
    ? (obj.self_reported_health_inputs as Record<string, unknown>[])
    : [];

  const days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(Date.now() - (6 - idx) * 86_400_000);
    return d.toISOString().slice(0, 10);
  });

  const byField = new Map<string, { unit: string | null; byDate: Map<string, number> }>();
  for (const row of inputs) {
    const code = String(row.field_code ?? "");
    const num = typeof row.value === "number" ? row.value : Number(row.value);
    if (!code || !Number.isFinite(num)) continue;
    const dateKey = String(row.observed_at ?? "").slice(0, 10);
    if (!byField.has(code)) {
      byField.set(code, { unit: typeof row.unit === "string" ? row.unit : null, byDate: new Map() });
    }
    byField.get(code)!.byDate.set(dateKey, num);
  }

  if (!byField.has("physical_activity_minutes_per_week")) {
    byField.set("physical_activity_minutes_per_week", { unit: "min/week", byDate: new Map() });
  }

  return Array.from(byField.entries()).map(([field_code, info]) => ({
    field_code,
    unit: info.unit,
    points: days.map((date) => ({
      date,
      value: info.byDate.get(date) ?? null,
    })),
  }));
}

export function mapReport(raw: Record<string, unknown>): ReportDetail {
  const status = (raw.status as ReportDetail["status"]) ?? "queued";
  const downloadRaw = raw.download as Record<string, unknown> | null | undefined;
  const format = (raw.format as ReportFormat | undefined) ?? "pdf";
  const includedCategories: ReportCategoryCode[] = Array.isArray(raw.included_categories)
    ? (raw.included_categories as ReportCategoryCode[])
    : ["health_inputs", "risk_assessments"];

  return {
    id: String(raw.id),
    status,
    format,
    period_start: String(raw.period_start ?? "").slice(0, 10),
    period_end: String(raw.period_end ?? "").slice(0, 10),
    requested_at: String(raw.requested_at ?? raw.created_at ?? new Date().toISOString()),
    completed_at:
      typeof raw.completed_at === "string"
        ? raw.completed_at
        : status === "ready" && typeof raw.updated_at === "string"
          ? raw.updated_at
          : null,
    included_categories: includedCategories,
    template_version: typeof raw.template_version === "string" ? raw.template_version : undefined,
    non_diagnostic_disclaimer: String(
      raw.non_diagnostic_disclaimer ??
        "Preventive personal summary report only. Rule-generated indicators are NOT medical diagnoses.",
    ),
    source_summary:
      raw.source_summary && typeof raw.source_summary === "object"
        ? (raw.source_summary as Record<string, unknown>)
        : undefined,
    download: downloadRaw
      ? {
          url: String(downloadRaw.url ?? ""),
          expires_in_seconds: Number(downloadRaw.expires_in_seconds ?? 300),
          expires_at: String(downloadRaw.expires_at ?? new Date().toISOString()),
          format,
        }
      : null,
  };
}

export function mapDataExportDetail(raw: Record<string, unknown>): DataExportDetail {
  const dlRaw = raw.download as Record<string, unknown> | null | undefined;
  return {
    id: String(raw.id),
    status: (raw.status as DataExportDetail["status"]) ?? "requested",
    requested_at: String(raw.requested_at ?? new Date().toISOString()),
    completed_at: typeof raw.completed_at === "string" ? raw.completed_at : null,
    expires_at: typeof raw.expires_at === "string" ? raw.expires_at : null,
    download: dlRaw
      ? {
          url: String(dlRaw.url ?? ""),
          expires_in_seconds: Number(dlRaw.expires_in_seconds ?? 300),
          expires_at: String(dlRaw.expires_at ?? new Date().toISOString()),
        }
      : null,
    download_url: dlRaw && typeof dlRaw.url === "string" ? dlRaw.url : null,
    summary:
      raw.summary && typeof raw.summary === "object"
        ? (raw.summary as Record<string, unknown>)
        : undefined,
  };
}

export function mapAssistantTurn(raw: Record<string, unknown>): AssistantTurn {
  const role = raw.role === "user" ? "user" : "assistant";
  const text = String(
    raw.message_text ?? raw.text ?? raw.bounded_summary_text ?? (role === "user" ? "Previous message" : ""),
  );
  const actions = Array.isArray(raw.suggested_actions)
    ? (raw.suggested_actions.map(String) as AssistantActionCode[])
    : undefined;

  return {
    id: String(raw.turn_id ?? raw.id ?? `trn_${Date.now()}`),
    role,
    text,
    created_at: String(raw.created_at ?? new Date().toISOString()),
    response_type: (raw.response_type as AssistantResponseType | undefined) ?? undefined,
    disclaimer: typeof raw.disclaimer === "string" ? raw.disclaimer : undefined,
    referenced_assessment_id:
      typeof raw.referenced_assessment_id === "string" ? raw.referenced_assessment_id : null,
    rule_model_version: typeof raw.rule_model_version === "string" ? raw.rule_model_version : null,
    suggested_actions: actions,
    crisis_escalation: mapCrisisCard(raw.crisis_escalation as Record<string, unknown> | null | undefined),
  };
}

export function mapAssistantConversation(raw: Record<string, unknown>): AssistantConversation {
  const turns = Array.isArray(raw.turns)
    ? raw.turns.map((t) => mapAssistantTurn(t as Record<string, unknown>))
    : [];
  const topic = typeof raw.topic_category === "string" ? humanizeKey(raw.topic_category) : null;
  return {
    id: String(raw.id),
    title: typeof raw.title === "string" ? raw.title : topic ?? "Conversation",
    status: String(raw.status ?? "active"),
    last_message_at: typeof raw.last_message_at === "string" ? raw.last_message_at : null,
    turns,
  };
}

export function mapProviderScopes(rawScopes: unknown): ProviderPortalScope[] {
  if (!Array.isArray(rawScopes)) return [];
  const out = new Set<ProviderPortalScope>();
  for (const s of rawScopes.map(String)) {
    if (s === "health_inputs" || s === "view_health_inputs" || s === "health_inputs:read") out.add("health_inputs");
    if (s === "risk_assessments" || s === "view_risk_assessments" || s === "risk_assessments:read") {
      out.add("risk_assessments");
    }
    if (s === "follow_ups" || s === "record_follow_up" || s === "follow_ups:read" || s === "follow_ups:write") {
      out.add("follow_ups");
    }
  }
  return Array.from(out);
}

export function mapAssignedCitizen(raw: Record<string, unknown>): AssignedCitizen {
  const areaCode = typeof raw.administrative_area_code === "string" ? raw.administrative_area_code : null;
  return {
    assignment_id: String(raw.assignment_id),
    citizen_user_id: String(raw.citizen_user_id),
    display_name: String(raw.display_name || "Assigned citizen"),
    administrative_area:
      typeof raw.administrative_area === "string"
        ? raw.administrative_area
        : areaLabelForCode(areaCode),
    organization_name: String(raw.organization_name ?? "Approved organization"),
    allowed_scopes: mapProviderScopes(raw.allowed_scopes),
    starts_at: String(raw.starts_at ?? new Date().toISOString()),
    ends_at: typeof raw.ends_at === "string" ? raw.ends_at : null,
    latest_level: (raw.latest_level as RiskLevel | null | undefined) ?? null,
    latest_status: (raw.latest_status as RiskStatus | null | undefined) ?? null,
  };
}

export function mapProviderFollowUp(raw: Record<string, unknown>): ProviderFollowUp {
  const notes = (raw.structured_notes ?? {}) as Record<string, unknown>;
  const noteText =
    typeof raw.note === "string"
      ? raw.note
      : typeof notes.note === "string"
        ? notes.note
        : typeof notes.summary === "string"
          ? notes.summary
          : JSON.stringify(notes);
  const rawAction = String(raw.action_type ?? "lifestyle_counselling");
  const allowedActions: ProviderFollowUp["action_type"][] = [
    "lifestyle_counselling",
    "schedule_visit",
    "recheck_inputs",
    "refer_to_facility",
  ];
  const actionType = allowedActions.includes(rawAction as ProviderFollowUp["action_type"])
    ? (rawAction as ProviderFollowUp["action_type"])
    : "lifestyle_counselling";

  return {
    id: String(raw.id),
    action_type: actionType,
    note: noteText,
    referenced_assessment_id:
      typeof raw.referenced_assessment_id === "string" ? raw.referenced_assessment_id : null,
    recommended_follow_up_at:
      typeof raw.recommended_follow_up_at === "string" ? raw.recommended_follow_up_at : null,
    created_at: String(raw.created_at ?? new Date().toISOString()),
    provider_name: String(raw.provider_name ?? "Assigned provider"),
  };
}

/* ---------------------------- Admin mappers (FR-035) ----------------------- */

export function mapAdminAccount(raw: Record<string, unknown>): AdminAccount {
  const id = String(raw.id);
  const roles: AppRole[] = Array.isArray(raw.roles) ? (raw.roles as AppRole[]) : ["citizen"];
  return {
    id,
    handle: typeof raw.handle === "string" ? raw.handle : `acct_${id.slice(0, 8)}`,
    display_name:
      typeof raw.display_name === "string" ? raw.display_name : `Account ${id.slice(0, 8)}`,
    status: (raw.account_status ?? raw.status ?? "active") as AdminAccount["status"],
    roles,
    created_at: String(raw.created_at ?? new Date().toISOString()),
  };
}

export function mapAdminOrganization(raw: Record<string, unknown>): AdminOrganization {
  const rawType = String(raw.organization_type ?? raw.type ?? "health_center");
  const allowedTypes: AdminOrganization["type"][] = [
    "health_center",
    "hospital",
    "clinic",
    "public_health_program",
  ];
  const type = allowedTypes.includes(rawType as AdminOrganization["type"])
    ? (rawType as AdminOrganization["type"])
    : "health_center";

  const areaCode =
    typeof raw.administrative_area_code === "string" ? raw.administrative_area_code : null;

  return {
    id: String(raw.id),
    name: String(raw.name),
    type,
    administrative_area:
      typeof raw.administrative_area === "string" && raw.administrative_area.length > 0
        ? raw.administrative_area
        : areaCode
          ? areaLabelForCode(areaCode)
          : "Registered organization",
    member_count: typeof raw.member_count === "number" ? raw.member_count : 0,
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapAdminProviderAssignment(raw: Record<string, unknown>): AdminProviderAssignment {
  const rawConf = raw.confirmation_status;
  const confirmation_status: AdminProviderAssignment["confirmation_status"] =
    rawConf === "pending" || rawConf === "confirmed" || rawConf === "declined" || rawConf === "revoked"
      ? rawConf
      : undefined;
  return {
    id: String(raw.id),
    provider_name: String(raw.provider_name ?? raw.provider_user_id ?? "Assigned provider"),
    citizen_handle: String(raw.citizen_handle ?? raw.citizen_user_id ?? "citizen"),
    organization_name: String(raw.organization_name ?? raw.organization_id ?? "Organization"),
    status: raw.status === "active" ? "active" : "ended",
    ...(confirmation_status ? { confirmation_status } : {}),
    allowed_scopes: mapProviderScopes(raw.allowed_scopes),
    starts_at: String(raw.starts_at ?? new Date().toISOString()),
    ends_at: typeof raw.ends_at === "string" ? raw.ends_at : null,
  };
}

export function mapAdminRuleVersion(raw: Record<string, unknown>): AdminRuleVersion {
  const approvalStatus = String(raw.approval_status ?? raw.status ?? "draft");
  const status: AdminRuleVersion["status"] =
    approvalStatus === "approved" || approvalStatus === "active"
      ? raw.retired_at
        ? "retired"
        : "active"
      : approvalStatus === "retired"
        ? "retired"
        : "draft";
  return {
    id: String(raw.id),
    use_case_code: String(raw.use_case_code),
    rule_model_version: String(raw.version ?? raw.rule_model_version ?? "rules-v1.0.0"),
    status,
    approved_at:
      typeof raw.effective_from === "string"
        ? raw.effective_from
        : typeof raw.approved_at === "string"
          ? raw.approved_at
          : null,
  };
}

export function mapAdminAuditEvent(raw: Record<string, unknown>): AdminAuditEvent {
  const rawActor = String(raw.actor_type ?? raw.actor_role ?? "citizen");
  const actor_role: AppRole =
    rawActor === "platform_admin" ||
    rawActor === "provider" ||
    rawActor === "facility_user" ||
    rawActor === "community_health_worker"
      ? rawActor
      : "citizen";

  return {
    id: String(raw.id),
    event_type: String(raw.action ?? raw.event_type ?? "audit.event"),
    actor_role,
    target_type: String(raw.resource_type ?? raw.target_type ?? "resource"),
    outcome: raw.outcome === "denied" ? "denied" : "allowed",
    request_id: String(raw.request_id ?? ""),
    occurred_at: String(raw.occurred_at ?? new Date().toISOString()),
  };
}
