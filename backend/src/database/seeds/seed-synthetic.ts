import {
  AccountStatus,
  DataSourceType,
  FacilityStatus,
  FacilityType,
  IdentitySubjectStatus,
  MembershipStatus,
  OrganizationStatus,
  PreventiveConditionDomain,
  PrismaClient,
  RoleCode,
} from '@prisma/client';
import { assertNonProduction } from '@common/utils/environment.util';
import { seedReferenceCatalogs } from './seed-reference-catalogs';

const SYNTHETIC_DATA_SOURCES: ReadonlyArray<{
  code: string;
  name: string;
  sourceType: DataSourceType;
  owner: string;
  purpose: string;
  trustStatus: string;
  isCalculationApproved: boolean;
  termsReference: string;
}> = [
  {
    code: 'rwanda_synthetic_facility_registry',
    name: 'Albo Synthetic Rwanda Healthcare Facility Directory',
    sourceType: DataSourceType.verified_facility_registry,
    owner: 'Albo Engineering Sandbox (Synthetic)',
    purpose: 'Synthetic facility discovery, directions, and referral testing across Rwanda',
    trustStatus: 'verified_synthetic',
    isCalculationApproved: false,
    termsReference: 'SYNTHETIC-ONLY-DP-005',
  },
  {
    code: 'rwanda_synthetic_meteo_sandbox',
    name: 'Albo Synthetic Rwanda Meteorological Sandbox Feed',
    sourceType: DataSourceType.verified_environmental_adapter,
    owner: 'Albo Engineering Sandbox (Synthetic)',
    purpose: 'Area-level synthetic temperature, humidity, and rainfall observations',
    trustStatus: 'verified_synthetic',
    isCalculationApproved: true,
    termsReference: 'SYNTHETIC-ONLY-DP-005',
  },
  {
    code: 'rwanda_synthetic_air_quality_sandbox',
    name: 'Albo Synthetic Rwanda Air Quality Sandbox Feed',
    sourceType: DataSourceType.verified_environmental_adapter,
    owner: 'Albo Engineering Sandbox (Synthetic)',
    purpose: 'Area-level synthetic PM2.5 and AQI environmental context observations',
    trustStatus: 'verified_synthetic',
    isCalculationApproved: true,
    termsReference: 'SYNTHETIC-ONLY-DP-005',
  },
];

const SYNTHETIC_FACILITIES: ReadonlyArray<{
  sourceReference: string;
  name: string;
  facilityType: FacilityType;
  address: string;
  administrativeAreaCode: string;
  latitude: number;
  longitude: number;
  contactPhone: string;
  contactEmail: string;
  openingHoursSummary: string;
  services: ReadonlyArray<{ serviceCode: string; serviceName: string }>;
}> = [
  {
    sourceReference: 'SYN-RW-FAC-KGL-001',
    name: 'Synthetic Gasabo Preventive Referral Hospital (Fixture)',
    facilityType: FacilityType.hospital,
    address: 'KG 544 Synthetic Health Ave, Gasabo, Kigali (Synthetic Fixture)',
    administrativeAreaCode: 'RW-01-GASABO',
    latitude: -1.9441,
    longitude: 30.0619,
    contactPhone: '+250780000101',
    contactEmail: 'gasabo-hospital.synthetic@example.invalid',
    openingHoursSummary: '24/7 Emergency & Mon-Fri 08:00-17:00 Outpatient',
    services: [
      { serviceCode: 'primary_care', serviceName: 'Primary Preventive Care' },
      {
        serviceCode: 'ncd_preventive_screening',
        serviceName: 'NCD Lifestyle & Preventive Screening',
      },
      { serviceCode: 'emergency_care', serviceName: '24/7 Emergency Care' },
    ],
  },
  {
    sourceReference: 'SYN-RW-FAC-KGL-002',
    name: 'Synthetic Nyarugenge Community Health Center (Fixture)',
    facilityType: FacilityType.health_center,
    address: 'KN 120 Synthetic Wellness Rd, Nyarugenge, Kigali (Synthetic Fixture)',
    administrativeAreaCode: 'RW-01-NYARUGENGE',
    latitude: -1.9536,
    longitude: 30.0606,
    contactPhone: '+250780000102',
    contactEmail: 'nyarugenge-hc.synthetic@example.invalid',
    openingHoursSummary: 'Mon-Sat 07:30-18:00',
    services: [
      { serviceCode: 'primary_care', serviceName: 'Primary Preventive Care' },
      {
        serviceCode: 'tobacco_cessation_support',
        serviceName: 'Preventive Lifestyle & Tobacco Cessation Counseling',
      },
    ],
  },
  {
    sourceReference: 'SYN-RW-FAC-HUY-003',
    name: 'Synthetic Huye Mental Wellness & Support Center (Fixture)',
    facilityType: FacilityType.mental_health_center,
    address: 'SH 10 Synthetic Campus Blvd, Huye, Southern Province (Synthetic Fixture)',
    administrativeAreaCode: 'RW-05-HUYE',
    latitude: -2.5967,
    longitude: 29.7394,
    contactPhone: '+250780000103',
    contactEmail: 'huye-wellness.synthetic@example.invalid',
    openingHoursSummary: 'Mon-Sun 08:00-20:00 & Crisis Referral Desk',
    services: [
      {
        serviceCode: 'mental_health_support',
        serviceName: 'Psychosocial & Mental Wellbeing Support',
      },
      { serviceCode: 'primary_care', serviceName: 'General Preventive Consultation' },
    ],
  },
  {
    sourceReference: 'SYN-RW-FAC-MUS-004',
    name: 'Synthetic Musanze Preventive Community Pharmacy (Fixture)',
    facilityType: FacilityType.pharmacy,
    address: 'RN 4 Synthetic Virunga St, Musanze, Northern Province (Synthetic Fixture)',
    administrativeAreaCode: 'RW-03-MUSANZE',
    latitude: -1.4998,
    longitude: 29.635,
    contactPhone: '+250780000104',
    contactEmail: 'musanze-pharmacy.synthetic@example.invalid',
    openingHoursSummary: 'Mon-Sun 08:00-21:00',
    services: [
      {
        serviceCode: 'pharmacy_guidance',
        serviceName: 'Pharmacist Preventive Health Guidance',
      },
      {
        serviceCode: 'ncd_preventive_screening',
        serviceName: 'Blood Pressure & Preventive Wellness Check',
      },
    ],
  },
];

