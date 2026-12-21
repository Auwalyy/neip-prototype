/**
 * Indicator definitions and the choropleth classification shared by the map,
 * legend, charts and tables, so every view describes a metric the same way.
 */

export type MapMetric = 'electricityAccessPct' | 'gridSupplyReliabilityPct' | 'cleanCookingAccessPct';

export interface MetricDef {
  key: MapMetric;
  label: string;
  shortLabel: string;
  unit: string;
  description: string;
}

export const MAP_METRICS: MetricDef[] = [
  {
    key: 'electricityAccessPct',
    label: 'Electricity access',
    shortLabel: 'Access',
    unit: '% of population',
    description: 'Share of the population with access to electricity.',
  },
  {
    key: 'gridSupplyReliabilityPct',
    label: 'Grid supply reliability',
    shortLabel: 'Reliability',
    unit: '% reliability',
    description: 'Illustrative reliability of grid supply.',
  },
  {
    key: 'cleanCookingAccessPct',
    label: 'Clean cooking access',
    shortLabel: 'Clean cooking',
    unit: '% of population',
    description: 'Share of the population with access to clean cooking.',
  },
];

export const metricDef = (key: MapMetric) => MAP_METRICS.find((m) => m.key === key)!;

/**
 * Five equal-interval classes on the 0–100 scale. Fixed breaks keep colours
 * comparable across metrics and reporting years (a quantile scale would make
 * the same colour mean different values from year to year).
 */
export const CLASS_BREAKS = [0, 20, 40, 60, 80, 100];
export const SEQUENTIAL = ['#d7ede1', '#a6d5ba', '#6bb68f', '#36946a', '#13704b'];
export const NO_DATA_FILL = '#d5d9df';

export function classIndex(value: number): number {
  return Math.min(SEQUENTIAL.length - 1, Math.max(0, Math.floor(value / 20)));
}

export function colorFor(value: number | null | undefined): string {
  return value === null || value === undefined ? NO_DATA_FILL : SEQUENTIAL[classIndex(value)];
}

export function legendClasses() {
  return SEQUENTIAL.map((color, i) => ({
    color,
    label: `${CLASS_BREAKS[i]}–${CLASS_BREAKS[i + 1]}%`,
    min: CLASS_BREAKS[i],
    max: CLASS_BREAKS[i + 1],
  }));
}

/** Categorical series colours (validated for colour-vision deficiency). */
export const SERIES = {
  navy: '#2563a8',
  amber: '#d08a1e',
  green: '#1f8a5b',
} as const;

export const STATUS_COLORS: Record<string, string> = {
  Operational: '#1f8a5b',
  'Under construction': '#2563a8',
  Planned: '#d08a1e',
  'Needs verification': '#8792a2',
};

export const REGION_ORDER = ['NC', 'NE', 'NW', 'SE', 'SS', 'SW'];
