import type { Metadata } from 'next';
import { InsightsDashboard } from '@/components/insights/InsightsDashboard';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { latestYear, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Insights & priorities' };

export default async function InsightsPage() {
  const year = await latestYear();
  const seed = await prefetch(['/regions', year && `/insights?year=${year}`]);
  return (
    <ApiSeed data={seed}>
      <InsightsDashboard />
    </ApiSeed>
  );
}
