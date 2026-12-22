import { createHash } from 'node:crypto';
import { Prisma, type DatasetType, type ProvenanceClass, type UploadStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError, pageMeta } from '../utils/http';
import { logger } from '../utils/logger';
import {
  detectFileType,
  parseCsv,
  parseXlsx,
  readSheetHeaders,
  type FileType,
  type ParsedSheet,
} from './dataset-parser.service';
import {
  headerMatchScore,
  indicatorKey,
  isProjectRecord,
  mapColumns,
  projectKey,
  validateRows,
  type IndicatorRecord,
  type Issue,
  type ProjectRecord,
  type ValidationResult,
} from './dataset-validation';
import { checkPointsAgainstBoundaries, syncProjectLocations, type PointCheck } from './geo.service';
import { buildStateResolver } from './state-lookup.service';

/** Cap on stored issues per dataset; counts in the summary are always complete. */
const MAX_STORED_ISSUES = 5000;
const PREVIEW_ROWS = 20;

export interface DatasetMetadata {
  description?: string | null;
  reportingYear?: number | null;
  source: string;
  methodology?: string | null;
  geographicLevel: string;
  provenance: string;
  provenanceClass: ProvenanceClass;
}

export interface UploadInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  datasetType: DatasetType;
  sheetName?: string | null;
  metadata: DatasetMetadata;
  uploadedById: number | null;
}

export type ImportMode = 'all_or_nothing' | 'valid_rows_only';
export type DuplicateStrategy = 'skip' | 'overwrite';

const REVALIDATABLE: UploadStatus[] = ['VALIDATED', 'VALIDATION_FAILED', 'IMPORT_FAILED'];

// ─── Parsing and validation ────────────────────────────────────────────────

async function chooseSheet(buffer: Buffer, datasetType: DatasetType, requested?: string | null): Promise<string> {
  const sheets = await readSheetHeaders(buffer);
  if (sheets.length === 0) throw ApiError.badRequest('The workbook contains no worksheets.');
  if (requested) {
    if (!sheets.some((s) => s.name === requested)) {
      throw ApiError.badRequest(`Worksheet "${requested}" was not found. Available: ${sheets.map((s) => s.name).join(', ')}.`);
    }
    return requested;
  }
  // Pick the worksheet whose header row best matches the dataset type.
  return sheets
    .map((s) => ({ name: s.name, score: headerMatchScore(datasetType, s.headers) }))
    .sort((a, b) => b.score - a.score)[0].name;
}

async function parseFile(buffer: Buffer, fileType: FileType, datasetType: DatasetType, sheetName?: string | null): Promise<ParsedSheet> {
  if (fileType === 'csv') return parseCsv(buffer);
  return parseXlsx(buffer, await chooseSheet(buffer, datasetType, sheetName));
}

async function loadExistingKeys(datasetType: DatasetType, excludeDatasetId?: number): Promise<Map<string, number>> {
  const existing = new Map<string, number>();
  const where = excludeDatasetId ? { datasetId: { not: excludeDatasetId } } : {};
  if (datasetType === 'STATE_INDICATORS') {
    const rows = await prisma.energyIndicator.findMany({ where, select: { stateId: true, reportingYear: true, datasetId: true } });
    rows.forEach((r) => existing.set(indicatorKey(r.stateId, r.reportingYear), r.datasetId));
  } else {
    const rows = await prisma.energyProject.findMany({ where, select: { projectId: true, datasetId: true } });
    rows.forEach((r) => existing.set(projectKey(r.projectId), r.datasetId));
  }
  return existing;
}

