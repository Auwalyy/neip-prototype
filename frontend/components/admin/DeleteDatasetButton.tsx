'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { ConfirmDialog } from './ConfirmDialog';

/** Delete with an explicit confirmation that states exactly what will be removed. */
export function DeleteDatasetButton({ id, label, importedRecords, onDeleted, compact }: { id: number; label: string; importedRecords: number; onDeleted: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/admin/datasets/${id}`, { method: 'DELETE' });
      setOpen(false);
      onDeleted();
    } catch (e) {
      setError(e instanceof ApiRequestError ? e.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={compact ? 'btn btn-ghost h-8 px-2 text-alert-700' : 'btn btn-secondary text-alert-700'} onClick={() => setOpen(true)} aria-label={`Delete dataset ${label}`}>
        <Trash2 className="h-4 w-4" aria-hidden />{!compact && ' Delete dataset'}
      </button>
      <ConfirmDialog open={open} title={`Delete dataset ${label}?`} confirmLabel="Delete permanently" tone="danger" busy={busy} onConfirm={confirm} onCancel={() => setOpen(false)}>
        <p>
          This removes the dataset, its stored file and validation report
          {importedRecords > 0 ? <>, and <strong className="text-ink">{importedRecords.toLocaleString()} imported records</strong> that belong to it. Dashboards will update immediately.</> : '. No imported records belong to it.'}
        </p>
        <p className="mt-2">Import history is kept in the audit log. This cannot be undone.</p>
        {error && <p role="alert" className="mt-2 text-alert-700">{error}</p>}
      </ConfirmDialog>
    </>
  );
}
