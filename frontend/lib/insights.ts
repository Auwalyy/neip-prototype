import type { InsightSegment, InsightSeverity, PriorityTier } from '@/types/api';

/**
 * Action-map colours: three validated categorical hues (all-pairs CVD-safe) for
 * the three action segments; "Sustain" and missing data are neutral context.
 */
export const SEGMENT_STYLE: Record<InsightSegment, { label: string; short: string; color: string; badge: 'amber' | 'navy' | 'green' | 'neutral' }> = {
  OFF_GRID_FIRST: { label: 'Off-grid first', short: 'Off-grid first', color: '#d08a1e', badge: 'amber' },
  EXTEND_GRID: { label: 'Extend & densify the grid', short: 'Extend grid', color: '#2563a8', badge: 'navy' },
  IMPROVE_RELIABILITY: { label: 'Improve reliability', short: 'Fix reliability', color: '#1f8a5b', badge: 'green' },
  SUSTAIN: { label: 'Sustain & optimise', short: 'Sustain', color: '#9aa3b0', badge: 'neutral' },
  INSUFFICIENT_DATA: { label: 'Insufficient data', short: 'No data', color: '#d5d9df', badge: 'neutral' },
};

export const TIER_STYLE: Record<PriorityTier, { label: string; badge: 'red' | 'amber' | 'navy' | 'neutral'; bar: string }> = {
  VERY_HIGH: { label: 'Very high', badge: 'red', bar: '#13704b' },
  HIGH: { label: 'High', badge: 'amber', bar: '#36946a' },
  MODERATE: { label: 'Moderate', badge: 'navy', bar: '#6bb68f' },
  LOWER: { label: 'Lower', badge: 'neutral', bar: '#a6d5ba' },
};

export const SEVERITY_STYLE: Record<InsightSeverity, { label: string; ring: string; chip: string; dot: string }> = {
  critical: { label: 'Act now', ring: 'border-l-alert-600', chip: 'bg-alert-50 text-alert-700 border-alert-100', dot: 'bg-alert-600' },
  warning: { label: 'Attention', ring: 'border-l-amber-600', chip: 'bg-amber-50 text-amber-800 border-amber-100', dot: 'bg-amber-600' },
  info: { label: 'Note', ring: 'border-l-navy-600', chip: 'bg-navy-50 text-navy-800 border-navy-100', dot: 'bg-navy-600' },
};

export const COMPONENT_LABELS: { key: 'scale' | 'access' | 'reliability' | 'cooking' | 'infrastructure'; label: string }[] = [
  { key: 'scale', label: 'People without access' },
  { key: 'access', label: 'Access gap' },
  { key: 'reliability', label: 'Reliability gap' },
  { key: 'cooking', label: 'Clean-cooking gap' },
  { key: 'infrastructure', label: 'Infrastructure gap' },
];
