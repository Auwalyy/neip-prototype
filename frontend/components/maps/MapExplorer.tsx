'use client';

import { MousePointerClick } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Panel } from '@/components/shared/Panel';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import { ErrorBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { useBoundaries } from '@/hooks/useBoundaries';
import { MAP_METRICS, metricDef, type MapMetric } from '@/lib/metrics';
import type { MapIndicator } from '@/types/api';
import { MapLegend } from './MapLegend';
import { ChoroplethMapClient } from './NigeriaMap';
import { StateDetailPanel } from './StateDetailPanel';

export const metricOptions = MAP_METRICS.map((m) => ({ value: m.key, label: m.label }));

/** The interactive state map: metric switcher, choropleth, legend and state panel. */
export function MapExplorer({ year }: { year: number | null }) {
  const [metric, setMetric] = useState<MapMetric>('electricityAccessPct');
  const [selected, setSelected] = useState<number | null>(null);
  const boundaries = useBoundaries();
  const layer = useApi<MapIndicator[]>(year ? `/map/indicators?year=${year}` : null);

  const values = useMemo(() => new Map((layer.data ?? []).map((v) => [v.stateId, v])), [layer.data]);
  const missingCount = (layer.data ?? []).filter((v) => v[metric] === null).length;
  const states = useMemo(() => [...(layer.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [layer.data]);

  return (
    <Panel
      id="state-map"
      title="State electricity map"
      description={`${metricDef(metric).description} Click a state, or choose one from the list, to see its indicators.`}
      actions={<SegmentedControl label="Map indicator" options={metricOptions} value={metric} onChange={setMetric} />}
      bodyClassName="p-0"
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative min-w-0 border-line lg:border-r">
          {boundaries.error ? (
            <ErrorBlock className="m-4" message={`State boundaries could not be loaded. ${boundaries.error.message}`} onRetry={boundaries.retry} />
          ) : layer.error ? (
            <ErrorBlock className="m-4" message={layer.error.message} onRetry={layer.reload} />
          ) : (
            <div className="h-[380px] sm:h-[460px] lg:h-[540px]">
              {boundaries.data && layer.data ? (
                <ChoroplethMapClient boundaries={boundaries.data} values={values} metric={metric} selectedStateId={selected} onSelect={setSelected} height="100%" />
              ) : (
                <div role="status" className="flex h-full items-center justify-center bg-canvas text-sm text-muted">Loading map…</div>
              )}
            </div>
          )}
          <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-end sm:justify-between">
            <MapLegend metric={metric} missingCount={missingCount} />
            <div className="w-full sm:w-56">
              <label htmlFor="map-state-select" className="field-label">Select a state</label>
              <select id="map-state-select" className="field" value={selected ?? ''} onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : null)}>
                <option value="">— Choose a state —</option>
                {states.map((s) => (
                  <option key={s.stateId} value={s.stateId}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <aside aria-label="State details" className="min-h-[260px] border-t border-line lg:border-t-0">
          {selected ? (
            <StateDetailPanel stateId={selected} year={year} onClose={() => setSelected(null)} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-10 text-center">
              <MousePointerClick className="h-6 w-6 text-subtle" aria-hidden />
              <p className="text-sm font-medium text-ink">No state selected</p>
              <p className="text-[0.8125rem] text-muted">Select a state on the map to view electricity access, reliability, clean cooking, infrastructure and provenance.</p>
            </div>
          )}
        </aside>
      </div>
    </Panel>
  );
}
