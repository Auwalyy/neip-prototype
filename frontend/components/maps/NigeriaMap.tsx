'use client';

import dynamic from 'next/dynamic';
import { LoadingBlock } from '@/components/shared/StateMessage';

/** Leaflet needs the browser (window), so the map is rendered client-side only. */
export const ChoroplethMapClient = dynamic(() => import('./ChoroplethMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[320px] items-center justify-center bg-canvas p-8">
      <LoadingBlock label="Loading map…" className="w-1/2" />
    </div>
  ),
});
