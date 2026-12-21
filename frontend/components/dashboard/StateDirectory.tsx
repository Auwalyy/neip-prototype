'use client';

import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { useApi } from '@/hooks/useApi';
import { useDebounced } from '@/hooks/useDebounced';
import { buildQuery } from '@/lib/api';
import { fmtMillions, fmtNumber, fmtPct } from '@/lib/format';
import { colorFor } from '@/lib/metrics';
import type { Region, StateListItem } from '@/types/api';
import { StateComparison } from './StateComparison';

const MAX_COMPARE = 6;
const SORTS = [
  { value: 'stateName', label: 'State name' },
  { value: 'electricityAccessPct', label: 'Electricity access' },
  { value: 'gridSupplyReliabilityPct', label: 'Grid reliability' },
  { value: 'cleanCookingAccessPct', label: 'Clean cooking' },
  { value: 'populationMillions', label: 'Population' },
  { value: 'miniGridSites', label: 'Mini-grid sites' },
  { value: 'solarPublicFacilityProjects', label: 'Solar projects' },
];

function PctCell({ value }: { value: number | null | undefined }) {
  return (
    <td className="r">
      <span className="inline-flex items-center justify-end gap-1.5">
        {value !== null && value !== undefined && <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-black/10" style={{ background: colorFor(value) }} aria-hidden />}
        {fmtPct(value, 0)}
      </span>
    </td>
  );
}

export function StateDirectory() {
  const { year } = usePlatformData();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [search, setSearch] = useState(params.get('q') ?? '');
  const regionId = params.get('region') ?? '';
  const sort = params.get('sort') ?? 'electricityAccessPct';
  const order = (params.get('order') as 'asc' | 'desc') ?? (sort === 'stateName' ? 'asc' : 'desc');
  // Comparison selection is local state (instant feedback) mirrored into the URL for sharing.
  const [compare, setCompare] = useState<number[]>(() => (params.get('compare') ?? '').split(',').filter(Boolean).map(Number).filter(Number.isInteger));
  const debouncedSearch = useDebounced(search, 250);

  // Filters and the comparison selection live in the URL, so views can be shared.
  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const regions = useApi<Region[]>('/regions');
  const path = year ? `/states${buildQuery({ year, search: debouncedSearch, regionId, sort, order })}` : null;
  const { data, error, loading, reload } = useApi<StateListItem[]>(path);

  const updateCompare = (next: number[]) => {
    setCompare(next);
    setParam({ compare: next.length ? next.join(',') : null });
  };
  const toggleCompare = (id: number) =>
    updateCompare(compare.includes(id) ? compare.filter((c) => c !== id) : compare.length < MAX_COMPARE ? [...compare, id] : compare);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Reporting year ${year ?? '…'}`}
        title="State Intelligence"
        description="Search and filter the 36 states and the FCT, sort by any indicator, and select states to compare side by side."
      />

      <section aria-labelledby="compare-heading" className="space-y-3">
        <h2 id="compare-heading" className="text-base font-semibold text-ink">Compare states</h2>
        <StateComparison stateIds={compare} year={year} onRemove={toggleCompare} onClear={() => updateCompare([])} />
      </section>

      <Panel
        title="State directory"
        description={data ? `${data.length} of 37 states shown${compare.length ? ` · ${compare.length} selected for comparison` : ''}` : 'Loading states…'}
        bodyClassName="p-0"
      >
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px_auto]">
          <div>
            <label htmlFor="state-search" className="field-label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-subtle" aria-hidden />
              <input id="state-search" type="search" className="field pl-8" placeholder="State name" value={search}
                onChange={(e) => { setSearch(e.target.value); setParam({ q: e.target.value || null }); }} />
            </div>
          </div>
          <div>
            <label htmlFor="state-region" className="field-label">Geopolitical zone</label>
            <select id="state-region" className="field" value={regionId} onChange={(e) => setParam({ region: e.target.value || null })}>
              <option value="">All zones</option>
              {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="state-sort" className="field-label">Sort by</label>
            <select id="state-sort" className="field" value={sort} onChange={(e) => setParam({ sort: e.target.value, order: e.target.value === 'stateName' ? 'asc' : 'desc' })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" className="btn btn-secondary w-full" onClick={() => setParam({ order: order === 'asc' ? 'desc' : 'asc' })} aria-label={`Sort order: ${order === 'asc' ? 'ascending' : 'descending'}. Click to reverse.`}>
              {order === 'asc' ? <ArrowUpNarrowWide className="h-4 w-4" aria-hidden /> : <ArrowDownWideNarrow className="h-4 w-4" aria-hidden />}
              {order === 'asc' ? 'Ascending' : 'Descending'}
            </button>
          </div>
        </div>

        {error && <ErrorBlock className="m-4" message={error.message} onRetry={reload} />}
        {!data && loading && <LoadingBlock rows={8} className="p-4" />}
        {data && data.length === 0 && (
          <EmptyBlock title="No states match these filters" action={<button type="button" className="btn btn-secondary" onClick={() => { setSearch(''); setParam({ q: null, region: null }); }}>Clear filters</button>}>
            Try a different spelling or another geopolitical zone.
          </EmptyBlock>
        )}
        {data && data.length > 0 && (
          <div className={`relative overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="w-10"><span className="sr-only">Compare</span></th>
                  <th scope="col">State</th>
                  <th scope="col">Zone</th>
                  <th scope="col" className="r">Electricity access</th>
                  <th scope="col" className="r">Grid reliability</th>
                  <th scope="col" className="r">Clean cooking</th>
                  <th scope="col" className="r">Population</th>
                  <th scope="col" className="r">Mini-grids</th>
                  <th scope="col" className="r">Solar projects</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s) => {
                  const checked = compare.includes(s.id);
                  const disabled = !checked && compare.length >= MAX_COMPARE;
                  return (
                    <tr key={s.id} className={checked ? 'bg-navy-50' : undefined}>
                      <td>
                        <input type="checkbox" className="h-4 w-4 accent-[#0b1f3a]" checked={checked} disabled={disabled} onChange={() => toggleCompare(s.id)}
                          aria-label={`Compare ${s.name}`} title={disabled ? `Up to ${MAX_COMPARE} states can be compared` : undefined} />
                      </td>
                      <td><Link href={`/states/${s.id}`} className="font-medium text-navy-600 hover:underline">{s.name}</Link></td>
                      <td className="text-muted">{s.region.name}</td>
                      <PctCell value={s.indicators?.electricityAccessPct} />
                      <PctCell value={s.indicators?.gridSupplyReliabilityPct} />
                      <PctCell value={s.indicators?.cleanCookingAccessPct} />
                      <td className="r">{fmtMillions(s.indicators?.populationMillions)}</td>
                      <td className="r">{fmtNumber(s.indicators?.miniGridSites)}</td>
                      <td className="r">{fmtNumber(s.indicators?.solarPublicFacilityProjects)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
