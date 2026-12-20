import { describe, expect, it } from 'vitest';
import { computeKpis, computeRegional, distribution, populationWithoutAccess, ranked, simpleAverage, weightedAverage, type IndicatorRow } from '../../src/services/aggregation';

const row = (stateId: number, pop: number | null, access: number | null, regionId = 1, extra: Partial<IndicatorRow> = {}): IndicatorRow => ({
  stateId, stateName: `S${stateId}`, regionId, regionCode: `R${regionId}`, regionName: `Region ${regionId}`, reportingYear: 2025,
  populationMillions: pop, electricityAccessPct: access, gridSupplyReliabilityPct: 50, cleanCookingAccessPct: null,
  miniGridSites: 2, solarPublicFacilityProjects: 3, averageTariffNgnKwh: 60, dataStatus: 'SYNTHETIC', datasetId: 1, ...extra,
});

describe('population-weighted indicators', () => {
  it('weights by population rather than averaging state percentages', () => {
    const rows = [row(1, 10, 90), row(2, 1, 10)];
    // (10×90 + 1×10) / 11 = 82.73, whereas the simple mean is 50.
    expect(weightedAverage(rows, 'electricityAccessPct')).toEqual({ value: 82.73, coverage: 2 });
    expect(simpleAverage(rows, 'electricityAccessPct')).toEqual({ value: 50, coverage: 2 });
  });

  it('excludes states with missing values and reports coverage', () => {
    const rows = [row(1, 10, 80), row(2, null, 20), row(3, 5, null)];
    expect(weightedAverage(rows, 'electricityAccessPct')).toEqual({ value: 80, coverage: 1 });
  });

  it('returns null (not zero) when no state reports a value', () => {
    expect(weightedAverage([row(1, 10, 50)], 'cleanCookingAccessPct')).toEqual({ value: null, coverage: 0 });
  });

  it('computes population without access as Σ pop × (1 − access)', () => {
    expect(populationWithoutAccess([row(1, 10, 80), row(2, 4, 50)]).value).toBe(4);
  });
});

describe('KPIs, regions, distribution', () => {
  const rows = [row(1, 10, 90, 1), row(2, 1, 10, 1), row(3, 5, 45, 2)];

  it('computes national KPIs', () => {
    const k = computeKpis(rows, 37);
    expect(k.statesCovered).toBe(3);
    expect(k.totalStates).toBe(37);
    expect(k.populationMillions.value).toBe(16);
    expect(k.miniGridSites.value).toBe(6);
    expect(k.solarPublicFacilityProjects.value).toBe(9);
  });

  it('aggregates by region with weighted percentages', () => {
    const regions = computeRegional(rows, [{ id: 1, code: 'R1', name: 'One', stateCount: 2 }, { id: 2, code: 'R2', name: 'Two', stateCount: 4 }]);
    expect(regions[0]).toMatchObject({ statesCovered: 2, electricityAccessPct: 82.73 });
    expect(regions[1]).toMatchObject({ statesCovered: 1, statesInRegion: 4, electricityAccessPct: 45 });
  });

  it('bins states into percentage bands, putting 100% in the top band', () => {
    const d = distribution([row(1, 1, 0), row(2, 1, 19.9), row(3, 1, 20), row(4, 1, 100), row(5, 1, null)], 'electricityAccessPct');
    expect(d.bands.map((b) => b.states)).toEqual([2, 1, 0, 0, 1]);
    expect(d.missing).toBe(1);
  });

  it('ranks highest and lowest states', () => {
    const r = ranked(rows, 'electricityAccessPct', 1);
    expect(r.highest[0].stateId).toBe(1);
    expect(r.lowest[0].stateId).toBe(2);
  });
});
