import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StateDirectory } from '@/components/dashboard/StateDirectory';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { LoadingBlock } from '@/components/shared/StateMessage';
import { buildQuery } from '@/lib/api';
import { latestYear, param, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'State Intelligence' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function StatesPage({ searchParams }: Props) {
  const sp = await searchParams;
  const year = await latestYear();
  // Mirrors StateDirectory's URL-driven request so the first render already has the table.
  const sort = param(sp, 'sort') || 'electricityAccessPct';
  const order = param(sp, 'order') || (sort === 'stateName' ? 'asc' : 'desc');
  const seed = await prefetch(['/regions', year && `/states${buildQuery({ year, search: param(sp, 'q'), regionId: param(sp, 'region'), sort, order })}`]);
  return (
    <ApiSeed data={seed}>
      <Suspense fallback={<LoadingBlock rows={6} />}>
        <StateDirectory />
      </Suspense>
    </ApiSeed>
  );
}
