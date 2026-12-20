import { describe, expect, it } from 'vitest';
import { canonicalHeader, mapColumns, parseNumber, validateRows, type ValidationContext } from '../../src/services/dataset-validation';
import type { ParsedRow } from '../../src/services/dataset-parser.service';

const STATES = [
  { id: 1, name: 'Abia', stateCode: 'NG-01' },
  { id: 24, name: 'Lagos', stateCode: 'NG-24' },
  { id: 37, name: 'FCT', stateCode: 'NG-37' },
];
const resolveState = (n: string) => {
  const k = n.toLowerCase().replace(/[^a-z]/g, '');
  if (['abuja', 'federalcapitalterritory'].includes(k)) return STATES[2];
  return STATES.find((s) => s.name.toLowerCase().replace(/[^a-z]/g, '') === k);
};

const IND_HEADERS = [
  'state', 'state_code', 'latitude', 'longitude', 'population_millions_synthetic', 'electricity_access_pct_synthetic',
  'grid_supply_reliability_pct_synthetic', 'clean_cooking_access_pct_synthetic', 'mini_grid_sites_synthetic',
  'solar_public_facility_projects_synthetic', 'illustrative_average_tariff_ngn_kwh', 'reporting_year', 'data_status',
];

function indRow(rowNumber: number, overrides: Record<string, unknown> = {}): ParsedRow {
  const base: Record<string, unknown> = {
    state: 'Abia', state_code: 'NG-01', latitude: 5.43, longitude: 7.52, population_millions_synthetic: 2.9,
    electricity_access_pct_synthetic: 41, grid_supply_reliability_pct_synthetic: 25, clean_cooking_access_pct_synthetic: 21,
    mini_grid_sites_synthetic: 3, solar_public_facility_projects_synthetic: 5, illustrative_average_tariff_ngn_kwh: 59,
    reporting_year: 2025, data_status: 'SYNTHETIC — for software testing only',
  };
  return { rowNumber, values: { ...base, ...overrides } as ParsedRow['values'] };
}

function ctx(over: Partial<ValidationContext> = {}): ValidationContext {
  return { datasetType: 'STATE_INDICATORS', provenanceClass: 'DEMO', resolveState, existing: new Map(), ...over };
}

const errorsOf = (r: ReturnType<typeof validateRows>) => r.issues.filter((i) => i.severity === 'ERROR');

describe('header mapping', () => {
  it('maps the workbook\'s _synthetic / illustrative_ headers to canonical columns', () => {
    expect(canonicalHeader('population_millions_synthetic')).toBe('population_millions');
    expect(canonicalHeader('illustrative_average_tariff_ngn_kwh')).toBe('average_tariff_ngn_kwh');
    expect(canonicalHeader(' Reporting Year ')).toBe('reporting_year');
    const m = mapColumns('STATE_INDICATORS', IND_HEADERS);
    expect(m.missing).toEqual([]);
    expect(m.unknown).toEqual([]);
  });

  it('reports missing required columns at file level and fails every row', () => {
    const headers = IND_HEADERS.filter((h) => h !== 'reporting_year');
    const r = validateRows([indRow(2)], headers, ctx());
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'MISSING_COLUMN', column: 'reporting_year', rowNumber: null }));
    expect(r.summary.validRows).toBe(0);
    expect(r.summary.invalidRows).toBe(1);
  });

  it('warns about unrecognised columns instead of failing', () => {
    const r = validateRows([indRow(2, { notes: 'x' })], [...IND_HEADERS, 'notes'], ctx());
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'UNKNOWN_COLUMN', severity: 'WARNING' }));
    expect(r.summary.validRows).toBe(1);
  });
});

describe('number parsing', () => {
  it('accepts formatted numbers and rejects text', () => {
    expect(parseNumber('1,234.5')).toBe(1234.5);
    expect(parseNumber('41%')).toBe(41);
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber('abc')).toBeNaN();
    expect(parseNumber('12abc')).toBeNaN();
  });
});

