'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtPct } from '@/lib/format';
import { SERIES } from '@/lib/metrics';
import type { Comparison } from '@/types/api';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

const DEFS = [
  { key: 'electricityAccessPct', label: 'Electricity access', color: SERIES.navy },
  { key: 'gridSupplyReliabilityPct', label: 'Grid reliability', color: SERIES.amber },
  { key: 'cleanCookingAccessPct', label: 'Clean cooking', color: SERIES.green },
] as const;

/** Grouped bars: the three percentage indicators for each selected state plus the national figure. */
export function ComparisonChart({ comparison }: { comparison: Comparison }) {
  const data = [
    ...comparison.states.map((s) => ({
      name: s.stateName,
      electricityAccessPct: s.indicators?.electricityAccessPct ?? null,
      gridSupplyReliabilityPct: s.indicators?.gridSupplyReliabilityPct ?? null,
      cleanCookingAccessPct: s.indicators?.cleanCookingAccessPct ?? null,
    })),
    { name: 'National', ...comparison.national },
  ];
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis dataKey="name" tick={AXIS_TICK} axisLine={{ stroke: '#cbd2dc' }} tickLine={false} interval={0} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(37,99,168,0.06)' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TooltipBox title={String(label)} rows={DEFS.map((d) => ({ label: d.label, value: fmtPct((payload[0].payload as Record<string, number | null>)[d.key], 1), color: d.color }))} />
              ) : null
            }
          />
          <Legend itemSorter={null} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
          {DEFS.map((d) => (
            <Bar key={d.key} dataKey={d.key} name={d.label} fill={d.color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
