import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StateDirectory } from '@/components/dashboard/StateDirectory';
import { LoadingBlock } from '@/components/shared/StateMessage';

export const metadata: Metadata = { title: 'State Intelligence' };

export default function StatesPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <StateDirectory />
    </Suspense>
  );
}
