import { z } from 'zod';
import { optText, pagination } from './common';

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  password: z.string().min(1, 'Password is required').max(200),
});

const yearField = z
  .union([z.literal(''), z.coerce.number().int().min(1990).max(2100)])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

/** Multipart text fields that accompany an upload. */
export const uploadBody = z.object({
  datasetType: z.enum(['STATE_INDICATORS', 'ENERGY_PROJECTS']),
  sheetName: optText(100),
  description: optText(1000),
  reportingYear: yearField,
  source: z.string().trim().min(2, 'Source is required').max(300),
  methodology: optText(2000),
  geographicLevel: z.string().trim().min(2).max(80).default('State'),
  provenance: z.string().trim().min(2, 'Provenance statement is required').max(1000),
  provenanceClass: z.enum(['DEMO', 'VERIFIED']),
});

export const revalidateBody = z
  .object({
    sheetName: optText(100),
    datasetType: z.enum(['STATE_INDICATORS', 'ENERGY_PROJECTS']).optional(),
  })
  .refine((b) => b.sheetName || b.datasetType, 'Provide a worksheet or dataset type to re-validate with');

export const importBody = z.object({
  mode: z.enum(['all_or_nothing', 'valid_rows_only']).default('all_or_nothing'),
  duplicateStrategy: z.enum(['skip', 'overwrite']).optional(),
});

export const datasetsQuery = z.object({
  search: optText(100),
  status: z.enum(['VALIDATED', 'VALIDATION_FAILED', 'IMPORTED', 'PARTIALLY_IMPORTED', 'IMPORT_FAILED']).optional(),
  datasetType: z.enum(['STATE_INDICATORS', 'ENERGY_PROJECTS']).optional(),
  ...pagination,
});

export const issuesQuery = z.object({
  severity: z.enum(['ERROR', 'WARNING']).optional(),
  format: z.enum(['json', 'csv']).default('json'),
  page: pagination.page,
  pageSize: z.coerce.number().int().min(1).max(500).default(50),
});

export const importLogsQuery = z.object({
  status: z.enum(['SUCCESS', 'PARTIAL', 'FAILED']).optional(),
  datasetId: z.coerce.number().int().positive().optional(),
  ...pagination,
});

export const templateQuery = z.object({ type: z.enum(['STATE_INDICATORS', 'ENERGY_PROJECTS']) });
