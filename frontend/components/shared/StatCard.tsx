import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  note?: ReactNode;
}

/** A headline metric. Values are database-derived; notes explain the method or coverage. */
export function StatCard({ label, value, unit, note }: StatCardProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-surface px-4 py-3.5">
      <dt className="text-[0.8125rem] leading-5 text-muted">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <span className="text-[1.625rem] font-semibold leading-8 tracking-tight text-ink">{value}</span>
        {unit && <span className="text-[0.8125rem] text-muted">{unit}</span>}
      </dd>
      {note && <dd className="text-xs leading-4 text-subtle">{note}</dd>}
    </div>
  );
}