/** Spatial plausibility checks (PostGIS) on the coordinates of valid records. */
async function spatialIssues(result: ValidationResult, parsed: ParsedSheet): Promise<Issue[]> {
  const points: PointCheck[] = [];
  const latHeader = result.mapping.mapped.latitude;
  const lngHeader = result.mapping.mapped.longitude;
  for (const r of result.records) {
    if (isProjectRecord(r)) {
      if (r.latitude !== null && r.longitude !== null) {
        points.push({ rowNumber: r.rowNumber, stateId: r.stateId, stateName: r.stateName, lat: r.latitude, lng: r.longitude });
      }
    } else if (latHeader && lngHeader) {
      // Indicator files may carry a state reference point; check it is plausible.
      const row = parsed.rows.find((p) => p.rowNumber === r.rowNumber);
      const lat = Number(row?.values[latHeader]);
      const lng = Number(row?.values[lngHeader]);
      if (row && row.values[latHeader] !== null && row.values[lngHeader] !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
        points.push({ rowNumber: r.rowNumber, stateId: r.stateId, stateName: String(row.values[result.mapping.mapped.state]), lat, lng });
      }
    }
  }
  return checkPointsAgainstBoundaries(points);
}

interface RunOptions {
  datasetType: DatasetType;
  fileType: FileType;
  buffer: Buffer;
  sheetName?: string | null;
  provenanceClass: ProvenanceClass;
  reportingYear?: number | null;
  excludeDatasetId?: number;
}

async function runValidation(opts: RunOptions): Promise<{ parsed: ParsedSheet; result: ValidationResult }> {
  const parsed = await parseFile(opts.buffer, opts.fileType, opts.datasetType, opts.sheetName);
  const [resolveState, existing] = await Promise.all([buildStateResolver(), loadExistingKeys(opts.datasetType, opts.excludeDatasetId)]);
  const result = validateRows(parsed.rows, parsed.headers, {
    datasetType: opts.datasetType,
    provenanceClass: opts.provenanceClass,
    reportingYear: opts.reportingYear,
    resolveState,
    existing,
  });
  const geo = await spatialIssues(result, parsed);
  result.issues.push(...geo);
  result.summary.warningCount += geo.length;
  result.summary.rowsWithWarnings = new Set(
    result.issues.filter((i) => i.severity === 'WARNING' && i.rowNumber !== null).map((i) => i.rowNumber),
  ).size;
  return { parsed, result };
}

function sortIssues(issues: Issue[]): Issue[] {
  return [...issues].sort((a, b) => (a.rowNumber ?? 0) - (b.rowNumber ?? 0) || (a.severity === b.severity ? 0 : a.severity === 'ERROR' ? -1 : 1));
}

function issueRows(datasetId: number, issues: Issue[]): Prisma.ValidationIssueCreateManyInput[] {
  return sortIssues(issues).slice(0, MAX_STORED_ISSUES).map((i) => ({
    datasetId,
    rowNumber: i.rowNumber,
    column: i.column,
    value: i.value,
    message: i.message,
    severity: i.severity,
    code: i.code,
  }));
}

function statusFor(result: ValidationResult): UploadStatus {
  return result.summary.errorCount > 0 ? 'VALIDATION_FAILED' : 'VALIDATED';
}

function sanitiseFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'dataset';
  return base.replace(/[^\w.\- ]+/g, '_').slice(0, 120);
}

// ─── Upload / revalidate ───────────────────────────────────────────────────

