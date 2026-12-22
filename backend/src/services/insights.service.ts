import { prisma } from '../config/prisma';
import { ApiError } from '../utils/http';
import { loadIndicatorRows, resolveYear } from './indicator.service';
import {
  METHOD, computeBenchmarks, computeFindings, computeStateInsights, segmentSummary, type ProjectStats,
} from './insights';
import { provenanceSummary } from './meta.service';

/** Project counts per state, split by status. */
async function projectStats(): Promise<ProjectStats[]> {
  const groups = await prisma.energyProject.groupBy({ by: ['stateId', 'status'], _count: { _all: true } });
  const byState = new Map<number, ProjectStats>();
  for (const g of groups) {
    const s = byState.get(g.stateId) ?? { stateId: g.stateId, total: 0, operational: 0, underConstruction: 0, planned: 0, needsVerification: 0 };
    const n = g._count._all;
    s.total += n;
    const status = g.status.toLowerCase();
    if (status === 'operational') s.operational += n;
    else if (status === 'under construction') s.underConstruction += n;
    else if (status === 'planned') s.planned += n;
    else if (status === 'needs verification') s.needsVerification += n;
    byState.set(g.stateId, s);
  }
  return [...byState.values()];
}

/**
 * Priorities, action segments, recommendations and findings for a reporting year.
 * Scores and benchmarks always use all states; `regionId` / `stateId` only scope the output.
 */
export async function getInsights(opts: { year?: number; regionId?: number; stateId?: number }) {
  const year = await resolveYear(opts.year);
  if (year === null) throw ApiError.notFound('Indicator data');
  const [rows, projects] = await Promise.all([loadIndicatorRows({ year }), projectStats()]);
  if (rows.length === 0) throw ApiError.notFound(`Indicator data for ${year}`);

  const benchmarks = computeBenchmarks(rows);
  const all = computeStateInsights(rows, projects);
  const inRegion = opts.regionId ? all.filter((s) => s.regionId === opts.regionId) : all;
  const scopeLabel = opts.regionId ? (inRegion[0]?.regionName ?? 'this zone') : 'Nigeria';
  const query = opts.regionId ? `?regionId=${opts.regionId}` : '';
  const scoped = opts.stateId ? inRegion.filter((s) => s.stateId === opts.stateId) : inRegion;
  if (opts.stateId && scoped.length === 0) throw ApiError.notFound('State insights');

  const provenance = await provenanceSummary([...new Set(rows.map((r) => r.datasetId))]);
  return {
    year,
    regionId: opts.regionId ?? null,
    scope: scopeLabel,
    benchmarks,
    /** States with a priority score; ranks run from 1 to this number. */
    rankedStates: all.filter((s) => s.rank > 0).length,
    findings: opts.stateId ? [] : computeFindings(inRegion, benchmarks, scopeLabel, query),
    segments: segmentSummary(inRegion),
    states: scoped,
    method: METHOD,
    provenance: { containsDemoData: provenance.containsDemoData, dataStatusLabels: provenance.dataStatusLabels },
  };
}
