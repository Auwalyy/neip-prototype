import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProjectExplorer } from '@/components/dashboard/ProjectExplorer';
import { LoadingBlock } from '@/components/shared/StateMessage';

export const metadata: Metadata = { title: 'Energy Projects' };

export default function ProjectsPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <ProjectExplorer />
    </Suspense>
  );
}
