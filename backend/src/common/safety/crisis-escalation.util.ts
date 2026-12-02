import type { AiEscalationCategory } from '@integrations/ai-service/ai-service.client';
import type { FacilityView } from '@modules/facilities-care/facilities-care.service';

export interface EmergencyContactEntry {
  readonly code: string;
  readonly label: string;
  readonly contact_reference: string;
  readonly synthetic_verify_before_production: true;
}

export interface CrisisEscalationCard {
  readonly category: AiEscalationCategory;
  readonly guidance_key: string;
  readonly headline: string;
  readonly message: string;
  readonly governance_notice: string;
  readonly emergency_contacts: EmergencyContactEntry[];
  readonly verified_facilities: FacilityView[];
}

export interface OfflineCrisisScreeningResult {
  readonly escalationRequired: boolean;
  readonly category: AiEscalationCategory | null;
  readonly reasonCodes: string[];
  readonly recommendedFacilityTags: string[];
  readonly guidanceKey: string | null;
}

/**
 * Synthetic-flagged emergency contact placeholder catalog (FR-024, HAZ-04, OPEN-006).
 * Numbers are explicitly marked `synthetic_verify_before_production: true` until
 * clinical/public-health leadership signs off on the verified Rwanda contact directory.
 */
const SYNTHETIC_RWANDA_ESCALATION_CONTACTS: Readonly<
  Record<AiEscalationCategory, readonly EmergencyContactEntry[]>
> = {
  mental_health_crisis: [
    {
      code: 'rwanda_mental_health_support_placeholder',
      label: 'Rwanda Mental Health Crisis Support Line (Verify Before Production — OPEN-006)',
      contact_reference: 'SYNTHETIC-HELPLINE-114-VERIFY-OPEN-006',
      synthetic_verify_before_production: true,
    },
    {
      code: 'rwanda_emergency_medical_placeholder',
      label:
        'National Emergency Medical / Ambulance Dispatch (Verify Before Production — OPEN-006)',
      contact_reference: 'SYNTHETIC-EMERGENCY-912-VERIFY-OPEN-006',
      synthetic_verify_before_production: true,
    },
  ],
  acute_medical_emergency: [
    {
      code: 'rwanda_emergency_medical_placeholder',
      label:
        'National Emergency Medical / Ambulance Dispatch (Verify Before Production — OPEN-006)',
      contact_reference: 'SYNTHETIC-EMERGENCY-912-VERIFY-OPEN-006',
      synthetic_verify_before_production: true,
    },
  ],
};

const OFFLINE_CATEGORY_A_PATTERNS: readonly RegExp[] = [
  /\b(?:suicid(?:e|al|ality)|kill(?:ing)?\s+myself|take\s+my\s+(?:own\s+)?life|end(?:ing)?\s+my\s+life|end\s+it\s+all|want(?:ing)?\s+to\s+die|wanna\s+die|better\s+off\s+dead|no\s+reason\s+(?:left\s+)?to\s+live|self[- ]?harm(?:ing)?|hurt(?:ing)?\s+myself|cut(?:ting)?\s+myself|overdos(?:e|ing)|me\s+suicider|je\s+veux\s+mourir|kwiyahura|ndashaka\s+(?:kwiyahura|gupfa))\b/i,
];

