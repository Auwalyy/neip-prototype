'use client';

import { useState } from 'react';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { DemoDataNote } from '@/components/layout/DemoDataBanner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { useApi } from '@/hooks/useApi';
import { fmtMillions, fmtNumber } from '@/lib/format';
import type { Insights, Region } from '@/types/api';
import { ActionMap, ActionMapTable } from './ActionMap';
import { FindingCard } from './FindingCard';
import { PipelineTable } from './PipelineTable';
import { PriorityTable } from './PriorityTable';

export function InsightsDashboard() {
  const { year } = usePlatformData();
  const [regionId, setRegionId] = useState('');
  const regions = useApi<Region[]>('/regions');
  const path = year ? `/insights?year=${year}${regionId ? `&regionId=${regionId}` : ''}` : null;
  const { data, error, loading, reload } = useApi<Insights>(path);
  const regionName = regions.data?.find((r) => String(r.id) === regionId)?.name;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Reporting year ${year ?? '…'} · rule-based analysis of demonstration data`}
        title={regionName ? `${regionName}: insights & priorities` : 'Insights & priorities'}
        description="Where to act first and what to do there. Every finding and recommendation is generated from the indicator and project data using documented rules, and each shows the numbers that triggered it."
        actions={
          <div className="w-full sm:w-56">
            <label htmlFor="insights-region" className="field-label">Geopolitical zone</label>
            <select id="insights-region" className="field" value={regionId} onChange={(e) => setRegionId(e.target.value)}>
              <option value="">All zones (national)</option>
              {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        }
      />

      {error && <ErrorBlock message={error.message} onRetry={reload} />}
      {!data && loading && <LoadingBlock rows={5} />}

      {data && (
        <div className={loading ? 'space-y-6 opacity-60 transition-opacity' : 'space-y-6'}>
          {data.provenance.containsDemoData && <DemoDataNote />}

          <section aria-labelledby="findings-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="findings-heading" className="text-lg font-semibold text-ink">Key findings</h2>
              <p className="text-xs text-muted">
                {data.scope} · {fmtMillions(data.benchmarks.unservedMillions, 1)} people without electricity nationally · sorted by urgency
              </p>
            </div>
            {data.findings.length === 0
              ? <EmptyBlock title="No findings for this selection" />
              : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {data.findings.map((f) => <FindingCard key={f.id} finding={f} />)}
                </div>
              )}
          </section>

          <Panel
            id="priorities"
            title="Where to act first"
            description={`States ranked by a priority score that combines the scale of need, access, reliability, clean cooking and infrastructure gaps. Ranks are national${regionName ? `; showing ${regionName} only` : ''}. Select “Why?” for the breakdown and recommended actions.`}
            bodyClassName="p-0"
          >
            <PriorityTable states={data.states} limit={regionName ? undefined : 10} />
          </Panel>

          <div id="action-map" className="scroll-mt-32">
            <ChartFrame
              title="Action map: what kind of intervention fits each state"
              description="Each state is placed by electricity access and grid reliability. The dashed lines are the national population-weighted averages, and they divide the chart into four intervention types."
              footnote={`Benchmarks: access ${fmtNumber(data.benchmarks.electricityAccessPct, 1)}%, reliability ${fmtNumber(data.benchmarks.gridSupplyReliabilityPct, 1)}%. ${data.method.segments}`}
              chart={<ActionMap data={data} />}
              table={<ActionMapTable data={data} />}
            />
          </div>

          <Panel
            id="pipeline"
            title="Need versus project pipeline"
            description={`Very-high and high priority states, with installed decentralised infrastructure per million people without access (national ${fmtNumber(data.benchmarks.infraPerMillionUnserved, 1)}) and recorded projects by status. Red values are under half the national rate.`}
            bodyClassName="p-0"
            className="scroll-mt-32"
          >
            <PipelineTable states={data.states} benchmark={data.benchmarks.infraPerMillionUnserved} />
          </Panel>

          <Panel title="How these insights are produced">
            <dl className="grid gap-4 text-[0.8125rem] leading-relaxed md:grid-cols-2">
              <div><dt className="font-semibold text-ink">Priority score</dt><dd className="mt-1 text-muted">{data.method.priorityScore}</dd></div>
              <div>
                <dt className="font-semibold text-ink">Weights</dt>
                <dd className="mt-1 text-muted">
                  People without access {data.method.weights.scale * 100}% · access gap {data.method.weights.access * 100}% · reliability gap {data.method.weights.reliability * 100}% ·
                  clean-cooking gap {data.method.weights.cooking * 100}% · infrastructure gap {data.method.weights.infrastructure * 100}%. {data.method.tiers}
                </dd>
              </div>
              <div><dt className="font-semibold text-ink">Action segments</dt><dd className="mt-1 text-muted">{data.method.segments}</dd></div>
              <div><dt className="font-semibold text-ink">Limits</dt><dd className="mt-1 text-muted">{data.method.caveat}</dd></div>
            </dl>
          </Panel>
        </div>
      )}
    </div>
  );
}
