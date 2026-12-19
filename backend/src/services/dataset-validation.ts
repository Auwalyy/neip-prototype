/**
 * Pure dataset validation. No database access: callers pass in the state lookup
 * and the keys of records that already exist, so these rules are unit-testable.
 */
import type { DatasetType, ProvenanceClass } from '@prisma/client';
import { PROJECT_STATUSES, PROJECT_TYPES } from '../data/reference';
import type { CellValue, ParsedRow } from './dataset-parser.service';

export type Severity = 'ERROR' | 'WARNING';

export interface Issue {
  rowNumber: number | null;
  column: string | null;
  value: string | null;
  message: string;
  severity: Severity;
  code: string;
}

type Kind = 'text' | 'number' | 'integer' | 'percent' | 'year' | 'latitude' | 'longitude';

export interface ColumnSpec {
  key: string;
  label: string;
  kind: Kind;
  /** Column must be present in the header row. */
  headerRequired: boolean;
  /** Every row must have a value. */
  required: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
}

const CURRENT_YEAR = new Date().getUTCFullYear();

export const COLUMN_SPECS: Record<DatasetType, ColumnSpec[]> = {
  STATE_INDICATORS: [
    { key: 'state', label: 'State', kind: 'text', headerRequired: true, required: true, maxLength: 80 },
    { key: 'state_code', label: 'State code', kind: 'text', headerRequired: false, required: false, maxLength: 16 },
    { key: 'latitude', label: 'Latitude', kind: 'latitude', headerRequired: false, required: false },
    { key: 'longitude', label: 'Longitude', kind: 'longitude', headerRequired: false, required: false },
    { key: 'population_millions', label: 'Population (millions)', kind: 'number', headerRequired: true, required: false, min: 0, max: 1000 },
    { key: 'electricity_access_pct', label: 'Electricity access (%)', kind: 'percent', headerRequired: true, required: false },
    { key: 'grid_supply_reliability_pct', label: 'Grid supply reliability (%)', kind: 'percent', headerRequired: true, required: false },
    { key: 'clean_cooking_access_pct', label: 'Clean cooking access (%)', kind: 'percent', headerRequired: true, required: false },
    { key: 'mini_grid_sites', label: 'Mini-grid sites', kind: 'integer', headerRequired: true, required: false, min: 0 },
    { key: 'solar_public_facility_projects', label: 'Solar public facility projects', kind: 'integer', headerRequired: true, required: false, min: 0 },
    { key: 'average_tariff_ngn_kwh', label: 'Average tariff (NGN/kWh)', kind: 'number', headerRequired: true, required: false, min: 0, max: 100000 },
    { key: 'reporting_year', label: 'Reporting year', kind: 'year', headerRequired: true, required: true, min: 1990, max: CURRENT_YEAR + 1 },
    { key: 'data_status', label: 'Data status', kind: 'text', headerRequired: true, required: true, maxLength: 200 },
  ],
  ENERGY_PROJECTS: [
    { key: 'project_id', label: 'Project ID', kind: 'text', headerRequired: true, required: true, maxLength: 64 },
    { key: 'project_name', label: 'Project name', kind: 'text', headerRequired: true, required: true, maxLength: 200 },
    { key: 'state', label: 'State', kind: 'text', headerRequired: true, required: true, maxLength: 80 },
    { key: 'project_type', label: 'Project type', kind: 'text', headerRequired: true, required: true, maxLength: 80 },
    { key: 'status', label: 'Status', kind: 'text', headerRequired: true, required: true, maxLength: 80 },
    { key: 'capacity_kw', label: 'Capacity (kW)', kind: 'number', headerRequired: true, required: false, min: 0, max: 10_000_000 },
    { key: 'beneficiaries_estimate', label: 'Beneficiaries (estimate)', kind: 'integer', headerRequired: true, required: false, min: 0 },
    { key: 'latitude', label: 'Latitude', kind: 'latitude', headerRequired: true, required: false },
    { key: 'longitude', label: 'Longitude', kind: 'longitude', headerRequired: true, required: false },
    { key: 'commissioning_year', label: 'Commissioning year', kind: 'year', headerRequired: true, required: false, min: 1950, max: 2100 },
    { key: 'data_status', label: 'Data status', kind: 'text', headerRequired: true, required: true, maxLength: 200 },
  ],
};

