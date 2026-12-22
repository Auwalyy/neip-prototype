/**
 * Insight engine: turns indicator and project data into priorities, action
 * segments, recommendations and plain-language findings.
 *
 * Pure and deterministic (no database access) so every rule is unit-tested.
 * Rules and weights are deliberately simple and documented in `METHOD`, so a
 * reader can trace every recommendation back to the numbers that triggered it.
 * Benchmarks are always NATIONAL population-weighted averages, even when the
 * output is scoped to one zone.
 */
import { weightedAverage, type IndicatorRow } from './aggregation';

export type Segment = 'OFF_GRID_FIRST' | 'EXTEND_GRID' | 'IMPROVE_RELIABILITY' | 'SUSTAIN' | 'INSUFFICIENT_DATA';
export type Tier = 'VERY_HIGH' | 'HIGH' | 'MODERATE' | 'LOWER';
export type Severity = 'critical' | 'warning' | 'info';

export interface ProjectStats {
  stateId: number;
  total: number;
  operational: number;
  underConstruction: number;
  planned: number;
  needsVerification: number;
}

export interface Action {
  id: string;
  title: string;
  rationale: string;
  severity: Severity;
}

export interface StateInsight {
  stateId: number;
  stateName: string;
  regionId: number;
  regionCode: string;
  regionName: string;
  rank: number;
  score: number | null;
  tier: Tier | null;
  /** Each component 0–100, higher = greater need; null when the input is missing. */
  components: { scale: number | null; access: number | null; reliability: number | null; cooking: number | null; infrastructure: number | null };
  populationMillions: number | null;
  unservedMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  averageTariffNgnKwh: number | null;
  /** Mini-grid sites + solar public-facility projects per million people without access. */
  infraPerMillionUnserved: number | null;
  segment: Segment;
  actions: Action[];
  projects: Omit<ProjectStats, 'stateId'>;
  /** Share of the five score inputs that were available (1 = complete). */
  completeness: number;
}

export interface Finding {
  id: string;
  kind: 'concentration' | 'regional' | 'segment' | 'reliability' | 'cooking' | 'investment' | 'pipeline';
  severity: Severity;
  headline: string;
  detail: string;
  recommendation: string;
  metric: { label: string; value: string };
  link: { href: string; label: string };
}

export interface Benchmarks {
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  averageTariffNgnKwh: number | null;
  infraPerMillionUnserved: number | null;
  unservedMillions: number;
}

export const WEIGHTS = { scale: 0.35, access: 0.25, reliability: 0.15, cooking: 0.1, infrastructure: 0.15 } as const;

export const SEGMENTS: Record<Segment, { label: string; description: string }> = {
  OFF_GRID_FIRST: {
    label: 'Off-grid first',
    description: 'Access and grid reliability both below the national average. Solar mini-grids and standalone solar reach people faster than extending a grid that does not deliver power reliably.',
  },
  EXTEND_GRID: {
    label: 'Extend & densify the grid',
    description: 'Access below average, but the grid that exists is comparatively reliable. Connecting more households to it is the most direct route to access.',
  },
  IMPROVE_RELIABILITY: {
    label: 'Improve reliability',
    description: 'Most people are connected, but supply is unreliable. Distribution upgrades, metering and embedded generation add more value than new connections.',
  },
  SUSTAIN: {
    label: 'Sustain & optimise',
    description: 'Access and reliability both at or above the national average. Focus on productive use, affordability and closing remaining pockets.',
  },
  INSUFFICIENT_DATA: {
    label: 'Insufficient data',
    description: 'Access or reliability is missing, so the state cannot be placed. Collect the missing indicators first.',
  },
};