export interface SyntheticSeedSummary {
  rolesCount: number;
  consentPurposesCount: number;
  riskUseCasesCount: number;
  dataSourcesCount: number;
  facilitiesCount: number;
}

/**
 * Idempotently seeds approved governance reference catalogs plus non-production synthetic data sources
 * and synthetic Rwanda facilities. Refuses to execute when `NODE_ENV === 'production'`.
 */
export async function seedSyntheticBaseline(
  prisma: PrismaClient,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): Promise<SyntheticSeedSummary> {
  assertNonProduction('seedSyntheticBaseline', nodeEnv);

  const refSummary = await seedReferenceCatalogs(prisma);
  const verifiedAt = new Date('2026-11-24T00:00:00.000Z');

  let facilityRegistrySourceId = '';
  for (const ds of SYNTHETIC_DATA_SOURCES) {
    const upsertedSource = await prisma.dataSource.upsert({
      where: { code: ds.code },
      update: {
        name: ds.name,
        sourceType: ds.sourceType,
        owner: ds.owner,
        purpose: ds.purpose,
        trustStatus: ds.trustStatus,
        isCalculationApproved: ds.isCalculationApproved,
        termsReference: ds.termsReference,
        lastReviewedAt: verifiedAt,
      },
      create: {
        code: ds.code,
        name: ds.name,
        sourceType: ds.sourceType,
        owner: ds.owner,
        purpose: ds.purpose,
        trustStatus: ds.trustStatus,
        isCalculationApproved: ds.isCalculationApproved,
        termsReference: ds.termsReference,
        lastReviewedAt: verifiedAt,
      },
    });

    if (ds.code === 'rwanda_synthetic_facility_registry') {
      facilityRegistrySourceId = upsertedSource.id;
    }
  }

  for (const fac of SYNTHETIC_FACILITIES) {
    const upsertedFacility = await prisma.facility.upsert({
      where: {
        dataSourceId_sourceReference: {
          dataSourceId: facilityRegistrySourceId,
          sourceReference: fac.sourceReference,
        },
      },
      update: {
        name: fac.name,
        facilityType: fac.facilityType,
        status: FacilityStatus.active,
        address: fac.address,
        administrativeAreaCode: fac.administrativeAreaCode,
        latitude: fac.latitude,
        longitude: fac.longitude,
        contactPhone: fac.contactPhone,
        contactEmail: fac.contactEmail,
        openingHoursSummary: fac.openingHoursSummary,
        lastVerifiedAt: verifiedAt,
        verificationNote: '100% synthetic fixture for automated testing and local development',
      },
      create: {
        name: fac.name,
        facilityType: fac.facilityType,
        status: FacilityStatus.active,
        address: fac.address,
        administrativeAreaCode: fac.administrativeAreaCode,
        latitude: fac.latitude,
        longitude: fac.longitude,
        contactPhone: fac.contactPhone,
        contactEmail: fac.contactEmail,
        openingHoursSummary: fac.openingHoursSummary,
        dataSourceId: facilityRegistrySourceId,
        sourceReference: fac.sourceReference,
        lastVerifiedAt: verifiedAt,
        verificationNote: '100% synthetic fixture for automated testing and local development',
      },
    });

    for (const svc of fac.services) {
      await prisma.facilityService.upsert({
        where: {
          facilityId_serviceCode: {
            facilityId: upsertedFacility.id,
            serviceCode: svc.serviceCode,
          },
        },
        update: {
          serviceName: svc.serviceName,
          status: 'active',
          lastVerifiedAt: verifiedAt,
        },
        create: {
          facilityId: upsertedFacility.id,
          serviceCode: svc.serviceCode,
          serviceName: svc.serviceName,
          status: 'active',
          lastVerifiedAt: verifiedAt,
        },
      });
    }
  }

  return {
    rolesCount: refSummary.rolesCount,
    consentPurposesCount: refSummary.consentPurposesCount,
    riskUseCasesCount: refSummary.riskUseCasesCount,
    dataSourcesCount: SYNTHETIC_DATA_SOURCES.length,
    facilitiesCount: SYNTHETIC_FACILITIES.length,
  };
}

