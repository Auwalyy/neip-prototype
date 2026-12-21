'use client';

import { usePlatformData } from '@/context/DataContext';
import { fmtDate } from '@/lib/format';

/** Header indicator: what kind of data is loaded and when it was last updated. */
export function DatasetStatus() {
  const { meta, metaError, metaLoading } = usePlatformData();
  if (metaLoading && !meta) return <span className="text-xs text-navy-100">Loading data status…</span>;
  if (metaError) return <span className="flex items-center gap-1.5 text-xs text-white"><span className="h-2 w-2 rounded-full bg-alert-600" aria-hidden />Data service unavailable</span>;
  if (!meta || meta.datasets.length === 0) return <span className="text-xs text-navy-100">No datasets loaded</span>;
  const demo = meta.containsDemoData;
  return (
    <span className="flex items-center gap-1.5 text-xs text-navy-100" title={`Last import: ${fmtDate(meta.lastUpdated, true)}`}>
      <span className={`h-2 w-2 rounded-full ${demo ? 'bg-amber-600' : 'bg-energy-600'}`} aria-hidden />
      <span className="font-medium text-white">{demo ? 'Demonstration dataset' : 'Verified dataset'}</span>
      <span className="hidden xl:inline">· updated {fmtDate(meta.lastUpdated)}</span>
    </span>
  );
}