export const METHOD = {
  priorityScore:
    'Weighted sum of five need components, each scaled 0–100 (higher = greater need): number of people without electricity (relative to the state with the most), access gap (100 − access %), reliability gap (100 − reliability %), clean-cooking gap (100 − clean cooking %), and infrastructure gap (how few mini-grid sites and solar public-facility projects there are per million people without access, relative to the best-served state). Missing inputs are dropped and the remaining weights rescaled.',
  weights: WEIGHTS,
  tiers: 'Tiers are relative: the top quarter of scored states is "Very high", the next quarter "High", then "Moderate" and "Lower".',
  segments: 'States are placed by comparing access and reliability with the national population-weighted averages.',
  caveat: 'Rule-based screening to decide where to look first, not a substitute for feasibility studies. With demonstration data the results are illustrative only.',
};

const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const fmtPct = (v: number) => `${round(v)}%`;
const fmtM = (v: number) => `${round(v, 2)}m`;
const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function unserved(row: IndicatorRow): number | null {
  if (row.populationMillions === null || row.electricityAccessPct === null) return null;
  return row.populationMillions * (1 - row.electricityAccessPct / 100);
}

function infraDensity(row: IndicatorRow): number | null {
  const u = unserved(row);
  if (u === null || row.miniGridSites === null || row.solarPublicFacilityProjects === null) return null;
  if (u < 0.01) return null; // effectively full access: density is not meaningful
  return (row.miniGridSites + row.solarPublicFacilityProjects) / u;
}

/** Pearson correlation; null for fewer than 3 pairs or zero variance. */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

export function computeBenchmarks(rows: IndicatorRow[]): Benchmarks {
  const totalUnserved = rows.reduce((s, r) => s + (unserved(r) ?? 0), 0);
  const infraRows = rows.filter((r) => infraDensity(r) !== null);
  const infraTotal = infraRows.reduce((s, r) => s + (r.miniGridSites ?? 0) + (r.solarPublicFacilityProjects ?? 0), 0);
  const infraUnserved = infraRows.reduce((s, r) => s + (unserved(r) ?? 0), 0);
  return {
    electricityAccessPct: weightedAverage(rows, 'electricityAccessPct').value,
    gridSupplyReliabilityPct: weightedAverage(rows, 'gridSupplyReliabilityPct').value,
    cleanCookingAccessPct: weightedAverage(rows, 'cleanCookingAccessPct').value,
    averageTariffNgnKwh: weightedAverage(rows, 'averageTariffNgnKwh').value,
    infraPerMillionUnserved: infraUnserved > 0 ? round(infraTotal / infraUnserved) : null,
    unservedMillions: round(totalUnserved, 2),
  };
}

export function segmentFor(row: IndicatorRow, b: Benchmarks): Segment {
  const a = row.electricityAccessPct;
  const r = row.gridSupplyReliabilityPct;
  if (a === null || r === null || b.electricityAccessPct === null || b.gridSupplyReliabilityPct === null) return 'INSUFFICIENT_DATA';
  const lowAccess = a < b.electricityAccessPct;
  const lowReliability = r < b.gridSupplyReliabilityPct;
  if (lowAccess && lowReliability) return 'OFF_GRID_FIRST';
  if (lowAccess) return 'EXTEND_GRID';
  if (lowReliability) return 'IMPROVE_RELIABILITY';
  return 'SUSTAIN';
}

function tierFor(position: number, scored: number): Tier {
  const q = position / scored; // position is 0-based
  if (q < 0.25) return 'VERY_HIGH';
  if (q < 0.5) return 'HIGH';
  if (q < 0.75) return 'MODERATE';
  return 'LOWER';
}

