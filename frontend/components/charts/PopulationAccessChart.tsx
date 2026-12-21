'use client';

import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { fmtMillions, fmtPct } from '@/lib/format';
import type { IndicatorRow } from '@/types/api';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

interface Point {
  stateName: string;
  regionName: string;
  population: number;
  access: number;
  without: number;
}

/**
 * Population (x) against electricity access (y). Marker area encodes the
 * population without access, so large, low-access states stand out.
 */
export function PopulationAccessChart({ rows, nationalAccess }: { rows: IndicatorRow[]; nationalAccess: number | null }) {
  const points: Point[] = rows
    .filter((r) => r.populationMillions !== null && r.electricityAccessPct !== null)
    .map((r) => ({
      stateName: r.stateName,
      regionName: r.regionName,
      population: r.populationMillions!,
      access: r.electricityAccessPct!,
      without: r.populationMillions! * (1 - r.electricityAccessPct! / 100),
    }));
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, bottom: 18, left: -8 }}>
          <CartesianGrid stroke={GRID_STROKE} />
          <XAxis type="number" dataKey="population" name="Population" unit="m" tick={AXIS_TICK} axisLine={{ stroke: '#cbd2dc' }} tickLine={false}
            label={{ value: 'Population (millions)', position: 'insideBottom', offset: -10, fontSize: 11, fill: '#5b6676' }} />
          <YAxis type="number" dataKey="access" name="Access" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <ZAxis type="number" dataKey="without" range={[40, 360]} name="Without access" />
          {nationalAccess !== null && (
            <ReferenceLine y={nationalAccess} stroke="#0b1f3a" strokeDasharray="4 3" label={{ value: `National ${fmtPct(nationalAccess, 1)}`, position: 'insideTopRight', fontSize: 11, fill: '#0b1f3a' }} />
          )}
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Point;
              return (
                <TooltipBox title={p.stateName} rows={[
                  { label: 'Population', value: fmtMillions(p.population) },
                  { label: 'Electricity access', value: fmtPct(p.access, 0) },
                  { label: 'Without access', value: fmtMillions(p.without, 2) },
                ]} />
              );
            }}
          />
          <Scatter data={points} fill="#2563a8" fillOpacity={0.7} stroke="#ffffff" strokeWidth={1.5} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PopulationAccessTable({ rows }: { rows: IndicatorRow[] }) {
  const sorted = [...rows].sort((a, b) => {
    const wa = a.populationMillions !== null && a.electricityAccessPct !== null ? a.populationMillions * (1 - a.electricityAccessPct / 100) : -1;
    const wb = b.populationMillions !== null && b.electricityAccessPct !== null ? b.populationMillions * (1 - b.electricityAccessPct / 100) : -1;
    return wb - wa;
  });
  return (
    <table className="data-table">
      <thead><tr><th scope="col">State</th><th scope="col" className="r">Population</th><th scope="col" className="r">Access</th><th scope="col" className="r">Without access</th></tr></thead>
      <tbody>
        {sorted.map((r) => (
          <tr key={r.stateId}>
            <td>{r.stateName}</td>
            <td className="r">{fmtMillions(r.populationMillions)}</td>
            <td className="r">{fmtPct(r.electricityAccessPct, 0)}</td>
            <td className="r">{r.populationMillions !== null && r.electricityAccessPct !== null ? fmtMillions(r.populationMillions * (1 - r.electricityAccessPct / 100), 2) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
