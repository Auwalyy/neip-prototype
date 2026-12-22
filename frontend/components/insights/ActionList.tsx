import { cn } from '@/lib/cn';
import { SEVERITY_STYLE } from '@/lib/insights';
import type { InsightAction } from '@/types/api';

/** Recommended actions for a state, each with the evidence that triggered it. */
export function ActionList({ actions, className }: { actions: InsightAction[]; className?: string }) {
  if (actions.length === 0) {
    return <p className={cn('text-[0.8125rem] text-muted', className)}>No rule flagged this state. Its indicators are at or near the national benchmarks.</p>;
  }
  return (
    <ol className={cn('space-y-2', className)}>
      {actions.map((a, i) => {
        const s = SEVERITY_STYLE[a.severity];
        return (
          <li key={a.id} className="flex gap-3 rounded-[5px] border border-line bg-surface p-3">
            <span className="num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy-50 text-[0.6875rem] font-semibold text-navy-800">{i + 1}</span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold text-ink">
                {a.title}
                <span className={cn('inline-flex items-center gap-1 rounded-[3px] border px-1.5 text-[0.625rem] font-semibold uppercase tracking-wide', s.chip)}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} aria-hidden />
                  {s.label}
                </span>
              </p>
              <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted">{a.rationale}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