/** Rule-based recommendations for one state, most important first. */
export function actionsFor(
  row: IndicatorRow,
  ctx: { b: Benchmarks; zoneReliability: number | null; segment: Segment; tier: Tier | null; infraPercentile: number | null; unservedPercentile: number | null; projects: Omit<ProjectStats, 'stateId'> },
): Action[] {
  const { b, segment, projects } = ctx;
  const actions: Action[] = [];
  const a = row.electricityAccessPct;
  const r = row.gridSupplyReliabilityPct;
  const c = row.cleanCookingAccessPct;
  const u = unserved(row);
  const highPriority = ctx.tier === 'VERY_HIGH' || ctx.tier === 'HIGH';

  if (segment === 'OFF_GRID_FIRST' && a !== null && r !== null) {
    actions.push({
      id: 'off-grid',
      title: 'Prioritise solar mini-grids and standalone solar',
      rationale: `Access ${fmtPct(a)} and reliability ${fmtPct(r)} are both below the national averages (${fmtPct(b.electricityAccessPct!)} / ${fmtPct(b.gridSupplyReliabilityPct!)}).${u !== null ? ` ${fmtM(u)} people are without electricity.` : ''}`,
      severity: highPriority ? 'critical' : 'warning',
    });
  } else if (segment === 'EXTEND_GRID' && a !== null && r !== null) {
    actions.push({
      id: 'extend-grid',
      title: 'Extend and densify grid connections',
      rationale: `Access is ${fmtPct(a)} (national ${fmtPct(b.electricityAccessPct!)}), while grid reliability is ${fmtPct(r)}, at or above the national ${fmtPct(b.gridSupplyReliabilityPct!)}. New connections would receive comparatively dependable supply.`,
      severity: highPriority ? 'critical' : 'warning',
    });
  } else if (segment === 'IMPROVE_RELIABILITY' && a !== null && r !== null) {
    actions.push({
      id: 'reliability',
      title: 'Invest in distribution reliability',
      rationale: `${fmtPct(a)} of people have access, but reliability is only ${fmtPct(r)} (national ${fmtPct(b.gridSupplyReliabilityPct!)}). Connected households are not getting dependable power.`,
      severity: 'warning',
    });
  }

  if (r !== null && ctx.zoneReliability !== null && r < ctx.zoneReliability - 15) {
    actions.push({
      id: 'reliability-outlier',
      title: 'Investigate reliability gap against zone peers',
      rationale: `Reliability of ${fmtPct(r)} is ${round(ctx.zoneReliability - r)} points below the ${row.regionName} average (${fmtPct(ctx.zoneReliability)}). This points to state-specific network or supply problems.`,
      severity: 'warning',
    });
  }

  if (c !== null && b.cleanCookingAccessPct !== null && (c < b.cleanCookingAccessPct - 10 || (a !== null && a - c >= 25))) {
    const lag = a !== null && a - c >= 25;
    actions.push({
      id: 'clean-cooking',
      title: lag ? 'Pair electricity access with clean cooking (e-cooking, LPG)' : 'Launch a clean cooking programme',
      rationale: lag
        ? `Clean cooking (${fmtPct(c)}) trails electricity access (${fmtPct(a!)}) by ${round(a! - c)} points. Households already connected are an easy starting point for electric cooking.`
        : `Clean cooking access is ${fmtPct(c)}, more than 10 points below the national ${fmtPct(b.cleanCookingAccessPct)}.`,
      severity: c < 25 ? 'critical' : 'warning',
    });
  }

  if (ctx.infraPercentile !== null && ctx.infraPercentile < 0.25 && ctx.unservedPercentile !== null && ctx.unservedPercentile >= 0.5) {
    const d = infraDensity(row);
    actions.push({
      id: 'infrastructure-gap',
      title: 'Scale up decentralised energy deployment',
      rationale: `Only ${d !== null ? round(d) : '—'} mini-grid sites and solar public-facility projects per million people without access (national ${b.infraPerMillionUnserved ?? '—'}), despite above-median need.`,
      severity: 'critical',
    });
  }

  if (row.averageTariffNgnKwh !== null && b.averageTariffNgnKwh !== null && r !== null && b.gridSupplyReliabilityPct !== null
    && row.averageTariffNgnKwh > b.averageTariffNgnKwh * 1.15 && r < b.gridSupplyReliabilityPct) {
    actions.push({
      id: 'tariff-value',
      title: 'Review tariff against service quality',
      rationale: `The average tariff of ₦${round(row.averageTariffNgnKwh)}/kWh is over 15% above the national ₦${round(b.averageTariffNgnKwh)}/kWh, while reliability is below average (${fmtPct(r)}). Customers are paying more for less reliable supply.`,
      severity: 'warning',
    });
  }

  const active = projects.operational + projects.underConstruction;
  if (highPriority && active === 0) {
    actions.push({
      id: 'no-active-projects',
      title: 'Start projects: high need with no active pipeline',
      rationale: projects.total === 0
        ? 'No energy projects are recorded for this state.'
        : `${projects.total} project${projects.total === 1 ? '' : 's'} recorded, but none is operational or under construction.`,
      severity: 'critical',
    });
  }
  if (projects.needsVerification > 0) {
    actions.push({
      id: 'verify-projects',
      title: 'Verify project records',
      rationale: `${projects.needsVerification} project record${projects.needsVerification === 1 ? ' is' : 's are'} marked "Needs verification". Confirm status before planning around them.`,
      severity: 'info',
    });
  }
  return actions;
}

