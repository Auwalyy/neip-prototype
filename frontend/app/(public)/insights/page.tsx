import type { Metadata } from 'next';
import { InsightsDashboard } from '@/components/insights/InsightsDashboard';

export const metadata: Metadata = { title: 'Insights & priorities' };

export default function InsightsPage() {
  return <InsightsDashboard />;
}