/**
 * Map a source header to a canonical column key. Accepts the workbook's
 * "_synthetic" suffix and "illustrative_" prefix so that labelled demo files
 * import without renaming, while the labels themselves stay in data_status.
 */
export function canonicalHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s\-/]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^illustrative_/, '')
    .replace(/_synthetic$/, '');
}

export interface ColumnMapping {
  /** canonical key → source header */
  mapped: Record<string, string>;
  missing: string[];
  unknown: string[];
}

export function mapColumns(datasetType: DatasetType, headers: string[]): ColumnMapping {
  const specs = COLUMN_SPECS[datasetType];
  const mapped: Record<string, string> = {};
  const unknown: string[] = [];
  for (const h of headers) {
    const key = canonicalHeader(h);
    if (specs.some((s) => s.key === key) && !mapped[key]) mapped[key] = h;
    else unknown.push(h);
  }
  const missing = specs.filter((s) => s.headerRequired && !mapped[s.key]).map((s) => s.key);
  return { mapped, missing, unknown };
}

/** Score how well a header row matches a dataset type (used to pick a worksheet). */
export function headerMatchScore(datasetType: DatasetType, headers: string[]): number {
  const { mapped, missing } = mapColumns(datasetType, headers);
  return missing.length === 0 ? 1000 + Object.keys(mapped).length : Object.keys(mapped).length;
}

export interface StateLookupEntry {
  id: number;
  name: string;
  stateCode: string;
}

export interface ValidationContext {
  datasetType: DatasetType;
  provenanceClass: ProvenanceClass;
  /** Dataset-level reporting year from the upload metadata, if supplied. */
  reportingYear?: number | null;
  /** Resolve a state name (any accepted spelling) to its record. */
  resolveState: (name: string) => StateLookupEntry | undefined;
  /** Existing DB records keyed by duplicate key → owning dataset id. */
  existing: Map<string, number>;
}

export interface IndicatorRecord {
  rowNumber: number;
  stateId: number;
  reportingYear: number;
  populationMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
  averageTariffNgnKwh: number | null;
  dataStatus: string;
}

export interface ProjectRecord {
  rowNumber: number;
  projectId: string;
  projectName: string;
  stateId: number;
  stateName: string;
  projectType: string;
  status: string;
  capacityKw: number | null;
  beneficiariesEstimate: number | null;
  latitude: number | null;
  longitude: number | null;
  commissioningYear: number | null;
  dataStatus: string;
}

export type ValidRecord = (IndicatorRecord | ProjectRecord) & { duplicateKey: string; existingDatasetId?: number };

export interface ValidationResult {
  mapping: ColumnMapping;
  issues: Issue[];
  records: ValidRecord[];
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    rowsWithWarnings: number;
    errorCount: number;
    warningCount: number;
    existingDuplicates: number;
  };
}

export const indicatorKey = (stateId: number, year: number) => `${stateId}:${year}`;
export const projectKey = (projectId: string) => projectId.trim().toUpperCase();

const SYNTHETIC_PATTERN = /synthetic|fictional|demo|dummy|for software testing/i;

function display(value: CellValue): string | null {
  return value === null ? null : String(value).slice(0, 200);
}

/** Parse a numeric cell. Accepts "1,234.5" and "41%". */
export function parseNumber(value: CellValue): number | null | typeof NaN {
  if (value === null) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return NaN;
  const cleaned = value.replace(/,/g, '').replace(/%$/, '').trim();
  if (cleaned === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(cleaned)) return NaN;
  return Number(cleaned);
}

type FieldResult = { ok: true; value: string | number | null } | { ok: false };

