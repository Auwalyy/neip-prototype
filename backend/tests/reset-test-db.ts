/** Empties the test database's tables (structure and PostGIS reference data are kept). */
import { PrismaClient } from '@prisma/client';

async function main() {
  const url = process.env.DATABASE_URL ?? '';
  const dbName = new URL(url).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) throw new Error(`Refusing to truncate "${dbName}": test database names must end in _test`);
  const prisma = new PrismaClient();
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE
    import_logs, validation_issues, dataset_files, energy_indicators, energy_projects, datasets,
    revoked_tokens, administrators, data_dictionary_entries, states, regions RESTART IDENTITY CASCADE`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
