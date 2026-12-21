/**
 * Loads environment files for the API, the seed/CLI scripts and the Prisma CLI.
 *
 *  1. <repo>/.env.local — Neon-managed (written by `neon deploy` / `neon env pull`):
 *     DATABASE_URL (pooled, runtime) and DATABASE_URL_UNPOOLED (direct, migrations).
 *  2. backend/.env      — app settings and secrets (JWT, CORS, initial admin, test DB).
 *
 * Earlier files win over later ones, and real environment variables (Railway, CI)
 * win over both. In test mode the Neon file is never read, so the test suite —
 * which truncates its database — can only reach TEST_DATABASE_URL.
 */
import path from 'node:path';
import { config } from 'dotenv';

const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
const backendDir = path.resolve(__dirname, '../..');

const files = [path.join(backendDir, '.env')];
if (!isTest) files.unshift(path.resolve(backendDir, '../.env.local'));

config({ path: files, quiet: true });

/**
 * Hosting dashboards store values literally, so a value pasted from a .env file
 * with its quotes ("postgresql://…") or a trailing space would fail validation
 * and stop the API at startup. Normalise the values this app reads.
 */
const KEYS = [
  'DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'TEST_DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_IN',
  'CORS_ORIGINS', 'COOKIE_SAMESITE', 'NODE_ENV', 'PORT', 'TRUST_PROXY', 'MAX_UPLOAD_MB',
];
for (const key of KEYS) {
  const value = process.env[key];
  if (value === undefined) continue;
  const cleaned = value.trim().replace(/^(['"])(.*)\1$/s, '$2').trim();
  if (cleaned !== value) process.env[key] = cleaned;
}
