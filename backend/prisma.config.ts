/**
 * Prisma CLI configuration. Its presence stops Prisma auto-loading backend/.env,
 * so the shared loader supplies DATABASE_URL / DATABASE_URL_UNPOOLED from the
 * Neon-managed <repo>/.env.local and the rest from backend/.env.
 */
import './src/config/load-env';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { seed: 'tsx prisma/seed.ts' },
});
