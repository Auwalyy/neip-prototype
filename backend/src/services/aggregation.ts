/**
 * Pure aggregation functions for dashboard indicators.
 *
 * National and regional percentages are POPULATION-WEIGHTED:
 *   Σ(population × pct) / Σ(population)
 * computed only over states that report both values. Each result carries its
 * coverage (number of contributing states) so missing data is never hidden or
 * treated as zero.
 */

export interface IndicatorRow {
  stateId: number;
  stateName: string;
  regionId: number;
  regionCode: string;
  regionName: string;
  reportingYear: number;
  populationMillions: number | null;
  electricityAccessPct: number | null;
  gridSupplyReliabilityPct: number | null;
  cleanCookingAccessPct: number | null;
  miniGridSites: number | null;
  solarPublicFacilityProjects: number | null;
  averageTariffNgnKwh: number | null;
  dataStatus: string;
  datasetId: number;
}

export type PctKey = 'electricityAccessPct' | 'gridSupplyReliabilityPct' | 'cleanCookingAccessPct';

export interface Measured {
  value: number | null;
  /** Number of states contributing to the value. */
  coverage: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function weightedAverage(rows: IndicatorRow[], key: PctKey | 'averageTariffNgnKwh'): Measured {
  let weighted = 0;
  let weight = 0;
  let coverage = 0;
  for (const row of rows) {
    const v = row[key];
    const p = row.populationMillions;
    if (v === null || p === null || p <= 0) continue;
    weighted += v * p;
    weight += p;
    coverage++;
  }
  return { value: weight > 0 ? r2(weighted / weight) : null, coverage };
}

export function simpleAverage(rows: IndicatorRow[], key: PctKey | 'averageTariffNgnKwh'): Measured {
  const values = rows.map((r) => r[key]).filter((v): v is number => v !== null);
  return { value: values.length ? r2(values.reduce((a, b) => a + b, 0) / values.length) : null, coverage: values.length };
}

export function sumOf(rows: IndicatorRow[], key: 'populationMillions' | 'miniGridSites' | 'solarPublicFacilityProjects'): Measured {
  const values = rows.map((r) => r[key]).filter((v): v is number => v !== null);
  return { value: values.length ? r2(values.reduce((a, b) => a + b, 0)) : null, coverage: values.length };
}

/** Σ population × (1 − access/100), over states reporting both values. */
export function populationWithoutAccess(rows: IndicatorRow[]): Measured {
  let total = 0;
  let coverage = 0;
  for (const r of rows) {
    if (r.populationMillions === null || r.electricityAccessPct === null) continue;
    total += r.populationMillions * (1 - r.electricityAccessPct / 100);
    coverage++;
  }
  return { value: coverage ? r2(total) : null, coverage };
}

export function computeKpis(rows: IndicatorRow[], totalStates: number) {
  return {
    statesCovered: new Set(rows.map((r) => r.stateId)).size,
    totalStates,
    electricityAccessPct: weightedAverage(rows, 'electricityAccessPct'),
    electricityAccessSimpleAvgPct: simpleAverage(rows, 'electricityAccessPct'),
    populationMillions: sumOf(rows, 'populationMillions'),
    populationWithoutAccessMillions: populationWithoutAccess(rows),
    gridSupplyReliabilityPct: weightedAverage(rows, 'gridSupplyReliabilityPct'),
    gridSupplyReliabilitySimpleAvgPct: simpleAverage(rows, 'gridSupplyReliabilityPct'),
    cleanCookingAccessPct: weightedAverage(rows, 'cleanCookingAccessPct'),
    miniGridSites: sumOf(rows, 'miniGridSites'),
    solarPublicFacilityProjects: sumOf(rows, 'solarPublicFacilityProjects'),
    averageTariffNgnKwh: weightedAverage(rows, 'averageTariffNgnKwh'),
  };
}

export interface RegionRef {
  id: number;
  code: string;
  name: string;
  stateCount: number;
}

export function computeRegional(rows: IndicatorRow[], regions: RegionRef[]) {
  return regions.map((region) => {
    const sub = rows.filter((r) => r.regionId === region.id);
    return {
      regionId: region.id,
      code: region.code,
      name: region.name,
      statesInRegion: region.stateCount,
      statesCovered: sub.length,
      populationMillions: sumOf(sub, 'populationMillions').value,
      populationWithoutAccessMillions: populationWithoutAccess(sub).value,
      electricityAccessPct: weightedAverage(sub, 'electricityAccessPct').value,
      gridSupplyReliabilityPct: weightedAverage(sub, 'gridSupplyReliabilityPct').value,
      cleanCookingAccessPct: weightedAverage(sub, 'cleanCookingAccessPct').value,
      miniGridSites: sumOf(sub, 'miniGridSites').value,
      solarPublicFacilityProjects: sumOf(sub, 'solarPublicFacilityProjects').value,
    };
  });
}

/** Count states into fixed-width percentage bands (e.g. 0–20, 20–40 …). */
export function distribution(rows: IndicatorRow[], key: PctKey, bandWidth = 20) {
  const bands: { label: string; min: number; max: number; states: number; stateNames: string[] }[] = [];
  for (let min = 0; min < 100; min += bandWidth) {
    const max = min + bandWidth;
    bands.push({ label: `${min}–${max}%`, min, max, states: 0, stateNames: [] });
  }
  let missing = 0;
  for (const r of rows) {
    const v = r[key];
    if (v === null) { missing++; continue; }
    const idx = Math.min(bands.length - 1, Math.floor(v / bandWidth));
    bands[idx].states++;
    bands[idx].stateNames.push(r.stateName);
  }
  return { bands, missing };
}

export function ranked(rows: IndicatorRow[], key: PctKey, n: number) {
  const withValue = rows.filter((r) => r[key] !== null).sort((a, b) => (b[key] as number) - (a[key] as number));
  const pick = (r: IndicatorRow) => ({ stateId: r.stateId, stateName: r.stateName, regionCode: r.regionCode, value: r[key] as number });
  return { highest: withValue.slice(0, n).map(pick), lowest: withValue.slice(-n).reverse().map(pick) };
}
