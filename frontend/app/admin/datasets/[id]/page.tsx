import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DatasetDetailView } from '@/components/admin/DatasetDetailView';

export const metadata: Metadata = { title: 'Dataset' };

export default async function DatasetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense><DatasetDetailView id={id} /></Suspense>;
}
