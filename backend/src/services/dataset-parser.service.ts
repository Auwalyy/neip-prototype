import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { ApiError } from '../utils/http';

export type FileType = 'xlsx' | 'csv';
export type CellValue = string | number | boolean | null;

export interface ParsedRow {
  /** Row number as the user sees it in the spreadsheet (header row = 1 for CSV). */
  rowNumber: number;
  values: Record<string, CellValue>;
}

export interface ParsedSheet {
  sheets: string[];
  sheetName: string | null;
  headers: string[];
  rows: ParsedRow[];
}

export const MAX_ROWS = 50_000;
const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // "PK\x03\x04" — ZIP container

/** Work out the file type from the name and verify the bytes actually match it. */
export function detectFileType(originalName: string, buffer: Buffer): FileType {
  const ext = originalName.toLowerCase().split('.').pop();
  if (ext === 'xlsx') {
    if (!XLSX_MAGIC.every((b, i) => buffer[i] === b)) {
      throw ApiError.badRequest('The file has an .xlsx extension but is not a valid Excel workbook.');
    }
    return 'xlsx';
  }
  if (ext === 'csv') {
    if (buffer.includes(0x00)) {
      throw ApiError.badRequest('The CSV file contains binary data and cannot be processed.');
    }
    return 'csv';
  }
  throw ApiError.badRequest('Unsupported file type. Upload an .xlsx workbook or a .csv file.');
}

/** Reduce an ExcelJS cell value (formulas, rich text, hyperlinks, dates) to a primitive. */
export function cellToPrimitive(value: unknown): CellValue {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const t = value.trim();
    return t === '' ? null : t;
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if ('result' in v) return cellToPrimitive(v.result);
    if (Array.isArray(v.richText)) {
      return cellToPrimitive((v.richText as { text: string }[]).map((r) => r.text).join(''));
    }
    if ('text' in v) return cellToPrimitive(v.text);
    if ('error' in v) return String(v.error);
  }
  return String(value);
}

function uniqueHeaders(raw: CellValue[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((h, i) => {
    const base = h === null ? `column_${i + 1}` : String(h).trim();
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}_${n + 1}`;
  });
}

function isEmptyRow(values: CellValue[]) {
  return values.every((v) => v === null);
}

async function listWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  try {
    // ExcelJS's type for load() predates Node's generic Buffer; the runtime accepts it.
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw ApiError.badRequest('The workbook could not be read. It may be corrupted or password-protected.');
  }
  return wb;
}

function readWorksheet(ws: ExcelJS.Worksheet): Omit<ParsedSheet, 'sheets' | 'sheetName'> {
  let headers: string[] | null = null;
  const rows: ParsedRow[] = [];
  const width = ws.columnCount;

  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const cells: CellValue[] = [];
    for (let c = 1; c <= width; c++) cells.push(cellToPrimitive(row.getCell(c).value));
    if (isEmptyRow(cells)) return;
    if (!headers) {
      headers = uniqueHeaders(cells);
      return;
    }
    if (rows.length >= MAX_ROWS) {
      throw ApiError.unprocessable(`The worksheet has more than ${MAX_ROWS.toLocaleString()} data rows.`);
    }
    const values: Record<string, CellValue> = {};
    headers.forEach((h, i) => (values[h] = cells[i] ?? null));
    rows.push({ rowNumber, values });
  });

  return { headers: headers ?? [], rows };
}

/** Header names of every worksheet, for automatic worksheet selection. */
export async function readSheetHeaders(buffer: Buffer): Promise<{ name: string; headers: string[] }[]> {
  const wb = await listWorkbook(buffer);
  return wb.worksheets.map((ws) => {
    let headers: string[] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      if (headers.length) return;
      const cells: CellValue[] = [];
      for (let c = 1; c <= ws.columnCount; c++) cells.push(cellToPrimitive(row.getCell(c).value));
      if (!isEmptyRow(cells)) headers = uniqueHeaders(cells);
    });
    return { name: ws.name, headers };
  });
}

export async function parseXlsx(buffer: Buffer, sheetName: string): Promise<ParsedSheet> {
  const wb = await listWorkbook(buffer);
  const sheets = wb.worksheets.map((w) => w.name);
  const ws = wb.getWorksheet(sheetName);
  if (!ws) throw ApiError.badRequest(`Worksheet "${sheetName}" was not found in the workbook.`);
  return { sheets, sheetName: ws.name, ...readWorksheet(ws) };
}

export function parseCsv(buffer: Buffer): ParsedSheet {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const result = Papa.parse<string[]>(text, { delimiter: ',', skipEmptyLines: false });
  const quoteError = result.errors.find((e) => e.type === 'Quotes');
  if (quoteError) {
    throw ApiError.badRequest(`The CSV file is malformed near row ${(quoteError.row ?? 0) + 1}: ${quoteError.message}.`);
  }

  let headers: string[] | null = null;
  const rows: ParsedRow[] = [];
  result.data.forEach((line, idx) => {
    const cells = line.map((c) => cellToPrimitive(c));
    if (isEmptyRow(cells)) return;
    if (!headers) {
      headers = uniqueHeaders(cells);
      return;
    }
    if (rows.length >= MAX_ROWS) {
      throw ApiError.unprocessable(`The file has more than ${MAX_ROWS.toLocaleString()} data rows.`);
    }
    const values: Record<string, CellValue> = {};
    headers.forEach((h, i) => (values[h] = cells[i] ?? null));
    rows.push({ rowNumber: idx + 1, values });
  });

  return { sheets: [], sheetName: null, headers: headers ?? [], rows };
}
