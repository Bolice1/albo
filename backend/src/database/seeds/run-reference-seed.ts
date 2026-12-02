import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { seedReferenceCatalogs } from './seed-reference-catalogs';

const referenceSeedEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith('postgresql://') || val.startsWith('postgres://'),
      'DATABASE_URL must start with postgresql:// or postgres://',
    ),
});

async function main(): Promise<void> {
  const parsed = referenceSeedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid database seed environment: ${issues}`);
  }

  const prisma = new PrismaClient();
  try {
    const summary = await seedReferenceCatalogs(prisma);
    process.stdout.write(
      `${JSON.stringify({
        event: 'reference_catalogs_seeded',
        environment: parsed.data.NODE_ENV,
        summary,
      })}\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
