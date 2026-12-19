import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/http';
import { num } from '../utils/numbers';
import {
  computeKpis,
  computeRegional,
  distribution,
  ranked,
  weightedAverage,
  type IndicatorRow,
  type RegionRef,
} from './aggregation';
import { projectSummary, recentProjects } from './project.service';
import { provenanceSummary } from './meta.service';

export const INDICATOR_SORT_KEYS = [
  'stateName',
  'populationMillions',
  'electricityAccessPct',
  'gridSupplyReliabilityPct',
  'cleanCookingAccessPct',
  'miniGridSites',
  'solarPublicFacilityProjects',
  'averageTariffNgnKwh',
] as const;
export type IndicatorSortKey = (typeof INDICATOR_SORT_KEYS)[number];

export interface IndicatorFilter {
  year: number;
  regionId?: number;
  stateIds?: number[];
}

/** Available reporting years, newest first. */
export async function availableYears(): Promise<number[]> {
  const rows = await prisma.energyIndicator.groupBy({ by: ['reportingYear'], orderBy: { reportingYear: 'desc' } });
  return rows.map((r) => r.reportingYear);
}

/** Use the requested year, or default to the latest year with data. */
export async function resolveYear(year?: number): Promise<number | null> {
  if (year) return year;
  return (await availableYears())[0] ?? null;
}

export async function loadIndicatorRows(filter: IndicatorFilter): Promise<IndicatorRow[]> {
  const where: Prisma.EnergyIndicatorWhereInput = {
    reportingYear: filter.year,
    ...(filter.regionId && { state: { regionId: filter.regionId } }),
    ...(filter.stateIds?.length && { stateId: { in: filter.stateIds } }),
  };
  const rows = await prisma.energyIndicator.findMany({
    where,
    include: { state: { select: { name: true, regionId: true, region: { select: { code: true, name: true } } } } },
    orderBy: { state: { name: 'asc' } },
  });
  return rows.map((r) => ({
    stateId: r.stateId,
    stateName: r.state.name,
    regionId: r.state.regionId,
    regionCode: r.state.region.code,
    regionName: r.state.region.name,
    reportingYear: r.reportingYear,
    populationMillions: num(r.populationMillions),
    electricityAccessPct: num(r.electricityAccessPct),
    gridSupplyReliabilityPct: num(r.gridSupplyReliabilityPct),
    cleanCookingAccessPct: num(r.cleanCookingAccessPct),
    miniGridSites: r.miniGridSites,
    solarPublicFacilityProjects: r.solarPublicFacilityProjects,
    averageTariffNgnKwh: num(r.averageTariffNgnKwh),
    dataStatus: r.dataStatus,
    datasetId: r.datasetId,
  }));
}

async function regionRefs(): Promise<RegionRef[]> {
  const regions = await prisma.region.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { states: true } } } });
  return regions.map((r) => ({ id: r.id, code: r.code, name: r.name, stateCount: r._count.states }));
}

export async function getOverview(requestedYear?: number, regionId?: number) {
  const year = await resolveYear(requestedYear);
  const [totalStates, regions, years] = await Promise.all([
    prisma.state.count(regionId ? { where: { regionId } } : undefined),
    regionRefs(),
    availableYears(),
  ]);
  const rows = year ? await loadIndicatorRows({ year, regionId }) : [];
  const reportedIds = new Set(rows.map((r) => r.stateId));
  const missingStates = await prisma.state.findMany({
    where: { id: { notIn: [...reportedIds] }, ...(regionId && { regionId }) },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  return {
    year,
    availableYears: years,
    regionId: regionId ?? null,
    kpis: computeKpis(rows, totalStates),
    regions: computeRegional(rows, regionId ? regions.filter((r) => r.id === regionId) : regions),
    accessDistribution: distribution(rows, 'electricityAccessPct'),
    electricityAccessRanking: ranked(rows, 'electricityAccessPct', 5),
    gridReliabilityRanking: ranked(rows, 'gridSupplyReliabilityPct', 5),
    cleanCookingRanking: ranked(rows, 'cleanCookingAccessPct', 5),
    missingStates,
    projects: await projectSummary({ regionId }),
    recentProjects: await recentProjects(6, regionId),
    provenance: await provenanceSummary([...new Set(rows.map((r) => r.datasetId))]),
  };
}

export interface IndicatorListQuery extends IndicatorFilter {
  sort: IndicatorSortKey;
  order: 'asc' | 'desc';
}

export function sortRows(rows: IndicatorRow[], sort: IndicatorSortKey, order: 'asc' | 'desc') {
  const dir = order === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = a[sort];
    const vb = b[sort];
    // Missing values always sort last, whatever the direction.
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    if (typeof va === 'string') return va.localeCompare(vb as string) * dir;
    return ((va as number) - (vb as number)) * dir || a.stateName.localeCompare(b.stateName);
  });
}

export async function listIndicators(q: IndicatorListQuery) {
  const rows = await loadIndicatorRows(q);
  const all = q.stateIds?.length || q.regionId ? await loadIndicatorRows({ year: q.year }) : rows;
  return {
    items: sortRows(rows, q.sort, q.order),
    national: {
      electricityAccessPct: weightedAverage(all, 'electricityAccessPct').value,
      gridSupplyReliabilityPct: weightedAverage(all, 'gridSupplyReliabilityPct').value,
      cleanCookingAccessPct: weightedAverage(all, 'cleanCookingAccessPct').value,
    },
  };
}

export async function compareStates(stateIds: number[], year: number) {
  const states = await prisma.state.findMany({
    where: { id: { in: stateIds } },
    select: { id: true, name: true, stateCode: true, region: { select: { code: true, name: true } } },
  });
  if (states.length !== stateIds.length) {
    const found = new Set(states.map((s) => s.id));
    throw ApiError.badRequest(`Unknown state id(s): ${stateIds.filter((id) => !found.has(id)).join(', ')}`);
  }
  const [rows, all, projectCounts] = await Promise.all([
    loadIndicatorRows({ year, stateIds }),
    loadIndicatorRows({ year }),
    prisma.energyProject.groupBy({ by: ['stateId'], where: { stateId: { in: stateIds } }, _count: { _all: true }, _sum: { capacityKw: true } }),
  ]);
  const byState = new Map(rows.map((r) => [r.stateId, r]));
  const projects = new Map(projectCounts.map((p) => [p.stateId, p]));
  return {
    year,
    states: stateIds.map((id) => {
      const s = states.find((x) => x.id === id)!;
      return {
        stateId: s.id,
        stateName: s.name,
        stateCode: s.stateCode,
        regionCode: s.region.code,
        regionName: s.region.name,
        indicators: byState.get(id) ?? null,
        projectCount: projects.get(id)?._count._all ?? 0,
        projectCapacityKw: num(projects.get(id)?._sum.capacityKw ?? null),
      };
    }),
    national: {
      electricityAccessPct: weightedAverage(all, 'electricityAccessPct').value,
      gridSupplyReliabilityPct: weightedAverage(all, 'gridSupplyReliabilityPct').value,
      cleanCookingAccessPct: weightedAverage(all, 'cleanCookingAccessPct').value,
      averageTariffNgnKwh: weightedAverage(all, 'averageTariffNgnKwh').value,
    },
  };
}
