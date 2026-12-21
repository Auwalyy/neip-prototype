'use client';

import { AlertTriangle } from 'lucide-react';
import { usePlatformData } from '@/context/DataContext';

export const DEMO_TITLE = 'DEMO DATA — NOT OFFICIAL STATISTICS';
export const DEMO_TEXT =
  'The energy indicators and project records displayed on this platform are fictional demonstration data provided for software testing. They must not be interpreted as actual Nigerian energy statistics.';

/**
 * Persistent notice on every public page. It is shown unless the platform
 * metadata positively confirms that no demonstration dataset is loaded
 * (so it is also shown while loading and if metadata cannot be fetched).
 */
export function DemoDataBanner() {
  const { meta } = usePlatformData();
  if (meta && !meta.containsDemoData && meta.datasets.length > 0) return null;
  return (
    <div role="note" aria-label="Demonstration data notice" className="border-b border-amber-100 bg-amber-50">
      <div className="mx-auto flex max-w-[1400px] items-start gap-2.5 px-4 py-2 sm:px-6">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
        <p className="text-[0.8125rem] leading-5 text-amber-800">
          <strong className="font-semibold tracking-wide">{DEMO_TITLE}</strong>
          <span className="mx-1.5 hidden sm:inline" aria-hidden>·</span>
          <span className="block sm:inline">{DEMO_TEXT}</span>
        </p>
      </div>
    </div>
  );
}

/** Compact inline variant for dataset views and panels. */
export function DemoDataNote({ className = '' }: { className?: string }) {
  return (
    <p className={`flex items-start gap-1.5 text-xs leading-5 text-amber-800 ${className}`}>
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden />
      <span><strong className="font-semibold">Demo data — not official statistics.</strong> Synthetic values for software testing only.</span>
    </p>
  );
}
