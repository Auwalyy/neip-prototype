'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChartFrame } from '@/components/charts/ChartFrame';
import { DistributionChart, DistributionTable } from '@/components/charts/DistributionChart';
import { RegionalChart, RegionalTable } from '@/components/charts/RegionalChart';
import { KeyInsightsPanel } from '@/components/insights/KeyInsightsPanel';
import { MapExplorer } from '@/components/maps/MapExplorer';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { useApi } from '@/hooks/useApi';
import { fmtKw, fmtNumber, plural } from '@/lib/format';
import type { Overview, Region } from '@/types/api';
import { KpiGrid } from './KpiGrid';
import { ProjectTable, StatusLabel } from './ProjectTable';
import { ProvenancePanel } from './ProvenancePanel';
import { RankingList } from './RankingList';

export function OverviewDashboard() {
  const { year, meta, metaError, metaLoading } = usePlatformData();
  const [regionId, setRegionId] = useState<string>('');
  const regions = useApi<Region[]>('/regions');
  const path = year ? `/dashboard/overview?year=${year}${regionId ? `&regionId=${regionId}` : ''}` : null;
  const { data, error, loading, reload } = useApi<Overview>(path);
  const regionName = regions.data?.find((r) => String(r.id) === regionId)?.name;

  if (metaError) return <ErrorBlock message={metaError.message} onRetry={() => window.location.reload()} />;
  if (!metaLoading && meta && meta.reportingYears.length === 0) {
    return (
      <EmptyBlock title="No indicator data has been imported yet">
        An administrator can upload and import a state indicator dataset from the admin area.
      </EmptyBlock>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Reporting year ${year ?? '…'} · synthetic demonstration data`}
        title={regionName ? `${regionName} energy overview` : 'National energy overview'}
        description="Electricity access, grid reliability, clean cooking and energy infrastructure across Nigeria's 36 states and the FCT. National and zonal percentages are population-weighted."
        actions={
          <div className="w-full sm:w-56">
            <label htmlFor="overview-region" className="field-label">Geopolitical zone</label>
            <select id="overview-region" className="field" value={regionId} onChange={(e) => setRegionId(e.target.value)}>
              <option value="">All zones (national)</option>
              {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        }
      />

      {error && <ErrorBlock message={error.message} onRetry={reload} />}
      {!data && loading && <LoadingBlock rows={4} />}

      {data && (
        <>
          <section aria-label="Headline indicators" className={loading ? 'opacity-60 transition-opacity' : ''}>
            <KpiGrid kpis={data.kpis} scopeLabel={regionName} />
            {data.missingStates.length > 0 && (
              <p className="mt-2 text-xs text-muted">
                No {data.year} record for: {data.missingStates.map((s) => s.name).join(', ')}. These states are excluded from the figures above, not counted as zero.
              </p>
            )}
          </section>

          <KeyInsightsPanel year={year} regionId={regionId} />

          <MapExplorer year={year} />

          <div className="grid gap-6 xl:grid-cols-2">
            <ChartFrame
              title="Electricity access distribution"
              description="Number of states in each access band."
              footnote="Bands match the map classification. Unit: states."
              chart={<DistributionChart bands={data.accessDistribution.bands} />}
              table={<DistributionTable bands={data.accessDistribution.bands} missing={data.accessDistribution.missing} />}
            />
            <ChartFrame
              title="Regional comparison"
              description="Population-weighted indicators by geopolitical zone."
              footnote="Σ(population × indicator) ÷ Σ(population) over reporting states in each zone."
              empty={data.regions.every((r) => r.statesCovered === 0)}
              chart={<RegionalChart data={data.regions} />}
              table={<RegionalTable data={data.regions} />}
            />
          </div>

          <Panel title="State performance" description="Highest and lowest states for each indicator." actions={<Link href="/analytics" className="text-[0.8125rem] font-medium text-navy-600 hover:underline">Full analytics</Link>}>
            <div className="grid gap-6 md:grid-cols-3 md:divide-x md:divide-line">
              <div><h3 className="mb-3 text-sm font-semibold text-ink">Electricity access</h3><RankingList ranking={data.electricityAccessRanking} /></div>
              <div className="md:pl-6"><h3 className="mb-3 text-sm font-semibold text-ink">Grid supply reliability</h3><RankingList ranking={data.gridReliabilityRanking} /></div>
              <div className="md:pl-6"><h3 className="mb-3 text-sm font-semibold text-ink">Clean cooking access</h3><RankingList ranking={data.cleanCookingRanking} /></div>
            </div>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel
              title="Recent energy project records"
              description="Latest commissioning years first."
              actions={<Link href="/projects" className="text-[0.8125rem] font-medium text-navy-600 hover:underline">Explore all projects</Link>}
              bodyClassName="p-0 sm:p-4"
            >
              {data.recentProjects.length ? <ProjectTable projects={data.recentProjects} /> : <EmptyBlock title="No project records" />}
            </Panel>
            <Panel title="Energy infrastructure summary" description={regionName ?? 'All zones'}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-line pb-4">
                <div><dt className="text-xs text-muted">Mini-grid sites</dt><dd className="num text-xl font-semibold">{fmtNumber(data.kpis.miniGridSites.value)}</dd></div>
                <div><dt className="text-xs text-muted">Solar public facility projects</dt><dd className="num text-xl font-semibold">{fmtNumber(data.kpis.solarPublicFacilityProjects.value)}</dd></div>
                <div><dt className="text-xs text-muted">Project records</dt><dd className="num text-xl font-semibold">{fmtNumber(data.projects.total)}</dd></div>
                <div><dt className="text-xs text-muted">Recorded capacity</dt><dd className="num text-xl font-semibold">{fmtKw(data.projects.totalCapacityKw)}</dd></div>
              </dl>
              <h3 className="mb-2 mt-4 text-xs font-semibold text-muted">Projects by type</h3>
              <ul className="space-y-1.5 text-[0.8125rem]">
                {data.projects.byType.map((t) => (
                  <li key={t.projectType} className="flex justify-between gap-2"><span>{t.projectType}</span><span className="num text-muted">{plural(t.count, 'record')} · {fmtKw(t.capacityKw)}</span></li>
                ))}
              </ul>
              <h3 className="mb-2 mt-4 text-xs font-semibold text-muted">Projects by status</h3>
              <ul className="space-y-1.5 text-[0.8125rem]">
                {data.projects.byStatus.map((s) => (
                  <li key={s.status} className="flex justify-between gap-2"><StatusLabel status={s.status} /><span className="num text-muted">{s.count}</span></li>
                ))}
              </ul>
            </Panel>
          </div>

          <ProvenancePanel provenance={data.provenance} year={data.year} />
        </>
      )}
    </div>
  );
}
