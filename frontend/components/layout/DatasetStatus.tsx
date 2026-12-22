'use client';

import { usePlatformData } from '@/context/DataContext';
import { fmtDate } from '@/lib/format';

const PILL = 'inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 text-xs';

/** Header indicator: what kind of data is loaded and when it was last updated. */
export function DatasetStatus() {
  const { meta, metaError, metaLoading } = usePlatformData();
  if (metaLoading && !meta) {
    return <span className={`${PILL} border-white/15 text-navy-100`}>Loading data status…</span>;
  }
  if (metaError) {
    return (
      <span className={`${PILL} border-alert-600/60 bg-alert-600/15 text-white`}>
        <span className="h-2 w-2 rounded-full bg-alert-600" aria-hidden />
        Data service unavailable
      </span>
    );
  }
  if (!meta || meta.datasets.length === 0) return <span className={`${PILL} border-white/15 text-navy-100`}>No datasets loaded</span>;
  const demo = meta.containsDemoData;
  return (
    <span
      className={`${PILL} ${demo ? 'border-amber-600/50 bg-amber-600/10' : 'border-energy-600/50 bg-energy-600/10'}`}
      title={`Last import: ${fmtDate(meta.lastUpdated, true)}`}
    >
      <span className={`h-2 w-2 rounded-full ${demo ? 'bg-amber-600' : 'bg-energy-600'}`} aria-hidden />
      <span className="font-medium text-white">{demo ? 'Demonstration dataset' : 'Verified dataset'}</span>
      <span className="hidden text-navy-100/80 lg:inline">· updated {fmtDate(meta.lastUpdated)}</span>
    </span>
  );
}
