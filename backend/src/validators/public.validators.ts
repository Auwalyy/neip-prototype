import { z } from 'zod';
import { INDICATOR_SORT_KEYS } from '../services/indicator.service';
import { PROJECT_SORT_KEYS } from '../services/project.service';
import { idList, optText, optionalInt, order, pagination, year } from './common';

export const overviewQuery = z.object({ year: year.optional(), regionId: optionalInt });

export const insightsQuery = z.object({ year: year.optional(), regionId: optionalInt, stateId: optionalInt });

export const indicatorsQuery = z.object({
  year: year.optional(),
  regionId: optionalInt,
  stateIds: idList.optional(),
  sort: z.enum(INDICATOR_SORT_KEYS).default('electricityAccessPct'),
  order,
});

export const comparisonQuery = z.object({
  year: year.optional(),
  stateIds: idList.refine((ids) => ids.length >= 1 && ids.length <= 6, 'Select between 1 and 6 states'),
});

export const statesQuery = z.object({
  search: optText(80),
  regionId: optionalInt,
  year: year.optional(),
  sort: z.enum(INDICATOR_SORT_KEYS).default('stateName'),
  order: z.enum(['asc', 'desc']).default('asc'),
});

export const stateDetailQuery = z.object({ year: year.optional() });

export const projectsQuery = z
  .object({
    search: optText(100),
    stateId: optionalInt,
    regionId: optionalInt,
    projectType: optText(80),
    status: optText(80),
    commissioningYear: z.coerce.number().int().min(1950).max(2100).optional(),
    yearFrom: z.coerce.number().int().min(1950).max(2100).optional(),
    yearTo: z.coerce.number().int().min(1950).max(2100).optional(),
    sort: z.enum(PROJECT_SORT_KEYS).default('projectId'),
    order: z.enum(['asc', 'desc']).default('asc'),
    ...pagination,
  })
  .refine((q) => !q.yearFrom || !q.yearTo || q.yearFrom <= q.yearTo, { message: 'yearFrom must not be after yearTo', path: ['yearFrom'] });

export const projectIdParam = z.object({ id: z.string().trim().min(1).max(64).regex(/^[\w-]+$/, 'Invalid project id') });

export const mapIndicatorsQuery = z.object({ year: year.optional() });

const bbox = z
  .string()
  .transform((s) => s.split(',').map(Number))
  .refine((a) => a.length === 4 && a.every(Number.isFinite), 'bbox must be minLng,minLat,maxLng,maxLat')
  .refine(([minLng, minLat, maxLng, maxLat]) => minLng >= -180 && maxLng <= 180 && minLat >= -90 && maxLat <= 90 && minLng < maxLng && minLat < maxLat, 'bbox is out of range')
  .transform((a) => a as [number, number, number, number]);

export const mapProjectsQuery = z.object({
  bbox: bbox.optional(),
  withinStateId: optionalInt,
  projectType: optText(80),
  status: optText(80),
});
