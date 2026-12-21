import type { ReactNode } from 'react';

/** Shared tooltip body for Recharts custom tooltips. */
export function TooltipBox({ title, rows }: { title: ReactNode; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-[5px] border border-line-strong bg-surface px-3 py-2 text-xs shadow-[0_2px_8px_rgba(11,31,58,0.12)]">
      <p className="mb-1 font-semibold text-ink">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-1.5 text-muted">
          {r.color && <span className="inline-block h-2 w-2 rounded-[2px]" style={{ background: r.color }} aria-hidden />}
          {r.label}: <span className="num font-semibold text-ink">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export const AXIS_TICK = { fontSize: 11, fill: '#5b6676' };
export const GRID_STROKE = '#e7e9ee';
