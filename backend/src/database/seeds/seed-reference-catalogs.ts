import {
  ClinicalReviewStatus,
  ConsentPurposeStatus,
  ImplementationType,
  PrismaClient,
  RoleCode,
  UseCaseStatus,
} from '@prisma/client';

export const GOVERNANCE_ROLES: ReadonlyArray<{ code: RoleCode; description: string }> = [
  {
    code: RoleCode.citizen,
    description:
      'Adult citizen managing personal preventive-health profile, consents, and indicators',
  },
  {
    code: RoleCode.provider,
    description:
      'Authorized healthcare professional viewing scoped records of assigned citizens with consent',
  },
  {
    code: RoleCode.facility_user,
    description:
      'Authorized healthcare facility or pharmacy representative managing approved facility workflows',
  },
  {
    code: RoleCode.community_health_worker,
    description:
      'Approved community health worker supporting assigned citizens within consented scope',
  },
  {
    code: RoleCode.platform_admin,
    description:
      'Platform operator managing configuration and account status without automatic health-record access',
  },
];

export const GOVERNANCE_CONSENT_PURPOSES_V1: ReadonlyArray<{
  code: string;
  version: string;
  title: string;
  description: string;
  dataCategories: string[];
  isRequiredForOnboarding: boolean;
}> = [
  {
    code: 'health_input_storage',
    version: 'v1',
    title: 'Store self-reported lifestyle and health inputs',
    description:
      'Allows Albo to store your approved self-reported lifestyle and preventive health inputs.',
    dataCategories: ['lifestyle', 'activity', 'diet', 'sleep', 'health_history'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'preventive_risk_calculation',
    version: 'v1',
    title: 'Calculate non-diagnostic preventive risk indicators',
    description:
      'Allows Albo to evaluate your consented inputs using approved deterministic rules to generate non-diagnostic preventive risk indicators.',
    dataCategories: ['lifestyle', 'activity', 'diet', 'sleep', 'derived_risk_indicators'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'wellbeing_check_ins',
    version: 'v1',
    title: 'Store and safety-screen wellbeing check-ins',
    description:
      'Allows Albo to store structured wellbeing check-in responses and run deterministic safety screening.',
    dataCategories: ['wellbeing_check_ins'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'environmental_context',
    version: 'v1',
    title: 'Use area-level location for environmental context',
    description:
      'Allows Albo to link your administrative area with regional weather and air-quality observations.',
    dataCategories: ['area_location', 'environmental_observations'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'facility_location_search',
    version: 'v1',
    title: 'Search nearby healthcare facilities',
    description:
      'Allows Albo to use bounded search coordinates to locate nearby verified healthcare facilities.',
    dataCategories: ['bounded_search_location'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'provider_data_sharing',
    version: 'v1',
    title: 'Share permitted preventive data with assigned providers',
    description:
      'Allows an actively assigned healthcare provider or community health worker to view scoped preventive records.',
    dataCategories: ['lifestyle', 'derived_risk_indicators', 'provider_follow_ups'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'notifications_delivery',
    version: 'v1',
    title: 'Receive preventive reminders and notifications',
    description:
      'Allows Albo to deliver opt-in preventive reminders and status notifications via your selected channels.',
    dataCategories: ['notification_preferences'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'report_generation',
    version: 'v1',
    title: 'Generate personal preventive health summary reports',
    description:
      'Allows Albo to compile your consented records into downloadable personal summary reports.',
    dataCategories: ['lifestyle', 'derived_risk_indicators', 'reports'],
    isRequiredForOnboarding: false,
  },
  {
    code: 'assistant_conversations',
    version: 'v1',
    title: 'Use the safety-gated preventive health assistant',
    description:
      'Allows Albo to process bounded preventive health questions and explanations through the safety-screened assistant.',
    dataCategories: ['assistant_conversations', 'derived_risk_indicators'],
    isRequiredForOnboarding: false,
  },
];

export const GOVERNANCE_RISK_USE_CASES: ReadonlyArray<{
  code: string;
  name: string;
  description: string;
  intendedUse: string;
  excludedUse: string;
  requiredInputCategories: string[];
  status: UseCaseStatus;
  clinicalReviewStatus: ClinicalReviewStatus;
  ruleVersion: {
    version: string;
    implementationType: ImplementationType;
    configurationReference: string;
    effectiveFrom: Date | null;
    approvalStatus: ClinicalReviewStatus;
    limitations: string[];
    evaluationReference: string;
  };
}> = [
  {
    code: 'lifestyle_ncd_preventive',
    name: 'Preventive lifestyle and NCD risk-factor awareness indicator',
    description:
      'Deterministic weighted lifestyle indicator summarizing modifiable physical activity, tobacco, sleep, and nutrition habits.',
    intendedUse:
      'Personal preventive awareness and lifestyle reflection for authenticated adult citizens (18+) in Rwanda.',
    excludedUse:
      'Never for clinical diagnosis, 10-year event probability, medication prescribing, emergency triage, or denial of care.',
    requiredInputCategories: ['activity', 'lifestyle'],
    status: UseCaseStatus.approved,
    clinicalReviewStatus: ClinicalReviewStatus.under_review,
    ruleVersion: {
      version: 'rules-v1.0.0',
      implementationType: ImplementationType.weighted_score,
      configurationReference: 'ai-services/risk_engine/rules/lifestyle_ncd_v1_0_0.py',
      effectiveFrom: new Date('2026-11-19T00:00:00.000Z'),
      approvalStatus: ClinicalReviewStatus.under_review,
      limitations: [
        'This is a preventive risk indicator based on self-reported lifestyle information, not a medical diagnosis.',
        'Inputs were self-reported by the citizen and were not independently verified by a clinical measurement.',
      ],
      evaluationReference: 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#61',
    },
  },
  {
    code: 'malaria_exposure_preventive',
    name: 'Preventive malaria environmental and habit exposure indicator (Draft)',
    description:
      'Draft weighted exposure rubric combining regional rainfall/temperature context with preventive habits.',
    intendedUse: 'Preventive vector-exposure awareness (draft only).',
    excludedUse: 'Never a malaria diagnosis or substitute for parasitological testing.',
    requiredInputCategories: ['environmental_exposure', 'lifestyle'],
    status: UseCaseStatus.draft,
    clinicalReviewStatus: ClinicalReviewStatus.draft,
    ruleVersion: {
      version: 'rules-v0.1.0-draft',
      implementationType: ImplementationType.weighted_score,
      configurationReference: 'ai-services/risk_engine/rules/malaria_exposure_v0_1_0.py',
      effectiveFrom: null,
      approvalStatus: ClinicalReviewStatus.draft,
      limitations: [
        'Draft preventive exposure indicator; not clinically approved for production use.',
      ],
      evaluationReference: 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6',
    },
  },
  {
    code: 'respiratory_air_quality_preventive',
    name: 'Preventive respiratory and air-quality exposure indicator (Draft)',
    description:
      'Draft weighted exposure rubric combining regional air-quality observations with smoke/outdoor exposure habits.',
    intendedUse: 'Preventive air-quality exposure awareness (draft only).',
    excludedUse: 'Never a diagnosis of asthma, COPD, or acute respiratory infection.',
    requiredInputCategories: ['environmental_exposure', 'lifestyle'],
    status: UseCaseStatus.draft,
    clinicalReviewStatus: ClinicalReviewStatus.draft,
    ruleVersion: {
      version: 'rules-v0.1.0-draft',
      implementationType: ImplementationType.weighted_score,
      configurationReference: 'ai-services/risk_engine/rules/respiratory_air_quality_v0_1_0.py',
      effectiveFrom: null,
      approvalStatus: ClinicalReviewStatus.draft,
      limitations: [
        'Draft preventive air-quality indicator; not clinically approved for production use.',
      ],
      evaluationReference: 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6',
    },
  },
  {
    code: 'water_hygiene_preventive',
    name: 'Preventive water safety and hygiene exposure indicator (Draft)',
    description:
      'Draft deterministic rule set for preventive waterborne and hygiene exposure awareness.',
    intendedUse: 'Preventive water-safety and hygiene awareness (draft only).',
    excludedUse: 'Never a diagnosis of cholera or acute gastrointestinal illness.',
    requiredInputCategories: ['environmental_exposure', 'lifestyle'],
    status: UseCaseStatus.draft,
    clinicalReviewStatus: ClinicalReviewStatus.draft,
    ruleVersion: {
      version: 'rules-v0.1.0-draft',
      implementationType: ImplementationType.rule,
      configurationReference: 'ai-services/risk_engine/rules/water_hygiene_v0_1_0.py',
      effectiveFrom: null,
      approvalStatus: ClinicalReviewStatus.draft,
      limitations: [
        'Draft preventive water/hygiene indicator; not clinically approved for production use.',
      ],
      evaluationReference: 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6',
    },
  },
  {
    code: 'wellbeing_checkin_screener',
    name: 'Structured wellbeing check-in safety and stress screener (Draft)',
    description:
      'Deterministic safety and stress-pattern screener for structured wellbeing check-ins.',
    intendedUse: 'Safety-gated check-in reflection and crisis escalation routing.',
    excludedUse: 'Never a psychiatric or psychological diagnosis.',
    requiredInputCategories: ['lifestyle'],
    status: UseCaseStatus.draft,
    clinicalReviewStatus: ClinicalReviewStatus.draft,
    ruleVersion: {
      version: 'rules-v0.1.0-draft',
      implementationType: ImplementationType.rule,
      configurationReference: 'ai-services/risk_engine/rules/wellbeing_checkin_v0_1_0.py',
      effectiveFrom: null,
      approvalStatus: ClinicalReviewStatus.draft,
      limitations: ['Deterministic wellbeing check-in screener; not a mental-health diagnosis.'],
      evaluationReference: 'docs/04-artificial-intelligence/MODEL_DOCUMENTATION.md#6',
    },
  },
  {
    code: 'regional_area_advisory_fusion',
    name: 'De-identified regional preventive advisory fusion (Draft)',
    description:
      'Non-diagnostic k-anonymity-enforced regional preventive advisory fusion combining area syndromic counts and meteorological/air-quality observations (ADR-021).',
    intendedUse:
      'De-identified district/area preventive advisory generation above k-anonymity threshold.',
    excludedUse:
      'Never an individual medical diagnosis or official Ministry of Health / RBC outbreak declaration.',
    requiredInputCategories: ['environmental_exposure'],
    status: UseCaseStatus.draft,
    clinicalReviewStatus: ClinicalReviewStatus.draft,
    ruleVersion: {
      version: 'regional-fusion-v0.1.0-draft',
      implementationType: ImplementationType.rule,
      configurationReference: 'ai-services/risk_engine/regional_fusion.py',
      effectiveFrom: null,
      approvalStatus: ClinicalReviewStatus.draft,
      limitations: [
        'Non-diagnostic area preventive advisory; enforces k-anonymity suppression and never constitutes an official Ministry of Health or RBC outbreak declaration.',
      ],
      evaluationReference: 'docs/06-technical-decisions/DECISIONS.md#adr-021',
    },
  },
];

export type GovernanceFeatureKey =
  'checkins' | 'assistant' | 'provider_portal' | 'regional_advisories';

export const GOVERNANCE_RUNTIME_FEATURES: ReadonlyArray<GovernanceFeatureKey> = [
  'checkins',
  'assistant',
  'provider_portal',
  'regional_advisories',
];

export const GOVERNANCE_SIGNOFFS: ReadonlyArray<{
  code: string;
  title: string;
  category: 'clinical_safety' | 'legal_privacy' | 'public_health' | 'operations_vendor';
  description: string;
  requiredForFeatures: GovernanceFeatureKey[];
}> = [
  {
    code: 'OPEN-006',
    title: 'Clinical reviewers & Rwanda emergency / self-harm escalation directory (FR-024)',
    category: 'clinical_safety',
    description:
      'Named qualified health/clinical reviewer sign-off on production scoring rules and verified Rwanda emergency, ambulance, and mental-health helpline contacts.',
    requiredForFeatures: ['checkins', 'assistant'],
  },
  {
    code: 'OPEN-007',
    title: 'Rwanda Law N° 058/2021 compliance, NCSA registration & hosting residency',
    category: 'legal_privacy',
    description:
      'Confirmed legal controller entity, Data Protection Officer, NCSA registration, final production consent wording, 48-hour breach procedure, and authorized hosting residency.',
    requiredForFeatures: ['checkins', 'assistant', 'provider_portal', 'regional_advisories'],
  },
  {
    code: 'OPEN-008',
    title: 'Data retention periods, deletion grace period & consent-withdrawal effects',
    category: 'legal_privacy',
    description:
      'Approved retention durations per data category, backup expiry cycle, and verified conservative consent-withdrawal enforcement.',
    requiredForFeatures: ['checkins', 'assistant', 'provider_portal', 'regional_advisories'],
  },
  {
    code: 'OPEN-009',
    title: 'First-release provider portal inclusion vs. facility discovery only',
    category: 'clinical_safety',
    description:
      'Formal release decision authorizing scoped provider portal access, strict FR-045 citizen confirmation, and clinical follow-up workflows.',
    requiredForFeatures: ['provider_portal'],
  },
  {
    code: 'OPEN-010',
    title: 'Rwanda facility, map, weather, air-quality & notification vendor contracts',
    category: 'operations_vendor',
    description:
      'Approved production Rwanda facility registry, OSRM routing, meteorological/air-quality data endpoints, and SMTP/SMS/push gateway credentials.',
    requiredForFeatures: ['regional_advisories'],
  },
  {
    code: 'OPEN-011',
    title: 'AI assistant first-release inclusion & Stage-1 vs. Stage-2 provider selection',
    category: 'clinical_safety',
    description:
      'Approved AI assistant launch mode (template_stage1 vs. residency-approved openai_compatible endpoint) and pre-release safety evaluation sign-off.',
    requiredForFeatures: ['assistant'],
  },
  {
    code: 'OPEN-012',
    title: 'Production hosting infrastructure, S3, secret manager, observability & RPO/RTO',
    category: 'operations_vendor',
    description:
      'Approved production container hosting, object storage, secret manager, redacted observability backend, and verified backup recovery targets.',
    requiredForFeatures: ['checkins', 'assistant', 'provider_portal', 'regional_advisories'],
  },
  {
    code: 'OPEN-013',
    title: 'MoH/RBC public-health governance, k-anonymity threshold & clinic intake approval',
    category: 'public_health',
    description:
      'Approved MoH/RBC public-health governance policy, minimum area k-anonymity threshold (k >= 5), allowlisted preventive domains, and validated environmental-area fusion rules.',
    requiredForFeatures: ['regional_advisories'],
  },
];

export interface ReferenceCatalogSeedSummary {
  rolesCount: number;
  consentPurposesCount: number;
  riskUseCasesCount: number;
  governanceSignoffsCount: number;
}

/**
 * Production-safe idempotent bootstrap of non-PII governance reference catalogs
 * (`roles`, `consent_purposes` v1, `risk_use_cases`, `rule_model_versions`,
 * `governance_signoffs` OPEN-006..OPEN-013, and `runtime_feature_flags`).
 */
export async function seedReferenceCatalogs(
  prisma: PrismaClient,
): Promise<ReferenceCatalogSeedSummary> {
  for (const role of GOVERNANCE_ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { description: role.description },
      create: {
        code: role.code,
        description: role.description,
      },
    });
  }

  for (const purpose of GOVERNANCE_CONSENT_PURPOSES_V1) {
    await prisma.consentPurpose.upsert({
      where: {
        code_version: {
          code: purpose.code,
          version: purpose.version,
        },
      },
      update: {
        title: purpose.title,
        description: purpose.description,
        dataCategories: purpose.dataCategories,
        isRequiredForOnboarding: purpose.isRequiredForOnboarding,
        status: ConsentPurposeStatus.active,
      },
      create: {
        code: purpose.code,
        version: purpose.version,
        title: purpose.title,
        description: purpose.description,
        dataCategories: purpose.dataCategories,
        isRequiredForOnboarding: purpose.isRequiredForOnboarding,
        status: ConsentPurposeStatus.active,
      },
    });
  }

  for (const useCase of GOVERNANCE_RISK_USE_CASES) {
    const upsertedUseCase = await prisma.riskUseCase.upsert({
      where: { code: useCase.code },
      update: {
        name: useCase.name,
        description: useCase.description,
        intendedUse: useCase.intendedUse,
        excludedUse: useCase.excludedUse,
        requiredInputCategories: useCase.requiredInputCategories,
        status: useCase.status,
        clinicalReviewStatus: useCase.clinicalReviewStatus,
      },
      create: {
        code: useCase.code,
        name: useCase.name,
        description: useCase.description,
        intendedUse: useCase.intendedUse,
        excludedUse: useCase.excludedUse,
        requiredInputCategories: useCase.requiredInputCategories,
        status: useCase.status,
        clinicalReviewStatus: useCase.clinicalReviewStatus,
      },
    });

    await prisma.ruleModelVersion.upsert({
      where: {
        riskUseCaseId_version: {
          riskUseCaseId: upsertedUseCase.id,
          version: useCase.ruleVersion.version,
        },
      },
      update: {
        implementationType: useCase.ruleVersion.implementationType,
        configurationReference: useCase.ruleVersion.configurationReference,
        effectiveFrom: useCase.ruleVersion.effectiveFrom,
        approvalStatus: useCase.ruleVersion.approvalStatus,
        limitations: useCase.ruleVersion.limitations,
        evaluationReference: useCase.ruleVersion.evaluationReference,
      },
      create: {
        riskUseCaseId: upsertedUseCase.id,
        version: useCase.ruleVersion.version,
        implementationType: useCase.ruleVersion.implementationType,
        configurationReference: useCase.ruleVersion.configurationReference,
        effectiveFrom: useCase.ruleVersion.effectiveFrom,
        approvalStatus: useCase.ruleVersion.approvalStatus,
        limitations: useCase.ruleVersion.limitations,
        evaluationReference: useCase.ruleVersion.evaluationReference,
      },
    });
  }

  for (const gate of GOVERNANCE_SIGNOFFS) {
    await prisma.governanceSignoff.upsert({
      where: { code: gate.code },
      update: {
        title: gate.title,
        category: gate.category,
        description: gate.description,
        requiredForFeatures: gate.requiredForFeatures,
      },
      create: {
        code: gate.code,
        title: gate.title,
        category: gate.category,
        description: gate.description,
        requiredForFeatures: gate.requiredForFeatures,
      },
    });
  }

  for (const featureKey of GOVERNANCE_RUNTIME_FEATURES) {
    await prisma.runtimeFeatureFlag.upsert({
      where: { featureKey },
      update: {},
      create: {
        featureKey,
        enabled: false,
      },
    });
  }

  return {
    rolesCount: GOVERNANCE_ROLES.length,
    consentPurposesCount: GOVERNANCE_CONSENT_PURPOSES_V1.length,
    riskUseCasesCount: GOVERNANCE_RISK_USE_CASES.length,
    governanceSignoffsCount: GOVERNANCE_SIGNOFFS.length,
  };
}
