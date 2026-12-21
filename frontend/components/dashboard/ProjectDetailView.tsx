'use client';

import type { FeatureCollection, Point } from 'geojson';
import { ArrowLeft, CheckCircle2, MapPinOff, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { DemoDataNote } from '@/components/layout/DemoDataBanner';
import type { ProjectPointProps } from '@/components/maps/PointMap';
import { PointMapClient } from '@/components/maps/PointMapClient';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { useBoundaries } from '@/hooks/useBoundaries';
import { fmtDate, fmtKw, fmtNumber } from '@/lib/format';
import type { ProjectDetail } from '@/types/api';
import { StatusLabel } from './ProjectTable';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-2.5 sm:grid sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="text-sm text-ink">{children}</dd>
    </div>
  );
}

export function ProjectDetailView({ id }: { id: string }) {
  const safe = /^[\w-]{1,64}$/.test(id);
  const { data: p, error, reload } = useApi<ProjectDetail>(safe ? `/projects/${encodeURIComponent(id)}` : null);
  const boundaries = useBoundaries();
  const back = <Link href="/projects" className="inline-flex items-center gap-1 text-[0.8125rem] text-navy-600 hover:underline"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Project explorer</Link>;

  if (!safe || error?.status === 404) return <div className="space-y-4">{back}<EmptyBlock title="Project not found">No project record has this identifier.</EmptyBlock></div>;
  if (error) return <div className="space-y-4">{back}<ErrorBlock message={error.message} onRetry={reload} /></div>;
  if (!p) return <div className="space-y-4">{back}<LoadingBlock rows={6} /></div>;

  const hasPoint = p.latitude !== null && p.longitude !== null;
  const points: FeatureCollection<Point, ProjectPointProps> = {
    type: 'FeatureCollection',
    features: hasPoint ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [p.longitude!, p.latitude!] }, properties: { id: p.id, projectId: p.projectId, projectName: p.projectName, projectType: p.projectType, status: p.status, stateName: p.state.name, capacityKw: p.capacityKw } }] : [],
  };

  return (
    <div className="space-y-6">
      {back}
      <PageHeader eyebrow={`${p.projectType} · ${p.state.name}`} title={p.projectName} description={`Record ${p.projectId}`} actions={<ProvenanceBadge provenanceClass={p.provenanceClass} />} />
      {p.provenanceClass === 'DEMO' && <DemoDataNote />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Project details">
          <dl>
            <Field label="Project ID"><span className="font-mono text-[0.8125rem]">{p.projectId}</span></Field>
            <Field label="State"><Link href={`/states/${p.state.id}`} className="text-navy-600 hover:underline">{p.state.name}</Link> <span className="text-muted">· {p.state.regionName}</span></Field>
            <Field label="Project type">{p.projectType}</Field>
            <Field label="Status"><StatusLabel status={p.status} /></Field>
            <Field label="Capacity"><span className="num">{fmtKw(p.capacityKw)}</span></Field>
            <Field label="Estimated beneficiaries"><span className="num">{fmtNumber(p.beneficiariesEstimate)}</span></Field>
            <Field label="Commissioning year">{p.commissioningYear ?? '—'}</Field>
            <Field label="Coordinates"><span className="num">{hasPoint ? `${p.latitude!.toFixed(4)}, ${p.longitude!.toFixed(4)}` : 'Not recorded'}</span></Field>
            <Field label="Data status">{p.dataStatus}</Field>
          </dl>
        </Panel>
        <Panel title="Location" bodyClassName="p-0" footer={
          p.spatial.matchesRecordedState === null ? (hasPoint ? 'The point does not fall inside any state boundary.' : 'No coordinates recorded.') : p.spatial.matchesRecordedState ? (
            <span className="inline-flex items-center gap-1.5 text-energy-700"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> PostGIS check: the point lies within {p.state.name}&apos;s boundary.</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-800"><TriangleAlert className="h-3.5 w-3.5" aria-hidden /> PostGIS check: the point falls in {p.spatial.containingState}, not the recorded state ({p.state.name}).</span>
          )
        }>
          <div className="h-[340px]">
            {hasPoint ? (
              <PointMapClient points={points} context={boundaries.data ?? null} height="100%" highlightId={p.id} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 bg-canvas text-sm text-muted"><MapPinOff className="h-5 w-5" aria-hidden />No coordinates recorded for this project.</div>
            )}
          </div>
        </Panel>
      </div>
      <Panel title="Record provenance">
        <dl>
          <Field label="Dataset">#{p.dataset.id} · {p.dataset.originalFilename}</Field>
          <Field label="Source">{p.dataset.source}</Field>
          <Field label="Provenance">{p.dataset.provenance}</Field>
          <Field label="Imported">{fmtDate(p.dataset.importedAt, true)}</Field>
          <Field label="Record updated">{fmtDate(p.updatedAt, true)}</Field>
        </dl>
      </Panel>
    </div>
  );
}
