import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppConfigService } from '@config/app-config.service';
import { RequestContextService } from '@common/context/request-context.service';
import {
  DependencyUnavailableException,
  ErrorDetail,
  FeatureDisabledException,
  ValidationDomainException,
} from '@common/errors/app.exception';

export const INTERNAL_SERVICE_TOKEN_HEADER = 'X-Internal-Service-Token';

export type AiRiskLevel = 'low' | 'moderate' | 'high';
export type AiAssessmentStatus = 'complete' | 'limited' | 'failed';
export type AiImplementationType = 'rule' | 'weighted_score';
export type AiEscalationCategory = 'mental_health_crisis' | 'acute_medical_emergency';
export type AiFactorDirection = 'increases_risk' | 'protective';
export type AiNextStepPriority = 'routine' | 'standard' | 'timely' | 'urgent_escalation';
export type AiCheckInSafetyStatus = 'normal' | 'needs_review' | 'escalated';
export type AiAssistantResponseType =
  | 'explanation'
  | 'preventive_guidance'
  | 'check_in_prompt'
  | 'refusal'
  | 'escalation'
  | 'unavailable';
export type AiSuggestedActionCode =
  | 'view_facilities'
  | 'view_risk_detail'
  | 'complete_check_in'
  | 'contact_emergency_support'
  | 'manage_consents';

export interface AiHealthResponse {
  status: 'ok';
  service: 'albo-ai-services';
  loaded_rule_versions: string[];
  assistant_enabled: boolean;
  request_id: string;
}

export interface AiHealthInputItem {
  field_code: string;
  value: number | string;
  unit?: string | null;
  observed_at: string;
  source_type?: 'self_reported' | 'imported' | 'provider_recorded' | 'generated';
}

export interface AiEnvironmentalObservationItem {
  observation_type: string;
  value: number;
  unit: string;
  observed_at: string;
  quality_status: 'verified' | 'unverified' | 'failed' | 'stale';
}

export interface AiCheckInResponseItem {
  question_code: string;
  value: number | string;
  observed_at?: string | null;
  source_type?: 'self_reported' | 'imported' | 'provider_recorded' | 'generated';
}

export interface AiRiskCalculationRequest {
  request_id?: string;
  use_case_code: string;
  rule_model_version: string;
  input_snapshot_id: string;
  calculated_for_timestamp: string;
  authorization_context: {
    consent_verified: true;
    consent_purpose_code: 'preventive_risk_calculation' | 'wellbeing_check_ins';
    consent_version: string;
  };
  inputs: {
    health_inputs: AiHealthInputItem[];
    environmental_observations: AiEnvironmentalObservationItem[];
    check_in_responses?: AiCheckInResponseItem[] | null;
    check_in_overlay?: AiCheckInResponseItem[] | null;
  };
}

export interface AiContributingFactor {
  factor_code: string;
  source_field: string;
  observed_at: string;
  source_type: string;
  direction: AiFactorDirection;
  explanation_key: string;
}

export interface AiRecommendedNextStep {
  action_code: string;
  priority: AiNextStepPriority;
  facility_service_tags?: string[] | null;
}

export interface AiRiskCalculationResponse {
  request_id: string;
  input_snapshot_id: string;
  use_case_code: string;
  rule_model_version: string;
  implementation_type: AiImplementationType;
  status: AiAssessmentStatus;
  calculated_at: string;
  result: {
    level: AiRiskLevel | null;
    score_band_or_weight_summary: string | null;
    contributing_factors: AiContributingFactor[];
    limitations: string[];
    recommended_next_steps: AiRecommendedNextStep[];
  };
  safety_metadata: {
    non_diagnostic_verified: boolean;
    escalation_required: boolean;
    escalation_category?: AiEscalationCategory | null;
    reason_codes: string[];
    missing_or_stale_fields: string[];
  };
}

export interface AiCheckInSafetyRequest {
  request_id?: string;
  questionnaire_version: string;
  completed_at: string;
  authorization_context: {
    consent_verified: true;
    consent_purpose_code: 'wellbeing_check_ins' | 'preventive_risk_calculation';
    consent_version: string;
  };
  responses:
    Array<{ question_code: string; response: number | string }> | Record<string, number | string>;
  free_text_reflection?: string | null;
}

export interface AiCheckInSafetyResponse {
  request_id: string;
  questionnaire_version: string;
  safety_status: AiCheckInSafetyStatus;
  escalation_required: boolean;
  escalation_category: AiEscalationCategory | null;
  escalation_reason_codes: string[];
  escalation_guidance_key: string | null;
  recommended_facility_tags: string[];
  non_diagnostic_disclaimer: string;
}

