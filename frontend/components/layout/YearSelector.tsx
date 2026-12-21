'use client';

import { usePlatformData } from '@/context/DataContext';

export function YearSelector({ id = 'reporting-year' }: { id?: string }) {
  const { meta, year, setYear } = usePlatformData();
  const years = meta?.reportingYears ?? [];
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="whitespace-nowrap text-xs font-medium text-navy-100">
        Reporting year
      </label>
      <select
        id={id}
        className="h-8 rounded-[5px] border border-navy-700 bg-navy-800 px-2 text-sm text-white focus:outline-2 focus:outline-white"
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