const EMPTY_PROJECTS = { total: 0, operational: 0, underConstruction: 0, planned: 0, needsVerification: 0 };

/** Score, rank, segment and recommend for every state (always computed on the full national set). */
export function computeStateInsights(rows: IndicatorRow[], projects: ProjectStats[]): StateInsight[] {
  const b = computeBenchmarks(rows);
  const projByState = new Map(projects.map((p) => [p.stateId, p]));

  const unservedVals = rows.map(unserved).filter((v): v is number => v !== null);
  const maxUnserved = Math.max(0, ...unservedVals);
  const densities = rows.map(infraDensity).filter((v): v is number => v !== null);
  const maxDensity = Math.max(0, ...densities);
  const percentile = (vals: number[], v: number | null) => (v === null || vals.length === 0 ? null : vals.filter((x) => x < v).length / vals.length);

  const zoneRel = new Map<number, number | null>();
  for (const id of new Set(rows.map((r) => r.regionId))) {
    zoneRel.set(id, weightedAverage(rows.filter((r) => r.regionId === id), 'gridSupplyReliabilityPct').value);
  }

  const base = rows.map((row) => {
    const u = unserved(row);
    const d = infraDensity(row);
    const components = {
      scale: u !== null && maxUnserved > 0 ? (u / maxUnserved) * 100 : null,
      access: row.electricityAccessPct !== null ? 100 - row.electricityAccessPct : null,
      reliability: row.gridSupplyReliabilityPct !== null ? 100 - row.gridSupplyReliabilityPct : null,
      cooking: row.cleanCookingAccessPct !== null ? 100 - row.cleanCookingAccessPct : null,
      infrastructure: d !== null && maxDensity > 0 ? (1 - d / maxDensity) * 100 : null,
    };
    let weightSum = 0;
    let total = 0;
    let available = 0;
    for (const [k, w] of Object.entries(WEIGHTS) as [keyof typeof WEIGHTS, number][]) {
      const v = components[k];
      if (v === null) continue;
      weightSum += w;
      total += v * w;
      available++;
    }
    // Need at least access + one other input for a meaningful score.
    const score = weightSum > 0 && components.access !== null && available >= 2 ? round(total / weightSum) : null;
    return { row, u, d, components, score, completeness: available / 5 };
  });

  const scored = base.filter((x) => x.score !== null).sort((x, y) => y.score! - x.score! || x.row.stateName.localeCompare(y.row.stateName));
  const position = new Map(scored.map((x, i) => [x.row.stateId, i]));

  const result: StateInsight[] = base.map(({ row, u, d, components, score, completeness }) => {
    const pos = position.get(row.stateId);
    const tier = pos === undefined ? null : tierFor(pos, scored.length);
    const segment = segmentFor(row, b);
    const p = projByState.get(row.stateId);
    const proj = p ? { total: p.total, operational: p.operational, underConstruction: p.underConstruction, planned: p.planned, needsVerification: p.needsVerification } : EMPTY_PROJECTS;
    return {
      stateId: row.stateId,
      stateName: row.stateName,
      regionId: row.regionId,
      regionCode: row.regionCode,
      regionName: row.regionName,
      rank: pos === undefined ? 0 : pos + 1,
      score,
      tier,
      components: Object.fromEntries(Object.entries(components).map(([k, v]) => [k, v === null ? null : round(v)])) as StateInsight['components'],
      populationMillions: row.populationMillions,
      unservedMillions: u === null ? null : round(u, 2),
      electricityAccessPct: row.electricityAccessPct,
      gridSupplyReliabilityPct: row.gridSupplyReliabilityPct,
      cleanCookingAccessPct: row.cleanCookingAccessPct,
      averageTariffNgnKwh: row.averageTariffNgnKwh,
      infraPerMillionUnserved: d === null ? null : round(d),
      segment,
      actions: actionsFor(row, {
        b, segment, tier, projects: proj,
        zoneReliability: zoneRel.get(row.regionId) ?? null,
        infraPercentile: percentile(densities, d),
        unservedPercentile: percentile(unservedVals, u),
      }),
      projects: proj,
      completeness: round(completeness, 2),
    };
  });

  // Ranked states first (by rank), unscored states last (alphabetical).
  return result.sort((x, y) => (x.rank || Infinity) - (y.rank || Infinity) || x.stateName.localeCompare(y.stateName));
}

