import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProjectExplorer } from '@/components/dashboard/ProjectExplorer';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { LoadingBlock } from '@/components/shared/StateMessage';
import { buildQuery } from '@/lib/api';
import { param, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Energy Projects' };

const PAGE_SIZE = 15; // keep in step with ProjectExplorer

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ProjectsPage({ searchParams }: Props) {
  const sp = await searchParams;
  // Mirrors ProjectExplorer's URL-driven requests so the first render already has the list and map points.
  const filters = { search: param(sp, 'q'), stateId: param(sp, 'stateId'), projectType: param(sp, 'projectType'), status: param(sp, 'status'), commissioningYear: param(sp, 'year') };
  const page = Math.max(1, Number(param(sp, 'page') || 1) || 1);
  const sort = param(sp, 'sort') || 'projectId';
  const order = param(sp, 'order') || 'asc';
  const seed = await prefetch([
    '/projects/facets',
    `/projects${buildQuery({ ...filters, sort, order, page, pageSize: PAGE_SIZE })}`,
    `/projects${buildQuery({ ...filters, pageSize: 100 })}`,
  ]);
  return (
    <ApiSeed data={seed}>
      <Suspense fallback={<LoadingBlock rows={6} />}>
        <ProjectExplorer />
      </Suspense>
    </ApiSeed>
  );
}
