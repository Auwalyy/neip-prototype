'use client';

import { ArrowRight, Lightbulb } from 'lucide-react';
import Link from 'next/link';
import { Panel } from '@/components/shared/Panel';
import { ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import type { Insights } from '@/types/api';
import { FindingCard } from './FindingCard';

/** The three most urgent generated findings, for the Overview page. */
export function KeyInsightsPanel({ year, regionId }: { year: number | null; regionId?: string }) {
  const path = year ? `/insights?year=${year}${regionId ? `&regionId=${regionId}` : ''}` : null;
  const { data, error, loading, reload } = useApi<Insights>(path);
  const href = `/insights${regionId ? `?regionId=${regionId}` : ''}`;
  return (
    <Panel
      id="key-insights"
      title={<span className="inline-flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-700" aria-hidden /> Key insights: what the data says to do</span>}
      description="Generated from the indicators and project records using documented rules."
      actions={<Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-[0.8125rem] font-medium text-navy-600 hover:underline">All insights & priorities <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link>}
    >
      {error && <ErrorBlock message={error.message} onRetry={reload} />}
      {!data && loading && <LoadingBlock rows={2} />}
      {data && (
        <div className="grid gap-4 md:grid-cols-3">
          {data.findings.slice(0, 3).map((f) => <FindingCard key={f.id} finding={f} compact />)}
        </div>
      )}
    </Panel>
  );
}