export interface AiAssistantCitation {
  topic_code: string;
  guideline_source: string;
  knowledge_base_version: string;
}

export interface AiAssistantRespondRequest {
  request_id?: string;
  conversation_id: string;
  authorization_context: {
    consent_verified: true;
    consent_purpose_code: 'assistant_conversations';
    consent_version: string;
  };
  user_message: string;
  conversation_window?: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  authorized_context_snapshot?: {
    latest_assessment?: {
      assessment_id: string;
      use_case_code: string;
      rule_model_version: string;
      status: AiAssessmentStatus;
      level?: AiRiskLevel | null;
      calculated_at: string;
      contributing_factors?: AiContributingFactor[];
      limitations?: string[];
      recommended_next_steps?: AiRecommendedNextStep[];
    } | null;
    has_verified_facilities?: boolean;
    topic_hint?: string | null;
  };
}

export interface AiAssistantRespondResponse {
  request_id: string;
  conversation_id: string;
  adapter_version: string;
  response_type: AiAssistantResponseType;
  message_text: string;
  disclaimer: string;
  referenced_assessment_id?: string | null;
  rule_model_version?: string | null;
  citations?: AiAssistantCitation[];
  suggested_actions: AiSuggestedActionCode[];
  recommended_facility_tags: string[];
  safety_metadata: {
    pre_filter_triggered: boolean;
    post_filter_triggered: boolean;
    escalation_required: boolean;
    escalation_category?: AiEscalationCategory | null;
    reason_codes: string[];
  };
}

interface InternalErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ field?: unknown; reason?: unknown }>;
  };
}

const aiHealthSchema: z.ZodType<AiHealthResponse> = z.object({
  status: z.literal('ok'),
  service: z.literal('albo-ai-services'),
  loaded_rule_versions: z.array(z.string()),
  assistant_enabled: z.boolean(),
  request_id: z.string(),
});

const aiRiskResponseSchema: z.ZodType<AiRiskCalculationResponse> = z.object({
  request_id: z.string(),
  input_snapshot_id: z.string(),
  use_case_code: z.string(),
  rule_model_version: z.string(),
  implementation_type: z.enum(['rule', 'weighted_score']),
  status: z.enum(['complete', 'limited', 'failed']),
  calculated_at: z.string(),
  result: z.object({
    level: z.enum(['low', 'moderate', 'high']).nullable(),
    score_band_or_weight_summary: z.string().nullable(),
    contributing_factors: z.array(
      z.object({
        factor_code: z.string(),
        source_field: z.string(),
        observed_at: z.string(),
        source_type: z.string(),
        direction: z.enum(['increases_risk', 'protective']),
        explanation_key: z.string(),
      }),
    ),
    limitations: z.array(z.string()).min(1),
    recommended_next_steps: z.array(
      z.object({
        action_code: z.string(),
        priority: z.enum(['routine', 'standard', 'timely', 'urgent_escalation']),
        facility_service_tags: z.array(z.string()).nullable().optional(),
      }),
    ),
  }),
  safety_metadata: z.object({
    non_diagnostic_verified: z.boolean(),
    escalation_required: z.boolean(),
    escalation_category: z
      .enum(['mental_health_crisis', 'acute_medical_emergency'])
      .nullable()
      .optional(),
    reason_codes: z.array(z.string()),
    missing_or_stale_fields: z.array(z.string()),
  }),
});

const aiCheckInSafetySchema: z.ZodType<AiCheckInSafetyResponse> = z.object({
  request_id: z.string(),
  questionnaire_version: z.string(),
  safety_status: z.enum(['normal', 'needs_review', 'escalated']),
  escalation_required: z.boolean(),
  escalation_category: z.enum(['mental_health_crisis', 'acute_medical_emergency']).nullable(),
  escalation_reason_codes: z.array(z.string()),
  escalation_guidance_key: z.string().nullable(),
  recommended_facility_tags: z.array(z.string()),
  non_diagnostic_disclaimer: z.string(),
});

