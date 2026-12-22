import { describe, expect, it } from 'vitest';
import type { IndicatorRow } from '../../src/services/aggregation';
import {
  actionsFor, computeBenchmarks, computeFindings, computeStateInsights, pearson, segmentFor, segmentSummary, unserved, WEIGHTS,
} from '../../src/services/insights';

let nextId = 1;
function row(p: Partial<IndicatorRow> & { stateName: string }): IndicatorRow {
  const id = nextId++;
  return {
    stateId: id, regionId: 1, regionCode: 'NC', regionName: 'North Central', reportingYear: 2025,
    populationMillions: 5, electricityAccessPct: 50, gridSupplyReliabilityPct: 50, cleanCookingAccessPct: 50,
    miniGridSites: 10, solarPublicFacilityProjects: 10, averageTariffNgnKwh: 80, dataStatus: 'SYNTHETIC', datasetId: 1,
    ...p,
  };
}

const noProjects = { total: 0, operational: 0, underConstruction: 0, planned: 0, needsVerification: 0 };

describe('insight engine', () => {
  it('computes people without access', () => {
    expect(unserved(row({ stateName: 'A', populationMillions: 10, electricityAccessPct: 40 }))).toBeCloseTo(6);
    expect(unserved(row({ stateName: 'B', populationMillions: null }))).toBeNull();
  });

  it('weights sum to 1', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('places states in the four action segments against national benchmarks', () => {
    const b = { electricityAccessPct: 50, gridSupplyReliabilityPct: 50, cleanCookingAccessPct: 50, averageTariffNgnKwh: 80, infraPerMillionUnserved: 4, unservedMillions: 10 };
    expect(segmentFor(row({ stateName: 'a', electricityAccessPct: 30, gridSupplyReliabilityPct: 30 }), b)).toBe('OFF_GRID_FIRST');
    expect(segmentFor(row({ stateName: 'b', electricityAccessPct: 30, gridSupplyReliabilityPct: 70 }), b)).toBe('EXTEND_GRID');
    expect(segmentFor(row({ stateName: 'c', electricityAccessPct: 70, gridSupplyReliabilityPct: 30 }), b)).toBe('IMPROVE_RELIABILITY');
    expect(segmentFor(row({ stateName: 'd', electricityAccessPct: 70, gridSupplyReliabilityPct: 70 }), b)).toBe('SUSTAIN');
    expect(segmentFor(row({ stateName: 'e', gridSupplyReliabilityPct: null }), b)).toBe('INSUFFICIENT_DATA');
  });

  it('ranks the state with the largest, least-served need first', () => {
    const rows = [
      row({ stateName: 'Big gap', populationMillions: 20, electricityAccessPct: 20, gridSupplyReliabilityPct: 20, cleanCookingAccessPct: 10, miniGridSites: 1, solarPublicFacilityProjects: 1 }),
      row({ stateName: 'Middle', populationMillions: 8, electricityAccessPct: 50 }),
      row({ stateName: 'Well served', populationMillions: 4, electricityAccessPct: 95, gridSupplyReliabilityPct: 90, cleanCookingAccessPct: 90, miniGridSites: 30, solarPublicFacilityProjects: 30 }),
      row({ stateName: 'Other', populationMillions: 6, electricityAccessPct: 60 }),
    ];
    const s = computeStateInsights(rows, []);
    expect(s.map((x) => x.stateName)[0]).toBe('Big gap');
    expect(s[0].rank).toBe(1);
    expect(s[0].tier).toBe('VERY_HIGH');
    expect(s[s.length - 1].stateName).toBe('Well served');
    expect(s[s.length - 1].tier).toBe('LOWER');
    expect(s[0].score!).toBeGreaterThan(s[1].score!);
    expect(s[0].components.scale).toBe(100);
  });

  it('never scores a state without access data and lists it last', () => {
    const s = computeStateInsights([row({ stateName: 'Known' }), row({ stateName: 'Unknown', electricityAccessPct: null })], []);
    const unknown = s.find((x) => x.stateName === 'Unknown')!;
    expect(unknown.score).toBeNull();
    expect(unknown.rank).toBe(0);
    expect(s[s.length - 1].stateName).toBe('Unknown');
  });

  it('rescales weights when an input is missing', () => {
    const s = computeStateInsights([row({ stateName: 'A', cleanCookingAccessPct: null }), row({ stateName: 'B' })], []);
    const a = s.find((x) => x.stateName === 'A')!;
    expect(a.score).not.toBeNull();
    expect(a.completeness).toBe(0.8);
  });

  it('explains each recommendation with the numbers that triggered it', () => {
    const r = row({ stateName: 'X', regionName: 'North East', electricityAccessPct: 80, gridSupplyReliabilityPct: 30, cleanCookingAccessPct: 20, averageTariffNgnKwh: 120 });
    const b = { electricityAccessPct: 50, gridSupplyReliabilityPct: 50, cleanCookingAccessPct: 50, averageTariffNgnKwh: 80, infraPerMillionUnserved: 4, unservedMillions: 10 };
    const actions = actionsFor(r, { b, zoneReliability: 55, segment: 'IMPROVE_RELIABILITY', tier: 'LOWER', infraPercentile: 0.9, unservedPercentile: 0.1, projects: { ...noProjects, total: 2, needsVerification: 2 } });
    const ids = actions.map((a) => a.id);
    expect(ids).toEqual(['reliability', 'reliability-outlier', 'clean-cooking', 'tariff-value', 'verify-projects']);
    expect(actions.find((a) => a.id === 'clean-cooking')!.rationale).toContain('trails electricity access');
    expect(actions.find((a) => a.id === 'reliability-outlier')!.rationale).toContain('25 points below the North East average');
    expect(actions.find((a) => a.id === 'tariff-value')!.rationale).toContain('₦120/kWh');
    expect(ids).not.toContain('no-active-projects'); // low priority tier
  });

  it('flags high-priority states with no active projects', () => {
    const b = computeBenchmarks([row({ stateName: 'A' })]);
    const actions = actionsFor(row({ stateName: 'A' }), { b, zoneReliability: null, segment: 'SUSTAIN', tier: 'VERY_HIGH', infraPercentile: null, unservedPercentile: null, projects: { ...noProjects, total: 3, planned: 3 } });
    expect(actions.find((a) => a.id === 'no-active-projects')!.rationale).toContain('none is operational or under construction');
  });

  it('computes Pearson correlation', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
    expect(pearson([1, 2], [1, 2])).toBeNull();
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
  });

  it('writes findings that cite their numbers and link to evidence', () => {
    const rows = Array.from({ length: 8 }, (_, i) => row({
      stateName: `S${i}`, regionId: i < 4 ? 1 : 2, regionCode: i < 4 ? 'NC' : 'NE', regionName: i < 4 ? 'North Central' : 'North East',
      populationMillions: 2 + i, electricityAccessPct: 20 + i * 10, gridSupplyReliabilityPct: 80 - i * 8, cleanCookingAccessPct: 10 + i * 3,
    }));
    const states = computeStateInsights(rows, []);
    const findings = computeFindings(states, computeBenchmarks(rows), 'Nigeria');
    const ids = findings.map((f) => f.id);
    expect(ids).toContain('concentration');
    expect(ids).toContain('regional-gap');
    expect(ids).toContain('cooking-lag');
    for (const f of findings) {
      expect(f.headline.length).toBeGreaterThan(10);
      expect(f.recommendation.length).toBeGreaterThan(10);
      expect(f.link.href).toMatch(/^\//);
    }
    // Most severe first.
    const order = { critical: 0, warning: 1, info: 2 } as const;
    expect(findings.map((f) => order[f.severity])).toEqual([...findings.map((f) => order[f.severity])].sort());
    const seg = segmentSummary(states);
    expect(seg.reduce((n, x) => n + x.stateCount, 0)).toBe(8);
  });
});
