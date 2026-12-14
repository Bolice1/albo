import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RoleCode } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '@database/prisma.service';
import { RedisService } from '@database/redis.service';
import { seedReferenceCatalogs } from '@database/seeds/seed-reference-catalogs';
import { signSyntheticTestJwt } from '@integrations/identity/oidc-jwt-verifier.service';
import { AppModule } from '../../src/app.module';
import { configureHttpApplication } from '../../src/bootstrap';
import {
  applySyntheticTestEnv,
  resetTestDatabase,
  SYNTHETIC_TEST_ENV,
} from '../helpers/test-env.helper';

describe('Phase 3: Pre-Production Clinical, Legal & Public-Health Sign-Offs (OPEN-006..OPEN-013)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;

  const mintToken = (subject: string): Promise<string> =>
    signSyntheticTestJwt({
      subject,
      secret: SYNTHETIC_TEST_ENV.JWT_HS256_SECRET,
      issuer: SYNTHETIC_TEST_ENV.JWT_ISSUER,
      audience: SYNTHETIC_TEST_ENV.JWT_AUDIENCE,
    });

  const auth = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

  async function bootstrapUser(
    subject: string,
    roles: RoleCode[] = [],
  ): Promise<{ token: string; id: string }> {
    const token = await mintToken(subject);
    const res = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set(...auth(token))
      .expect(200);
    const id = res.body.data.id as string;
    for (const code of roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code } });
      await prisma.userRole.create({ data: { userAccountId: id, roleId: role.id } });
    }
    return { token, id };
  }

  beforeAll(async () => {
    applySyntheticTestEnv({
      FEATURE_ASSISTANT_ENABLED: 'true',
      FEATURE_PROVIDER_PORTAL_ENABLED: 'true',
      FEATURE_CHECKINS_ENABLED: 'true',
      FEATURE_REGIONAL_ADVISORIES_ENABLED: 'true',
      GOVERNANCE_ENFORCE_SIGNOFFS: 'true',
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureHttpApplication(app);
    await app.init();

    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    await redis.getClient().flushdb();
    await seedReferenceCatalogs(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('keeps all gated features fail-closed until required OPEN-006..OPEN-013 sign-offs are approved and enforces admin RBAC', async () => {
    const admin = await bootstrapUser('synthetic-gov-admin', [RoleCode.platform_admin]);
    const citizen = await bootstrapUser('synthetic-gov-citizen');
    const provider = await bootstrapUser('synthetic-gov-provider', [RoleCode.provider]);

    // Public /features reports all gated features OFF under strict governance enforcement
    const featuresRes = await request(app.getHttpServer()).get('/api/v1/features').expect(200);
    expect(featuresRes.body.data).toEqual({
      checkins: false,
      assistant: false,
      provider_portal: false,
      consultations: false,
      later_previews: false,
      governance_enforced: true,
    });

    // Non-admin callers are denied access to governance sign-offs and feature switches
    await request(app.getHttpServer())
      .get('/api/v1/admin/governance-signoffs')
      .set(...auth(citizen.token))
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/v1/admin/features/provider_portal')
      .set(...auth(citizen.token))
      .send({ enabled: true })
      .expect(403);

    // Gated provider portal route fails closed even though FEATURE_PROVIDER_PORTAL_ENABLED=true
    await request(app.getHttpServer())
      .get('/api/v1/provider/patients')
      .set(...auth(provider.token))
      .expect(503);

    // Admin sees all 8 seeded OPEN-006..OPEN-013 gates in pending state
    const overviewRes = await request(app.getHttpServer())
      .get('/api/v1/admin/governance-signoffs')
      .set(...auth(admin.token))
      .expect(200);
    expect(overviewRes.body.data.governance_enforced).toBe(true);
    expect(overviewRes.body.data.signoffs).toHaveLength(8);
    expect(
      overviewRes.body.data.signoffs.every((s: { status: string }) => s.status === 'pending'),
    ).toBe(true);
  });

  it('blocks enabling gated features with 409 CONFLICT until required sign-offs are approved with reviewer & evidence, and auto-disables on revocation', async () => {
    const admin = await bootstrapUser('synthetic-gov-admin-2', [RoleCode.platform_admin]);
    const provider = await bootstrapUser('synthetic-gov-provider-2', [RoleCode.provider]);

    // 1. Attempting to enable provider_portal while OPEN-007/008/009/012 are pending -> 409 CONFLICT
    const blockedRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/features/provider_portal')
      .set(...auth(admin.token))
      .send({ enabled: true })
      .expect(409);
    expect(blockedRes.body.error.message).toContain('OPEN-007');
    expect(blockedRes.body.error.message).toContain('OPEN-009');

    // 2. Approving without reviewer_name / reviewer_role / evidence_reference -> 422 VALIDATION_ERROR
    await request(app.getHttpServer())
      .patch('/api/v1/admin/governance-signoffs/OPEN-009')
      .set(...auth(admin.token))
      .send({ status: 'approved', reviewer_name: 'Dr. Synthetic Reviewer' })
      .expect(422);

    // 3. Approve all four required gates for provider_portal (OPEN-007, OPEN-008, OPEN-009, OPEN-012)
    for (const code of ['OPEN-007', 'OPEN-008', 'OPEN-009', 'OPEN-012']) {
      const approveRes = await request(app.getHttpServer())
        .patch(`/api/v1/admin/governance-signoffs/${code}`)
        .set(...auth(admin.token))
        .send({
          status: 'approved',
          reviewer_name: 'Synthetic Governance Reviewer',
          reviewer_role: 'Data Protection & Clinical Lead',
          reviewer_org: 'Synthetic Rwanda Oversight Board',
          evidence_reference: `SYN-DOC-${code}-2026`,
          notes: 'Synthetic approval for automated integration verification.',
        })
        .expect(200);
      expect(approveRes.body.data.status).toBe('approved');
      expect(approveRes.body.data.evidence_reference).toBe(`SYN-DOC-${code}-2026`);
    }

    // 4. Now enabling provider_portal succeeds
    const enableRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/features/provider_portal')
      .set(...auth(admin.token))
      .send({ enabled: true })
      .expect(200);
    expect(enableRes.body.data.provider_portal).toBe(true);
    expect(enableRes.body.data.consultations).toBe(true);
    // Assistant (needs OPEN-006, OPEN-011) and regional advisories (needs OPEN-010, OPEN-013) remain OFF
    expect(enableRes.body.data.assistant).toBe(false);
    expect(enableRes.body.data.later_previews).toBe(false);

    // 5. Provider portal endpoint is now unblocked
    await request(app.getHttpServer())
      .get('/api/v1/provider/patients')
      .set(...auth(provider.token))
      .expect(200);

    // 6. Revoking OPEN-009 immediately auto-disables provider_portal (fail-closed kill switch)
    const revokeRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/governance-signoffs/OPEN-009')
      .set(...auth(admin.token))
      .send({
        status: 'revoked',
        notes: 'Suspended pending updated clinical protocol review.',
      })
      .expect(200);
    expect(revokeRes.body.data.status).toBe('revoked');

    const afterRevokeFeatures = await request(app.getHttpServer())
      .get('/api/v1/features')
      .expect(200);
    expect(afterRevokeFeatures.body.data.provider_portal).toBe(false);

    await request(app.getHttpServer())
      .get('/api/v1/provider/patients')
      .set(...auth(provider.token))
      .expect(503);

    // 7. Audit trail records blocked enable, approvals, feature enable, and revocation
    const auditEvents = await prisma.auditEvent.findMany({
      where: {
        action: {
          in: [
            'governance.feature_enable_blocked',
            'governance.signoff_approved',
            'governance.feature_enabled',
            'governance.signoff_revoked',
          ],
        },
      },
    });
    const actions = new Set(auditEvents.map((e) => e.action));
    expect(actions.has('governance.feature_enable_blocked')).toBe(true);
    expect(actions.has('governance.signoff_approved')).toBe(true);
    expect(actions.has('governance.feature_enabled')).toBe(true);
    expect(actions.has('governance.signoff_revoked')).toBe(true);
  });
});