export async function uploadDataset(input: UploadInput) {
  const fileType = detectFileType(input.originalName, input.buffer);
  const { parsed, result } = await runValidation({
    datasetType: input.datasetType,
    fileType,
    buffer: input.buffer,
    sheetName: input.sheetName,
    provenanceClass: input.metadata.provenanceClass,
    reportingYear: input.metadata.reportingYear,
  });

  const sha256 = createHash('sha256').update(input.buffer).digest('hex');
  const previous = await prisma.dataset.findFirst({
    where: { sha256, datasetType: input.datasetType, sheetName: parsed.sheetName, uploadStatus: { in: ['IMPORTED', 'PARTIALLY_IMPORTED'] } },
    select: { id: true },
  });
  if (previous) {
    result.issues.push({ rowNumber: null, column: null, value: null, severity: 'WARNING', code: 'DUPLICATE_FILE',
      message: `This exact file and worksheet were already imported as dataset #${previous.id}.` });
    result.summary.warningCount += 1;
  }

  const safeName = sanitiseFilename(input.originalName);
  const dataset = await prisma.$transaction(async (tx) => {
    const created = await tx.dataset.create({
      data: {
        filename: `${Date.now()}-${safeName}`,
        originalFilename: safeName,
        fileType,
        fileSizeBytes: input.buffer.length,
        sha256,
        datasetType: input.datasetType,
        sheetName: parsed.sheetName,
        description: input.metadata.description ?? null,
        reportingYear: input.metadata.reportingYear ?? null,
        source: input.metadata.source,
        methodology: input.metadata.methodology ?? null,
        geographicLevel: input.metadata.geographicLevel,
        provenance: input.metadata.provenance,
        provenanceClass: input.metadata.provenanceClass,
        uploadedById: input.uploadedById,
        recordsCount: result.summary.totalRows,
        successfulRecords: 0,
        failedRecords: result.summary.invalidRows,
        uploadStatus: statusFor(result),
        file: { create: { content: new Uint8Array(input.buffer), mimeType: input.mimeType || 'application/octet-stream' } },
      },
    });
    if (result.issues.length) await tx.validationIssue.createMany({ data: issueRows(created.id, result.issues) });
    return created;
    // Storing the file and up to MAX_STORED_ISSUES rows can exceed Prisma's 5 s default
    // over a remote (e.g. Neon) connection, which aborted workbook uploads.
  }, { timeout: 60_000, maxWait: 10_000 });

  logger.info('Dataset uploaded', { datasetId: dataset.id, rows: result.summary.totalRows, errors: result.summary.errorCount });
  return getDatasetDetail(dataset.id, { parsed, result });
}

export async function revalidateDataset(id: number, opts: { sheetName?: string | null; datasetType?: DatasetType }) {
  const dataset = await prisma.dataset.findUnique({ where: { id }, include: { file: true } });
  if (!dataset) throw ApiError.notFound('Dataset');
  if (!REVALIDATABLE.includes(dataset.uploadStatus)) {
    throw ApiError.conflict('Only datasets that have not been imported can be re-validated.');
  }
  if (!dataset.file) throw ApiError.conflict('The original file for this dataset is no longer stored.');

  const datasetType = opts.datasetType ?? dataset.datasetType;
  const { parsed, result } = await runValidation({
    datasetType,
    fileType: dataset.fileType as FileType,
    buffer: Buffer.from(dataset.file.content),
    sheetName: opts.sheetName ?? (opts.datasetType && opts.datasetType !== dataset.datasetType ? null : dataset.sheetName),
    provenanceClass: dataset.provenanceClass,
    reportingYear: dataset.reportingYear,
  });

  await prisma.$transaction([
    prisma.validationIssue.deleteMany({ where: { datasetId: id } }),
    prisma.validationIssue.createMany({ data: issueRows(id, result.issues) }),
    prisma.dataset.update({
      where: { id },
      data: {
        datasetType,
        sheetName: parsed.sheetName,
        recordsCount: result.summary.totalRows,
        failedRecords: result.summary.invalidRows,
        uploadStatus: statusFor(result),
      },
    }),
  ]);
  return getDatasetDetail(id, { parsed, result });
}

// ─── Read ──────────────────────────────────────────────────────────────────

