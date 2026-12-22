'use client';

import { CartesianGrid, Label, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { AXIS_TICK, GRID_STROKE, TooltipBox } from '@/components/charts/ChartTooltip';
import { fmtMillions, fmtPct } from '@/lib/format';
import { SEGMENT_STYLE } from '@/lib/insights';
import type { InsightSegment, Insights, StateInsight } from '@/types/api';

const ORDER: InsightSegment[] = ['OFF_GRID_FIRST', 'EXTEND_GRID', 'IMPROVE_RELIABILITY', 'SUSTAIN'];

interface Point { x: number; y: number; z: number; s: StateInsight }

function MapTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const { s } = payload[0].payload;
  return (
    <TooltipBox
      title={`${s.stateName} · ${SEGMENT_STYLE[s.segment].label}`}
      rows={[
        { label: 'Electricity access', value: fmtPct(s.electricityAccessPct) },
        { label: 'Grid reliability', value: fmtPct(s.gridSupplyReliabilityPct) },
        { label: 'Without access', value: fmtMillions(s.unservedMillions, 2) },
        { label: 'Priority rank', value: s.rank ? `#${s.rank}` : '—' },
      ]}
    />
  );
}

/** Access vs reliability, split at the national benchmarks into four action quadrants. Bubble size = people without access. */
export function ActionMap({ data, onSelect }: { data: Insights; onSelect?: (stateId: number) => void }) {
  const bx = data.benchmarks.electricityAccessPct ?? 50;
  const by = data.benchmarks.gridSupplyReliabilityPct ?? 50;
  const series = ORDER.map((seg) => ({
    seg,
    points: data.states
      .filter((s) => s.segment === seg && s.electricityAccessPct !== null && s.gridSupplyReliabilityPct !== null)
      .map((s) => ({ x: s.electricityAccessPct!, y: s.gridSupplyReliabilityPct!, z: s.unservedMillions ?? 0, s })),
  }));
  const quadrant = 'text-[0.6875rem] font-semibold uppercase tracking-wide';

  return (
    <div>
      <div className="relative h-[420px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 20, bottom: 28, left: 8 }}>
            <ReferenceArea x1={0} x2={bx} y1={0} y2={by} fill="#d08a1e" fillOpacity={0.05} />
            <ReferenceArea x1={bx} x2={100} y1={0} y2={by} fill="#1f8a5b" fillOpacity={0.05} />
            <CartesianGrid stroke={GRID_STROKE} />
            <XAxis type="number" dataKey="x" domain={[0, 100]} tick={AXIS_TICK} tickFormatter={(v) => `${v}%`}>
              <Label value="Electricity access (% of population)" position="bottom" offset={10} style={{ fontSize: 12, fill: '#3b4554' }} />
            </XAxis>
            <YAxis type="number" dataKey="y" domain={[0, 100]} tick={AXIS_TICK} tickFormatter={(v) => `${v}%`} width={44}>
              <Label value="Grid reliability" angle={-90} position="insideLeft" offset={4} style={{ fontSize: 12, fill: '#3b4554', textAnchor: 'middle' }} />
            </YAxis>
            <ZAxis type="number" dataKey="z" range={[40, 900]} />
            <ReferenceLine x={bx} stroke="#5b6676" strokeDasharray="4 3" label={{ value: `National access ${bx.toFixed(1)}%`, position: 'top', fontSize: 11, fill: '#5b6676' }} />
            <ReferenceLine y={by} stroke="#5b6676" strokeDasharray="4 3" label={{ value: `National reliability ${by.toFixed(1)}%`, position: 'insideTopRight', fontSize: 11, fill: '#5b6676' }} />
            <Tooltip content={<MapTooltip />} cursor={{ strokeDasharray: '3 3' }} />
            {series.map(({ seg, points }) => (
              <Scatter
                key={seg}
                name={SEGMENT_STYLE[seg].label}
                data={points}
                fill={SEGMENT_STYLE[seg].color}
                fillOpacity={0.8}
                stroke="#ffffff"
                strokeWidth={2}
                onClick={(p: { payload?: Point }) => p?.payload && onSelect?.(p.payload.s.stateId)}
                className={onSelect ? 'cursor-pointer' : undefined}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
        {/* Quadrant names, so the segment never depends on colour alone */}
        <span className={`${quadrant} pointer-events-none absolute left-[60px] bottom-[64px] text-amber-800`}>Off-grid first</span>
        <span className={`${quadrant} pointer-events-none absolute left-[60px] top-[24px] text-navy-800`}>Extend grid</span>
        <span className={`${quadrant} pointer-events-none absolute right-[26px] bottom-[64px] text-energy-700`}>Fix reliability</span>
        <span className={`${quadrant} pointer-events-none absolute right-[26px] top-[40px] text-muted`}>Sustain</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted" aria-label="Legend">
        {data.segments.filter((g) => g.segment !== 'INSUFFICIENT_DATA').map((g) => (
          <li key={g.segment} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-white shadow-[0_0_0_1px_#c9ced6]" style={{ background: SEGMENT_STYLE[g.segment].color }} aria-hidden />
            <span className="font-medium text-ink">{g.label}</span> · {g.stateCount} states · {fmtMillions(g.unservedMillions, 1)} without access
          </li>
        ))}
        <li className="text-muted">Bubble size = people without access</li>
      </ul>
    </div>
  );
}

export function ActionMapTable({ data }: { data: Insights }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr><th scope="col">Segment</th><th scope="col">What it means</th><th scope="col" className="r">States</th><th scope="col" className="r">Without access</th><th scope="col">States in segment</th></tr>
        </thead>
        <tbody>
          {data.segments.map((g) => (
            <tr key={g.segment}>
              <td className="whitespace-nowrap font-medium">{g.label}</td>
              <td className="min-w-[16rem] text-[0.8125rem] text-muted">{g.description}</td>
              <td className="r num">{g.stateCount}</td>
              <td className="r num">{fmtMillions(g.unservedMillions, 2)}</td>
              <td className="min-w-[14rem] text-[0.8125rem]">{g.states.join(', ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
