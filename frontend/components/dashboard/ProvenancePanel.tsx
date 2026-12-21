import Link from 'next/link';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { Panel } from '@/components/shared/Panel';
import { fmtDate, plural } from '@/lib/format';
import type { Provenance, PublicDataset } from '@/types/api';

export const DATASET_TYPE_LABEL = { STATE_INDICATORS: 'State indicators', ENERGY_PROJECTS: 'Energy projects' } as const;

export function DatasetProvenanceList({ datasets }: { datasets: PublicDataset[] }) {
  if (datasets.length === 0) return <p className="text-sm text-muted">No datasets contribute to this view.</p>;
  return (
    <ul className="divide-y divide-line">
      {datasets.map((d) => (
        <li key={d.id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink">{DATASET_TYPE_LABEL[d.datasetType]}</span>
            <ProvenanceBadge provenanceClass={d.provenanceClass} />
            <span className="text-xs text-muted">Dataset #{d.id}</span>
          </div>
          <dl className="mt-1.5 grid gap-x-6 gap-y-0.5 text-xs leading-5 text-muted sm:grid-cols-2">
            <div><dt className="inline font-medium text-ink">Source: </dt><dd className="inline">{d.source}</dd></div>
            <div><dt className="inline font-medium text-ink">Reporting year: </dt><dd className="inline">{d.reportingYear ?? 'Varies by record'}</dd></div>
            <div><dt className="inline font-medium text-ink">Geographic level: </dt><dd className="inline">{d.geographicLevel}</dd></div>
            <div><dt className="inline font-medium text-ink">Imported: </dt><dd className="inline">{fmtDate(d.importedAt, true)} · {plural(d.successfulRecords, 'record')}</dd></div>
            <div className="sm:col-span-2"><dt className="inline font-medium text-ink">Provenance: </dt><dd className="inline">{d.provenance}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export function ProvenancePanel({ provenance, year }: { provenance: Provenance; year: number | null }) {
  return (
    <Panel
      id="provenance"
      title="Data provenance"
      description={`Datasets behind the figures shown for ${year ?? 'the selected year'}.`}
      footer={<>Row-level status labels: {provenance.dataStatusLabels.join('; ') || '—'} · <Link href="/about" className="text-navy-600 hover:underline">Methodology and data dictionary</Link></>}
    >
      <DatasetProvenanceList datasets={provenance.datasets} />
    </Panel>
  );
}
