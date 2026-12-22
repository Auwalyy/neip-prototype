import './load-env';
import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  /** Direct (non-pooled) connection, used by Prisma Migrate. Defaults to DATABASE_URL. */
  DATABASE_URL_UNPOOLED: z.string().url().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(10),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
});

const raw = { ...process.env };
if (isTest && process.env.TEST_DATABASE_URL) {
  raw.DATABASE_URL = process.env.TEST_DATABASE_URL;
  raw.DATABASE_URL_UNPOOLED = process.env.TEST_DATABASE_URL;
}

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  // Browsers send Origin without a path or trailing slash; normalise pasted values to match.
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '')).filter(Boolean),
  maxUploadBytes: Math.round(parsed.data.MAX_UPLOAD_MB * 1024 * 1024),
};

// Prisma reads DATABASE_URL from process.env; make sure the test override applies.
process.env.DATABASE_URL = env.DATABASE_URL;
process.env.DATABASE_URL_UNPOOLED = env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL;