function validateField(spec: ColumnSpec, raw: CellValue, rowNumber: number, issues: Issue[]): FieldResult {
  const err = (code: string, message: string): FieldResult => {
    issues.push({ rowNumber, column: spec.key, value: display(raw), message, severity: 'ERROR', code });
    return { ok: false };
  };

  if (raw === null) {
    if (spec.required) return err('REQUIRED', `${spec.label} is required.`);
    return { ok: true, value: null };
  }

  if (spec.kind === 'text') {
    const text = String(raw).trim();
    if (spec.maxLength && text.length > spec.maxLength) {
      return err('TEXT_TOO_LONG', `${spec.label} must be at most ${spec.maxLength} characters.`);
    }
    return { ok: true, value: text };
  }

  const n = parseNumber(raw);
  if (n === null) return spec.required ? err('REQUIRED', `${spec.label} is required.`) : { ok: true, value: null };
  if (Number.isNaN(n)) return err('INVALID_NUMBER', `${spec.label} must be a number.`);

  switch (spec.kind) {
    case 'percent':
      if (n < 0 || n > 100) return err('OUT_OF_RANGE', `${spec.label} must be between 0 and 100.`);
      break;
    case 'latitude':
      if (n < -90 || n > 90) return err('INVALID_COORDINATE', 'Latitude must be between -90 and 90.');
      break;
    case 'longitude':
      if (n < -180 || n > 180) return err('INVALID_COORDINATE', 'Longitude must be between -180 and 180.');
      break;
    case 'year':
      if (!Number.isInteger(n)) return err('INVALID_YEAR', `${spec.label} must be a whole year (e.g. 2025).`);
      if ((spec.min !== undefined && n < spec.min) || (spec.max !== undefined && n > spec.max)) {
        return err('INVALID_YEAR', `${spec.label} must be between ${spec.min} and ${spec.max}.`);
      }
      break;
    case 'integer':
      if (!Number.isInteger(n)) return err('NOT_INTEGER', `${spec.label} must be a whole number.`);
      if (n < 0) return err('NEGATIVE_VALUE', `${spec.label} cannot be negative.`);
      if (spec.max !== undefined && n > spec.max) return err('OUT_OF_RANGE', `${spec.label} must be at most ${spec.max}.`);
      break;
    case 'number':
      if (spec.min !== undefined && n < spec.min) {
        return err(spec.min === 0 ? 'NEGATIVE_VALUE' : 'OUT_OF_RANGE', spec.min === 0 ? `${spec.label} cannot be negative.` : `${spec.label} must be at least ${spec.min}.`);
      }
      if (spec.max !== undefined && n > spec.max) return err('OUT_OF_RANGE', `${spec.label} must be at most ${spec.max}.`);
      break;
  }
  return { ok: true, value: n };
}

function matchCategory(value: string, known: string[]): string | null {
  const v = value.toLowerCase().replace(/\s+/g, ' ');
  return known.find((k) => k.toLowerCase() === v) ?? null;
}

