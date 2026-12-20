import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const optionalInt = z.coerce.number().int().positive().optional();
export const year = z.coerce.number().int().min(1990).max(2100);
export const order = z.enum(['asc', 'desc']).default('desc');
export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
/** "1,2,3" → [1,2,3] */
export const idList = z
  .string()
  .regex(/^\d+(,\d+)*$/, 'Expected a comma-separated list of ids')
  .transform((s) => [...new Set(s.split(',').map(Number))]);
/** Optional trimmed text; blank becomes undefined. */
export const optText = (max = 200) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
