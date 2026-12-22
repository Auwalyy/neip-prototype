'use client';

import type { FeatureCollection, Point } from 'geojson';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { DatasetProvenanceList } from '@/components/dashboard/ProvenancePanel';
import type { ProjectPointProps } from '@/components/maps/PointMap';
import { PointMapClient, StatusLegend } from '@/components/maps/PointMapClient';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { StateActionsPanel } from '@/components/insights/StateActionsPanel';
import { useApi } from '@/hooks/useApi';
import { useGeoJson } from '@/hooks/useGeoJson';
import { fmtKw, fmtMillions, fmtNumber, fmtPct, fmtTariff, plural } from '@/lib/format';
import type { Overview, Project, Rank, StateDetail, StateHistoryRow } from '@/types/api';
import { ProjectTable } from './ProjectTable';

function rankNote(rank: Rank | null, national: number | null, value: number | null) {
  const parts: string[] = [];
  if (rank) parts.push(`Rank ${rank.position} of ${rank.of}`);
  if (national !== null && value !== null) {
    const diff = value - national;
    parts.push(`${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)} pts vs national`);
  }
  return parts.join(' · ') || undefined;
}

export function StateProfile({ id }: { id: string }) {
  const { year } = usePlatformData();
  const valid = /^\d+$/.test(id);
  const detail = useApi<StateDetail>(valid && year ? `/states/${id}?year=${year}` : null);
  const history = useApi<StateHistoryRow[]>(valid ? `/states/${id}/indicators` : null);
  const national = useApi<Overview>(year ? `/dashboard/overview?year=${year}` : null);
  const projects = useApi<Project[]>(valid ? `/projects?stateId=${id}&pageSize=100&sort=commissioningYear&order=desc` : null);
  const points = useGeoJson<FeatureCollection<Point, ProjectPointProps>>(valid ? `/map/projects?withinStateId=${id}` : null);

  const back = <Link href="/states" className="inline-flex items-center gap-1 text-[0.8125rem] text-navy-600 hover:underline"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> State directory</Link>;

  if (!valid || detail.error?.status === 404) {
    return <div className="space-y-4">{back}<EmptyBlock title="State not found">There is no state with this identifier.</EmptyBlock></div>;
  }
  if (detail.error) return <div className="space-y-4">{back}<ErrorBlock message={detail.error.message} onRetry={detail.reload} /></div>;
  if (!detail.data) return <div className="space-y-4">{back}<LoadingBlock rows={6} /></div>;

  const s = detail.data;
  const ind = s.indicators;
  const k = national.data?.kpis;

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        eyebrow={`${s.region.name} · ${s.isoCode ?? ''} · reporting year ${s.year ?? '—'}`}
        title={s.name}
        description={`Area ${s.areaKm2 ? `${fmtNumber(s.areaKm2)} km²` : 'unavailable'} (computed from the PostGIS boundary). Workbook identifier ${s.stateCode} (synthetic).`}
        actions={ind ? <ProvenanceBadge provenanceClass={ind.provenanceClass} /> : undefined}
      />

      {ind ? (
        <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[5px] border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Electricity access" value={fmtPct(ind.electricityAccessPct, 0)} note={rankNote(s.ranks.electricityAccessPct, k?.electricityAccessPct.value ?? null, ind.electricityAccessPct)} />
          <StatCard label="Grid supply reliability" value={fmtPct(ind.gridSupplyReliabilityPct, 0)} note={rankNote(s.ranks.gridSupplyReliabilityPct, k?.gridSupplyReliabilityPct.value ?? null, ind.gridSupplyReliabilityPct)} />
          <StatCard label="Clean cooking access" value={fmtPct(ind.cleanCookingAccessPct, 0)} note={rankNote(s.ranks.cleanCookingAccessPct, k?.cleanCookingAccessPct.value ?? null, ind.cleanCookingAccessPct)} />
          <StatCard label="Population (indicator)" value={fmtMillions(ind.populationMillions)}
            note={ind.populationMillions !== null && ind.electricityAccessPct !== null ? `${fmtMillions(ind.populationMillions * (1 - ind.electricityAccessPct / 100), 2)} without access` : undefined} />
          <StatCard label="Mini-grid sites" value={fmtNumber(ind.miniGridSites)} />
          <StatCard label="Solar public facility projects" value={fmtNumber(ind.solarPublicFacilityProjects)} />
          <StatCard label="Average tariff" value={fmtTariff(ind.averageTariffNgnKwh)} note="Illustrative value" />
          <StatCard label="Project records" value={fmtNumber(s.projects.total)} note={`${fmtKw(s.projects.totalCapacityKw)} recorded capacity`} />
        </dl>
      ) : (
        <EmptyBlock title={`No indicator record for ${s.name} in ${s.year ?? 'the selected year'}`}>Missing values are not estimated or filled in.</EmptyBlock>
      )}

      {ind && <StateActionsPanel stateId={s.id} year={year} />}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel title="Boundary and project locations" description="State boundary (PostGIS) with project points located inside it." bodyClassName="p-0" footer={<StatusLegend />}>
          <div className="h-[340px]">
            {points.error ? <ErrorBlock className="m-4" message={points.error.message} /> : points.data ? (
              <PointMapClient points={points.data} outline={s.boundary} height="100%" />
            ) : <div className="flex h-full items-center justify-center bg-canvas text-sm text-muted">Loading map…</div>}
          </div>
        </Panel>
        <Panel title="Indicator history" description="All reporting years held for this state.">
          {history.data && history.data.length > 0 ? (
            <div className="relative overflow-x-auto">
              <table className="data-table">
                <thead><tr><th scope="col">Year</th><th scope="col" className="r">Access</th><th scope="col" className="r">Reliability</th><th scope="col" className="r">Clean cooking</th><th scope="col" className="r">Population</th><th scope="col">Data status</th></tr></thead>
                <tbody>
                  {history.data.map((h) => (
                    <tr key={h.id}>
                      <td className="num font-medium">{h.reportingYear}</td>
                      <td className="r">{fmtPct(h.electricityAccessPct, 0)}</td>
                      <td className="r">{fmtPct(h.gridSupplyReliabilityPct, 0)}</td>
                      <td className="r">{fmtPct(h.cleanCookingAccessPct, 0)}</td>
                      <td className="r">{fmtMillions(h.populationMillions)}</td>
                      <td className="text-xs text-muted">{h.dataStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {history.data.length === 1 && <p className="mt-2 text-xs text-muted">Only one reporting year is available, so no trend can be shown.</p>}
            </div>
          ) : history.loading ? <LoadingBlock /> : <EmptyBlock title="No indicator records" />}
        </Panel>
      </div>

      <Panel title={`Energy projects in ${s.name}`} description={plural(s.projects.total, 'project record')} bodyClassName="p-0 sm:p-4">
        {projects.data?.length ? <ProjectTable projects={projects.data} showState={false} /> : projects.loading ? <LoadingBlock className="p-4" /> : <EmptyBlock title="No project records for this state" />}
      </Panel>

      <Panel title="Data provenance">
        <DatasetProvenanceList datasets={s.provenance.datasets} />
        {s.boundarySource && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Boundary: {s.boundarySource}</p>}
      </Panel>
    </div>
  );
}
