import { AlertTriangle, ArrowRight, Info, Siren } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { SEVERITY_STYLE } from '@/lib/insights';
import type { InsightFinding } from '@/types/api';

const ICONS = { critical: Siren, warning: AlertTriangle, info: Info };

/** One generated finding: what the data shows, why it matters, and what to do. */
export function FindingCard({ finding, compact = false }: { finding: InsightFinding; compact?: boolean }) {
  const s = SEVERITY_STYLE[finding.severity];
  const Icon = ICONS[finding.severity];
  return (
    <article className={cn('flex h-full flex-col rounded-[6px] border border-l-4 border-line bg-surface p-4', s.ring)}>
      <div className="flex items-start justify-between gap-3">
        <span className={cn('inline-flex items-center gap-1 rounded-[3px] border px-1.5 py-px text-[0.6875rem] font-semibold', s.chip)}>
          <Icon className="h-3 w-3" aria-hidden /> {s.label}
        </span>
        <div className="text-right">
          <p className="num text-lg font-semibold leading-none text-ink">{finding.metric.value}</p>
          <p className="mt-1 text-[0.6875rem] text-muted">{finding.metric.label}</p>
        </div>
      </div>
      <h3 className="mt-3 text-[0.9375rem] font-semibold leading-snug text-ink">{finding.headline}</h3>
      {!compact && <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted">{finding.detail}</p>}
      <p className="mt-3 rounded-[4px] bg-canvas px-3 py-2 text-[0.8125rem] leading-relaxed text-ink">
        <span className="font-semibold">What to do: </span>
        {finding.recommendation}
      </p>
      <Link href={finding.link.href} className="mt-auto inline-flex items-center gap-1 pt-3 text-[0.8125rem] font-medium text-navy-600 hover:underline">
        {finding.link.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </article>
  );
}
