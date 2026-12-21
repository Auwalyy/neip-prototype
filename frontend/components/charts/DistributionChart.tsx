'use client';

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SEQUENTIAL } from '@/lib/metrics';
import type { Overview } from '@/types/api';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from './ChartTooltip';

type Bands = Overview['accessDistribution']['bands'];

/** Number of states in each electricity-access band (same classes as the map). */
export function DistributionChart({ bands }: { bands: Bands }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bands} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} barCategoryGap="12%">
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: '#cbd2dc' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(37,99,168,0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const b = payload[0].payload as Bands[number];
              return (
                <TooltipBox
                  title={`Access ${b.label}`}
                  rows={[{ label: 'States', value: String(b.states) }, ...(b.stateNames.length ? [{ label: 'Includes', value: b.stateNames.slice(0, 6).join(', ') + (b.stateNames.length > 6 ? '…' : '') }] : [])]}
                />
              );
            }}
          />
          <Bar dataKey="states" name="States" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {bands.map((b, i) => (
              <Cell key={b.label} fill={SEQUENTIAL[i] ?? SEQUENTIAL[SEQUENTIAL.length - 1]} stroke="#13704b" strokeOpacity={0.25} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DistributionTable({ bands, missing }: { bands: Bands; missing: number }) {
  return (
    <table className="data-table">
      <thead><tr><th scope="col">Access band</th><th scope="col" className="r">States</th><th scope="col">States in band</th></tr></thead>
      <tbody>
        {bands.map((b) => (
          <tr key={b.label}><td>{b.label}</td><td className="r">{b.states}</td><td>{b.stateNames.join(', ') || '—'}</td></tr>
        ))}
        {missing > 0 && <tr><td>No data</td><td className="r">{missing}</td><td /></tr>}
      </tbody>
    </table>
  );
}
