'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtNumber } from '@/lib/format';
import { SERIES } from '@/lib/metrics';
import type { IndicatorRow } from '@/types/api';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

/** Mini-grid sites and solar public-facility project counts by state (two series, one count axis). */
export function InfrastructureChart({ rows }: { rows: IndicatorRow[] }) {
  const height = Math.max(180, rows.length * 26 + 60);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 0 }} barGap={1} barCategoryGap={5}>
          <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
          <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="stateName" width={92} tick={AXIS_TICK} axisLine={false} tickLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: 'rgba(37,99,168,0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload as IndicatorRow;
              return (
                <TooltipBox title={r.stateName} rows={[
                  { label: 'Mini-grid sites', value: fmtNumber(r.miniGridSites), color: SERIES.navy },
                  { label: 'Solar public facility projects', value: fmtNumber(r.solarPublicFacilityProjects), color: SERIES.amber },
                ]} />
              );
            }}
          />
          <Legend itemSorter={null} verticalAlign="top" iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingBottom: 6 }} />
          <Bar dataKey="miniGridSites" name="Mini-grid sites" fill={SERIES.navy} radius={[0, 3, 3, 0]} isAnimationActive={false} />
          <Bar dataKey="solarPublicFacilityProjects" name="Solar public facility projects" fill={SERIES.amber} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function InfrastructureTable({ rows }: { rows: IndicatorRow[] }) {
  return (
    <table className="data-table">
      <thead><tr><th scope="col">State</th><th scope="col" className="r">Mini-grid sites</th><th scope="col" className="r">Solar public facility projects</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.stateId}><td>{r.stateName}</td><td className="r">{fmtNumber(r.miniGridSites)}</td><td className="r">{fmtNumber(r.solarPublicFacilityProjects)}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
