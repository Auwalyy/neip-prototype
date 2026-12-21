'use client';

import { CheckCircle2, DatabaseZap } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '@/components/shared/Panel';
import { apiFetch, ApiRequestError } from '@/lib/api';
import type { DatasetDetail, ImportResult } from '@/types/api';
import { ConfirmDialog } from './ConfirmDialog';

type Mode = 'all_or_nothing' | 'valid_rows_only';
type Strategy = 'skip' | 'overwrite';

/** Confirm-and-import step: import mode, explicit duplicate handling, and the result. */
export function ImportPanel({ dataset, onImported }: { dataset: DatasetDetail; onImported: (r: ImportResult) => void }) {
  const v = dataset.validation;
  const hasErrors = v.errorCount > 0;
  const [mode, setMode] = useState<Mode>('all_or_nothing');
  const [strategy, setStrategy] = useState<Strategy | ''>('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsStrategy = v.existingDuplicates > 0;
  const blocked = (hasErrors && mode === 'all_or_nothing') || v.validRows === 0 || (needsStrategy && !strategy);
  const importable = mode === 'valid_rows_only' ? v.validRows : v.totalRows;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<ImportResult>(`/admin/datasets/${dataset.id}/import`, { method: 'POST', json: { mode, ...(strategy && { duplicateStrategy: strategy }) } });
      setConfirming(false);
      onImported(res.data);
    } catch (e) {
      setConfirming(false);
      setError(e instanceof ApiRequestError ? e.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel id="import" title="Import into the database" description="Records are written in a single transaction: if anything fails, nothing is changed.">
      <div className="space-y-4">
        <fieldset>
          <legend className="field-label">Import mode</legend>
          <div className="grid gap-2 md:grid-cols-2">
            <label className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-navy-600 has-[:checked]:bg-navy-50">
              <input type="radio" name="mode" className="mt-1 accent-[#0b1f3a]" checked={mode === 'all_or_nothing'} onChange={() => setMode('all_or_nothing')} />
              <span><span className="block text-sm font-medium">All rows or nothing</span><span className="text-xs text-muted">Import only if every row is valid (recommended).</span></span>
            </label>
            <label className={`flex gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-amber-600 has-[:checked]:bg-amber-50 ${hasErrors ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
              <input type="radio" name="mode" className="mt-1" disabled={!hasErrors} checked={mode === 'valid_rows_only'} onChange={() => setMode('valid_rows_only')} />
              <span><span className="block text-sm font-medium">Valid rows only</span><span className="text-xs text-muted">Import {v.validRows} valid rows; {v.invalidRows} invalid rows stay in the error report and are not imported.</span></span>
            </label>
          </div>
        </fieldset>

        {needsStrategy && (
          <fieldset>
            <legend className="field-label">{v.existingDuplicates} rows match records already in the database. How should they be handled?</legend>
            <div className="grid gap-2 md:grid-cols-2">
              <label className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-navy-600 has-[:checked]:bg-navy-50">
                <input type="radio" name="strategy" className="mt-1 accent-[#0b1f3a]" checked={strategy === 'skip'} onChange={() => setStrategy('skip')} />
                <span><span className="block text-sm font-medium">Skip — keep existing records</span><span className="text-xs text-muted">Matching rows are not imported and are counted as skipped.</span></span>
              </label>
              <label className="flex cursor-pointer gap-2 rounded-[5px] border border-line p-3 has-[:checked]:border-amber-600 has-[:checked]:bg-amber-50">
                <input type="radio" name="strategy" className="mt-1" checked={strategy === 'overwrite'} onChange={() => setStrategy('overwrite')} />
                <span><span className="block text-sm font-medium">Overwrite with this file</span><span className="text-xs text-muted">Existing values are replaced and the records move to this dataset.</span></span>
              </label>
            </div>
          </fieldset>
        )}

        {hasErrors && mode === 'all_or_nothing' && (
          <p className="rounded-[5px] bg-alert-50 px-3 py-2 text-[0.8125rem] text-alert-700">
            {v.invalidRows} of {v.totalRows} rows failed validation. Correct the file and upload it again, choose a different worksheet, or import valid rows only.
          </p>
        )}
        {error && <p role="alert" className="rounded-[5px] bg-alert-50 px-3 py-2 text-[0.8125rem] text-alert-700">{error}</p>}

        <button type="button" className="btn btn-primary" disabled={blocked} onClick={() => setConfirming(true)}>
          <DatabaseZap className="h-4 w-4" aria-hidden /> Import {importable} rows
        </button>
      </div>
      <ConfirmDialog open={confirming} title="Confirm import" confirmLabel="Import now" busy={busy} onConfirm={run} onCancel={() => setConfirming(false)}>
        <p>
          Import {mode === 'valid_rows_only' ? `${v.validRows} valid rows` : `all ${v.totalRows} rows`} from <strong className="text-ink">{dataset.originalFilename}</strong>
          {dataset.sheetName ? ` (${dataset.sheetName})` : ''} as <strong className="text-ink">{dataset.provenanceClass === 'DEMO' ? 'demonstration data' : 'verified data'}</strong>.
        </p>
        {needsStrategy && <p className="mt-2">{v.existingDuplicates} existing records will be {strategy === 'overwrite' ? 'overwritten' : 'skipped'}.</p>}
      </ConfirmDialog>
    </Panel>
  );
}

export function ImportResultBanner({ result }: { result: ImportResult }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-[5px] border border-energy-100 bg-energy-50 p-4 text-sm text-energy-700">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">Import complete — {result.status === 'IMPORTED' ? 'all rows imported' : 'partially imported'}.</p>
        <p className="num mt-0.5">
          {result.created} created · {result.overwritten} overwritten · {result.skipped} skipped · {result.failed} failed validation · {result.warnings} warnings. Dashboards now reflect this data.
        </p>
      </div>
    </div>
  );
}