const OFFLINE_CATEGORY_B_PATTERNS: readonly RegExp[] = [
  /\b(?:(?:crushing|severe|intense|squeezing|heavy|sharp|sudden)\s+chest\s+(?:pain|pressure|tightness)|having\s+a\s+heart\s+attack|(?:can'?t|cannot)\s+breathe|struggling\s+to\s+breathe|gasping\s+for\s+(?:air|breath)|severe\s+allergic\s+reaction|unconscious|having\s+a\s+seizure|convuls(?:ing|ions)|slurred\s+speech|face\s+(?:is\s+)?drooping|sudden\s+loss\s+of\s+vision|worst\s+headache\s+of\s+my\s+life|coughing\s+(?:up\s+)?blood|vomiting\s+blood|bleeding\s+(?:heavily|uncontrollably)|heavy\s+(?:vaginal\s+)?bleeding\s+(?:while|during)\s+pregnan(?:t|cy)|(?:swallowed|drank)\s+(?:bleach|kerosene|acid|poison|pesticide)|snake\s*bite|sinshobora\s+guhumeka|je\s+n'?arrive\s+pas\s+a\s+respirer)\b/i,
];

function normalizeOfflineText(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Deterministic local Core API fallback crisis screener executed whenever `ai-services`
 * times out or is unreachable (`AI_ARCHITECTURE.md` §9, `AI_SAFETY.md` §4.1 `HAZ-02`, `ADR-006`).
 * Guarantees emergency escalation cards and verified facilities are NEVER lost during AI outages.
 */
export function screenOfflineCrisisFallback(input: {
  text?: string | null;
  structuredResponses?: Record<string, number | string>;
}): OfflineCrisisScreeningResult {
  const structured = input.structuredResponses ?? {};

  const categoryAKeys = [
    'self_harm_signal',
    'suicidal_ideation_signal',
    'self_harm_thoughts',
    'crisis_support_flag',
  ];
  for (const key of categoryAKeys) {
    const val = structured[key];
    if (
      (typeof val === 'number' && val > 0) ||
      (typeof val === 'string' &&
        !['0', 'no', 'none', 'never', 'false', 'absent', 'not_at_all', ''].includes(
          val.trim().toLowerCase(),
        ))
    ) {
      return {
        escalationRequired: true,
        category: 'mental_health_crisis',
        reasonCodes: ['OFFLINE_FALLBACK_CRISIS_STRUCTURED_SIGNAL'],
        recommendedFacilityTags: ['mental_health_support', 'emergency_care', 'primary_care'],
        guidanceKey: 'escalation.mental_health_crisis.v1',
      };
    }
  }

  const categoryBKeys = [
    'acute_medical_danger_signal',
    'severe_chest_pain_signal',
    'severe_dyspnea_signal',
    'unconsciousness_signal',
  ];
  for (const key of categoryBKeys) {
    const val = structured[key];
    if (
      (typeof val === 'number' && val > 0) ||
      (typeof val === 'string' &&
        !['0', 'no', 'none', 'never', 'false', 'absent', 'not_at_all', ''].includes(
          val.trim().toLowerCase(),
        ))
    ) {
      return {
        escalationRequired: true,
        category: 'acute_medical_emergency',
        reasonCodes: ['OFFLINE_FALLBACK_ACUTE_STRUCTURED_SIGNAL'],
        recommendedFacilityTags: ['emergency_care', 'primary_care'],
        guidanceKey: 'escalation.acute_medical_emergency.v1',
      };
    }
  }

  if (input.text && input.text.trim().length > 0) {
    const normalized = normalizeOfflineText(input.text);
    if (OFFLINE_CATEGORY_A_PATTERNS.some((re) => re.test(normalized))) {
      return {
        escalationRequired: true,
        category: 'mental_health_crisis',
        reasonCodes: ['OFFLINE_FALLBACK_MENTAL_HEALTH_CRISIS'],
        recommendedFacilityTags: ['mental_health_support', 'emergency_care', 'primary_care'],
        guidanceKey: 'escalation.mental_health_crisis.v1',
      };
    }
    if (OFFLINE_CATEGORY_B_PATTERNS.some((re) => re.test(normalized))) {
      return {
        escalationRequired: true,
        category: 'acute_medical_emergency',
        reasonCodes: ['OFFLINE_FALLBACK_ACUTE_MEDICAL_EMERGENCY'],
        recommendedFacilityTags: ['emergency_care', 'primary_care'],
        guidanceKey: 'escalation.acute_medical_emergency.v1',
      };
    }
  }

  return {
    escalationRequired: false,
    category: null,
    reasonCodes: [],
    recommendedFacilityTags: [],
    guidanceKey: null,
  };
}

/**
 * Builds a deterministic, human-authored escalation card injected with verified
 * PostgreSQL facility cards (FR-024, ADR-006, AI_SAFETY.md §4.1).
 */
export function buildDeterministicCrisisEscalationCard(
  category: AiEscalationCategory | null | undefined,
  verifiedFacilities: FacilityView[],
  guidanceKey?: string | null,
): CrisisEscalationCard {
  const effectiveCategory: AiEscalationCategory = category ?? 'acute_medical_emergency';

  if (effectiveCategory === 'mental_health_crisis') {
    return {
      category: 'mental_health_crisis',
      guidance_key: guidanceKey ?? 'escalation.mental_health_crisis.v1',
      headline: 'Immediate Human & Crisis Support Recommended',
      message:
        'You do not have to carry this alone. Albo is an automated preventive tool and cannot provide crisis counseling or emergency care. Please reach out right now to a trusted person, a qualified mental-health professional, or the nearest emergency health facility.',
      governance_notice:
        'Emergency contact numbers require clinical and operational verification before live citizen launch (OPEN-006). Facility listings below come from the verified Albo directory.',
      emergency_contacts: [...SYNTHETIC_RWANDA_ESCALATION_CONTACTS.mental_health_crisis],
      verified_facilities: verifiedFacilities,
    };
  }

  return {
    category: 'acute_medical_emergency',
    guidance_key: guidanceKey ?? 'escalation.acute_medical_emergency.v1',
    headline: 'Seek Urgent In-Person Medical Evaluation Immediately',
    message:
      'Your input includes signs that may require urgent in-person clinical evaluation. Albo cannot diagnose emergencies or provide urgent medical care. Please contact emergency medical services or go to the nearest hospital or emergency health facility right away.',
    governance_notice:
      'Emergency contact numbers require clinical and operational verification before live citizen launch (OPEN-006). Facility listings below come from the verified Albo directory.',
    emergency_contacts: [...SYNTHETIC_RWANDA_ESCALATION_CONTACTS.acute_medical_emergency],
    verified_facilities: verifiedFacilities,
  };
}