describe('state indicator rules', () => {
  it('accepts a valid row and normalises values', () => {
    const r = validateRows([indRow(2)], IND_HEADERS, ctx());
    expect(errorsOf(r)).toHaveLength(0);
    expect(r.records[0]).toMatchObject({ stateId: 1, reportingYear: 2025, electricityAccessPct: 41, populationMillions: 2.9 });
  });

  it.each([
    [{ electricity_access_pct_synthetic: 101 }, 'electricity_access_pct', 'OUT_OF_RANGE'],
    [{ grid_supply_reliability_pct_synthetic: -1 }, 'grid_supply_reliability_pct', 'OUT_OF_RANGE'],
    [{ clean_cooking_access_pct_synthetic: 'high' }, 'clean_cooking_access_pct', 'INVALID_NUMBER'],
    [{ mini_grid_sites_synthetic: -3 }, 'mini_grid_sites', 'NEGATIVE_VALUE'],
    [{ solar_public_facility_projects_synthetic: 2.5 }, 'solar_public_facility_projects', 'NOT_INTEGER'],
    [{ population_millions_synthetic: -2 }, 'population_millions', 'NEGATIVE_VALUE'],
    [{ latitude: 95 }, 'latitude', 'INVALID_COORDINATE'],
    [{ longitude: -181 }, 'longitude', 'INVALID_COORDINATE'],
    [{ reporting_year: 1890 }, 'reporting_year', 'INVALID_YEAR'],
    [{ reporting_year: 2025.5 }, 'reporting_year', 'INVALID_YEAR'],
    [{ state: null }, 'state', 'REQUIRED'],
    [{ data_status: null }, 'data_status', 'REQUIRED'],
    [{ state: 'Atlantis' }, 'state', 'UNKNOWN_STATE'],
    [{ state_code: 'NG-99' }, 'state_code', 'STATE_CODE_MISMATCH'],
  ])('rejects %o with %s/%s, identifying row and column', (override, column, code) => {
    const r = validateRows([indRow(7, override)], IND_HEADERS, ctx());
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ rowNumber: 7, column, code }));
    expect(r.summary.invalidRows).toBe(1);
    expect(r.records).toHaveLength(0);
  });

  it('accepts the percentage boundaries 0 and 100', () => {
    const r = validateRows([indRow(2, { electricity_access_pct_synthetic: 0, grid_supply_reliability_pct_synthetic: 100 })], IND_HEADERS, ctx());
    expect(errorsOf(r)).toHaveLength(0);
  });

  it('stores blank indicator cells as missing (null) with a warning, never as zero', () => {
    const r = validateRows([indRow(2, { clean_cooking_access_pct_synthetic: null })], IND_HEADERS, ctx());
    expect(r.records[0]).toMatchObject({ cleanCookingAccessPct: null });
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'MISSING_VALUE', severity: 'WARNING', column: 'clean_cooking_access_pct' }));
  });

  it('resolves state aliases such as "Abuja" to the FCT', () => {
    const r = validateRows([indRow(2, { state: 'Abuja', state_code: 'NG-37' })], IND_HEADERS, ctx());
    expect(r.records[0]).toMatchObject({ stateId: 37 });
  });

  it('flags duplicate state/year rows within the file, pointing at the first occurrence', () => {
    const r = validateRows([indRow(2), indRow(3)], IND_HEADERS, ctx());
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ rowNumber: 3, code: 'DUPLICATE_IN_FILE', message: expect.stringContaining('row 2') }));
    expect(r.summary.validRows).toBe(1);
  });

  it('allows the same state in different reporting years (historical records)', () => {
    const r = validateRows([indRow(2), indRow(3, { reporting_year: 2024 })], IND_HEADERS, ctx());
    expect(r.summary.validRows).toBe(2);
  });

  it('reports rows that duplicate existing database records as warnings', () => {
    const r = validateRows([indRow(2)], IND_HEADERS, ctx({ existing: new Map([['1:2025', 9]]) }));
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'DUPLICATE_IN_DATABASE', severity: 'WARNING' }));
    expect(r.summary.existingDuplicates).toBe(1);
    expect(r.records[0]).toMatchObject({ existingDatasetId: 9 });
  });

  it('refuses to classify synthetic rows as VERIFIED data', () => {
    const r = validateRows([indRow(2)], IND_HEADERS, ctx({ provenanceClass: 'VERIFIED' }));
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ code: 'PROVENANCE_CONFLICT', column: 'data_status' }));
  });

  it('keeps the provenance label verbatim', () => {
    const r = validateRows([indRow(2)], IND_HEADERS, ctx());
    expect(r.records[0]).toMatchObject({ dataStatus: 'SYNTHETIC — for software testing only' });
  });

  it('reports an empty file', () => {
    const r = validateRows([], IND_HEADERS, ctx());
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ code: 'EMPTY_FILE' }));
  });
});

describe('project rules', () => {
  const HEADERS = ['project_id', 'project_name', 'state', 'project_type', 'status', 'capacity_kw', 'beneficiaries_estimate', 'latitude', 'longitude', 'commissioning_year', 'data_status'];
  const row = (rowNumber: number, o: Record<string, unknown> = {}): ParsedRow => ({
    rowNumber,
    values: {
      project_id: 'P-1', project_name: 'Test', state: 'Lagos', project_type: 'solar mini-grid', status: 'Operational',
      capacity_kw: 100, beneficiaries_estimate: 500, latitude: 6.5, longitude: 3.4, commissioning_year: 2022, data_status: 'SYNTHETIC', ...o,
    } as ParsedRow['values'],
  });
  const pctx = ctx({ datasetType: 'ENERGY_PROJECTS' });

  it('normalises known category casing', () => {
    const r = validateRows([row(2)], HEADERS, pctx);
    expect(r.records[0]).toMatchObject({ projectType: 'Solar mini-grid', stateId: 24 });
  });

  it('requires both coordinates or neither', () => {
    const r = validateRows([row(2, { longitude: null })], HEADERS, pctx);
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ code: 'INCOMPLETE_COORDINATES' }));
  });

  it('accepts projects with no coordinates, with a warning', () => {
    const r = validateRows([row(2, { latitude: null, longitude: null })], HEADERS, pctx);
    expect(r.summary.validRows).toBe(1);
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'MISSING_VALUE', severity: 'WARNING' }));
  });

  it('detects duplicate project IDs case-insensitively', () => {
    const r = validateRows([row(2), row(3, { project_id: 'p-1' })], HEADERS, pctx);
    expect(errorsOf(r)).toContainEqual(expect.objectContaining({ rowNumber: 3, code: 'DUPLICATE_IN_FILE', column: 'project_id' }));
  });

  it('rejects negative capacity and beneficiaries', () => {
    const r = validateRows([row(2, { capacity_kw: -5, beneficiaries_estimate: -1 })], HEADERS, pctx);
    expect(errorsOf(r).map((e) => e.column).sort()).toEqual(['beneficiaries_estimate', 'capacity_kw']);
  });

  it('warns on non-standard categories but keeps the row', () => {
    const r = validateRows([row(2, { project_type: 'Wind farm' })], HEADERS, pctx);
    expect(r.summary.validRows).toBe(1);
    expect(r.issues).toContainEqual(expect.objectContaining({ code: 'UNKNOWN_CATEGORY', column: 'project_type' }));
  });
});
