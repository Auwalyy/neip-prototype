'use client';

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtPct } from '@/lib/format';
import { colorFor } from '@/lib/metrics';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

export interface StateValue {
  stateId: number;
  stateName: string;
  regionCode: string;
  value: number | null;
}

interface Props {
  data: StateValue[];
  metricLabel: string;
  reference?: { value: number | null; label: string };
  /** Colour bars by the map's classification so chart and map agree. */
  colorByClass?: boolean;
  color?: string;
  highlightIds?: number[];
}

/** Horizontal bar chart of a percentage indicator by state. Missing values are listed, not drawn as zero. */
export function StateBarChart({ data, metricLabel, reference, colorByClass = true, color = '#2563a8', highlightIds }: Props) {
  const rows = data.filter((d) => d.value !== null);
  const missing = data.filter((d) => d.value === null);
  const height = Math.max(180, rows.length * 20 + 58);

  return (
    <div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 22, right: 24, bottom: 4, left: 0 }} barCategoryGap={3}>
            <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
            <XAxis type="number" domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="stateName" width={92} tick={AXIS_TICK} axisLine={false} tickLine={false} interval={0} />
            <Tooltip
              cursor={{ fill: 'rgba(37,99,168,0.06)' }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox title={(payload[0].payload as StateValue).stateName} rows={[{ label: metricLabel, value: fmtPct(payload[0].value as number, 0) }]} />
                ) : null
              }
            />
            <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false} name={metricLabel}>
              {rows.map((r) => (
                <Cell
                  key={r.stateId}
                  fill={colorByClass ? colorFor(r.value) : color}
                  stroke={highlightIds?.includes(r.stateId) ? '#0b1f3a' : undefined}
                  strokeWidth={highlightIds?.includes(r.stateId) ? 1.5 : 0}
                />
              ))}
            </Bar>
            {reference?.value !== null && reference?.value !== undefined && (
              <ReferenceLine x={reference.value} stroke="#0b1f3a" strokeDasharray="4 3" label={{ value: `${reference.label} ${fmtPct(reference.value, 1)}`, position: 'top', fontSize: 11, fill: '#0b1f3a' }} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-muted">No data: {missing.map((m) => m.stateName).join(', ')}.</p>
      )}
    </div>
  );
}

export function StateValueTable({ data, metricLabel }: { data: StateValue[]; metricLabel: string }) {
  return (
    <table className="data-table">
      <thead>
        <tr><th scope="col">State</th><th scope="col">Zone</th><th scope="col" className="r">{metricLabel}</th></tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.stateId}><td>{d.stateName}</td><td>{d.regionCode}</td><td className="r">{fmtPct(d.value, 0)}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
