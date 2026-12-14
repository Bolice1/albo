import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MembershipStatus, RoleCode } from '@prisma/client';
import request from 'supertest';
import { AppConfigService } from '@config/app-config.service';
import { PrismaService } from '@database/prisma.service';
import { RedisService } from '@database/redis.service';
import { seedSyntheticBaseline, seedSyntheticDevPersonas } from '@database/seeds/seed-synthetic';
import { signSyntheticTestJwt } from '@integrations/identity/oidc-jwt-verifier.service';
import { AppModule } from '../../src/app.module';
import { configureHttpApplication } from '../../src/bootstrap';
import {
  applySyntheticTestEnv,
  resetTestDatabase,
  SYNTHETIC_TEST_ENV,
} from '../helpers/test-env.helper';

describe('Phase 3: clinic portal, strict FR-045 confirmations, regional advisories, admin lifecycle', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let configService: AppConfigService;

  const mintToken = (subject: string): Promise<string> =>
    signSyntheticTestJwt({
      subject,
      secret: SYNTHETIC_TEST_ENV.JWT_HS256_SECRET,
      issuer: SYNTHETIC_TEST_ENV.JWT_ISSUER,
      audience: SYNTHETIC_TEST_ENV.JWT_AUDIENCE,
    });

  async function bootstrapUser(
    subject: string,
    roles: RoleCode[] = [],
  ): Promise<{ token: string; id: string }> {
    const token = await mintToken(subject);
    const res = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const id = res.body.data.id as string;
    for (const code of roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code } });
      await prisma.userRole.create({ data: { userAccountId: id, roleId: role.id } });
    }
    return { token, id };
  }

  const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

  async function setupClinic() {
    const admin = await bootstrapUser('synthetic-p3-admin', [RoleCode.platform_admin]);
    const citizen = await bootstrapUser('synthetic-p3-citizen');
    const provider = await bootstrapUser('synthetic-p3-provider', [RoleCode.provider]);
    const facility = await bootstrapUser('synthetic-p3-facility', [RoleCode.facility_user]);
    const outsider = await bootstrapUser('synthetic-p3-outsider-facility', [
      RoleCode.facility_user,
    ]);

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/admin/organizations')
      .set(...auth(admin.token))
      .send({
        name: 'Synthetic Gasabo Test Clinic',
        organization_type: 'clinic',
        administrative_area_code: 'RW-01-GASABO',
      })
      .expect(201);
    const orgId = orgRes.body.data.id as string;
    expect(orgRes.body.data.checkin_code).toMatch(/^ALBO-/);

    const otherOrg = await prisma.organization.create({
      data: { name: 'Synthetic Other Clinic', organizationType: 'clinic' },
    });
    for (const [orgRef, user, roleCode] of [
      [orgId, provider.id, RoleCode.provider],
      [orgId, facility.id, RoleCode.facility_user],
      [otherOrg.id, outsider.id, RoleCode.facility_user],
    ] as const) {
      await prisma.organizationMembership.create({
        data: {
          organizationId: orgRef,
          userAccountId: user,
          roleCode,
          status: MembershipStatus.active,
        },
      });
    }
    await prisma.providerProfile.create({
      data: {
        userAccountId: provider.id,
        specialtyTags: ['preventive_medicine'],
        publicDirectoryVisible: true,
        organizationId: orgId,
        licenseVerifiedAt: new Date(),
      },
    });
    for (const purpose of [
      'health_input_storage',
      'preventive_risk_calculation',
      'provider_data_sharing',
    ]) {
      await request(app.getHttpServer())
        .post('/api/v1/me/consents')
        .set(...auth(citizen.token))
        .send({ purpose_code: purpose, version: 'v1' })
        .expect(201);
    }
    return {
      admin,
      citizen,
      provider,
      facility,
      outsider,
      orgId,
      checkinCode: orgRes.body.data.checkin_code as string,
    };
  }

  beforeAll(async () => {
    applySyntheticTestEnv({
      FEATURE_PROVIDER_PORTAL_ENABLED: 'true',
      FEATURE_REGIONAL_ADVISORIES_ENABLED: 'true',
      REGIONAL_K_ANONYMITY_THRESHOLD: '5',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register()],
    }).compile();
    app = moduleRef.createNestApplication({ bufferLogs: true });
    configureHttpApplication(app);
    await app.init();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
    configService = app.get(AppConfigService);
  });

  beforeEach(async () => {
    await redis.getClient().flushdb();
    await resetTestDatabase(prisma);
    await seedSyntheticBaseline(prisma, 'test');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('exposes public feature flags', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/features').expect(200);
    const flags = res.body.data ?? res.body;
    expect(flags.provider_portal).toBe(true);
  });

  it('enforces strict FR-045: pending -> 404, confirmed -> 200, revoked -> 404', async () => {
    const ctx = await setupClinic();
    const created = await request(app.getHttpServer())
      .post('/api/v1/admin/provider-assignments')
      .set(...auth(ctx.admin.token))
      .send({
        provider_user_id: ctx.provider.id,
        citizen_user_id: ctx.citizen.id,
        organization_id: ctx.orgId,
        allowed_scopes: ['view_summary', 'record_follow_up'],
      })
      .expect(201);
    const assignmentId = created.body.data.id as string;
    expect(created.body.data.confirmation_status).toBe('pending');

    const overviewPath = `/api/v1/provider/citizens/${ctx.citizen.id}/overview`;
    await request(app.getHttpServer())
      .get(overviewPath)
      .set(...auth(ctx.provider.token))
      .expect(404);

    const pending = await request(app.getHttpServer())
      .get('/api/v1/me/provider-confirmations')
      .set(...auth(ctx.citizen.token))
      .expect(200);
    expect(JSON.stringify(pending.body)).toContain(assignmentId);

    await request(app.getHttpServer())
      .post(`/api/v1/me/provider-confirmations/${assignmentId}`)
      .set(...auth(ctx.citizen.token))
      .send({ decision: 'confirmed' })
      .expect(200);
    await request(app.getHttpServer())
      .get(overviewPath)
      .set(...auth(ctx.provider.token))
      .expect(200);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/admin/provider-assignments')
      .set(...auth(ctx.admin.token))
      .expect(200);
    expect(listed.body.data[0].confirmation_status).toBe('confirmed');

    await request(app.getHttpServer())
      .post(`/api/v1/me/provider-confirmations/${assignmentId}`)
      .set(...auth(ctx.citizen.token))
      .send({ decision: 'revoked' })
      .expect(200);
    await request(app.getHttpServer())
      .get(overviewPath)
      .set(...auth(ctx.provider.token))
      .expect(404);
  });

  it('supports clinic QR lookup, immediate-confirm check-in, and facility isolation with zero-PHI activity', async () => {
    const ctx = await setupClinic();

    const lookup = await request(app.getHttpServer())
      .get(`/api/v1/clinics/by-code/${ctx.checkinCode}`)
      .set(...auth(ctx.citizen.token))
      .expect(200);
    expect(JSON.stringify(lookup.body)).toContain(ctx.provider.id);
    await request(app.getHttpServer())
      .get('/api/v1/clinics/by-code/ALBO-UNKNOWN-0000')
      .set(...auth(ctx.citizen.token))
      .expect(404);

    const connect = await request(app.getHttpServer())
      .post('/api/v1/me/clinic-connect')
      .set(...auth(ctx.citizen.token))
      .send({
        clinic_code: ctx.checkinCode,
        provider_id: ctx.provider.id,
        allowed_scopes: ['view_summary', 'record_follow_up'],
      })
      .expect(201);
    expect(connect.body.data.confirmation_status ?? connect.body.data.status).toBeDefined();
    await request(app.getHttpServer())
      .get(`/api/v1/provider/citizens/${ctx.citizen.id}/overview`)
      .set(...auth(ctx.provider.token))
      .expect(200);

    const providers = await request(app.getHttpServer())
      .get('/api/v1/facility/providers')
      .set(...auth(ctx.facility.token))
      .expect(200);
    expect(JSON.stringify(providers.body)).toContain(ctx.provider.id);
    const outsiderProviders = await request(app.getHttpServer())
      .get('/api/v1/facility/providers')
      .set(...auth(ctx.outsider.token))
      .expect(200);
    expect(JSON.stringify(outsiderProviders.body)).not.toContain(ctx.provider.id);

    const activity = await request(app.getHttpServer())
      .get('/api/v1/facility/activity')
      .set(...auth(ctx.facility.token))
      .expect(200);
    expect(JSON.stringify(activity.body)).not.toContain(ctx.citizen.id);
  });

  it('records provider observations without mutating citizen health inputs', async () => {
    const ctx = await setupClinic();
    await prisma.providerAssignment.create({
      data: {
        providerUserId: ctx.provider.id,
        citizenUserId: ctx.citizen.id,
        organizationId: ctx.orgId,
        allowedScopes: ['view_summary', 'view_health_inputs', 'record_follow_up'],
        status: 'active',
        confirmationStatus: 'confirmed',
        startsAt: new Date(Date.now() - 60_000),
        createdById: ctx.provider.id,
      },
    });
    const before = await prisma.healthInput.count();
    await request(app.getHttpServer())
      .post(`/api/v1/provider/citizens/${ctx.citizen.id}/observations`)
      .set(...auth(ctx.provider.token))
      .send({
        condition_domain: 'malaria_vector_borne',
        observation_summary: 'Synthetic observation: reported fever and bed net absence.',
      })
      .expect(201);
    expect(await prisma.healthInput.count()).toBe(before);
    expect(await prisma.providerObservation.count()).toBe(1);
    const overview = await request(app.getHttpServer())
      .get(`/api/v1/provider/citizens/${ctx.citizen.id}/overview`)
      .set(...auth(ctx.provider.token))
      .expect(200);
    expect(overview.body.data.provider_observations).toHaveLength(1);
  });

  it('validates zero-PII CSV batches and gates /me/area-check on consent', async () => {
    const ctx = await setupClinic();

    await request(app.getHttpServer())
      .post('/api/v1/facility/area-observations/batch')
      .set(...auth(ctx.facility.token))
      .send({
        csvText:
          'area_code,condition_domain,case_count,patient_name\nRW-01-GASABO,malaria_vector_borne,2,Jane',
        facility_name: 'Synthetic Gasabo Test Clinic',
        facility_type: 'clinic',
      })
      .expect(422);

    const rows = Array.from({ length: 6 }, () => 'RW-01-GASABO,malaria_vector_borne,3').join('\n');
    await request(app.getHttpServer())
      .post('/api/v1/facility/area-observations/batch')
      .set(...auth(ctx.facility.token))
      .send({
        csvText: `area_code,condition_domain,case_count\n${rows}`,
        facility_name: 'Synthetic Gasabo Test Clinic',
        facility_type: 'clinic',
      })
      .expect(201);

    const listedObs = await request(app.getHttpServer())
      .get('/api/v1/facility/area-observations')
      .set(...auth(ctx.facility.token))
      .expect(200);
    expect(listedObs.body.data.length).toBeGreaterThanOrEqual(6);

    const gated = await request(app.getHttpServer())
      .post('/api/v1/me/area-check')
      .set(...auth(ctx.citizen.token))
      .send({ area_code: 'RW-01-GASABO' })
      .expect(200);
    expect(gated.body.data.consent_required).toBe(true);

    await request(app.getHttpServer())
      .post('/api/v1/me/consents')
      .set(...auth(ctx.citizen.token))
      .send({ purpose_code: 'environmental_context', version: 'v1' })
      .expect(201);
    const checked = await request(app.getHttpServer())
      .post('/api/v1/me/area-check')
      .set(...auth(ctx.citizen.token))
      .send({ area_code: 'RW-01-GASABO' })
      .expect(200);
    expect(checked.body.data.consent_required).toBe(false);

    const advisories = await request(app.getHttpServer())
      .get('/api/v1/regional/advisories')
      .set(...auth(ctx.citizen.token))
      .expect(200);
    expect(Array.isArray(advisories.body.data)).toBe(true);

    // Feature flag kill switch returns 503 FEATURE_DISABLED when regional advisories are disabled
    jest.spyOn(configService, 'featureRegionalAdvisoriesEnabled', 'get').mockReturnValueOnce(false);
    await request(app.getHttpServer())
      .get('/api/v1/regional/advisories')
      .set(...auth(ctx.citizen.token))
      .expect(503);
  });

  it('applies k-anonymity suppression for small contributor counts', async () => {
    const ctx = await setupClinic();
    await request(app.getHttpServer())
      .post('/api/v1/facility/area-observations')
      .set(...auth(ctx.facility.token))
      .send({
        area_code: 'RW-01-GASABO',
        condition_domain: 'malaria_vector_borne',
        case_count: 2,
        facility_name: 'Synthetic Gasabo Test Clinic',
        facility_type: 'clinic',
      })
      .expect(201);
    const advisories = await request(app.getHttpServer())
      .get('/api/v1/regional/advisories')
      .set(...auth(ctx.citizen.token))
      .expect(200);
    const gasabo = (advisories.body.data as Array<Record<string, unknown>>).filter(
      (a) => a.area_code === 'RW-01-GASABO',
    );
    for (const item of gasabo) {
      expect(item.suppressed).toBe(true);
    }
  });

  it('supports admin lifecycle endpoints, facility staff onboarding, and idempotent dev-persona seeding', async () => {
    const ctx = await setupClinic();

    // Facility official registers and toggles a new provider at their clinic
    const reg = await request(app.getHttpServer())
      .post('/api/v1/facility/providers')
      .set(...auth(ctx.facility.token))
      .send({
        display_name: 'Dr. Claudine Mukamana (Synthetic)',
        handle: 'dr_claudine_syn',
        role: 'provider',
        specialty: 'preventive_medicine',
      })
      .expect(201);
    const newProviderId = reg.body.data.provider.id as string;
    const toggled = await request(app.getHttpServer())
      .patch(`/api/v1/facility/providers/${newProviderId}`)
      .set(...auth(ctx.facility.token))
      .expect(200);
    expect(toggled.body.data.status).toBe('inactive');

    // Admin rule-version lifecycle update
    const rules = await request(app.getHttpServer())
      .get('/api/v1/admin/rule-versions')
      .set(...auth(ctx.admin.token))
      .expect(200);
    const draftRule = (rules.body.data as Array<{ id: string; approval_status: string }>).find(
      (r) => r.approval_status === 'draft',
    )!;
    const promoted = await request(app.getHttpServer())
      .patch(`/api/v1/admin/rule-versions/${draftRule.id}/status`)
      .set(...auth(ctx.admin.token))
      .send({ status: 'active' })
      .expect(200);
    expect(promoted.body.data.approval_status).toBe('approved');

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/accounts/${ctx.outsider.id}/status`)
      .set(...auth(ctx.admin.token))
      .send({ status: 'suspended' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/organizations/${ctx.orgId}/status`)
      .set(...auth(ctx.admin.token))
      .send({ status: 'inactive' })
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/clinics/by-code/${ctx.checkinCode}`)
      .set(...auth(ctx.citizen.token))
      .expect(404);

    // Idempotent non-production dev personas seed works with dev-auth subjects & refuses production
    const seeded1 = await seedSyntheticDevPersonas(prisma, {
      nodeEnv: 'test',
      issuer: SYNTHETIC_TEST_ENV.JWT_ISSUER,
    });
    const seeded2 = await seedSyntheticDevPersonas(prisma, {
      nodeEnv: 'test',
      issuer: SYNTHETIC_TEST_ENV.JWT_ISSUER,
    });
    expect(seeded1.personasCount).toBe(4);
    expect(seeded2.organizationId).toBe(seeded1.organizationId);
    await expect(seedSyntheticDevPersonas(prisma, { nodeEnv: 'production' })).rejects.toThrow(
      /prohibited when NODE_ENV is "production"/,
    );

    const devFacilityToken = await mintToken('sub_synthetic_facility_001');
    const codeRes = await request(app.getHttpServer())
      .get('/api/v1/facility/checkin-code')
      .set(...auth(devFacilityToken))
      .expect(200);
    expect(codeRes.body.data.clinic_code).toBe('ALBO-GASABO-4821');
  });
});
