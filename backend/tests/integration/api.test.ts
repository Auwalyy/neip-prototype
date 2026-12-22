/**
 * End-to-end API tests against a real PostgreSQL + PostGIS test database.
 * Tests run in order and share state: the workbook is uploaded and imported
 * through the admin API, then public endpoints are checked against it.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { hashPassword } from '../../src/services/auth.service';

const app = createApp();
const WORKBOOK = readFileSync(path.resolve(__dirname, '../../../data/NEIP_developer_test_dataset.xlsx'));
const ADMIN = { email: 'admin@test.local', password: 'TestPassw0rd!' };
const ANALYST = { email: 'analyst@test.local', password: 'AnalystPassw0rd!' };

const META = {
  source: 'NEIP developer assessment workbook',
  provenance: 'SYNTHETIC test data',
  provenanceClass: 'DEMO',
  geographicLevel: 'State',
};

let adminCookie: string[] = [];
let analystCookie: string[] = [];

function cookieFrom(res: request.Response): string[] {
  const set = res.headers['set-cookie'] as unknown as string[] | undefined;
  return (set ?? []).map((c) => c.split(';')[0]);
}

async function upload(file: Buffer, filename: string, fields: Record<string, string>, cookie = adminCookie) {
  let req = request(app).post('/api/v1/admin/datasets/upload').set('Cookie', cookie).attach('file', file, filename);
  for (const [k, v] of Object.entries({ ...META, ...fields })) req = req.field(k, v);
  return req;
}

beforeAll(async () => {
  await prisma.administrator.create({
    data: { email: ANALYST.email, name: 'Analyst', role: 'ANALYST', passwordHash: await hashPassword(ANALYST.password) },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('infrastructure', () => {
  it('reports database and PostGIS health', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'connected' });
    expect(res.body.postgis).toMatch(/^3\./);
  });

  it('has all 36 states and the FCT with PostGIS boundaries in SRID 4326', async () => {
    const rows = await prisma.$queryRaw<{ n: bigint; with_geom: bigint; srid: number }[]>`
      SELECT COUNT(*) AS n, COUNT(boundary_geometry) AS with_geom, MAX(ST_SRID(boundary_geometry)) AS srid FROM states`;
    expect(Number(rows[0].n)).toBe(37);
    expect(Number(rows[0].with_geom)).toBe(37);
    expect(rows[0].srid).toBe(4326);
  });

  it('returns JSON 404s for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

describe('authentication', () => {
  it('rejects wrong credentials with a generic message', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: ADMIN.email, password: 'wrong' }).expect(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await request(app).post('/api/v1/auth/login').send({ email: 'nobody@test.local', password: 'x' }).expect(401);
    expect(unknown.body.error.message).toBe(res.body.error.message);
  });

  it('validates the login body', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with an httpOnly session cookie and never returns the token or hash', async () => {
    const res = await request(app).post('/api/v1/auth/login').send(ADMIN).expect(200);
    const raw = (res.headers['set-cookie'] as unknown as string[])[0];
    expect(raw).toMatch(/neip_session=/);
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|token"/);
    expect(res.body.data.admin).toMatchObject({ email: ADMIN.email, role: 'ADMIN' });
    adminCookie = cookieFrom(res);

    const analyst = await request(app).post('/api/v1/auth/login').send(ANALYST).expect(200);
    analystCookie = cookieFrom(analyst);
  });

  it('returns the current administrator', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', adminCookie).expect(200);
    expect(res.body.data.admin.email).toBe(ADMIN.email);
  });

  it('protects admin routes', async () => {
    await request(app).get('/api/v1/admin/dashboard').expect(401);
    await request(app).get('/api/v1/admin/dashboard').set('Cookie', ['neip_session=forged.token.value']).expect(401);
  });

  it('lets analysts read but not upload, import or delete', async () => {
    await request(app).get('/api/v1/admin/dashboard').set('Cookie', analystCookie).expect(200);
    const res = await upload(WORKBOOK, 'w.xlsx', { datasetType: 'STATE_INDICATORS' }, analystCookie);
    expect(res.status).toBe(403);
    await request(app).delete('/api/v1/admin/datasets/1').set('Cookie', analystCookie).expect(403);
  });

  it('rejects cross-origin state-changing requests', async () => {
    await request(app).post('/api/v1/auth/logout').set('Cookie', analystCookie).set('Origin', 'https://evil.example').expect(403);
  });

  it('revokes the session on logout', async () => {
    await request(app).post('/api/v1/auth/logout').set('Cookie', analystCookie).expect(200);
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', analystCookie).expect(401);
    expect(res.body.error.code).toBe('TOKEN_REVOKED');
  });

  it('has no public registration endpoint', async () => {
    await request(app).post('/api/v1/auth/register').send({ email: 'x@y.z', password: 'abc' }).expect(404);
  });
});

let indicatorDatasetId: number;
let projectDatasetId: number;

describe('workbook upload, validation and import', () => {
  it('rejects unsupported and disguised files', async () => {
    const exe = await upload(Buffer.from('MZ...'), 'tool.exe', { datasetType: 'STATE_INDICATORS' });
    expect(exe.status).toBe(400);
    const fake = await upload(Buffer.from('id,name'), 'fake.xlsx', { datasetType: 'STATE_INDICATORS' });
    expect(fake.status).toBe(400);
    expect(fake.body.error.message).toMatch(/not a valid Excel workbook/);
  });

  it('requires dataset metadata', async () => {
    const res = await request(app).post('/api/v1/admin/datasets/upload').set('Cookie', adminCookie)
      .attach('file', WORKBOOK, 'w.xlsx').field('datasetType', 'STATE_INDICATORS').expect(400);
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toEqual(expect.arrayContaining(['source', 'provenance', 'provenanceClass']));
  });

  it('uploads the workbook, auto-selects State_Indicators and validates all 37 rows', async () => {
    const res = await upload(WORKBOOK, 'NEIP_developer_test_dataset.xlsx', { datasetType: 'STATE_INDICATORS', reportingYear: '2025' });
    expect(res.status).toBe(201);
    const d = res.body.data;
    indicatorDatasetId = d.id;
    expect(d.sheetName).toBe('State_Indicators');
    expect(d.uploadStatus).toBe('VALIDATED');
    expect(d.validation).toMatchObject({ totalRows: 37, validRows: 37, errorCount: 0 });
    expect(d.preview.sheets).toEqual(['State_Indicators', 'Demo_Project_Records', 'Data_Dictionary', 'Read_Me']);
    expect(d.preview.rows).toHaveLength(20);
    expect(d.preview.mapping.mapped.electricity_access_pct).toBe('electricity_access_pct_synthetic');
    expect(d.file).toBeUndefined();
  });

  it('marks a non-matching worksheet as failed with file-level column errors', async () => {
    const res = await request(app).post(`/api/v1/admin/datasets/${indicatorDatasetId}/revalidate`).set('Cookie', adminCookie)
      .send({ sheetName: 'Read_Me' }).expect(200);
    expect(res.body.data.uploadStatus).toBe('VALIDATION_FAILED');
    const errors = await request(app).get(`/api/v1/admin/datasets/${indicatorDatasetId}/errors?severity=ERROR`).set('Cookie', adminCookie).expect(200);
    expect(errors.body.data[0]).toMatchObject({ code: 'MISSING_COLUMN', rowNumber: null });
    // Switch back to the right worksheet.
    const back = await request(app).post(`/api/v1/admin/datasets/${indicatorDatasetId}/revalidate`).set('Cookie', adminCookie)
      .send({ sheetName: 'State_Indicators' }).expect(200);
    expect(back.body.data.uploadStatus).toBe('VALIDATED');
  });

  it('imports state indicators transactionally and records an import log', async () => {
    const res = await request(app).post(`/api/v1/admin/datasets/${indicatorDatasetId}/import`).set('Cookie', adminCookie)
      .send({ mode: 'all_or_nothing' }).expect(200);
    expect(res.body.data).toMatchObject({ created: 37, failed: 0, skipped: 0, status: 'IMPORTED' });
    expect(await prisma.energyIndicator.count()).toBe(37);
    const log = await prisma.importLog.findFirst({ where: { datasetId: indicatorDatasetId } });
    expect(log).toMatchObject({ status: 'SUCCESS', successfulRecords: 37, totalRecords: 37 });
  });

  it('preserves the synthetic provenance label on every imported row', async () => {
    const labels = await prisma.energyIndicator.groupBy({ by: ['dataStatus'] });
    expect(labels.map((l) => l.dataStatus)).toEqual(['SYNTHETIC — for software testing only']);
  });

  it('refuses to import the same dataset twice', async () => {
    await request(app).post(`/api/v1/admin/datasets/${indicatorDatasetId}/import`).set('Cookie', adminCookie).send({}).expect(409);
  });

  it('imports the project sheet and builds PostGIS points', async () => {
    const res = await upload(WORKBOOK, 'NEIP_developer_test_dataset.xlsx', { datasetType: 'ENERGY_PROJECTS', geographicLevel: 'Project (point)' });
    expect(res.status).toBe(201);
    projectDatasetId = res.body.data.id;
    expect(res.body.data.sheetName).toBe('Demo_Project_Records');
    expect(res.body.data.validation).toMatchObject({ totalRows: 60, errorCount: 0 });
    await request(app).post(`/api/v1/admin/datasets/${projectDatasetId}/import`).set('Cookie', adminCookie).send({}).expect(200);
    const pts = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(location) AS n FROM energy_projects WHERE ST_SRID(location) = 4326`;
    expect(Number(pts[0].n)).toBe(60);
  });

  it('flags re-uploads that duplicate existing records and requires an explicit strategy', async () => {
    const res = await upload(WORKBOOK, 'again.xlsx', { datasetType: 'STATE_INDICATORS' });
    const id = res.body.data.id;
    expect(res.body.data.validation.existingDuplicates).toBe(37);
    const dupIssues = await request(app).get(`/api/v1/admin/datasets/${id}/errors?severity=WARNING&pageSize=500`).set('Cookie', adminCookie);
    expect(dupIssues.body.data.map((i: { code: string }) => i.code)).toEqual(expect.arrayContaining(['DUPLICATE_IN_DATABASE', 'DUPLICATE_FILE']));

    const noStrategy = await request(app).post(`/api/v1/admin/datasets/${id}/import`).set('Cookie', adminCookie).send({}).expect(409);
    expect(noStrategy.body.error.details.code).toBe('DUPLICATE_STRATEGY_REQUIRED');

    const skipped = await request(app).post(`/api/v1/admin/datasets/${id}/import`).set('Cookie', adminCookie)
      .send({ duplicateStrategy: 'skip' }).expect(200);
    expect(skipped.body.data).toMatchObject({ created: 0, skipped: 37, status: 'PARTIALLY_IMPORTED' });
    expect(await prisma.energyIndicator.count({ where: { datasetId: indicatorDatasetId } })).toBe(37);
    await request(app).delete(`/api/v1/admin/datasets/${id}`).set('Cookie', adminCookie).expect(200);
  });
});

describe('CSV upload with invalid rows', () => {
  const header = 'state,state_code,population_millions,electricity_access_pct,grid_supply_reliability_pct,clean_cooking_access_pct,mini_grid_sites,solar_public_facility_projects,average_tariff_ngn_kwh,reporting_year,data_status';
  const csv = [
    header,
    'Lagos,NG-24,8.3,90,80,30,26,64,71,2024,SYNTHETIC test',      // row 2 valid
    'Kano,NG-19,6.3,140,25,75,37,119,91,2024,SYNTHETIC test',     // row 3 percentage > 100
    'Atlantis,,1,50,50,50,1,1,50,2024,SYNTHETIC test',            // row 4 unknown state
    'Oyo,NG-30,3.1,70,80,68,-2,22,60,2024,SYNTHETIC test',        // row 5 negative count
    'Lagos,NG-24,8.3,91,80,30,26,64,71,2024,SYNTHETIC test',      // row 6 duplicate of row 2
    'Kebbi,NG-21,1.4,33,,41,5,25,109,2024,SYNTHETIC test',        // row 7 valid, blank reliability
  ].join('\n');
  let csvId: number;

  it('reports each failure by row, column and reason', async () => {
    const res = await upload(Buffer.from(csv), 'indicators-2024.csv', { datasetType: 'STATE_INDICATORS', reportingYear: '2024' });
    expect(res.status).toBe(201);
    csvId = res.body.data.id;
    expect(res.body.data.uploadStatus).toBe('VALIDATION_FAILED');
    expect(res.body.data.validation).toMatchObject({ totalRows: 6, invalidRows: 4, errorCount: 4 });

    const errors = await request(app).get(`/api/v1/admin/datasets/${csvId}/errors?severity=ERROR`).set('Cookie', adminCookie).expect(200);
    const brief = errors.body.data.map((e: { rowNumber: number; column: string; code: string }) => [e.rowNumber, e.column, e.code]);
    expect(brief).toEqual([
      [3, 'electricity_access_pct', 'OUT_OF_RANGE'],
      [4, 'state', 'UNKNOWN_STATE'],
      [5, 'mini_grid_sites', 'NEGATIVE_VALUE'],
      [6, 'state', 'DUPLICATE_IN_FILE'],
    ]);
  });

  it('exports the error report as CSV', async () => {
    const res = await request(app).get(`/api/v1/admin/datasets/${csvId}/errors?format=csv`).set('Cookie', adminCookie).expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toMatch(/"3","electricity_access_pct","ERROR","OUT_OF_RANGE"/);
  });

  it('blocks an all-or-nothing import and logs the failed attempt without writing records', async () => {
    const res = await request(app).post(`/api/v1/admin/datasets/${csvId}/import`).set('Cookie', adminCookie)
      .send({ mode: 'all_or_nothing' }).expect(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(await prisma.energyIndicator.count({ where: { reportingYear: 2024 } })).toBe(0);
    expect(await prisma.importLog.findFirst({ where: { datasetId: csvId, status: 'FAILED' } })).not.toBeNull();
  });

  it('imports only valid rows when explicitly requested, storing blanks as missing', async () => {
    const res = await request(app).post(`/api/v1/admin/datasets/${csvId}/import`).set('Cookie', adminCookie)
      .send({ mode: 'valid_rows_only' }).expect(200);
    expect(res.body.data).toMatchObject({ created: 2, failed: 4, status: 'PARTIALLY_IMPORTED' });
    const kebbi = await prisma.energyIndicator.findFirst({ where: { reportingYear: 2024, state: { name: 'Kebbi' } } });
    expect(kebbi?.gridSupplyReliabilityPct).toBeNull();
  });

  it('exposes the new reporting year to public endpoints (historical data)', async () => {
    const meta = await request(app).get('/api/v1/meta').expect(200);
    expect(meta.body.data.reportingYears).toEqual([2025, 2024]);
    const ov = await request(app).get('/api/v1/dashboard/overview?year=2024').expect(200);
    expect(ov.body.data.kpis.statesCovered).toBe(2);
    expect(ov.body.data.missingStates).toHaveLength(35);
    const hist = await request(app).get('/api/v1/states/24/indicators').expect(200);
    expect(hist.body.data.map((h: { reportingYear: number }) => h.reportingYear)).toEqual([2024, 2025]);
  });

  it('deletes a dataset with its records but keeps an audit trail', async () => {
    const res = await request(app).delete(`/api/v1/admin/datasets/${csvId}`).set('Cookie', adminCookie).expect(200);
    expect(res.body.data).toMatchObject({ removedIndicators: 2 });
    expect(await prisma.energyIndicator.count({ where: { reportingYear: 2024 } })).toBe(0);
    expect(await prisma.validationIssue.count({ where: { datasetId: csvId } })).toBe(0);
    const logs = await prisma.importLog.findMany({ where: { datasetLabel: { contains: 'indicators-2024.csv' } } });
    expect(logs.map((l) => l.action).sort()).toEqual(['DELETE', 'IMPORT', 'IMPORT']);
    expect(logs.every((l) => l.datasetId === null)).toBe(true);
    await request(app).get(`/api/v1/admin/datasets/${csvId}`).set('Cookie', adminCookie).expect(404);
  });
});

describe('public API reflects imported data', () => {
  it('computes the population-weighted national electricity access from stored data', async () => {
    const rows = await prisma.energyIndicator.findMany({ where: { reportingYear: 2025 } });
    const pop = rows.reduce((a, r) => a + Number(r.populationMillions), 0);
    const expected = rows.reduce((a, r) => a + Number(r.populationMillions) * Number(r.electricityAccessPct), 0) / pop;

    const res = await request(app).get('/api/v1/dashboard/overview?year=2025').expect(200);
    const k = res.body.data.kpis;
    expect(k.statesCovered).toBe(37);
    expect(k.electricityAccessPct.value).toBeCloseTo(expected, 2);
    expect(k.electricityAccessPct.value).not.toBe(k.electricityAccessSimpleAvgPct.value);
    expect(k.populationMillions.value).toBeCloseTo(pop, 5);
    expect(k.miniGridSites.value).toBe(rows.reduce((a, r) => a + (r.miniGridSites ?? 0), 0));
    expect(res.body.data.regions).toHaveLength(6);
    expect(res.body.data.provenance.containsDemoData).toBe(true);
  });

  it('filters the overview by region', async () => {
    const regions = await request(app).get('/api/v1/regions').expect(200);
    const sw = regions.body.data.find((r: { code: string }) => r.code === 'SW');
    expect(sw.stateCount).toBe(6);
    const res = await request(app).get(`/api/v1/dashboard/overview?regionId=${sw.id}`).expect(200);
    expect(res.body.data.kpis.statesCovered).toBe(6);
  });

  it('lists, searches and sorts states', async () => {
    const all = await request(app).get('/api/v1/states').expect(200);
    expect(all.body.data).toHaveLength(37);
    const search = await request(app).get('/api/v1/states?search=river').expect(200);
    expect(search.body.data.map((s: { name: string }) => s.name).sort()).toEqual(['Cross River', 'Rivers']);
    // A search that matches nothing is an empty list, not a server error.
    const none = await request(app).get('/api/v1/states?search=zzz-no-such-state').expect(200);
    expect(none.body.data).toEqual([]);
    const sorted = await request(app).get('/api/v1/states?sort=electricityAccessPct&order=desc').expect(200);
    const values = sorted.body.data.map((s: { indicators: { electricityAccessPct: number } }) => s.indicators.electricityAccessPct);
    expect(values).toEqual([...values].sort((a: number, b: number) => b - a));
  });

  it('returns state detail with PostGIS area and rank', async () => {
    const res = await request(app).get('/api/v1/states/24').expect(200);
    expect(res.body.data.name).toBe('Lagos');
    expect(res.body.data.areaKm2).toBeGreaterThan(3000);
    expect(res.body.data.boundary.type).toMatch(/Polygon/);
    expect(res.body.data.ranks.electricityAccessPct.of).toBe(37);
    await request(app).get('/api/v1/states/999').expect(404);
    await request(app).get('/api/v1/states/abc').expect(400);
  });

  it('compares selected states against the national benchmark', async () => {
    const res = await request(app).get('/api/v1/indicators/comparison?stateIds=24,19,37').expect(200);
    expect(res.body.data.states.map((s: { stateName: string }) => s.stateName)).toEqual(['Lagos', 'Kano', 'FCT']);
    expect(res.body.data.national.electricityAccessPct).toBeGreaterThan(0);
    await request(app).get('/api/v1/indicators/comparison?stateIds=1,2,3,4,5,6,7').expect(400);
  });

  it('filters and sorts indicators', async () => {
    const res = await request(app).get('/api/v1/indicators?stateIds=1,24&sort=gridSupplyReliabilityPct&order=asc').expect(200);
    expect(res.body.data.map((r: { stateName: string }) => r.stateName)).toEqual(['Abia', 'Lagos']);
  });

  it('serves 37 boundary features and a per-state indicator layer for the map', async () => {
    const states = await request(app).get('/api/v1/map/states').expect(200);
    expect(states.body.features).toHaveLength(37);
    expect(states.body.features.every((f: { geometry: unknown }) => f.geometry !== null)).toBe(true);
    const layer = await request(app).get('/api/v1/map/indicators?year=2025').expect(200);
    expect(layer.body.data).toHaveLength(37);
    expect(layer.body.data.every((s: { hasData: boolean }) => s.hasData)).toBe(true);
  });

  it('selects project points spatially (bbox and true containment)', async () => {
    const lagos = await request(app).get('/api/v1/map/projects?withinStateId=24').expect(200);
    expect(lagos.body.features.map((f: { properties: { stateName: string } }) => f.properties.stateName)).toEqual(['Lagos']);
    const bbox = await request(app).get('/api/v1/map/projects?bbox=2.6,6.3,3.8,6.8').expect(200);
    expect(bbox.body.features.length).toBeGreaterThanOrEqual(1);
    await request(app).get('/api/v1/map/projects?bbox=10,10,5,5').expect(400);
  });

  it('lists projects with filters, search and pagination', async () => {
    const page = await request(app).get('/api/v1/projects?pageSize=10&page=2').expect(200);
    expect(page.body.data).toHaveLength(10);
    expect(page.body.meta).toMatchObject({ page: 2, total: 60, totalPages: 6 });

    const filtered = await request(app).get('/api/v1/projects?projectType=Solar%20mini-grid&status=Operational').expect(200);
    expect(filtered.body.meta.total).toBe(15);
    expect(filtered.body.data.every((p: { projectType: string }) => p.projectType === 'Solar mini-grid')).toBe(true);

    const year = await request(app).get('/api/v1/projects?commissioningYear=2025').expect(200);
    expect(year.body.data.every((p: { commissioningYear: number }) => p.commissioningYear === 2025)).toBe(true);

    const search = await request(app).get('/api/v1/projects?search=demo-004').expect(200);
    expect(search.body.data[0].projectId).toBe('NEIP-DEMO-004');
  });

  it('returns project detail with a spatial cross-check', async () => {
    const res = await request(app).get('/api/v1/projects/NEIP-DEMO-004').expect(200);
    expect(res.body.data).toMatchObject({ projectId: 'NEIP-DEMO-004', dataStatus: 'SYNTHETIC — fictional demonstration record', provenanceClass: 'DEMO' });
    expect(res.body.data.spatial.matchesRecordedState).toBe(true);
    await request(app).get('/api/v1/projects/NOPE-1').expect(404);
  });

  it('turns indicators and projects into ranked priorities, segments and findings', async () => {
    const res = await request(app).get('/api/v1/insights?year=2025').expect(200);
    const d = res.body.data;
    expect(d.states).toHaveLength(37);
    expect(d.states[0].rank).toBe(1);
    const scores = d.states.map((s: { score: number }) => s.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(d.segments.reduce((n: number, s: { stateCount: number }) => n + s.stateCount, 0)).toBe(37);
    expect(d.findings.length).toBeGreaterThanOrEqual(3);
    for (const f of d.findings) expect(f).toMatchObject({ headline: expect.any(String), recommendation: expect.any(String) });
    expect(d.provenance.containsDemoData).toBe(true);

    // Segment rule matches the stored numbers and the national benchmark.
    const s = d.states.find((x: { segment: string }) => x.segment === 'OFF_GRID_FIRST');
    expect(s.electricityAccessPct).toBeLessThan(d.benchmarks.electricityAccessPct);
    expect(s.gridSupplyReliabilityPct).toBeLessThan(d.benchmarks.gridSupplyReliabilityPct);
    expect(s.actions[0].id).toBe('off-grid');

    // Project counts come from the database.
    const lagos = d.states.find((x: { stateName: string }) => x.stateName === 'Lagos');
    expect(lagos.projects.total).toBe(await prisma.energyProject.count({ where: { state: { name: 'Lagos' } } }));
  });

  it('scopes insights to a zone or a single state while keeping national ranks', async () => {
    const all = (await request(app).get('/api/v1/insights').expect(200)).body.data;
    const regions = await request(app).get('/api/v1/regions').expect(200);
    const ne = regions.body.data.find((r: { code: string }) => r.code === 'NE');
    const zone = (await request(app).get(`/api/v1/insights?regionId=${ne.id}`).expect(200)).body.data;
    expect(zone.states).toHaveLength(6);
    expect(zone.scope).toBe('North East');
    expect(zone.benchmarks).toEqual(all.benchmarks);
    const first = zone.states[0];
    expect(first.rank).toBe(all.states.find((x: { stateId: number }) => x.stateId === first.stateId).rank);

    const one = (await request(app).get(`/api/v1/insights?stateId=${first.stateId}`).expect(200)).body.data;
    expect(one.states).toHaveLength(1);
    expect(one.findings).toEqual([]);
    await request(app).get('/api/v1/insights?stateId=abc').expect(400);
  });

  it('does not expose administrator details through public endpoints', async () => {
    const res = await request(app).get('/api/v1/meta').expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/admin@test\.local|uploadedBy|passwordHash/);
  });
});

describe('admin dashboard and logs', () => {
  it('summarises datasets and imports', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard').set('Cookie', adminCookie).expect(200);
    expect(res.body.data).toMatchObject({ totalDatasets: 2, totalImportedRecords: 97, indicatorRecords: 37, projectRecords: 60 });
    expect(res.body.data.successfulImports).toBeGreaterThanOrEqual(2);
    expect(res.body.data.failedImports).toBeGreaterThanOrEqual(1);
  });

  it('lists, searches and filters datasets', async () => {
    const all = await request(app).get('/api/v1/admin/datasets').set('Cookie', adminCookie).expect(200);
    expect(all.body.meta.total).toBe(2);
    const imported = await request(app).get('/api/v1/admin/datasets?status=IMPORTED&datasetType=ENERGY_PROJECTS').set('Cookie', adminCookie).expect(200);
    expect(imported.body.data).toHaveLength(1);
  });

  it('pages through the import log', async () => {
    const res = await request(app).get('/api/v1/admin/import-logs?pageSize=2').set('Cookie', adminCookie).expect(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.total).toBeGreaterThanOrEqual(5);
  });
});
