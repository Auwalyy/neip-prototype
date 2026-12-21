'use client';

import type { FeatureCollection, Point } from 'geojson';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { DemoDataNote } from '@/components/layout/DemoDataBanner';
import type { ProjectPointProps } from '@/components/maps/PointMap';
import { PointMapClient, StatusLegend } from '@/components/maps/PointMapClient';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { useDebounced } from '@/hooks/useDebounced';
import { buildQuery } from '@/lib/api';
import { fmtKw, fmtNumber } from '@/lib/format';
import type { PageMeta, Project, ProjectFacets } from '@/types/api';
import { StatusLabel } from './ProjectTable';

type ListMeta = PageMeta & { totalCapacityKw: number | null; totalBeneficiaries: number };
const PAGE_SIZE = 15;
const FILTER_KEYS = ['q', 'stateId', 'projectType', 'status', 'year'] as const;

const COLUMNS: { key: string; label: string; sortable?: string; right?: boolean }[] = [
  { key: 'project', label: 'Project', sortable: 'projectId' },
  { key: 'state', label: 'State', sortable: 'state' },
  { key: 'type', label: 'Type' },
  { key: 'status', label: 'Status' },
  { key: 'capacity', label: 'Capacity', sortable: 'capacityKw', right: true },
  { key: 'beneficiaries', label: 'Beneficiaries (est.)', sortable: 'beneficiariesEstimate', right: true },
  { key: 'year', label: 'Commissioned', sortable: 'commissioningYear', right: true },
];

function toPoints(projects: Project[]): FeatureCollection<Point, ProjectPointProps> {
  return {
    type: 'FeatureCollection',
    features: projects
      .filter((p) => p.latitude !== null && p.longitude !== null)
      .map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.longitude!, p.latitude!] },
        properties: { id: p.id, projectId: p.projectId, projectName: p.projectName, projectType: p.projectType, status: p.status, stateName: p.state.name, capacityKw: p.capacityKw },
      })),
  };
}