export async function getDatasetDetail(id: number, fresh?: { parsed: ParsedSheet; result: ValidationResult }) {
  const dataset = await prisma.dataset.findUnique({
    where: { id },
    include: {
      uploadedBy: { select: { id: true, name: true, email: true } },
      file: { select: { content: true } },
      importLogs: { orderBy: { createdAt: 'desc' }, include: { performedBy: { select: { name: true } } } },
      _count: { select: { indicators: true, projects: true } },
    },
  });
  if (!dataset) throw ApiError.notFound('Dataset');

  const [errorCount, warningCount] = await Promise.all([
    prisma.validationIssue.count({ where: { datasetId: id, severity: 'ERROR' } }),
    prisma.validationIssue.count({ where: { datasetId: id, severity: 'WARNING' } }),
  ]);

  // Preview: re-read the stored file so the admin sees exactly what will be imported.
  let preview: { sheets: string[]; sheetName: string | null; headers: string[]; rows: unknown[]; mapping: unknown } | null = null;
  try {
    const parsed = fresh?.parsed ?? (dataset.file
      ? await parseFile(Buffer.from(dataset.file.content), dataset.fileType as FileType, dataset.datasetType, dataset.sheetName)
      : null);
    if (parsed) {
      const sheets = dataset.fileType === 'xlsx' && dataset.file
        ? (await readSheetHeaders(Buffer.from(dataset.file.content))).map((s) => s.name)
        : [];
      const mapping = fresh?.result.mapping ?? mapColumns(dataset.datasetType, parsed.headers);
      preview = {
        sheets,
        sheetName: parsed.sheetName,
        headers: parsed.headers,
        rows: parsed.rows.slice(0, PREVIEW_ROWS).map((r) => ({ rowNumber: r.rowNumber, ...r.values })),
        mapping,
      };
    }
  } catch (err) {
    logger.warn('Preview could not be generated', { datasetId: id, error: (err as Error).message });
  }

  const { file: _file, ...rest } = dataset;
  return {
    ...rest,
    hasStoredFile: Boolean(dataset.file),
    importedRecords: dataset._count.indicators + dataset._count.projects,
    validation: {
      errorCount,
      warningCount,
      existingDuplicates: fresh?.result.summary.existingDuplicates
        ?? (await prisma.validationIssue.count({ where: { datasetId: id, code: 'DUPLICATE_IN_DATABASE' } })),
      validRows: fresh?.result.summary.validRows ?? Math.max(0, dataset.recordsCount - dataset.failedRecords),
      invalidRows: dataset.failedRecords,
      totalRows: dataset.recordsCount,
    },
    preview,
  };
}

export interface ListDatasetsQuery {
  search?: string;
  status?: UploadStatus;
  datasetType?: DatasetType;
  page: number;
  pageSize: number;
}

