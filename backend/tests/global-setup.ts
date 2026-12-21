/**
 * Resets the TEST database (TEST_DATABASE_URL), applies migrations and seeds
 * reference geography + boundaries + administrators. Datasets are NOT seeded:
 * the integration tests import the workbook through the API themselves.
 */
import { execSync } from 'node:child_process';
import '../src/config/load-env'; // never reads the Neon .env.local in test mode

export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL must be set to run the test suite');
  if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL');
  const env = {
    ...process.env,
    DATABASE_URL: url,
    DATABASE_URL_UNPOOLED: url,
    NODE_ENV: 'test',
    SEED_SKIP_DATASETS: 'true',
    ADMIN_EMAIL: 'admin@test.local',
    ADMIN_NAME: 'Test Admin',
    ADMIN_PASSWORD: 'TestPassw0rd!',
  };
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx tsx tests/reset-test-db.ts', { env, stdio: 'pipe' });
  execSync('npx tsx prisma/seed.ts', { env, stdio: 'pipe' });
}
