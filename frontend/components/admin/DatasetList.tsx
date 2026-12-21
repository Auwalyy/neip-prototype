'use client';

import { Search, Upload } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useDebounced } from '@/hooks/useDebounced';
import { buildQuery } from '@/lib/api';
import { fmtBytes, fmtDate } from '@/lib/format';
import type { DatasetListItem, PageMeta } from '@/types/api';
import { DeleteDatasetButton } from './DeleteDatasetButton';
import { STATUS_META, TYPE_LABEL, UploadStatusBadge } from './StatusBadge';

export function DatasetList() {
  const { canWrite } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debounced = useDebounced(search, 250);
  const status = params.get('status') ?? '';
  const type = params.get('type') ?? '';
  const page = Number(params.get('page') ?? 1) || 1;

  const set = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (resetPage) next.delete('page');
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  const { data, meta, error, loading, reload } = useApi<DatasetListItem[], PageMeta>(`/admin/datasets${buildQuery({ search: debounced, status, datasetType: type, page, pageSize: 20 })}`);

  return (
    <div className="space-y-6">
      <PageHeader title="Datasets" description="Every uploaded file, its validation outcome, provenance and import status."
        actions={canWrite && <Link href="/admin/datasets/upload" className="btn btn-primary"><Upload className="h-4 w-4" aria-hidden /> Upload dataset</Link>} />
      <Panel bodyClassName="p-0">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-[minmax(0,1fr)_220px_200px]">
          <div>
            <label htmlFor="ds-search" className="field-label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-subtle" aria-hidden />
              <input id="ds-search" type="search" className="field pl-8" placeholder="File name, source or description" value={search}
                onChange={(e) => { setSearch(e.target.value); set({ q: e.target.value || null }); }} />
            </div>
          </div>
          <div>
            <label htmlFor="ds-status" className="field-label">Status</label>
            <select id="ds-status" className="field" value={status} onChange={(e) => set({ status: e.target.value || null })}>
              <option value="">All statuses</option>
              {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ds-type" className="field-label">Dataset type</label>
            <select id="ds-type" className="field" value={type} onChange={(e) => set({ type: e.target.value || null })}>
              <option value="">All types</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        {error && <ErrorBlock className="m-4" message={error.message} onRetry={reload} />}
        {loading && !data && <LoadingBlock className="p-4" rows={6} />}
        {data && data.length === 0 && <EmptyBlock title="No datasets match these filters" />}
        {data && data.length > 0 && (
          <div className={`relative overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Dataset</th><th scope="col">Type</th><th scope="col">Status</th>
                  <th scope="col" className="r">Rows</th><th scope="col" className="r">Imported</th><th scope="col" className="r">Failed</th>
                  <th scope="col">Uploaded</th>{canWrite && <th scope="col"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/admin/datasets/${d.id}`} className="font-medium text-navy-600 hover:underline">#{d.id} {d.originalFilename}</Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <span className="uppercase">{d.fileType}</span>·<span>{fmtBytes(d.fileSizeBytes)}</span>{d.sheetName && <>·<span>{d.sheetName}</span></>}
                        <ProvenanceBadge provenanceClass={d.provenanceClass} />
                      </div>
                    </td>
                    <td>{TYPE_LABEL[d.datasetType]}</td>
                    <td><UploadStatusBadge status={d.uploadStatus} /></td>
                    <td className="r">{d.recordsCount}</td>
                    <td className="r">{d.successfulRecords}</td>
                    <td className={`r ${d.failedRecords ? 'text-alert-700' : ''}`}>{d.failedRecords}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(d.uploadedAt, true)}<div className="text-xs">{d.uploadedBy?.name ?? 'System seed'}</div></td>
                    {canWrite && <td><DeleteDatasetButton compact id={d.id} label={`#${d.id}`} importedRecords={d.successfulRecords} onDeleted={reload} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {meta && data && data.length > 0 && (
          <div className="border-t border-line px-4 py-2.5"><Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} label="datasets" onPage={(p) => set({ page: String(p) }, false)} /></div>
        )}
      </Panel>
    </div>
  );
}
