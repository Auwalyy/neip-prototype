import { describe, expect, it } from 'vitest';
import { cellToPrimitive, detectFileType, parseCsv } from '../../src/services/dataset-parser.service';

describe('file type detection', () => {
  it('rejects a renamed non-workbook as .xlsx', () => {
    expect(() => detectFileType('evil.xlsx', Buffer.from('not a zip'))).toThrow(/not a valid Excel workbook/);
  });
  it('rejects unsupported extensions', () => {
    expect(() => detectFileType('data.xls', Buffer.from('x'))).toThrow(/Unsupported file type/);
    expect(() => detectFileType('script.exe', Buffer.from('MZ'))).toThrow(/Unsupported file type/);
  });
  it('rejects binary content in a .csv', () => {
    expect(() => detectFileType('data.csv', Buffer.from([0x61, 0x00, 0x62]))).toThrow(/binary/);
  });
  it('accepts real xlsx magic bytes and text csv', () => {
    expect(detectFileType('a.XLSX', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0]))).toBe('xlsx');
    expect(detectFileType('a.csv', Buffer.from('a,b\n1,2'))).toBe('csv');
  });
});

describe('CSV parsing', () => {
  it('parses headers, skips blank lines and keeps spreadsheet row numbers', () => {
    const p = parseCsv(Buffer.from('\uFEFFstate,value\nLagos,1\n\nKano,"2,5"\n'));
    expect(p.headers).toEqual(['state', 'value']);
    expect(p.rows).toEqual([
      { rowNumber: 2, values: { state: 'Lagos', value: '1' } },
      { rowNumber: 4, values: { state: 'Kano', value: '2,5' } },
    ]);
  });
  it('de-duplicates repeated header names', () => {
    expect(parseCsv(Buffer.from('a,a,\n1,2,3')).headers).toEqual(['a', 'a_2', 'column_3']);
  });
});

describe('cell normalisation', () => {
  it('reduces ExcelJS cell objects to primitives', () => {
    expect(cellToPrimitive({ formula: 'A1*2', result: 4 })).toBe(4);
    expect(cellToPrimitive({ richText: [{ text: 'La' }, { text: 'gos' }] })).toBe('Lagos');
    expect(cellToPrimitive('  ')).toBeNull();
    expect(cellToPrimitive(new Date('2025-01-02T00:00:00Z'))).toBe('2025-01-02');
  });
});
