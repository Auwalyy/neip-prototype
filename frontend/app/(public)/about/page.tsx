import type { Metadata } from 'next';
import { AboutContent } from '@/components/dashboard/AboutContent';

export const metadata: Metadata = { title: 'About & Methodology' };

export default function AboutPage() {
  return <AboutContent />;
}