export interface SyntheticDevPersonasSummary {
  personasCount: number;
  organizationId: string;
  checkinCode: string;
  areaObservationsCount: number;
}

const SYNTHETIC_DEV_PERSONAS: ReadonlyArray<{
  externalSubjectId: string;
  displayName: string;
  birthYear: number;
  administrativeAreaCode: string;
  roles: ReadonlyArray<RoleCode>;
}> = [
  {
    externalSubjectId: 'sub_synthetic_citizen_001',
    displayName: 'Amina Uwase (Synthetic)',
    birthYear: 1994,
    administrativeAreaCode: 'RW-01-GASABO',
    roles: [RoleCode.citizen],
  },
  {
    externalSubjectId: 'sub_synthetic_provider_001',
    displayName: 'Dr. Jean Habimana (Synthetic)',
    birthYear: 1985,
    administrativeAreaCode: 'RW-01-GASABO',
    roles: [RoleCode.citizen, RoleCode.provider],
  },
  {
    externalSubjectId: 'sub_synthetic_facility_001',
    displayName: 'Gasabo Clinic Official (Synthetic)',
    birthYear: 1988,
    administrativeAreaCode: 'RW-01-GASABO',
    roles: [RoleCode.citizen, RoleCode.facility_user],
  },
  {
    externalSubjectId: 'sub_synthetic_admin_001',
    displayName: 'Albo Platform Admin (Synthetic)',
    birthYear: 1982,
    administrativeAreaCode: 'RW-01-GASABO',
    roles: [RoleCode.citizen, RoleCode.platform_admin],
  },
];

/**
 * Idempotently seeds the four non-production synthetic dev-auth personas matching
 * `frontend/src/app/api/dev-auth/token/route.ts`, an active admin-approved health center
 * (`ALBO-GASABO-4821`), staff memberships, and zero-PII aggregate area observations.
 * Refuses to execute when `NODE_ENV === 'production'`.
 */
