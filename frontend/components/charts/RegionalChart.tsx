'use client';

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtMillions, fmtPct } from '@/lib/format';
import { SERIES } from '@/lib/metrics';
import type { RegionSummary } from '@/types/api';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

const SERIES_DEFS = [
  { key: 'electricityAccessPct', label: 'Electricity access', color: SERIES.navy },
  { key: 'gridSupplyReliabilityPct', label: 'Grid reliability', color: SERIES.amber },
  { key: 'cleanCookingAccessPct', label: 'Clean cooking', color: SERIES.green },
] as const;

/** Population-weighted indicators by geopolitical zone (grouped bars, one shared % axis). */
export function RegionalChart({ data }: { data: RegionSummary[] }) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis dataKey="name" tick={AXIS_TICK} axisLine={{ stroke: '#cbd2dc' }} tickLine={false} interval={0} tickFormatter={(n: string) => n.replace('North ', 'N. ').replace('South ', 'S. ')} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(37,99,168,0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const r = payload[0].payload as RegionSummary;
              return (
                <TooltipBox
                  title={`${r.name} (${r.statesCovered}/${r.statesInRegion} states)`}
                  rows={[
                    ...SERIES_DEFS.map((s) => ({ label: s.label, value: fmtPct(r[s.key], 1), color: s.color })),
                    { label: 'Population', value: fmtMillions(r.populationMillions) },
                  ]}
                />
              );
            }}
          />
          <Legend itemSorter={null} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
          {SERIES_DEFS.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RegionalTable({ data }: { data: RegionSummary[] }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th scope="col">Zone</th><th scope="col" className="r">States</th><th scope="col" className="r">Population</th>
          <th scope="col" className="r">Access</th><th scope="col" className="r">Without access</th><th scope="col" className="r">Reliability</th>
          <th scope="col" className="r">Clean cooking</th><th scope="col" className="r">Mini-grids</th><th scope="col" className="r">Solar projects</th>
        </tr>
      </thead>
      <tbody>
        {data.map((r) => (
          <tr key={r.regionId}>
            <td>{r.name}</td>
            <td className="r">{r.statesCovered}/{r.statesInRegion}</td>
            <td className="r">{fmtMillions(r.populationMillions)}</td>
            <td className="r">{fmtPct(r.electricityAccessPct)}</td>
            <td className="r">{fmtMillions(r.populationWithoutAccessMillions)}</td>
            <td className="r">{fmtPct(r.gridSupplyReliabilityPct)}</td>
            <td className="r">{fmtPct(r.cleanCookingAccessPct)}</td>
            <td className="r">{r.miniGridSites ?? '—'}</td>
            <td className="r">{r.solarPublicFacilityProjects ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
