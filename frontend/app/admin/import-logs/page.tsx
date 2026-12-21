'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LogStatusBadge } from '@/components/admin/StatusBadge';
import { Badge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { buildQuery } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import type { ImportLog, PageMeta } from '@/types/api';

export default function ImportLogsPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, error, loading, reload } = useApi<ImportLog[], PageMeta>(`/admin/import-logs${buildQuery({ status, page, pageSize: 25 })}`);

  return (
    <div className="space-y-6">
      <PageHeader title="Import logs" description="Append-only audit trail of every import attempt and dataset deletion. Entries are kept when a dataset is deleted." />
      <Panel bodyClassName="p-0" actions={
        <div className="flex items-center gap-2">
          <label htmlFor="log-status" className="text-[0.8125rem] text-muted">Result</label>
          <select id="log-status" className="field h-8 w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All</option><option value="SUCCESS">Success</option><option value="PARTIAL">Partial</option><option value="FAILED">Failed</option>
          </select>
        </div>
      } title="Activity">
        {error && <ErrorBlock className="m-4" message={error.message} onRetry={reload} />}
        {loading && !data && <LoadingBlock className="p-4" />}
        {data && data.length === 0 && <EmptyBlock title="No log entries" />}
        {data && data.length > 0 && (
          <div className="relative overflow-x-auto">
            <table className="data-table">
              <thead><tr><th scope="col">When</th><th scope="col">Action</th><th scope="col">Dataset</th><th scope="col">Result</th><th scope="col" className="r">Total</th><th scope="col" className="r">Succeeded</th><th scope="col" className="r">Failed</th><th scope="col" className="r">Skipped</th><th scope="col">By</th></tr></thead>
              <tbody>
                {data.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap">{fmtDate(l.createdAt, true)}</td>
                    <td><Badge tone={l.action === 'DELETE' ? 'neutral' : 'navy'}>{l.action === 'DELETE' ? 'Delete' : 'Import'}</Badge></td>
                    <td>
                      {l.datasetId ? <Link href={`/admin/datasets/${l.datasetId}`} className="text-navy-600 hover:underline">{l.datasetLabel}</Link> : <span>{l.datasetLabel} <span className="text-xs text-muted">(deleted)</span></span>}
                      {l.errorDetails?.reason && <div className="max-w-md text-xs text-muted">{l.errorDetails.reason}</div>}
                    </td>
                    <td><LogStatusBadge status={l.status} /></td>
                    <td className="r">{l.totalRecords}</td>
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
        {meta && data && data.length > 0 && <div className="border-t border-line px-4 py-2.5"><Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} label="entries" onPage={setPage} /></div>}
      </Panel>
    </div>
  );
}
