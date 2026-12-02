import { DataSourceType, FacilityStatus, FacilityType, PrismaClient } from '@prisma/client';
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
