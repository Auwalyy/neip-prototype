'use client';

import { usePlatformData } from '@/context/DataContext';

export function YearSelector({ id = 'reporting-year' }: { id?: string }) {
  const { meta, year, setYear } = usePlatformData();
  const years = meta?.reportingYears ?? [];
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="whitespace-nowrap text-xs font-medium text-navy-100/80">
        Reporting year
      </label>
      <select
        id={id}
        className="h-9 cursor-pointer rounded-[6px] border border-white/15 bg-white/5 px-2.5 text-sm font-medium text-white transition-colors hover:border-white/30 focus:outline-2 focus:outline-offset-2 focus:outline-white disabled:cursor-not-allowed disabled:opacity-60 [&>option]:bg-navy-900"
        value={year ?? ''}
        disabled={years.length === 0}
        onChange={(e) => setYear(Number(e.target.value))}
      >
        {years.length === 0 && <option value="">No data</option>}
        {years.map((y) => (
          <option key={y} value={y}>{y}</option>
        ))}
      </select>
    </div>
  );
}