export async function seedSyntheticDevPersonas(
  prisma: PrismaClient,
  options?: {
    nodeEnv?: string;
    issuer?: string;
  },
): Promise<SyntheticDevPersonasSummary> {
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV;
  assertNonProduction('seedSyntheticDevPersonas', nodeEnv);

  const issuer = options?.issuer ?? process.env.JWT_ISSUER ?? 'https://auth.synthetic.albo.invalid';
  const now = new Date();

  const roles = await prisma.role.findMany();
  const roleIdByCode = new Map(roles.map((r) => [r.code, r.id]));

  const accountIdBySubject = new Map<string, string>();

  for (const persona of SYNTHETIC_DEV_PERSONAS) {
    const existingSubject = await prisma.identitySubject.findUnique({
      where: {
        provider_externalSubjectId: {
          provider: issuer,
          externalSubjectId: persona.externalSubjectId,
        },
      },
      include: { userAccount: true },
    });

    let userAccountId: string;
    if (existingSubject?.userAccount) {
      userAccountId = existingSubject.userAccount.id;
      await prisma.userAccount.update({
        where: { id: userAccountId },
        data: { accountStatus: AccountStatus.active },
      });
      await prisma.userProfile.upsert({
        where: { userAccountId },
        update: {
          displayName: persona.displayName,
          birthYear: persona.birthYear,
          administrativeAreaCode: persona.administrativeAreaCode,
        },
        create: {
          userAccountId,
          displayName: persona.displayName,
          birthYear: persona.birthYear,
          administrativeAreaCode: persona.administrativeAreaCode,
        },
      });
    } else {
      const created = await prisma.identitySubject.create({
        data: {
          provider: issuer,
          externalSubjectId: persona.externalSubjectId,
          status: IdentitySubjectStatus.active,
          lastSeenAt: now,
          userAccount: {
            create: {
              accountStatus: AccountStatus.active,
              preferredLanguage: 'en',
              timezone: 'Africa/Kigali',
              profile: {
                create: {
                  displayName: persona.displayName,
                  birthYear: persona.birthYear,
                  administrativeAreaCode: persona.administrativeAreaCode,
                },
              },
              notificationPreference: {
                create: {
                  inAppEnabled: true,
                  emailEnabled: false,
                  smsEnabled: false,
                  pushEnabled: false,
                  enabledCategories: [],
                },
              },
            },
          },
        },
        include: { userAccount: true },
      });
      userAccountId = created.userAccount!.id;
    }

    for (const roleCode of persona.roles) {
      const roleId = roleIdByCode.get(roleCode);
      if (!roleId) continue;
      const activeGrant = await prisma.userRole.findFirst({
        where: { userAccountId, roleId, revokedAt: null },
      });
      if (!activeGrant) {
        await prisma.userRole.create({
          data: { userAccountId, roleId },
        });
      }
    }

    accountIdBySubject.set(persona.externalSubjectId, userAccountId);
  }

  const checkinCode = 'ALBO-GASABO-4821';
  const org = await prisma.organization.upsert({
    where: { checkinCode },
    update: {
      name: 'Synthetic Gasabo Community Health Centre',
      organizationType: 'health_center',
      administrativeAreaCode: 'RW-01-GASABO',
      status: OrganizationStatus.active,
    },
    create: {
      name: 'Synthetic Gasabo Community Health Centre',
      organizationType: 'health_center',
      administrativeAreaCode: 'RW-01-GASABO',
      checkinCode,
      status: OrganizationStatus.active,
    },
  });

  const providerUserId = accountIdBySubject.get('sub_synthetic_provider_001')!;
  const facilityUserId = accountIdBySubject.get('sub_synthetic_facility_001')!;

  for (const [userAccountId, roleCode] of [
    [providerUserId, RoleCode.provider],
    [facilityUserId, RoleCode.facility_user],
  ] as const) {
    const existingMembership = await prisma.organizationMembership.findFirst({
      where: {
        organizationId: org.id,
        userAccountId,
        roleCode,
        status: MembershipStatus.active,
      },
    });
    if (!existingMembership) {
      await prisma.organizationMembership.create({
        data: {
          organizationId: org.id,
          userAccountId,
          roleCode,
          status: MembershipStatus.active,
        },
      });
    }
  }

  await prisma.providerProfile.upsert({
    where: { userAccountId: providerUserId },
    update: {
      specialtyTags: ['preventive_medicine', 'primary_care'],
      publicDirectoryVisible: true,
      organizationId: org.id,
      licenseVerifiedAt: now,
    },
    create: {
      userAccountId: providerUserId,
      specialtyTags: ['preventive_medicine', 'primary_care'],
      publicDirectoryVisible: true,
      organizationId: org.id,
      licenseVerifiedAt: now,
    },
  });

  const batchReference = 'SYN-SEED-GASABO-V1';
  const existingBatchCount = await prisma.facilityAreaObservation.count({
    where: { batchReference },
  });
  if (existingBatchCount === 0) {
    const syntheticObservations: ReadonlyArray<{
      areaCode: string;
      conditionDomain: PreventiveConditionDomain;
      caseCount: number;
    }> = [
      {
        areaCode: 'RW-01-GASABO',
        conditionDomain: PreventiveConditionDomain.malaria_vector_borne,
        caseCount: 14,
      },
      {
        areaCode: 'RW-01-GASABO',
        conditionDomain: PreventiveConditionDomain.respiratory_air_quality,
        caseCount: 9,
      },
      {
        areaCode: 'RW-01-KICUKIRO',
        conditionDomain: PreventiveConditionDomain.water_hygiene,
        caseCount: 7,
      },
    ];
    for (const obs of syntheticObservations) {
      await prisma.facilityAreaObservation.create({
        data: {
          organizationId: org.id,
          submittedById: facilityUserId,
          areaCode: obs.areaCode,
          conditionDomain: obs.conditionDomain,
          caseCount: obs.caseCount,
          facilityName: org.name,
          facilityType: 'health_center',
          batchReference,
        },
      });
    }
  }

  const areaObservationsCount = await prisma.facilityAreaObservation.count({
    where: { batchReference },
  });

  return {
    personasCount: SYNTHETIC_DEV_PERSONAS.length,
    organizationId: org.id,
    checkinCode,
    areaObservationsCount,
  };
}