export function validateRows(rows: ParsedRow[], headers: string[], ctx: ValidationContext): ValidationResult {
  const specs = COLUMN_SPECS[ctx.datasetType];
  const mapping = mapColumns(ctx.datasetType, headers);
  const issues: Issue[] = [];
  const records: ValidRecord[] = [];

  for (const key of mapping.missing) {
    const spec = specs.find((s) => s.key === key)!;
    issues.push({
      rowNumber: null,
      column: key,
      value: null,
      message: `Required column "${key}" (${spec.label}) is missing from the header row.`,
      severity: 'ERROR',
      code: 'MISSING_COLUMN',
    });
  }
  for (const h of mapping.unknown) {
    issues.push({
      rowNumber: null,
      column: h,
      value: null,
      message: `Column "${h}" is not recognised for this dataset type and will be ignored.`,
      severity: 'WARNING',
      code: 'UNKNOWN_COLUMN',
    });
  }
  if (rows.length === 0) {
    issues.push({ rowNumber: null, column: null, value: null, message: 'The file contains no data rows.', severity: 'ERROR', code: 'EMPTY_FILE' });
  }

  const finish = (invalidRowSet: Set<number>): ValidationResult => {
    const warnRows = new Set(issues.filter((i) => i.severity === 'WARNING' && i.rowNumber !== null).map((i) => i.rowNumber));
    return {
      mapping,
      issues,
      records,
      summary: {
        totalRows: rows.length,
        validRows: records.length,
        invalidRows: invalidRowSet.size,
        rowsWithWarnings: warnRows.size,
        errorCount: issues.filter((i) => i.severity === 'ERROR').length,
        warningCount: issues.filter((i) => i.severity === 'WARNING').length,
        existingDuplicates: records.filter((r) => r.existingDatasetId !== undefined).length,
      },
    };
  };

  // Without the required columns no row can be valid; report once at file level.
  if (mapping.missing.length > 0) {
    return finish(new Set(rows.map((r) => r.rowNumber)));
  }

  const invalidRows = new Set<number>();
  const seenKeys = new Map<string, number>();

  for (const row of rows) {
    const before = issues.length;
    const v: Record<string, string | number | null> = {};
    let rowOk = true;

    for (const spec of specs) {
      const source = mapping.mapped[spec.key];
      const raw = source === undefined ? null : (row.values[source] ?? null);
      const result = validateField(spec, raw, row.rowNumber, issues);
      if (result.ok) v[spec.key] = result.value;
      else rowOk = false;
    }

    const warn = (column: string | null, code: string, message: string, value: string | number | null = null) =>
      issues.push({ rowNumber: row.rowNumber, column, value: value === null ? null : String(value), message, severity: 'WARNING', code });
    const fail = (column: string | null, code: string, message: string, value: string | number | null = null) => {
      issues.push({ rowNumber: row.rowNumber, column, value: value === null ? null : String(value), message, severity: 'ERROR', code });
      rowOk = false;
    };

    // State reference must exist (and agree with state_code when given).
    let state: StateLookupEntry | undefined;
    if (typeof v.state === 'string') {
      state = ctx.resolveState(v.state);
      if (!state) fail('state', 'UNKNOWN_STATE', `"${v.state}" does not match any of the 36 states or the FCT.`, v.state);
      else if (typeof v.state_code === 'string' && v.state_code.toUpperCase() !== state.stateCode.toUpperCase()) {
        fail('state_code', 'STATE_CODE_MISMATCH', `State code ${v.state_code} does not belong to ${state.name} (expected ${state.stateCode}).`, v.state_code);
      }
    }

    // Provenance: synthetic rows can never be published as verified data.
    if (typeof v.data_status === 'string' && ctx.provenanceClass === 'VERIFIED' && SYNTHETIC_PATTERN.test(v.data_status)) {
      fail('data_status', 'PROVENANCE_CONFLICT', 'Row is labelled as synthetic/demo data, so the dataset cannot be classified as VERIFIED.', v.data_status);
    }

    if (ctx.datasetType === 'STATE_INDICATORS') {
      for (const key of ['population_millions', 'electricity_access_pct', 'grid_supply_reliability_pct', 'clean_cooking_access_pct', 'mini_grid_sites', 'solar_public_facility_projects', 'average_tariff_ngn_kwh']) {
        if (v[key] === null && !issues.slice(before).some((i) => i.column === key)) {
          warn(key, 'MISSING_VALUE', `${specs.find((s) => s.key === key)!.label} is blank and will be stored as missing (not zero).`);
        }
      }
      if (typeof v.reporting_year === 'number' && ctx.reportingYear && v.reporting_year !== ctx.reportingYear) {
        warn('reporting_year', 'YEAR_MISMATCH', `Row year ${v.reporting_year} differs from the dataset reporting year ${ctx.reportingYear}.`, v.reporting_year);
      }
    } else {
      const hasLat = v.latitude !== null && v.latitude !== undefined;
      const hasLng = v.longitude !== null && v.longitude !== undefined;
      if (hasLat !== hasLng && !issues.slice(before).some((i) => i.code === 'INVALID_COORDINATE')) {
        fail(hasLat ? 'longitude' : 'latitude', 'INCOMPLETE_COORDINATES', 'Latitude and longitude must both be provided, or both left blank.');
      }
      if (!hasLat && !hasLng) warn('latitude', 'MISSING_VALUE', 'No coordinates provided; the project will not appear on maps.');
      if (typeof v.project_type === 'string') {
        const match = matchCategory(v.project_type, PROJECT_TYPES);
        if (match) v.project_type = match;
        else warn('project_type', 'UNKNOWN_CATEGORY', `Project type "${v.project_type}" is not a standard category; it will be stored as written.`, v.project_type);
      }
      if (typeof v.status === 'string') {
        const match = matchCategory(v.status, PROJECT_STATUSES);
        if (match) v.status = match;
        else warn('status', 'UNKNOWN_CATEGORY', `Status "${v.status}" is not a standard value; it will be stored as written.`, v.status);
      }
    }

    // Duplicates within the file are errors; duplicates of existing records are
    // reported here and resolved explicitly by the import's duplicate strategy.
    let key: string | null = null;
    if (rowOk && state) {
      key = ctx.datasetType === 'STATE_INDICATORS'
        ? indicatorKey(state.id, v.reporting_year as number)
        : projectKey(v.project_id as string);
      const firstRow = seenKeys.get(key);
      if (firstRow !== undefined) {
        const what = ctx.datasetType === 'STATE_INDICATORS' ? `${state.name} / ${v.reporting_year}` : `project ${v.project_id}`;
        fail(ctx.datasetType === 'STATE_INDICATORS' ? 'state' : 'project_id', 'DUPLICATE_IN_FILE', `Duplicate record for ${what}; first seen on row ${firstRow}.`);
      } else {
        seenKeys.set(key, row.rowNumber);
      }
    }

    if (!rowOk || !state || !key) {
      invalidRows.add(row.rowNumber);
      continue;
    }

    const existingDatasetId = ctx.existing.get(key);
    if (existingDatasetId !== undefined) {
      warn(ctx.datasetType === 'STATE_INDICATORS' ? 'state' : 'project_id', 'DUPLICATE_IN_DATABASE',
        `A record with the same key already exists (dataset #${existingDatasetId}). Choose to skip or overwrite it when importing.`);
    }

    if (ctx.datasetType === 'STATE_INDICATORS') {
      records.push({
        rowNumber: row.rowNumber,
        stateId: state.id,
        reportingYear: v.reporting_year as number,
        populationMillions: v.population_millions as number | null,
        electricityAccessPct: v.electricity_access_pct as number | null,
        gridSupplyReliabilityPct: v.grid_supply_reliability_pct as number | null,
        cleanCookingAccessPct: v.clean_cooking_access_pct as number | null,
        miniGridSites: v.mini_grid_sites as number | null,
        solarPublicFacilityProjects: v.solar_public_facility_projects as number | null,
        averageTariffNgnKwh: v.average_tariff_ngn_kwh as number | null,
        dataStatus: v.data_status as string,
        duplicateKey: key,
        existingDatasetId,
      });
    } else {
      records.push({
        rowNumber: row.rowNumber,
        projectId: (v.project_id as string).trim(),
        projectName: v.project_name as string,
        stateId: state.id,
        stateName: state.name,
        projectType: v.project_type as string,
        status: v.status as string,
        capacityKw: v.capacity_kw as number | null,
        beneficiariesEstimate: v.beneficiaries_estimate as number | null,
        latitude: v.latitude as number | null,
        longitude: v.longitude as number | null,
        commissioningYear: v.commissioning_year as number | null,
        dataStatus: v.data_status as string,
        duplicateKey: key,
        existingDatasetId,
      });
    }
  }

  return finish(invalidRows);
}

export function isProjectRecord(r: ValidRecord): r is ProjectRecord & { duplicateKey: string } {
  return 'projectId' in r;
}