export function ProjectExplorer() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebounced(search, 250);

  const get = (k: string) => params.get(k) ?? '';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const sort = get('sort') || 'projectId';
  const order = (get('order') || 'asc') as 'asc' | 'desc';

  const setParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
      if (resetPage) next.delete('page');
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const filters = { search: debounced, stateId: get('stateId'), projectType: get('projectType'), status: get('status'), commissioningYear: get('year') };
  const facets = useApi<ProjectFacets>('/projects/facets');
  const list = useApi<Project[], ListMeta>(`/projects${buildQuery({ ...filters, sort, order, page, pageSize: PAGE_SIZE })}`);
  const mapData = useApi<Project[], ListMeta>(`/projects${buildQuery({ ...filters, pageSize: 100 })}`);
  const points = useMemo(() => toPoints(mapData.data ?? []), [mapData.data]);
  const activeFilters = FILTER_KEYS.filter((k) => params.get(k)).length;

  const toggleSort = (key: string) => setParams({ sort: key, order: sort === key && order === 'asc' ? 'desc' : 'asc' }, false);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fictional demonstration records"
        title="Energy Project Explorer"
        description="Search and filter energy project records by state, type, status and commissioning year. Select a project to see its details and location."
      />
      <DemoDataNote />

      <Panel bodyClassName="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <label htmlFor="project-search" className="field-label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-subtle" aria-hidden />
              <input id="project-search" type="search" className="field pl-8" placeholder="ID, name or state" value={search}
                onChange={(e) => { setSearch(e.target.value); setParams({ q: e.target.value || null }); }} />
            </div>
          </div>
          <div>
            <label htmlFor="project-state" className="field-label">State</label>
            <select id="project-state" className="field" value={get('stateId')} onChange={(e) => setParams({ stateId: e.target.value || null })}>
              <option value="">All states</option>
              {facets.data?.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="project-type" className="field-label">Project type</label>
            <select id="project-type" className="field" value={get('projectType')} onChange={(e) => setParams({ projectType: e.target.value || null })}>
              <option value="">All types</option>
              {facets.data?.projectTypes.map((t) => <option key={t.value} value={t.value}>{t.value} ({t.count})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="project-status" className="field-label">Status</label>
            <select id="project-status" className="field" value={get('status')} onChange={(e) => setParams({ status: e.target.value || null })}>
              <option value="">All statuses</option>
              {facets.data?.statuses.map((s) => <option key={s.value} value={s.value}>{s.value} ({s.count})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="project-year" className="field-label">Commissioning year</label>
            <select id="project-year" className="field" value={get('year')} onChange={(e) => setParams({ year: e.target.value || null })}>
              <option value="">All years</option>
              {facets.data?.commissioningYears.map((y) => <option key={y.value} value={y.value}>{y.value} ({y.count})</option>)}
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-muted">
          <span className="num">
            {list.meta ? `${fmtNumber(list.meta.total)} matching records · ${fmtKw(list.meta.totalCapacityKw)} · ${fmtNumber(list.meta.totalBeneficiaries)} estimated beneficiaries` : ' '}
          </span>
          {activeFilters > 0 && (
            <button type="button" className="btn btn-ghost h-7 px-2 text-xs" onClick={() => { setSearch(''); setParams({ q: null, stateId: null, projectType: null, status: null, year: null }); }}>
              Clear {activeFilters} filter{activeFilters > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Project records" bodyClassName="p-0">
          {list.error && <ErrorBlock className="m-4" message={list.error.message} onRetry={list.reload} />}
          {!list.data && list.loading && <LoadingBlock rows={8} className="p-4" />}
          {list.data && list.data.length === 0 && <EmptyBlock title="No projects match these filters">Clear one or more filters to see more records.</EmptyBlock>}
          {list.data && list.data.length > 0 && (
            <>
              <div className={`relative overflow-x-auto ${list.loading ? 'opacity-60' : ''}`}>
                <table className="data-table">
                  <thead>
                    <tr>
                      {COLUMNS.map((c) => (
                        <th key={c.key} scope="col" className={c.right ? 'r' : undefined} aria-sort={c.sortable && sort === c.sortable ? (order === 'asc' ? 'ascending' : 'descending') : undefined}>
                          {c.sortable ? (
                            <button type="button" onClick={() => toggleSort(c.sortable!)} className="inline-flex items-center gap-1 hover:text-ink">
                              {c.label}
                              {sort === c.sortable && (order === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
                            </button>
                          ) : c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.data.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link href={`/projects/${p.projectId}`} className="font-medium text-navy-600 hover:underline">{p.projectId}</Link>
                          <div className="text-xs text-muted">{p.projectName}</div>
                        </td>
                        <td>{p.state.name}</td>
                        <td>{p.projectType}</td>
                        <td><StatusLabel status={p.status} /></td>
                        <td className="r">{fmtKw(p.capacityKw)}</td>
                        <td className="r">{fmtNumber(p.beneficiariesEstimate)}</td>
                        <td className="r">{p.commissioningYear ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {list.meta && (
                <div className="border-t border-line px-4 py-2.5">
                  <Pagination page={list.meta.page} totalPages={list.meta.totalPages} total={list.meta.total} onPage={(p) => setParams({ page: String(p) }, false)} />
                </div>
              )}
            </>
          )}
        </Panel>
        <Panel title="Project locations" description="Matching projects with coordinates." bodyClassName="p-0" footer={<StatusLegend />}>
          <div className="h-[360px] xl:h-[520px]">
            {mapData.data ? (
              <PointMapClient points={points} height="100%" onSelect={(p) => router.push(`/projects/${p.projectId}`)} />
            ) : mapData.error ? <ErrorBlock className="m-4" message={mapData.error.message} /> : <div className="flex h-full items-center justify-center bg-canvas text-sm text-muted">Loading map…</div>}
          </div>
          {mapData.meta && mapData.meta.total > 100 && <p className="border-t border-line px-4 py-2 text-xs text-muted">Showing the first 100 of {mapData.meta.total} matching projects on the map.</p>}
        </Panel>
      </div>
    </div>
  );
}
