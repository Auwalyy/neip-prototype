import type { Request, Response } from 'express';
import type { z } from 'zod';
import { sendData, ApiError } from '../utils/http';
import * as indicators from '../services/indicator.service';
import * as states from '../services/state.service';
import * as projects from '../services/project.service';
import * as meta from '../services/meta.service';
import * as geo from '../services/geo.service';
import * as insights from '../services/insights.service';
import type * as v from '../validators/public.validators';
import type { idParam } from '../validators/common';

type Q<T extends z.ZodTypeAny> = z.infer<T>;

export async function overview(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.overviewQuery>;
  sendData(res, await indicators.getOverview(q.year, q.regionId));
}

export async function getMeta(_req: Request, res: Response) {
  sendData(res, await meta.getMeta());
}

export async function dataDictionary(_req: Request, res: Response) {
  sendData(res, await meta.getDataDictionary());
}

export async function regions(_req: Request, res: Response) {
  sendData(res, await meta.listRegions());
}

export async function listStates(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.statesQuery>;
  const result = await states.listStates(q);
  sendData(res, result.items, { year: result.year, total: result.items.length });
}

export async function getState(_req: Request, res: Response) {
  const { id } = res.locals.params as Q<typeof idParam>;
  const q = res.locals.query as Q<typeof v.stateDetailQuery>;
  sendData(res, await states.getState(id, q.year));
}

export async function getStateIndicators(_req: Request, res: Response) {
  const { id } = res.locals.params as Q<typeof idParam>;
  sendData(res, await states.getStateIndicators(id));
}

async function requireYear(year?: number): Promise<number> {
  const resolved = await indicators.resolveYear(year);
  if (!resolved) throw ApiError.notFound('Indicator data');
  return resolved;
}

export async function listIndicators(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.indicatorsQuery>;
  const year = await requireYear(q.year);
  const result = await indicators.listIndicators({ ...q, year });
  sendData(res, result.items, { year, total: result.items.length, national: result.national });
}

export async function compare(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.comparisonQuery>;
  sendData(res, await indicators.compareStates(q.stateIds, await requireYear(q.year)));
}

export async function listProjects(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.projectsQuery>;
  const result = await projects.listProjects(q);
  sendData(res, result.items, result.meta);
}

export async function projectFacets(_req: Request, res: Response) {
  sendData(res, await projects.projectFacets());
}

export async function getProject(_req: Request, res: Response) {
  const { id } = res.locals.params as Q<typeof v.projectIdParam>;
  sendData(res, await projects.getProject(id));
}

/** State boundaries as a GeoJSON FeatureCollection (cacheable). */
export async function mapStates(_req: Request, res: Response) {
  const rows = await geo.getStateBoundaries();
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({
    type: 'FeatureCollection',
    features: rows.map((r) => ({
      type: 'Feature',
      id: r.id,
      geometry: r.geometry ? JSON.parse(r.geometry) : null,
      properties: { stateId: r.id, name: r.name, stateCode: r.state_code, isoCode: r.iso_code, regionCode: r.region_code, regionName: r.region_name },
    })),
  });
}

/** Indicator values per state for the map layer; states without data are listed with nulls. */
export async function mapIndicators(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.mapIndicatorsQuery>;
  const year = await indicators.resolveYear(q.year);
  const all = await states.listStates({ year: year ?? undefined, sort: 'stateName', order: 'asc' });
  sendData(
    res,
    all.items.map((s) => ({
      stateId: s.id,
      name: s.name,
      regionCode: s.region.code,
      hasData: s.indicators !== null,
      populationMillions: s.indicators?.populationMillions ?? null,
      electricityAccessPct: s.indicators?.electricityAccessPct ?? null,
      gridSupplyReliabilityPct: s.indicators?.gridSupplyReliabilityPct ?? null,
      cleanCookingAccessPct: s.indicators?.cleanCookingAccessPct ?? null,
      miniGridSites: s.indicators?.miniGridSites ?? null,
      solarPublicFacilityProjects: s.indicators?.solarPublicFacilityProjects ?? null,
      averageTariffNgnKwh: s.indicators?.averageTariffNgnKwh ?? null,
      dataStatus: s.indicators?.dataStatus ?? null,
      datasetId: s.indicators?.datasetId ?? null,
    })),
    { year },
  );
}

export async function mapProjects(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.mapProjectsQuery>;
  const rows = await geo.getProjectPoints(q);
  res.json({
    type: 'FeatureCollection',
    features: rows.map((p) => ({
      type: 'Feature',
      id: p.id,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.id, projectId: p.project_id, projectName: p.project_name, projectType: p.project_type, status: p.status, stateName: p.state_name, capacityKw: p.capacity_kw },
    })),
  });
}

export async function getInsights(_req: Request, res: Response) {
  const q = res.locals.query as Q<typeof v.insightsQuery>;
  sendData(res, await insights.getInsights(q));
}
