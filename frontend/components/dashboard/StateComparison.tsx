'use client';

import { X } from 'lucide-react';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { ComparisonChart } from '@/components/charts/ComparisonChart';
import { useApi } from '@/hooks/useApi';
import { fmtKw, fmtMillions, fmtNumber, fmtPct, fmtTariff } from '@/lib/format';
import type { Comparison, IndicatorRow } from '@/types/api';

type Fmt = (v: number | null) => string;
const ROWS: { key: keyof IndicatorRow; label: string; fmt: Fmt; national?: keyof Comparison['national']; higherIsBetter?: boolean }[] = [
  { key: 'electricityAccessPct', label: 'Electricity access', fmt: (v) => fmtPct(v, 0), national: 'electricityAccessPct', higherIsBetter: true },
  { key: 'gridSupplyReliabilityPct', label: 'Grid supply reliability', fmt: (v) => fmtPct(v, 0), national: 'gridSupplyReliabilityPct', higherIsBetter: true },
  { key: 'cleanCookingAccessPct', label: 'Clean cooking access', fmt: (v) => fmtPct(v, 0), national: 'cleanCookingAccessPct', higherIsBetter: true },
  { key: 'populationMillions', label: 'Population', fmt: (v) => fmtMillions(v) },
  { key: 'miniGridSites', label: 'Mini-grid sites', fmt: (v) => fmtNumber(v), higherIsBetter: true },
  { key: 'solarPublicFacilityProjects', label: 'Solar public facility projects', fmt: (v) => fmtNumber(v), higherIsBetter: true },
  { key: 'averageTariffNgnKwh', label: 'Average tariff (illustrative)', fmt: (v) => fmtTariff(v), national: 'averageTariffNgnKwh' },
];

/** Side-by-side indicator comparison for 2–6 selected states. */
export function StateComparison({ stateIds, year, onRemove, onClear }: { stateIds: number[]; year: number | null; onRemove: (id: number) => void; onClear: () => void }) {
  const path = stateIds.length >= 2 && year ? `/indicators/comparison?stateIds=${stateIds.join(',')}&year=${year}` : null;
  const { data, error, loading, reload } = useApi<Comparison>(path);

  if (stateIds.length < 2) {
    return (
      <p className="rounded-[5px] border border-dashed border-line-strong bg-surface px-4 py-3 text-[0.8125rem] text-muted">
        Tick two to six states in the directory to compare their indicators side by side.
        {stateIds.length === 1 && ' One state selected — choose at least one more.'}
      </p>
    );
  }

  const best = (key: keyof IndicatorRow) => {
    const vals = (data?.states ?? []).map((s) => s.indicators?.[key]).filter((v): v is number => typeof v === 'number');
    return vals.length ? Math.max(...vals) : null;
  };

  const table = data && (
    <div className="relative overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Indicator ({data.year})</th>
            {data.states.map((s) => <th key={s.stateId} scope="col" className="r">{s.stateName}</th>)}
            <th scope="col" className="r">National</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const top = row.higherIsBetter ? best(row.key) : null;
            return (
              <tr key={row.key}>
                <th scope="row" className="!bg-transparent !font-normal !text-ink">{row.label}</th>
                {data.states.map((s) => {
                  const v = (s.indicators?.[row.key] as number | null | undefined) ?? null;
                  return <td key={s.stateId} className={`r ${top !== null && v === top ? 'font-semibold text-energy-700' : ''}`}>{row.fmt(v)}</td>;
                })}
                <td className="r text-muted">{row.national ? row.fmt(data.national[row.national]) : '—'}</td>
              </tr>
            );
          })}
          <tr>
            <th scope="row" className="!bg-transparent !font-normal !text-ink">Project records (capacity)</th>
            {data.states.map((s) => <td key={s.stateId} className="r">{s.projectCount} ({fmtKw(s.projectCapacityKw)})</td>)}
            <td className="r text-muted">—</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Highest value among the selected states is shown in green. National figures are population-weighted.</p>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.8125rem] font-medium text-ink">Comparing:</span>
        {(data?.states ?? stateIds.map((id) => ({ stateId: id, stateName: `#${id}` }))).map((s) => (
          <button key={s.stateId} type="button" onClick={() => onRemove(s.stateId)} className="inline-flex items-center gap-1 rounded-[3px] border border-navy-100 bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-800 hover:bg-navy-100" aria-label={`Remove ${s.stateName} from comparison`}>
            {s.stateName} <X className="h-3 w-3" aria-hidden />
          </button>
        ))}
        <button type="button" onClick={onClear} className="btn btn-ghost h-7 px-2 text-xs">Clear</button>
      </div>
      <ChartFrame
        title="State comparison"
        description="Percentage indicators for the selected states against the national figure."
        footnote="Unit: percent. Missing values are shown as gaps, not zero."
        loading={loading && !data}
        error={error?.message}
        onRetry={reload}
        chart={data ? <><ComparisonChart comparison={data} /><div className="mt-4">{table}</div></> : null}
        table={table}
      />
    </div>
  );
}