const aiAssistantResponseSchema: z.ZodType<AiAssistantRespondResponse> = z.object({
  request_id: z.string(),
  conversation_id: z.string(),
  adapter_version: z.string(),
  response_type: z.enum([
    'explanation',
    'preventive_guidance',
    'check_in_prompt',
    'refusal',
    'escalation',
    'unavailable',
  ]),
  message_text: z.string(),
  disclaimer: z.string(),
  referenced_assessment_id: z.string().nullable().optional(),
  rule_model_version: z.string().nullable().optional(),
  citations: z
    .array(
      z.object({
        topic_code: z.string(),
        guideline_source: z.string(),
        knowledge_base_version: z.string(),
      }),
    )
    .optional(),
  suggested_actions: z.array(
    z.enum([
      'view_facilities',
      'view_risk_detail',
      'complete_check_in',
      'contact_emergency_support',
      'manage_consents',
    ]),
  ),
  recommended_facility_tags: z.array(z.string()),
  safety_metadata: z.object({
    pre_filter_triggered: z.boolean(),
    post_filter_triggered: z.boolean(),
    escalation_required: z.boolean(),
    escalation_category: z
      .enum(['mental_health_crisis', 'acute_medical_emergency'])
      .nullable()
      .optional(),
    reason_codes: z.array(z.string()),
  }),
});

const aiRegionalAdvisoriesResponseSchema: z.ZodType<AiRegionalAdvisoryEvaluateResponse> = z.object({
  request_id: z.string(),
  k_anonymity_threshold: z.number().int(),
  rule_model_version: z.string(),
  advisories: z.array(
    z.object({
      area_code: z.string(),
      area_name: z.string(),
      suppressed: z.boolean(),
      advisory_level: z.enum(['routine', 'watch', 'elevated']).nullable(),
      condition_domain: z
        .enum(['respiratory_air_quality', 'malaria_vector_borne', 'water_hygiene', 'lifestyle_ncd'])
        .nullable(),
      headline: z.string(),
      citizen_signal_summary: z.string().nullable(),
      provider_institution_count: z.number().int().nullable(),
      environmental_driver: z.string().nullable(),
      precautions: z.array(z.string()),
      rule_model_version: z.string(),
      disclaimer: z.string(),
      updated_at: z.string(),
    }),
  ),
});

export type AiPreventiveConditionDomain =
  'respiratory_air_quality' | 'malaria_vector_borne' | 'water_hygiene' | 'lifestyle_ncd';

export interface AiAreaAggregateSignal {
  area_code: string;
  area_name: string;
  distinct_contributor_count: number;
  citizen_elevated_signal_count: number;
  provider_institution_case_count: number;
  domain_case_counts: Partial<Record<AiPreventiveConditionDomain, number>>;
  environment: {
    temperature_c?: number | null;
    humidity_pct?: number | null;
    rainfall_mm?: number | null;
    aqi?: number | null;
    pm25_ug_m3?: number | null;
  };
}

export interface AiRegionalAdvisoryEvaluateRequest {
  request_id?: string;
  evaluated_at: string;
  k_anonymity_threshold?: number;
  areas: AiAreaAggregateSignal[];
}

export interface AiAreaPreventiveAdvisoryItem {
  area_code: string;
  area_name: string;
  suppressed: boolean;
  advisory_level: 'routine' | 'watch' | 'elevated' | null;
  condition_domain: AiPreventiveConditionDomain | null;
  headline: string;
  citizen_signal_summary: string | null;
  provider_institution_count: number | null;
  environmental_driver: string | null;
  precautions: string[];
  rule_model_version: string;
  disclaimer: string;
  updated_at: string;
}

export interface AiRegionalAdvisoryEvaluateResponse {
  request_id: string;
  k_anonymity_threshold: number;
  rule_model_version: string;
  advisories: AiAreaPreventiveAdvisoryItem[];
}

@Injectable()
export class AiServiceClient {
  private readonly baseUrl: string;

  constructor(
    private readonly config: AppConfigService,
    private readonly requestContext: RequestContextService,
  ) {
    this.baseUrl = this.config.aiServiceUrl.replace(/\/+$/, '');
  }

  async checkHealth(): Promise<AiHealthResponse> {
    return this.request('GET', '/internal/v1/health', aiHealthSchema);
  }

  async calculateRiskAssessment(
    payload: AiRiskCalculationRequest,
    options?: { timeoutMs?: number },
  ): Promise<AiRiskCalculationResponse> {
    const requestId = payload.request_id ?? this.resolveRequestId();
    return this.request(
      'POST',
      '/internal/v1/risk-assessments/calculate',
      aiRiskResponseSchema,
      {
        ...payload,
        request_id: requestId,
      },
      requestId,
      options?.timeoutMs,
    );
  }

