'use client';

import { AlertTriangle } from 'lucide-react';
import { DEMO_TEXT, DEMO_TITLE } from '@/components/layout/DemoDataBanner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { usePlatformData } from '@/context/DataContext';
import { useApi } from '@/hooks/useApi';
import type { DataDictionaryEntry } from '@/types/api';
import { DatasetProvenanceList } from './ProvenancePanel';

const RULES = [
  'Percentages (electricity access, grid reliability, clean cooking) must be between 0 and 100.',
  'Latitude must be between −90 and 90; longitude between −180 and 180. Both or neither must be given.',
  'Counts (mini-grid sites, solar projects, beneficiaries) and capacity cannot be negative; counts must be whole numbers.',
  'Every row must reference one of the 36 states or the FCT (common spellings such as “Abuja” are recognised).',
  'Reporting and commissioning years must be valid four-digit years.',
  'Duplicate records within a file are rejected; records that already exist are skipped or overwritten only by explicit choice.',
  'Rows labelled synthetic or demo can never be published as a verified dataset.',
  'Coordinates are checked against PostGIS state boundaries; points outside their state are flagged for review.',
];

export function AboutContent() {
  const { meta } = usePlatformData();
  const dict = useApi<DataDictionaryEntry[]>('/meta/data-dictionary');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="About NEIP"
        title="About & data methodology"
        description="How the platform collects, validates, stores and presents energy indicators — and the limits of the data currently loaded."
      />

      <section aria-labelledby="demo-notice" className="rounded-[5px] border border-amber-100 bg-amber-50 p-4">
        <h2 id="demo-notice" className="flex items-center gap-2 text-sm font-semibold tracking-wide text-amber-800">
          <AlertTriangle className="h-4 w-4" aria-hidden /> {DEMO_TITLE}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-amber-800">{DEMO_TEXT}</p>
        <p className="mt-1.5 text-sm leading-6 text-amber-800">
          The supplied workbook states that its values must not be used for policy decisions, public claims, grant applications, journalism or research findings.
          Provenance labels from the source file are stored with every record and displayed throughout the platform.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="What the platform does">
          <div className="space-y-3 text-sm leading-6 text-muted">
            <p>NEIP brings state-level energy indicators and project records into a single PostgreSQL/PostGIS database and presents them through a dashboard, an interactive state map, analytics and a project explorer.</p>
            <p>Administrators upload Excel or CSV datasets. Each file is parsed and validated on the server, problems are reported by row and column, and only after review are records imported, inside a database transaction, together with their provenance.</p>
          </div>
        </Panel>
        <Panel title="How figures are calculated">
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
            <li><strong className="text-ink">National and zonal percentages</strong> are population-weighted: Σ(population × indicator) ÷ Σ(population). They are not simple averages of state percentages.</li>
            <li><strong className="text-ink">Population without access</strong> is Σ population × (1 − access ÷ 100).</li>
            <li><strong className="text-ink">Missing values</strong> are stored as missing, never as zero. States without a value are excluded from an aggregate, and the number of contributing states is reported.</li>
            <li><strong className="text-ink">Map classes</strong> are fixed 20-point bands (0–20 … 80–100%), so colours mean the same thing for every indicator and year.</li>
            <li><strong className="text-ink">Totals</strong> (mini-grid sites, solar projects) are sums of recorded counts.</li>
          </ul>
        </Panel>
      </div>

      <Panel title="Datasets currently loaded" description="Every imported dataset carries its source, methodology, geographic level, provenance statement and import timestamp.">
        {meta ? <DatasetProvenanceList datasets={meta.datasets} /> : <LoadingBlock />}
      </Panel>

      <Panel title="Data dictionary" description="Field definitions from the supplied workbook's Data_Dictionary sheet, stored in the database." bodyClassName="p-0">
        {dict.error && <ErrorBlock className="m-4" message={dict.error.message} onRetry={dict.reload} />}
        {dict.loading && !dict.data && <LoadingBlock className="p-4" />}
        {dict.data && (
          <div className="relative overflow-x-auto">
            <table className="data-table">
              <thead><tr><th scope="col">Field</th><th scope="col">Description</th><th scope="col">Unit / type</th><th scope="col">Notes</th></tr></thead>
              <tbody>
                {dict.data.map((d) => (
                  <tr key={d.id}>
                    <td className="font-mono text-xs">{d.field}</td>
                    <td>{d.description}</td>
                    <td className="whitespace-nowrap">{d.unitOrType}</td>
                    <td className="text-muted">{d.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Validation rules applied to every upload">
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-muted">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        </Panel>
        <Panel title="Geographic data">
          <div className="space-y-3 text-sm leading-6 text-muted">
            <p>
              State boundaries come from <strong className="text-ink">{meta?.boundarySource.name ?? 'geoBoundaries (GRID3 Nigeria State Boundaries)'}</strong>, licensed under{' '}
              {meta?.boundarySource.licence ?? 'CC BY 4.0'}. They are stored in PostGIS as MultiPolygon geometries in WGS 84 (SRID 4326) and simplified for web display.
            </p>
            <p>The latitude/longitude values in the supplied workbook are approximate reference points, not boundaries. They are used only for labelling.</p>
            <p>The state map draws boundaries only (no basemap). Project location maps use OpenStreetMap tiles © OpenStreetMap contributors.</p>
            {meta && <p><a href={meta.boundarySource.url} className="text-navy-600 hover:underline" target="_blank" rel="noreferrer">geoBoundaries download page</a></p>}
          </div>
        </Panel>
      </div>
    </div>
  );
}
