import { prisma } from '../config/prisma';
import { ApiError } from '../utils/http';
import { num } from '../utils/numbers';
import { getStateGeoFacts } from './geo.service';
import { loadIndicatorRows, resolveYear, sortRows, type IndicatorSortKey } from './indicator.service';
import { projectSummary } from './project.service';
import { provenanceSummary } from './meta.service';

export interface StateListQuery {
  search?: string;
  regionId?: number;
  year?: number;
  sort: IndicatorSortKey;
  order: 'asc' | 'desc';
}

/** State directory: every state, with its indicators for the year when available. */
export async function listStates(q: StateListQuery) {
  const year = await resolveYear(q.year);
  const states = await prisma.state.findMany({
    where: {
      ...(q.regionId && { regionId: q.regionId }),
      ...(q.search && { name: { contains: q.search, mode: 'insensitive' } }),
    },
    select: { id: true, name: true, stateCode: true, isoCode: true, latitude: true, longitude: true, region: { select: { id: true, code: true, name: true } } },
    orderBy: { name: 'asc' },
  });
  // No state matches the search: return early (an empty id list would mean "all states" below).
  if (states.length === 0) return { year, items: [] };
  const rows = year ? await loadIndicatorRows({ year, stateIds: states.map((s) => s.id) }) : [];
  const byState = new Map(rows.map((r) => [r.stateId, r]));
  const withData = sortRows(rows, q.sort, q.order).map((r) => r.stateId);
  const order = [...withData, ...states.filter((s) => !byState.has(s.id)).map((s) => s.id)];
  const lookup = new Map(states.map((s) => [s.id, s]));

  return {
    year,
    items: order.map((id) => {
      const s = lookup.get(id)!;
      return {
        id: s.id,
        name: s.name,
        stateCode: s.stateCode,
        isoCode: s.isoCode,
        latitude: num(s.latitude),
        longitude: num(s.longitude),
        region: s.region,
        indicators: byState.get(id) ?? null,
      };
    }),
  };
}

export async function getState(id: number, year?: number) {
  const state = await prisma.state.findUnique({
    where: { id },
    select: { id: true, name: true, stateCode: true, isoCode: true, latitude: true, longitude: true, region: { select: { id: true, code: true, name: true } } },
  });
  if (!state) throw ApiError.notFound('State');
  const resolvedYear = await resolveYear(year);
  const [geo, history, projects] = await Promise.all([getStateGeoFacts(id), getStateIndicators(id), projectSummary({ stateId: id })]);
  const current = history.find((h) => h.reportingYear === resolvedYear) ?? null;
  const national = resolvedYear ? await loadIndicatorRows({ year: resolvedYear }) : [];

  // Rank among states for the selected year (1 = highest).
  const rank = (key: 'electricityAccessPct' | 'gridSupplyReliabilityPct' | 'cleanCookingAccessPct') => {
    const own = current?.[key];
    if (own === null || own === undefined) return null;
    const values = national.map((r) => r[key]).filter((v): v is number => v !== null);
    return { position: values.filter((v) => v > own).length + 1, of: values.length };
  };

  return {
    ...state,
    latitude: num(state.latitude),
    longitude: num(state.longitude),
    year: resolvedYear,
    areaKm2: geo?.area_km2 ?? null,
    boundarySource: geo?.boundary_source ?? null,
    boundary: geo?.geometry ? JSON.parse(geo.geometry) : null,
    bbox: geo?.bbox ? JSON.parse(geo.bbox) : null,
    indicators: current,
    ranks: {
      electricityAccessPct: rank('electricityAccessPct'),
      gridSupplyReliabilityPct: rank('gridSupplyReliabilityPct'),
      cleanCookingAccessPct: rank('cleanCookingAccessPct'),
    },
    projects,
    provenance: await provenanceSummary([...new Set(history.map((h) => h.datasetId))]),
  };
}

/** Indicator history for one state across all reporting years. */
export async function getStateIndicators(id: number) {
  const exists = await prisma.state.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw ApiError.notFound('State');
  const rows = await prisma.energyIndicator.findMany({
    where: { stateId: id },
    orderBy: { reportingYear: 'asc' },
    include: { dataset: { select: { provenanceClass: true, source: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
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
    provenanceClass: r.dataset.provenanceClass,
    source: r.dataset.source,
    updatedAt: r.updatedAt,
  }));
}