  async evaluateCheckInSafety(payload: AiCheckInSafetyRequest): Promise<AiCheckInSafetyResponse> {
    const requestId = payload.request_id ?? this.resolveRequestId();
    return this.request(
      'POST',
      '/internal/v1/check-ins/evaluate-safety',
      aiCheckInSafetySchema,
      {
        ...payload,
        request_id: requestId,
      },
      requestId,
    );
  }

  async respondAssistant(payload: AiAssistantRespondRequest): Promise<AiAssistantRespondResponse> {
    const requestId = payload.request_id ?? this.resolveRequestId();
    return this.request(
      'POST',
      '/internal/v1/assistant/respond',
      aiAssistantResponseSchema,
      {
        ...payload,
        request_id: requestId,
      },
      requestId,
    );
  }

  async evaluateRegionalAdvisories(
    payload: AiRegionalAdvisoryEvaluateRequest,
  ): Promise<AiRegionalAdvisoryEvaluateResponse> {
    const requestId = payload.request_id ?? this.resolveRequestId();
    return this.request(
      'POST',
      '/internal/v1/regional/advisories/evaluate',
      aiRegionalAdvisoriesResponseSchema,
      {
        ...payload,
        request_id: requestId,
      },
      requestId,
    );
  }

  private resolveRequestId(): string {
    return this.requestContext.getRequestId() ?? randomUUID();
  }

  private async request<TResponse>(
    method: 'GET' | 'POST',
    path: string,
    schema: z.ZodType<TResponse>,
    body?: unknown,
    explicitRequestId?: string,
    timeoutMsOverride?: number,
  ): Promise<TResponse> {
    const requestId = explicitRequestId ?? this.resolveRequestId();
    const url = `${this.baseUrl}${path}`;
    const effectiveTimeoutMs = timeoutMsOverride ?? this.config.aiServiceTimeoutMs;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Request-Id': requestId,
      [INTERNAL_SERVICE_TOKEN_HEADER]: this.config.aiServiceToken,
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => {
        controller.abort();
      }, effectiveTimeoutMs);
      if (typeof timeoutHandle.unref === 'function') {
        timeoutHandle.unref();
      }
      try {
        response = await fetch(url, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        break;
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (isAbort || attempt === 1) {
          throw new DependencyUnavailableException(
            'The internal AI calculation service is temporarily unavailable.',
          );
        }
      } finally {
        clearTimeout(timeoutHandle);
      }
    }

    if (!response) {
      throw new DependencyUnavailableException(
        'The internal AI calculation service is temporarily unavailable.',
      );
    }

    if (response.ok) {
      let rawJson: unknown;
      try {
        rawJson = await response.json();
      } catch {
        throw new DependencyUnavailableException(
          'Received an unreadable response from the internal AI service.',
        );
      }
      const validated = schema.safeParse(rawJson);
      if (!validated.success) {
        throw new DependencyUnavailableException(
          'Internal AI service response violated expected schema contract.',
        );
      }
      return validated.data;
    }

    const parsedError = await this.safeParseErrorPayload(response);
    const sanitizedDetails = this.extractSanitizedDetails(parsedError?.error?.details);

    if (response.status === 422) {
      throw new ValidationDomainException(
        parsedError?.error?.message ?? 'The AI service rejected invalid calculation inputs.',
        sanitizedDetails,
      );
    }

    if (response.status === 503 && parsedError?.error?.code === 'FEATURE_DISABLED') {
      throw new FeatureDisabledException(
        parsedError.error.message ??
          'This AI capability is currently disabled by platform governance.',
        sanitizedDetails,
      );
    }

    throw new DependencyUnavailableException(
      'The internal AI calculation service could not fulfill the request.',
    );
  }

  private async safeParseErrorPayload(response: Response): Promise<InternalErrorPayload | null> {
    try {
      const parsed = (await response.json()) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as InternalErrorPayload;
      }
      return null;
    } catch {
      return null;
    }
  }

  private extractSanitizedDetails(
    rawDetails?: Array<{ field?: unknown; reason?: unknown }>,
  ): ErrorDetail[] {
    if (!Array.isArray(rawDetails)) {
      return [];
    }
    return rawDetails
      .filter(
        (item) =>
          Boolean(item) && typeof item.field === 'string' && typeof item.reason === 'string',
      )
      .slice(0, 25)
      .map((item) => ({
        field: String(item.field),
        reason: String(item.reason),
      }));
  }
}
