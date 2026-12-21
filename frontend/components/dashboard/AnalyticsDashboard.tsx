'use client';

import { useMemo, useState } from 'react';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { InfrastructureChart, InfrastructureTable } from '@/components/charts/InfrastructureChart';
import { PopulationAccessChart, PopulationAccessTable } from '@/components/charts/PopulationAccessChart';
import { RegionalChart, RegionalTable } from '@/components/charts/RegionalChart';
import { StateBarChart, StateValueTable, type StateValue } from '@/components/charts/StateBarChart';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { StatePicker } from '@/components/shared/StatePicker';
import { ErrorBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { useApi } from '@/hooks/useApi';
import { buildQuery } from '@/lib/api';
import type { IndicatorRow, Overview, Region } from '@/types/api';

type SortMode = 'value-desc' | 'value-asc' | 'name';
type PctKey = 'electricityAccessPct' | 'gridSupplyReliabilityPct' | 'cleanCookingAccessPct';

function sortRows<T extends { stateName: string }>(rows: T[], value: (r: T) => number | null, mode: SortMode): T[] {
  return [...rows].sort((a, b) => {
    if (mode === 'name') return a.stateName.localeCompare(b.stateName);
    const va = value(a);
    const vb = value(b);
    if (va === null) return 1;
    if (vb === null) return -1;
    return mode === 'value-desc' ? vb - va : va - vb;
  });
}

export function AnalyticsDashboard() {
  const { year } = usePlatformData();
  const [regionId, setRegionId] = useState('');
  const [stateIds, setStateIds] = useState<number[]>([]);
  const [sortMode, setSortMode] = useState<SortMode>('value-desc');

  const regions = useApi<Region[]>('/regions');
  const indicators = useApi<IndicatorRow[], { national: Record<PctKey, number | null> }>(
    year ? `/indicators${buildQuery({ year, regionId, stateIds, sort: 'stateName', order: 'asc' })}` : null,
  );
  const overview = useApi<Overview>(year ? `/dashboard/overview?year=${year}` : null);

  const stateOptions = useMemo(() => {
    const all = (regions.data ?? []).flatMap((r) => (regionId && String(r.id) !== regionId ? [] : r.states));
    return all.sort((a, b) => a.name.localeCompare(b.name));
  }, [regions.data, regionId]);

  const rows = indicators.data ?? [];
  const national = indicators.meta?.national;
  const err = indicators.error?.message;
  const loading = indicators.loading && !indicators.data;
  const series = (key: PctKey): StateValue[] =>
    sortRows(rows, (r) => r[key], sortMode).map((r) => ({ stateId: r.stateId, stateName: r.stateName, regionCode: r.regionCode, value: r[key] }));
  const infraRows = sortRows(rows, (r) => (r.miniGridSites ?? 0) + (r.solarPublicFacilityProjects ?? 0), sortMode);
  const regionRows = overview.data?.regions ?? [];
  const selectedRegion = regions.data?.find((r) => String(r.id) === regionId);
  const scope = stateIds.length ? `${stateIds.length} selected state${stateIds.length > 1 ? 's' : ''}` : selectedRegion ? selectedRegion.name : 'all states';

  const stateChart = (key: PctKey, title: string, description: string, label: string) => (
    <ChartFrame
      title={title}
      description={`${description} Showing ${scope}.`}
      footnote={`Unit: percent. Dashed line: population-weighted national figure for ${year ?? '—'}.`}
      loading={loading}
      error={err}
      onRetry={indicators.reload}
      empty={rows.length === 0}
      chart={<StateBarChart data={series(key)} metricLabel={label} reference={{ value: national?.[key] ?? null, label: 'National' }} />}
      table={<StateValueTable data={series(key)} metricLabel={label} />}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Reporting year ${year ?? '…'}`}
        title="Analytics"
        description="Compare electricity access, reliability, clean cooking and infrastructure across states and geopolitical zones. Filters apply to every state-level chart."
      />

      <Panel bodyClassName="p-4">
        <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)_220px]">
          <div>
            <label htmlFor="analytics-region" className="field-label">Geopolitical zone</label>
            <select id="analytics-region" className="field" value={regionId} onChange={(e) => { setRegionId(e.target.value); setStateIds([]); }}>
              <option value="">All zones</option>
              {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <StatePicker id="analytics-states" options={stateOptions} selected={stateIds} onChange={setStateIds} />
          <div>
            <label htmlFor="analytics-sort" className="field-label">Sort states by</label>
            <select id="analytics-sort" className="field" value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)}>
              <option value="value-desc">Value, highest first</option>
              <option value="value-asc">Value, lowest first</option>
              <option value="name">State name (A–Z)</option>
            </select>
          </div>
        </div>
      </Panel>

      {overview.error && <ErrorBlock message={overview.error.message} onRetry={overview.reload} />}

      <div className="grid gap-6 xl:grid-cols-2">
        {stateChart('electricityAccessPct', 'Electricity access by state', 'Share of population with electricity access.', 'Electricity access')}
        <div className="space-y-6">
          <ChartFrame
            title="Regional comparison"
            description="Population-weighted indicators for the six geopolitical zones (all zones shown for context)."
            footnote="Σ(population × indicator) ÷ Σ(population) over reporting states in each zone."
            loading={overview.loading && !overview.data}
            empty={regionRows.length === 0}
            chart={<RegionalChart data={regionRows} />}
            table={<RegionalTable data={regionRows} />}
          />
          <ChartFrame
            title="Population and electricity access"
            description={`Each point is a state; larger points have more people without access. Showing ${scope}.`}
            footnote="x: population (millions) · y: electricity access (%) · point area: population without access."
            loading={loading}
            error={err}
            empty={rows.length === 0}
            chart={<PopulationAccessChart rows={rows} nationalAccess={national?.electricityAccessPct ?? null} />}
            table={<PopulationAccessTable rows={rows} />}
          />
        </div>
        {stateChart('gridSupplyReliabilityPct', 'Grid supply reliability by state', 'Illustrative reliability of grid supply.', 'Grid reliability')}
        {stateChart('cleanCookingAccessPct', 'Clean cooking access by state', 'Share of population with clean cooking access.', 'Clean cooking')}
      </div>

      <ChartFrame
        title="Infrastructure indicators"
        description={`Recorded mini-grid sites and solar public facility projects. Showing ${scope}, sorted by combined count.`}
        footnote="Unit: count of records. Both series share one axis."
        loading={loading}
        error={err}
        onRetry={indicators.reload}
        empty={rows.length === 0}
        chart={<InfrastructureChart rows={infraRows} />}
        table={<InfrastructureTable rows={infraRows} />}
      />
    </div>
  );
}
