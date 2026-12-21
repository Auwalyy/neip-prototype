'use client';

import dynamic from 'next/dynamic';

export const PointMapClient = dynamic(() => import('./PointMap'), {
  ssr: false,
  loading: () => <div role="status" className="flex h-full min-h-[240px] items-center justify-center bg-canvas text-sm text-muted">Loading map…</div>,
});

export function StatusLegend() {
  const items = [
    ['Operational', '#1f8a5b'],
    ['Under construction', '#2563a8'],
    ['Planned', '#d08a1e'],
    ['Needs verification', '#8792a2'],
  ];
  return (
    <ul aria-label="Project status legend" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {items.map(([label, color]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full border border-white ring-1 ring-black/10" style={{ background: color }} aria-hidden />
          {label}
        </li>
      ))}
    </ul>
  );
}
