'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/shared/Badge';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import type { PageMeta, ValidationIssue } from '@/types/api';

type Filter = 'ALL' | 'ERROR' | 'WARNING';

/** Row/column/reason issue list with a CSV export. `version` forces a reload after re-validation or import. */
export function ValidationReport({ datasetId, errorCount, warningCount, version }: { datasetId: number; errorCount: number; warningCount: number; version: number }) {
  const [filter, setFilter] = useState<Filter>(errorCount > 0 ? 'ERROR' : 'ALL');
  const [page, setPage] = useState(1);
  const path = `/admin/datasets/${datasetId}/errors?pageSize=50&page=${page}${filter !== 'ALL' ? `&severity=${filter}` : ''}&v=${version}`;
  const { data, meta, error, loading, reload } = useApi<ValidationIssue[], PageMeta>(path);

  return (
    <Panel
      id="validation-report"
      title="Validation report"
      description={`${errorCount} error${errorCount === 1 ? '' : 's'} · ${warningCount} warning${warningCount === 1 ? '' : 's'}. Errors block a row from import; warnings do not.`}
      actions={
        <>
          <SegmentedControl label="Issue severity" value={filter} onChange={(f) => { setFilter(f); setPage(1); }}
            options={[{ value: 'ALL', label: 'All' }, { value: 'ERROR', label: `Errors (${errorCount})` }, { value: 'WARNING', label: `Warnings (${warningCount})` }]} />
          <a className="btn btn-secondary h-8" href={`/api/v1/admin/datasets/${datasetId}/errors?format=csv`}><Download className="h-3.5 w-3.5" aria-hidden /> CSV report</a>
        </>
      }
      bodyClassName="p-0"
    >
      {error && <ErrorBlock className="m-4" message={error.message} onRetry={reload} />}
      {loading && !data && <LoadingBlock className="p-4" />}
      {data && data.length === 0 && <EmptyBlock title={filter === 'ALL' ? 'No issues found — every row passed validation.' : `No ${filter === 'ERROR' ? 'errors' : 'warnings'}.`} />}
      {data && data.length > 0 && (
        <>
          <div className="max-h-[460px] overflow-auto">
            <table className="data-table">
              <thead className="sticky top-0"><tr><th scope="col" className="r">Row</th><th scope="col">Column</th><th scope="col">Severity</th><th scope="col">Value</th><th scope="col">Reason</th></tr></thead>
              <tbody>
                {data.map((i) => (
                  <tr key={i.id}>
                    <td className="r">{i.rowNumber ?? <span className="text-muted">file</span>}</td>
                    <td className="font-mono text-xs">{i.column ?? '—'}</td>
                    <td>{i.severity === 'ERROR' ? <Badge tone="red">Error</Badge> : <Badge tone="amber">Warning</Badge>}</td>
                    <td className="max-w-[160px] truncate font-mono text-xs" title={i.value ?? undefined}>{i.value ?? '—'}</td>
                    <td>{i.message}<span className="ml-1.5 font-mono text-[0.6875rem] text-subtle">{i.code}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {meta && <div className="border-t border-line px-4 py-2.5"><Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} label="issues" onPage={setPage} /></div>}
        </>
      )}
    </Panel>
  );
}
