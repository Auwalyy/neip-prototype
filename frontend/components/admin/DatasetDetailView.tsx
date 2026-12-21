'use client';

import { ArrowLeft, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DemoDataNote } from '@/components/layout/DemoDataBanner';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/hooks/useApi';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { fmtBytes, fmtDate } from '@/lib/format';
import type { DatasetDetail, DatasetType, ImportResult } from '@/types/api';
import { DeleteDatasetButton } from './DeleteDatasetButton';
import { ImportPanel, ImportResultBanner } from './ImportPanel';
import { LogStatusBadge, TYPE_LABEL, UploadStatusBadge } from './StatusBadge';
import { ValidationReport } from './ValidationReport';

const PENDING = ['VALIDATED', 'VALIDATION_FAILED', 'IMPORT_FAILED'];

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-2 last:border-0 sm:grid sm:grid-cols-[160px_1fr] sm:gap-3">
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="whitespace-pre-line break-words text-[0.8125rem] text-ink">{children}</dd>
    </div>
  );
}

function WorksheetControl({ dataset, onChanged }: { dataset: DatasetDetail; onChanged: () => void }) {
  const [sheet, setSheet] = useState(dataset.preview?.sheetName ?? '');
  const [type, setType] = useState<DatasetType>(dataset.datasetType);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = sheet !== (dataset.preview?.sheetName ?? '') || type !== dataset.datasetType;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/admin/datasets/${dataset.id}/revalidate`, { method: 'POST', json: { ...(sheet && { sheetName: sheet }), datasetType: type } });
      onChanged();
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : 'Re-validation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {dataset.fileType === 'xlsx' && (
        <div className="sm:w-60">
          <label htmlFor="sheet" className="field-label">Worksheet</label>
          <select id="sheet" className="field" value={sheet} onChange={(e) => setSheet(e.target.value)}>
            {dataset.preview?.sheets.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      )}
      <div className="sm:w-52">
        <label htmlFor="dtype" className="field-label">Dataset type</label>
        <select id="dtype" className="field" value={type} onChange={(e) => setType(e.target.value as DatasetType)}>
          {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <button type="button" className="btn btn-secondary" disabled={!changed || busy} onClick={submit}>
        <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden /> {busy ? 'Validating…' : 'Re-validate'}
      </button>
      {error && <p role="alert" className="text-xs text-alert-700">{error}</p>}
    </div>
  );
}

export function DatasetDetailView({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { canWrite } = useAuth();
  const valid = /^\d+$/.test(id);
  const { data: d, error, loading, reload } = useApi<DatasetDetail>(valid ? `/admin/datasets/${id}` : null);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const refresh = () => { reload(); setVersion((v) => v + 1); };

  const back = <Link href="/admin/datasets" className="inline-flex items-center gap-1 text-[0.8125rem] text-navy-600 hover:underline"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Datasets</Link>;
  if (!valid || error?.status === 404) return <div className="space-y-4">{back}<EmptyBlock title="Dataset not found">It may have been deleted.</EmptyBlock></div>;
  if (error) return <div className="space-y-4">{back}<ErrorBlock message={error.message} onRetry={reload} /></div>;
  if (!d) return <div className="space-y-4">{back}<LoadingBlock rows={8} /></div>;

  const pending = PENDING.includes(d.uploadStatus);
  const v = d.validation;
  const mapping = d.preview?.mapping;

  return (
    <div className={`space-y-6 ${loading ? 'opacity-70' : ''}`}>
      {back}
      <PageHeader
        eyebrow={`Dataset #${d.id} · ${TYPE_LABEL[d.datasetType]}`}
        title={d.originalFilename}
        description={<span className="inline-flex flex-wrap items-center gap-2"><UploadStatusBadge status={d.uploadStatus} /><ProvenanceBadge provenanceClass={d.provenanceClass} /><span>{d.fileType.toUpperCase()} · {fmtBytes(d.fileSizeBytes)}{d.sheetName ? ` · worksheet “${d.sheetName}”` : ''}</span></span>}
        actions={canWrite && <DeleteDatasetButton id={d.id} label={`#${d.id}`} importedRecords={d.importedRecords} onDeleted={() => router.replace('/admin/datasets')} />}
      />
      {params.get('uploaded') && pending && !result && (
        <p role="status" className="rounded-[5px] border border-navy-100 bg-navy-50 px-3 py-2 text-[0.8125rem] text-navy-800">
          File uploaded and validated. Review the preview and validation report below, then confirm the import. Nothing has been imported yet.
        </p>
      )}
      {result && <ImportResultBanner result={result} />}
      {d.provenanceClass === 'DEMO' && <DemoDataNote />}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[5px] border border-line bg-line md:grid-cols-5">
        <StatCard label="Rows in file" value={v.totalRows} />
        <StatCard label="Valid rows" value={pending ? v.validRows : d.successfulRecords} note={pending ? 'Ready to import' : 'Imported'} />
        <StatCard label="Rows with errors" value={v.invalidRows} note={v.invalidRows ? 'Not importable' : undefined} />
        <StatCard label="Warnings" value={v.warningCount} />
        <StatCard label="Existing duplicates" value={v.existingDuplicates} note="Already in database" />
      </dl>

      {pending && canWrite && (
        <Panel title="Worksheet and dataset type" description="Change the worksheet or dataset type and re-validate before importing.">
          <WorksheetControl key={`${d.sheetName}-${d.datasetType}`} dataset={d} onChanged={refresh} />
        </Panel>
      )}

      {mapping && (
        <Panel title="Column check" description="How the file's columns map to the expected fields.">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <h3 className="mb-1.5 text-xs font-semibold text-muted">Recognised ({Object.keys(mapping.mapped).length})</h3>
              <ul className="space-y-0.5 font-mono text-xs">{Object.entries(mapping.mapped).map(([k, src]) => <li key={k}>{k}{src !== k && <span className="text-subtle"> ← {src}</span>}</li>)}</ul>
            </div>
            <div>
              <h3 className="mb-1.5 text-xs font-semibold text-muted">Missing required ({mapping.missing.length})</h3>
              {mapping.missing.length ? <ul className="space-y-0.5 font-mono text-xs text-alert-700">{mapping.missing.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="text-xs text-energy-700">None — all required columns present.</p>}
            </div>
            <div>
              <h3 className="mb-1.5 text-xs font-semibold text-muted">Ignored ({mapping.unknown.length})</h3>
              {mapping.unknown.length ? <ul className="space-y-0.5 font-mono text-xs text-muted">{mapping.unknown.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="text-xs text-muted">None</p>}
            </div>
          </div>
        </Panel>
      )}

      <Panel title="Preview" description={d.preview ? `First ${d.preview.rows.length} of ${v.totalRows} rows, exactly as read from the file.` : undefined} bodyClassName="p-0">
        {d.preview && d.preview.rows.length > 0 ? (
          <div className="max-h-[420px] overflow-auto">
            <table className="data-table">
              <thead className="sticky top-0"><tr><th scope="col" className="r">Row</th>{d.preview.headers.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>
                {d.preview.rows.map((r) => (
                  <tr key={String(r.rowNumber)}>
                    <td className="r text-muted">{r.rowNumber}</td>
                    {d.preview!.headers.map((h) => <td key={h} className="whitespace-nowrap">{r[h] === null || r[h] === undefined ? <span className="text-subtle">—</span> : String(r[h])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyBlock title={d.hasStoredFile ? 'No data rows found in this worksheet' : 'The stored file is not available'} />}
      </Panel>

      <ValidationReport key={`${d.uploadStatus}-${d.sheetName}-${version}`} datasetId={d.id} errorCount={v.errorCount} warningCount={v.warningCount} version={version} />

      {pending && canWrite && <ImportPanel key={`${d.sheetName}-${version}`} dataset={d} onImported={(r) => { setResult(r); refresh(); }} />}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Provenance and metadata">
          <dl>
            <Meta label="Classification">{d.provenanceClass === 'DEMO' ? 'Demonstration / synthetic' : 'Verified'}</Meta>
            <Meta label="Source">{d.source}</Meta>
            <Meta label="Provenance">{d.provenance}</Meta>
            <Meta label="Reporting year">{d.reportingYear ?? '—'}</Meta>
            <Meta label="Geographic level">{d.geographicLevel}</Meta>
            <Meta label="Description">{d.description ?? '—'}</Meta>
            <Meta label="Methodology">{d.methodology ?? '—'}</Meta>
            <Meta label="Uploaded">{fmtDate(d.uploadedAt, true)} by {d.uploadedBy?.name ?? 'system seed'}</Meta>
            <Meta label="Imported">{fmtDate(d.importedAt, true)}</Meta>
            <Meta label="SHA-256"><span className="font-mono text-xs">{d.sha256}</span></Meta>
          </dl>
        </Panel>
        <Panel title="Import history" bodyClassName="p-0">
          {d.importLogs.length === 0 ? <EmptyBlock title="No import attempts yet" /> : (
            <div className="relative overflow-x-auto">
              <table className="data-table">
                <thead><tr><th scope="col">When</th><th scope="col">Result</th><th scope="col" className="r">Imported</th><th scope="col" className="r">Failed</th><th scope="col" className="r">Skipped</th><th scope="col">By</th></tr></thead>
                <tbody>
                  {d.importLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap">{fmtDate(l.createdAt, true)}{l.errorDetails?.reason && <div className="max-w-[260px] text-xs text-muted">{l.errorDetails.reason}</div>}</td>
                      <td><LogStatusBadge status={l.status} /></td>
                      <td className="r">{l.successfulRecords}</td>
                      <td className="r">{l.failedRecords}</td>
                      <td className="r">{l.skippedRecords}</td>
                      <td>{l.performedBy?.name ?? 'System'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
