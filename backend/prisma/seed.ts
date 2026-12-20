/**
 * Seed: reference geography, real state boundaries, data dictionary, the
 * initial administrator (from env), and the supplied NEIP workbook imported
 * through the same validation/import pipeline the admin UI uses.
 *
 * Idempotent: safe to run repeatedly.
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { prisma } from '../src/config/prisma';
import { BOUNDARY_SOURCE, REGIONS, STATES } from '../src/data/reference';
import { cellToPrimitive } from '../src/services/dataset-parser.service';
import { hashPassword, validatePasswordStrength } from '../src/services/auth.service';
import { importDataset, uploadDataset } from '../src/services/dataset.service';
import { setStateBoundary } from '../src/services/geo.service';

const DATA_DIR = process.env.SEED_DATA_DIR ?? path.resolve(__dirname, '../../data');
const WORKBOOK = path.join(DATA_DIR, 'NEIP_developer_test_dataset.xlsx');
const GEOJSON = path.join(DATA_DIR, 'geojson', 'geoBoundaries-NGA-ADM1_simplified.geojson');

const DEMO_PROVENANCE =
  'SYNTHETIC — every indicator and project record in this workbook is fictional and generated for software testing. ' +
  'Do not use for policy decisions, public claims, grant applications, journalism, or research findings.';

async function seedGeography() {
  for (const r of REGIONS) {
    await prisma.region.upsert({ where: { code: r.code }, create: r, update: { name: r.name } });
  }
  const regions = new Map((await prisma.region.findMany()).map((r) => [r.code, r.id]));
  for (const s of STATES) {
    const data = { name: s.name, stateCode: s.stateCode, isoCode: s.isoCode, latitude: s.lat, longitude: s.lng, regionId: regions.get(s.region)! };
    await prisma.state.upsert({ where: { isoCode: s.isoCode }, create: data, update: data });
  }
  console.log(`✓ ${REGIONS.length} regions, ${STATES.length} states`);

  if (!existsSync(GEOJSON)) {
    console.warn(`! Boundary file not found at ${GEOJSON}; state boundaries not loaded.`);
    return;
  }
  const fc = JSON.parse(readFileSync(GEOJSON, 'utf8')) as {
    features: { properties: { shapeISO: string; shapeName: string }; geometry: unknown }[];
  };
  const states = new Map((await prisma.state.findMany()).map((s) => [s.isoCode, s]));
  let loaded = 0;
  for (const f of fc.features) {
    const state = states.get(f.properties.shapeISO);
    if (!state) {
      console.warn(`! No state matches boundary ${f.properties.shapeName} (${f.properties.shapeISO})`);
      continue;
    }
    await setStateBoundary(prisma, state.id, JSON.stringify(f.geometry), BOUNDARY_SOURCE);
    loaded++;
  }
  const missing = await prisma.$queryRaw<{ name: string }[]>`SELECT name FROM states WHERE boundary_geometry IS NULL`;
  console.log(`✓ ${loaded} state boundaries loaded${missing.length ? `; missing: ${missing.map((m) => m.name).join(', ')}` : ''}`);
}

async function seedDataDictionary(wb: ExcelJS.Workbook) {
  const ws = wb.getWorksheet('Data_Dictionary');
  if (!ws) return console.warn('! Data_Dictionary sheet not found');
  let order = 0;
  for (let r = 2; r <= ws.rowCount; r++) {
    const [field, description, unitOrType, notes] = [1, 2, 3, 4].map((c) => cellToPrimitive(ws.getRow(r).getCell(c).value));
    if (!field) continue;
    const data = { description: String(description ?? ''), unitOrType: String(unitOrType ?? ''), notes: notes ? String(notes) : null, sortOrder: ++order };
    await prisma.dataDictionaryEntry.upsert({ where: { field: String(field) }, create: { field: String(field), ...data }, update: data });
  }
  console.log(`✓ ${order} data dictionary entries`);
}

function readMeText(wb: ExcelJS.Workbook): string {
  const ws = wb.getWorksheet('Read_Me');
  if (!ws) return '';
  const lines: string[] = [];
  ws.eachRow((row) => {
    const v = cellToPrimitive(row.getCell(1).value);
    if (v) lines.push(String(v));
  });
  return lines.join('\n');
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log('• ADMIN_EMAIL/ADMIN_PASSWORD not set — skipping initial administrator (use `npm run admin:create`).');
    return null;
  }
  const existing = await prisma.administrator.findUnique({ where: { email } });
  if (existing) {
    console.log(`• Administrator ${email} already exists`);
    return existing;
  }
  const weak = validatePasswordStrength(password);
  if (weak) throw new Error(`ADMIN_PASSWORD rejected: ${weak}`);
  const admin = await prisma.administrator.create({
    data: { email, name: process.env.ADMIN_NAME ?? 'NEIP Administrator', passwordHash: await hashPassword(password), role: 'ADMIN' },
  });
  console.log(`✓ Administrator ${email} created`);
  return admin;
}

async function seedWorkbookDatasets(buffer: Buffer, readMe: string, adminId: number | null) {
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  const jobs = [
    { datasetType: 'STATE_INDICATORS' as const, sheetName: 'State_Indicators', description: 'State-level energy indicators for the 36 states and FCT (synthetic demonstration values).' },
    { datasetType: 'ENERGY_PROJECTS' as const, sheetName: 'Demo_Project_Records', description: '60 fictional demonstration energy project records.' },
  ];
  for (const job of jobs) {
    const done = await prisma.dataset.findFirst({
      where: { sha256, sheetName: job.sheetName, uploadStatus: { in: ['IMPORTED', 'PARTIALLY_IMPORTED'] } },
    });
    if (done) {
      console.log(`• ${job.sheetName} already imported (dataset #${done.id})`);
      continue;
    }
    const uploaded = await uploadDataset({
      buffer,
      originalName: path.basename(WORKBOOK),
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      datasetType: job.datasetType,
      sheetName: job.sheetName,
      uploadedById: adminId,
      metadata: {
        description: job.description,
        reportingYear: job.datasetType === 'STATE_INDICATORS' ? 2025 : null,
        source: 'NEIP developer assessment workbook (NEIP_developer_test_dataset.xlsx)',
        methodology: readMe || null,
        geographicLevel: job.datasetType === 'STATE_INDICATORS' ? 'State' : 'Project (point)',
        provenance: DEMO_PROVENANCE,
        provenanceClass: 'DEMO',
      },
    });
    const result = await importDataset(uploaded.id, { mode: 'all_or_nothing', duplicateStrategy: 'skip' }, adminId);
    console.log(`✓ ${job.sheetName}: dataset #${uploaded.id} — ${result.created} created, ${result.skipped} skipped, ${result.failed} failed, ${result.warnings} warnings`);
  }
}

async function main() {
  await seedGeography();
  const admin = await seedAdmin();
  if (!existsSync(WORKBOOK)) {
    console.warn(`! Workbook not found at ${WORKBOOK}; skipping dataset import.`);
    return;
  }
  const buffer = readFileSync(WORKBOOK);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  await seedDataDictionary(wb);
  if (process.env.SEED_SKIP_DATASETS === 'true') return;
  await seedWorkbookDatasets(buffer, readMeText(wb), admin?.id ?? null);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
