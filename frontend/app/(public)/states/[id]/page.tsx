import type { Metadata } from 'next';
import { StateProfile } from '@/components/dashboard/StateProfile';

export const metadata: Metadata = { title: 'State profile' };

export default async function StateProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StateProfile id={id} />;
}
