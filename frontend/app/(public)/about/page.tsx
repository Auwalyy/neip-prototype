import type { Metadata } from 'next';
import { AboutContent } from '@/components/dashboard/AboutContent';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { prefetch } from '@/lib/server-api';

export const metadata: Metadata = { title: 'About & Methodology' };

export default async function AboutPage() {
  const seed = await prefetch(['/meta/data-dictionary']);
  return (
    <ApiSeed data={seed}>
      <AboutContent />
    </ApiSeed>
  );
}
