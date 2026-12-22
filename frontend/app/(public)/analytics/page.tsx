import type { Metadata } from 'next';
import { AnalyticsDashboard } from '@/components/dashboard/AnalyticsDashboard';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { buildQuery } from '@/lib/api';
import { latestYear, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Analytics' };

export default async function AnalyticsPage() {
  const year = await latestYear();
  // Same paths, built the same way, as AnalyticsDashboard's default (unfiltered) view.
  const seed = await prefetch([
    '/regions',
    year && `/indicators${buildQuery({ year, regionId: '', stateIds: [], sort: 'stateName', order: 'asc' })}`,
    year && `/dashboard/overview?year=${year}`,
  ]);
  return (
    <ApiSeed data={seed}>
      <AnalyticsDashboard />
    </ApiSeed>
  );
}
