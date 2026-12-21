'use client';

import { Upload } from 'lucide-react';
import Link from 'next/link';
import { TYPE_LABEL, UploadStatusBadge } from '@/components/admin/StatusBadge';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { StatCard } from '@/components/shared/StatCard';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useAuth } from '@/context/AuthContext';
import { useApi } from '@/hooks/useApi';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { AdminDashboard } from '@/types/api';

export default function AdminDashboardPage() {
  const { canWrite, admin } = useAuth();
  const { data, error, loading, reload } = useApi<AdminDashboard>('/admin/dashboard');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Signed in as ${admin.name}`}
        title="Data administration"
        description="Upload, validate and import datasets, and review import history."
        actions={canWrite && <Link href="/admin/datasets/upload" className="btn btn-primary"><Upload className="h-4 w-4" aria-hidden /> Upload dataset</Link>}
      />
      {error && <ErrorBlock message={error.message} onRetry={reload} />}
      {loading && !data && <LoadingBlock rows={4} />}
      {data && (
        <>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[5px] border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Datasets" value={fmtNumber(data.totalDatasets)} note={`${data.datasetsByType.STATE_INDICATORS ?? 0} indicator · ${data.datasetsByType.ENERGY_PROJECTS ?? 0} project`} />
            <StatCard label="Imported records" value={fmtNumber(data.totalImportedRecords)} note={`${fmtNumber(data.indicatorRecords)} indicators · ${fmtNumber(data.projectRecords)} projects`} />
            <StatCard label="Successful imports" value={fmtNumber(data.successfulImports)} note="Includes partial imports" />
            <StatCard label="Failed imports" value={fmtNumber(data.failedImports)} note="Blocked or rolled back" />
          </dl>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel title="Latest uploads" actions={<Link href="/admin/datasets" className="text-[0.8125rem] font-medium text-navy-600 hover:underline">All datasets</Link>} bodyClassName="p-0">
              {data.latestUploads.length === 0 ? (
                <EmptyBlock title="No datasets uploaded yet" action={canWrite && <Link href="/admin/datasets/upload" className="btn btn-primary">Upload the first dataset</Link>} />
              ) : (
                <div className="relative overflow-x-auto">
                  <table className="data-table">
                    <thead><tr><th scope="col">Dataset</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col" className="r">Rows</th><th scope="col" className="r">Imported</th><th scope="col">Uploaded</th></tr></thead>
                    <tbody>
                      {data.latestUploads.map((d) => (
                        <tr key={d.id}>
                          <td>
                            <Link href={`/admin/datasets/${d.id}`} className="font-medium text-navy-600 hover:underline">#{d.id} {d.originalFilename}</Link>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">{d.sheetName && <span>{d.sheetName}</span>}<ProvenanceBadge provenanceClass={d.provenanceClass} /></div>
                          </td>
                          <td>{TYPE_LABEL[d.datasetType]}</td>
                          <td><UploadStatusBadge status={d.uploadStatus} /></td>
                          <td className="r">{d.recordsCount}</td>
                          <td className="r">{d.successfulRecords}</td>
                          <td className="whitespace-nowrap text-muted">{fmtDate(d.uploadedAt, true)}<div className="text-xs">{d.uploadedBy?.name ?? 'System seed'}</div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
            <Panel title="Dataset status">
              <ul className="space-y-2 text-[0.8125rem]">
                {(['VALIDATED', 'VALIDATION_FAILED', 'IMPORTED', 'PARTIALLY_IMPORTED', 'IMPORT_FAILED'] as const).map((s) => (
                  <li key={s} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/datasets?status=${s}`} className="hover:underline"><UploadStatusBadge status={s} /></Link>
                    <span className="num font-semibold">{data.datasetsByStatus[s] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
