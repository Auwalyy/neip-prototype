import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StateProfile } from '@/components/dashboard/StateProfile';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { isMissing, latestYear, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'State profile' };

export default async function StateProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const valid = /^\d+$/.test(id);
  if (!valid || (await isMissing(`/states/${id}`))) notFound();
  const year = await latestYear();
  const seed = valid
    ? await prefetch([
        year && `/states/${id}?year=${year}`,
        `/states/${id}/indicators`,
        year && `/dashboard/overview?year=${year}`,
        `/projects?stateId=${id}&pageSize=100&sort=commissioningYear&order=desc`,
        year && `/insights?year=${year}&stateId=${id}`,
      ])
    : {};
  return (
    <ApiSeed data={seed}>
      <StateProfile id={id} />
    </ApiSeed>
  );
}
