import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProjectDetailView } from '@/components/dashboard/ProjectDetailView';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { isMissing, prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Project detail' };

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const path = `/projects/${encodeURIComponent(id)}`;
  if (!/^[\w-]{1,64}$/.test(id) || (await isMissing(path))) notFound();
  const seed = await prefetch([path]);
  return (
    <ApiSeed data={seed}>
      <ProjectDetailView id={id} />
    </ApiSeed>
  );
}
