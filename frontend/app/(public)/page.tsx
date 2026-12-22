import { OverviewDashboard } from '@/components/dashboard/OverviewDashboard';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { latestYear, prefetch } from '@/lib/server-api';

export default async function OverviewPage() {
  const year = await latestYear();
  const seed = await prefetch(['/regions', year && `/dashboard/overview?year=${year}`, year && `/insights?year=${year}`, year && `/map/indicators?year=${year}`]);
  return (
    <ApiSeed data={seed}>
      <OverviewDashboard />
    </ApiSeed>
  );
}