/** Plain-language findings for the states in scope, benchmarked nationally. */
export function computeFindings(states: StateInsight[], b: Benchmarks, scopeLabel: string, query = ''): Finding[] {
  const findings: Finding[] = [];
  const withUnserved = states.filter((s) => s.unservedMillions !== null);
  const totalUnserved = withUnserved.reduce((s, x) => s + x.unservedMillions!, 0);
  const href = (hash: string) => `/insights${query}#${hash}`;

  // 1. Concentration of the access gap.
  if (withUnserved.length >= 5 && totalUnserved > 0) {
    const top = [...withUnserved].sort((x, y) => y.unservedMillions! - x.unservedMillions!).slice(0, 5);
    const share = (top.reduce((s, x) => s + x.unservedMillions!, 0) / totalUnserved) * 100;
    const stateShare = (5 / withUnserved.length) * 100;
    findings.push({
      id: 'concentration',
      kind: 'concentration',
      severity: share >= 35 ? 'critical' : 'warning',
      headline: `5 states hold ${fmtPct(share)} of people without electricity`,
      detail: `${list(top.map((s) => s.stateName))} account for ${fmtM(top.reduce((s, x) => s + x.unservedMillions!, 0))} of the ${fmtM(totalUnserved)} people without access in ${scopeLabel}. They are ${fmtPct(stateShare)} of the states in scope.`,
      recommendation: 'Concentrating the first wave of programmes on these states reaches the most people per naira.',
      metric: { label: 'Share of access gap', value: fmtPct(share) },
      link: { href: href('priorities'), label: 'See the priority ranking' },
    });
  }

  // 2. Regional gap (national scope only).
  const zones = new Map<string, { name: string; unserved: number; pop: number; served: number }>();
  for (const s of withUnserved) {
    const z = zones.get(s.regionCode) ?? { name: s.regionName, unserved: 0, pop: 0, served: 0 };
    z.unserved += s.unservedMillions!;
    z.pop += s.populationMillions ?? 0;
    z.served += (s.populationMillions ?? 0) - s.unservedMillions!;
    zones.set(s.regionCode, z);
  }
  if (zones.size >= 2) {
    const ranked = [...zones.values()].sort((x, y) => y.unserved - x.unserved);
    const worst = ranked[0];
    const access = worst.pop > 0 ? (worst.served / worst.pop) * 100 : 0;
    findings.push({
      id: 'regional-gap',
      kind: 'regional',
      severity: 'warning',
      headline: `${worst.name} has the most people without electricity`,
      detail: `${fmtM(worst.unserved)} people without electricity (${fmtPct((worst.unserved / totalUnserved) * 100)} of the total). Zone access is ${fmtPct(access)}${b.electricityAccessPct !== null ? ` (${access >= b.electricityAccessPct ? 'above' : 'below'} the national ${fmtPct(b.electricityAccessPct)}), so the gap comes from ${access >= b.electricityAccessPct ? 'population size more than low access rates' : 'low access rates as well as population size'}` : ''}.`,
      recommendation: `Treat ${worst.name} as a zone-level programme, coordinating its states rather than handling them one by one.`,
      metric: { label: 'People without access', value: fmtM(worst.unserved) },
      link: { href: '/analytics', label: 'Compare zones in Analytics' },
    });
  }

  // 3. Off-grid-first segment.
  const offGrid = states.filter((s) => s.segment === 'OFF_GRID_FIRST');
  if (offGrid.length > 0) {
    const u = offGrid.reduce((s, x) => s + (x.unservedMillions ?? 0), 0);
    findings.push({
      id: 'off-grid-segment',
      kind: 'segment',
      severity: offGrid.length >= 5 ? 'critical' : 'warning',
      headline: `${offGrid.length} state${offGrid.length === 1 ? ' needs' : 's need'} an off-grid-first approach`,
      detail: `In ${list(offGrid.slice(0, 6).map((s) => s.stateName))}${offGrid.length > 6 ? ` and ${offGrid.length - 6} more` : ''}, both access and grid reliability are below the national average. Together they have ${fmtM(u)} people without electricity.`,
      recommendation: 'Lead with solar mini-grids and standalone solar here. Extending an unreliable grid connects households to power they cannot count on.',
      metric: { label: 'People reached', value: fmtM(u) },
      link: { href: href('action-map'), label: 'Open the action map' },
    });
  }

  // 4. Connected but unreliable.
  const unreliable = states.filter((s) => s.segment === 'IMPROVE_RELIABILITY');
  if (unreliable.length > 0) {
    const worst = [...unreliable].sort((x, y) => (x.gridSupplyReliabilityPct ?? 0) - (y.gridSupplyReliabilityPct ?? 0))[0];
    findings.push({
      id: 'reliability',
      kind: 'reliability',
      severity: 'warning',
      headline: `${unreliable.length} state${unreliable.length === 1 ? ' is' : 's are'} connected but unreliable`,
      detail: `Access is at or above the national average, but reliability is below it. ${worst.stateName} is lowest at ${fmtPct(worst.gridSupplyReliabilityPct!)} with ${fmtPct(worst.electricityAccessPct!)} access.`,
      recommendation: 'Shift spending from new connections to distribution upgrades, metering and embedded generation in these states.',
      metric: { label: 'Lowest reliability', value: fmtPct(worst.gridSupplyReliabilityPct!) },
      link: { href: href('action-map'), label: 'Open the action map' },
    });
  }

  // 5. Clean cooking lag.
  const lag = states.filter((s) => s.electricityAccessPct !== null && s.cleanCookingAccessPct !== null && s.electricityAccessPct - s.cleanCookingAccessPct >= 20);
  if (lag.length > 0) {
    const worst = [...lag].sort((x, y) => (y.electricityAccessPct! - y.cleanCookingAccessPct!) - (x.electricityAccessPct! - x.cleanCookingAccessPct!))[0];
    findings.push({
      id: 'cooking-lag',
      kind: 'cooking',
      severity: 'warning',
      headline: `Clean cooking trails electricity in ${lag.length} state${lag.length === 1 ? '' : 's'}`,
      detail: `In these states clean cooking is at least 20 points below electricity access. The widest gap is in ${worst.stateName}: ${fmtPct(worst.electricityAccessPct!)} access but ${fmtPct(worst.cleanCookingAccessPct!)} clean cooking.`,
      recommendation: 'Households already on the grid are the cheapest place to promote electric cooking. Pair it with LPG for those without access.',
      metric: { label: 'Largest gap', value: `${round(worst.electricityAccessPct! - worst.cleanCookingAccessPct!)} pts` },
      link: { href: href('priorities'), label: 'See state actions' },
    });
  }

  // 6. Is decentralised infrastructure where the need is?
  const pairs = states.filter((s) => s.unservedMillions !== null && s.infraPerMillionUnserved !== null);
  const infraCounts = pairs.map((s) => (s.infraPerMillionUnserved ?? 0) * (s.unservedMillions ?? 0));
  const r = pearson(pairs.map((s) => s.unservedMillions!), infraCounts);
  if (r !== null) {
    const weak = r < 0.5;
    const gaps = states.filter((s) => s.actions.some((a) => a.id === 'infrastructure-gap'));
    findings.push({
      id: 'investment-alignment',
      kind: 'investment',
      severity: weak ? 'critical' : 'info',
      headline: weak ? 'Mini-grid and solar deployment is not following need' : 'Deployment broadly follows need',
      detail: `The correlation between people without access and installed mini-grid and solar public-facility projects is r = ${round(r, 2)}.${gaps.length ? ` ${list(gaps.slice(0, 5).map((s) => s.stateName))} have above-median need but are among the least served.` : ''}`,
      recommendation: weak
        ? 'Re-target the next funding round at the high-need, low-deployment states listed in the priority ranking.'
        : 'Keep allocating by need, and watch the states flagged with an infrastructure gap.',
      metric: { label: 'Need ↔ deployment (r)', value: round(r, 2).toFixed(2) },
      link: { href: href('pipeline'), label: 'Review need versus pipeline' },
    });
  }

  // 7. Project pipeline.
  const top = states.filter((s) => s.tier === 'VERY_HIGH');
  const idle = top.filter((s) => s.projects.operational + s.projects.underConstruction === 0);
  const verify = states.reduce((n, s) => n + s.projects.needsVerification, 0);
  if (top.length > 0 && (idle.length > 0 || verify > 0)) {
    findings.push({
      id: 'pipeline',
      kind: 'pipeline',
      severity: idle.length > 0 ? 'critical' : 'info',
      headline: idle.length > 0
        ? `${idle.length} of ${top.length} top-priority state${top.length === 1 ? ' has' : 's have'} no active projects`
        : `${verify} project record${verify === 1 ? '' : 's'} need verification`,
      detail: idle.length > 0
        ? `${list(idle.map((s) => s.stateName))} ${idle.length === 1 ? 'is' : 'are'} in the very-high priority tier with nothing operational or under construction.${verify ? ` Separately, ${verify} project records are marked "Needs verification".` : ''}`
        : 'Project records marked "Needs verification" cannot yet be counted on when planning.',
      recommendation: idle.length > 0 ? 'Fast-track project preparation in these states before anywhere else.' : 'Confirm these records with implementing agencies.',
      metric: { label: idle.length > 0 ? 'Idle priority states' : 'Records to verify', value: String(idle.length > 0 ? idle.length : verify) },
      link: { href: href('pipeline'), label: 'Review need versus pipeline' },
    });
  }

  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
  return findings.sort((x, y) => order[x.severity] - order[y.severity]);
}

export function segmentSummary(states: StateInsight[]) {
  return (Object.keys(SEGMENTS) as Segment[])
    .map((segment) => {
      const members = states.filter((s) => s.segment === segment);
      return {
        segment,
        ...SEGMENTS[segment],
        stateCount: members.length,
        unservedMillions: round(members.reduce((s, x) => s + (x.unservedMillions ?? 0), 0), 2),
        states: members.map((s) => s.stateName),
      };
    })
    .filter((s) => s.stateCount > 0 || s.segment !== 'INSUFFICIENT_DATA');
}