export async function listDatasets(q: ListDatasetsQuery) {
  const where: Prisma.DatasetWhereInput = {
    ...(q.status && { uploadStatus: q.status }),
    ...(q.datasetType && { datasetType: q.datasetType }),
    ...(q.search && {
      OR: [
        { originalFilename: { contains: q.search, mode: 'insensitive' } },
        { description: { contains: q.search, mode: 'insensitive' } },
        { source: { contains: q.search, mode: 'insensitive' } },
      ],
    }),
  };
  const [total, items] = await Promise.all([
    prisma.dataset.count({ where }),
    prisma.dataset.findMany({
      where,
      orderBy: { uploadedAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: {
        id: true, originalFilename: true, fileType: true, fileSizeBytes: true, datasetType: true, sheetName: true,
        reportingYear: true, source: true, provenanceClass: true, recordsCount: true, successfulRecords: true,
        failedRecords: true, uploadStatus: true, uploadedAt: true, importedAt: true,
        uploadedBy: { select: { name: true } },
      },
    }),
  ]);
  return { items, meta: pageMeta(q.page, q.pageSize, total) };
}

export async function listIssues(id: number, q: { severity?: 'ERROR' | 'WARNING'; page: number; pageSize: number }) {
  if (!(await prisma.dataset.findUnique({ where: { id }, select: { id: true } }))) throw ApiError.notFound('Dataset');
  const where: Prisma.ValidationIssueWhereInput = { datasetId: id, ...(q.severity && { severity: q.severity }) };
  const [total, items] = await Promise.all([
    prisma.validationIssue.count({ where }),
    prisma.validationIssue.findMany({
      where,
      orderBy: [{ rowNumber: { sort: 'asc', nulls: 'first' } }, { severity: 'asc' }, { id: 'asc' }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: { id: true, rowNumber: true, column: true, value: true, message: true, severity: true, code: true },
    }),
  ]);
  return { items, meta: pageMeta(q.page, q.pageSize, total) };
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function issuesCsv(id: number): Promise<{ filename: string; csv: string }> {
  const dataset = await prisma.dataset.findUnique({ where: { id }, select: { originalFilename: true } });
  if (!dataset) throw ApiError.notFound('Dataset');
  const issues = await prisma.validationIssue.findMany({
    where: { datasetId: id },
    orderBy: [{ rowNumber: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
  });
  const lines = [['row', 'column', 'severity', 'code', 'value', 'message'].map(csvCell).join(',')];
  for (const i of issues) lines.push([i.rowNumber ?? 'file', i.column, i.severity, i.code, i.value, i.message].map(csvCell).join(','));
  return { filename: `dataset-${id}-validation-report.csv`, csv: lines.join('\r\n') };
}

// ─── Import ────────────────────────────────────────────────────────────────

export interface ImportOptions {
  mode: ImportMode;
  duplicateStrategy?: DuplicateStrategy;
}

function decimal(v: number | null) {
  return v === null ? null : new Prisma.Decimal(v);
}

function indicatorData(r: IndicatorRecord, datasetId: number) {
  return {
    stateId: r.stateId,
    reportingYear: r.reportingYear,
    populationMillions: decimal(r.populationMillions),
    electricityAccessPct: decimal(r.electricityAccessPct),
    gridSupplyReliabilityPct: decimal(r.gridSupplyReliabilityPct),
    cleanCookingAccessPct: decimal(r.cleanCookingAccessPct),
    miniGridSites: r.miniGridSites,
    solarPublicFacilityProjects: r.solarPublicFacilityProjects,
    averageTariffNgnKwh: decimal(r.averageTariffNgnKwh),
    dataStatus: r.dataStatus,
    datasetId,
    sourceRowNumber: r.rowNumber,
  };
}

function projectData(r: ProjectRecord, datasetId: number) {
  return {
    projectId: r.projectId,
    projectName: r.projectName,
    stateId: r.stateId,
    projectType: r.projectType,
    status: r.status,
    capacityKw: decimal(r.capacityKw),
    beneficiariesEstimate: r.beneficiariesEstimate,
    latitude: decimal(r.latitude),
    longitude: decimal(r.longitude),
    commissioningYear: r.commissioningYear,
    dataStatus: r.dataStatus,
    datasetId,
    sourceRowNumber: r.rowNumber,
  };
}

export async function importDataset(id: number, options: ImportOptions, performedById: number | null) {
  const dataset = await prisma.dataset.findUnique({ where: { id }, include: { file: true } });
  if (!dataset) throw ApiError.notFound('Dataset');
  if (dataset.uploadStatus === 'IMPORTED' || dataset.uploadStatus === 'PARTIALLY_IMPORTED') {
    throw ApiError.conflict('This dataset has already been imported.');
  }
  if (!dataset.file) throw ApiError.conflict('The original file for this dataset is no longer stored.');

  // Re-validate against the current database state, so the import never relies on a stale report.
  const { result } = await runValidation({
    datasetType: dataset.datasetType,
    fileType: dataset.fileType as FileType,
    buffer: Buffer.from(dataset.file.content),
    sheetName: dataset.sheetName,
    provenanceClass: dataset.provenanceClass,
    reportingYear: dataset.reportingYear,
  });
  const { summary } = result;
  const label = `#${dataset.id} ${dataset.originalFilename}${dataset.sheetName ? ` [${dataset.sheetName}]` : ''}`;
  const errors = sortIssues(result.issues.filter((i) => i.severity === 'ERROR'));

  const refuse = async (message: string, status: number, code: string) => {
    await prisma.$transaction([
      prisma.validationIssue.deleteMany({ where: { datasetId: id } }),
      prisma.validationIssue.createMany({ data: issueRows(id, result.issues) }),
      prisma.dataset.update({ where: { id }, data: { failedRecords: summary.invalidRows, uploadStatus: statusFor(result) } }),
      prisma.importLog.create({
        data: {
          datasetId: id, datasetLabel: label, status: 'FAILED', totalRecords: summary.totalRows, successfulRecords: 0,
          failedRecords: summary.invalidRows, options: { ...options }, performedById,
          errorDetails: { reason: message, errorCount: summary.errorCount, sample: errors.slice(0, 50) } as unknown as Prisma.InputJsonValue,
        },
      }),
    ]);
    throw new ApiError(status, code, message, { summary });
  };

  if (summary.errorCount > 0 && options.mode === 'all_or_nothing') {
    await refuse(
      `Import blocked: ${summary.invalidRows} of ${summary.totalRows} rows failed validation (${summary.errorCount} errors). Fix the file, or choose to import valid rows only.`,
      422, 'VALIDATION_FAILED');
  }
  if (summary.validRows === 0) {
    await refuse('Import blocked: there are no valid rows to import.', 422, 'NO_VALID_ROWS');
  }
  if (summary.existingDuplicates > 0 && !options.duplicateStrategy) {
    throw ApiError.conflict(
      `${summary.existingDuplicates} rows match records that already exist. Choose whether to skip or overwrite them.`,
      { code: 'DUPLICATE_STRATEGY_REQUIRED', existingDuplicates: summary.existingDuplicates });
  }

  const strategy = options.duplicateStrategy ?? 'skip';
  let created = 0;
  let overwritten = 0;
  let skipped = 0;

  try {
    await prisma.$transaction(async (tx) => {
      const fresh = result.records.filter((r) => r.existingDatasetId === undefined);
      const dupes = result.records.filter((r) => r.existingDatasetId !== undefined);

      if (dataset.datasetType === 'STATE_INDICATORS') {
        const res = await tx.energyIndicator.createMany({ data: fresh.map((r) => indicatorData(r as IndicatorRecord, id)) });
        created = res.count;
        for (const r of dupes as IndicatorRecord[]) {
          if (strategy === 'skip') { skipped++; continue; }
          await tx.energyIndicator.update({
            where: { stateId_reportingYear: { stateId: r.stateId, reportingYear: r.reportingYear } },
            data: indicatorData(r, id),
          });
          overwritten++;
        }
      } else {
        const res = await tx.energyProject.createMany({ data: fresh.map((r) => projectData(r as ProjectRecord, id)) });
        created = res.count;
        for (const r of dupes as ProjectRecord[]) {
          if (strategy === 'skip') { skipped++; continue; }
          const existing = await tx.energyProject.findFirst({ where: { projectId: { equals: r.projectId, mode: 'insensitive' } }, select: { id: true } });
          if (!existing) throw new Error(`Project ${r.projectId} disappeared during import`);
          await tx.energyProject.update({ where: { id: existing.id }, data: projectData(r, id) });
          overwritten++;
        }
        await syncProjectLocations(tx, id);
      }

      const imported = created + overwritten;
      await tx.validationIssue.deleteMany({ where: { datasetId: id } });
      if (result.issues.length) await tx.validationIssue.createMany({ data: issueRows(id, result.issues) });
      await tx.dataset.update({
        where: { id },
        data: {
          successfulRecords: imported,
          failedRecords: summary.invalidRows,
          recordsCount: summary.totalRows,
          uploadStatus: summary.invalidRows > 0 || skipped > 0 ? 'PARTIALLY_IMPORTED' : 'IMPORTED',
          importedAt: new Date(),
        },
      });
      await tx.importLog.create({
        data: {
          datasetId: id,
          datasetLabel: label,
          status: summary.invalidRows > 0 || skipped > 0 ? 'PARTIAL' : 'SUCCESS',
          totalRecords: summary.totalRows,
          successfulRecords: imported,
          failedRecords: summary.invalidRows,
          skippedRecords: skipped,
          options: { mode: options.mode, duplicateStrategy: strategy, created, overwritten },
          errorDetails: errors.length
            ? ({ errorCount: summary.errorCount, sample: errors.slice(0, 200) } as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          performedById,
        },
      });
    }, { timeout: 120_000, maxWait: 10_000 });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    logger.error('Import transaction failed', { datasetId: id, error: (err as Error).message });
    await prisma.$transaction([
      prisma.dataset.update({ where: { id }, data: { uploadStatus: 'IMPORT_FAILED' } }),
      prisma.importLog.create({
        data: {
          datasetId: id, datasetLabel: label, status: 'FAILED', totalRecords: summary.totalRows, successfulRecords: 0,
          failedRecords: summary.totalRows, options: { ...options }, performedById,
          errorDetails: { reason: 'Database transaction rolled back; no records were imported.', error: (err as Error).message },
        },
      }),
    ]);
    throw new ApiError(500, 'IMPORT_FAILED', 'The import failed and was rolled back. No records were changed.');
  }

  logger.info('Dataset imported', { datasetId: id, created, overwritten, skipped });
  return {
    datasetId: id,
    totalRows: summary.totalRows,
    created,
    overwritten,
    skipped,
    failed: summary.invalidRows,
    warnings: summary.warningCount,
    status: summary.invalidRows > 0 || skipped > 0 ? 'PARTIALLY_IMPORTED' : 'IMPORTED',
  };
}

// ─── Delete ────────────────────────────────────────────────────────────────

export async function deleteDataset(id: number, performedById: number | null) {
  const dataset = await prisma.dataset.findUnique({
    where: { id },
    include: { _count: { select: { indicators: true, projects: true } } },
  });
  if (!dataset) throw ApiError.notFound('Dataset');
  const removed = dataset._count.indicators + dataset._count.projects;
  const label = `#${dataset.id} ${dataset.originalFilename}${dataset.sheetName ? ` [${dataset.sheetName}]` : ''}`;

  // Records, issues and the stored file cascade with the dataset; import logs
  // are kept (dataset_id set to NULL) and a DELETE entry is added for audit.
  await prisma.$transaction([
    prisma.dataset.delete({ where: { id } }),
    prisma.importLog.create({
      data: {
        datasetId: null, datasetLabel: label, action: 'DELETE', status: 'SUCCESS', totalRecords: removed,
        successfulRecords: removed, failedRecords: 0, performedById,
        options: { removedIndicators: dataset._count.indicators, removedProjects: dataset._count.projects },
      },
    }),
  ]);
  return { id, removedIndicators: dataset._count.indicators, removedProjects: dataset._count.projects };
}

// ─── Import logs and admin dashboard ───────────────────────────────────────

export async function listImportLogs(q: { status?: 'SUCCESS' | 'PARTIAL' | 'FAILED'; datasetId?: number; page: number; pageSize: number }) {
  const where: Prisma.ImportLogWhereInput = { ...(q.status && { status: q.status }), ...(q.datasetId && { datasetId: q.datasetId }) };
  const [total, items] = await Promise.all([
    prisma.importLog.count({ where }),
    prisma.importLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: { performedBy: { select: { name: true } } },
    }),
  ]);
  return { items, meta: pageMeta(q.page, q.pageSize, total) };
}

export async function adminDashboard() {
  const [totalDatasets, byStatus, indicatorCount, projectCount, successfulImports, failedImports, latest, byType] = await Promise.all([
    prisma.dataset.count(),
    prisma.dataset.groupBy({ by: ['uploadStatus'], _count: { _all: true } }),
    prisma.energyIndicator.count(),
    prisma.energyProject.count(),
    prisma.importLog.count({ where: { action: 'IMPORT', status: { in: ['SUCCESS', 'PARTIAL'] } } }),
    prisma.importLog.count({ where: { action: 'IMPORT', status: 'FAILED' } }),
    prisma.dataset.findMany({
      orderBy: { uploadedAt: 'desc' },
      take: 6,
      select: {
        id: true, originalFilename: true, datasetType: true, sheetName: true, uploadStatus: true, provenanceClass: true,
        recordsCount: true, successfulRecords: true, failedRecords: true, uploadedAt: true, uploadedBy: { select: { name: true } },
      },
    }),
    prisma.dataset.groupBy({ by: ['datasetType'], _count: { _all: true } }),
  ]);
  return {
    totalDatasets,
    totalImportedRecords: indicatorCount + projectCount,
    indicatorRecords: indicatorCount,
    projectRecords: projectCount,
    successfulImports,
    failedImports,
    datasetsByStatus: Object.fromEntries(byStatus.map((s) => [s.uploadStatus, s._count._all])),
    datasetsByType: Object.fromEntries(byType.map((s) => [s.datasetType, s._count._all])),
    latestUploads: latest,
  };
}
