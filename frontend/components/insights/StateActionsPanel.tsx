'use client';

import Link from 'next/link';
import { Badge } from '@/components/shared/Badge';
import { Panel } from '@/components/shared/Panel';
import { ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { SEGMENT_STYLE, TIER_STYLE } from '@/lib/insights';
import type { Insights } from '@/types/api';
import { ActionList } from './ActionList';

/** Priority, intervention type and recommended actions for one state. */
export function StateActionsPanel({ stateId, year }: { stateId: number; year: number | null }) {
  const { data, error, loading, reload } = useApi<Insights>(year ? `/insights?year=${year}&stateId=${stateId}` : null);
  const s = data?.states[0];
  return (
    <Panel
      title="Recommended actions"
      description="Rule-based recommendations from this state's indicators and project records, benchmarked against national averages."
      actions={<Link href="/insights" className="whitespace-nowrap text-[0.8125rem] font-medium text-navy-600 hover:underline">How priorities work</Link>}
    >
      {error && <ErrorBlock message={error.message} onRetry={reload} />}
      {!data && loading && <LoadingBlock rows={2} />}
      {s && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
          <dl className="space-y-3 text-[0.8125rem]">
            <div>
              <dt className="text-xs text-muted">National priority</dt>
              <dd className="mt-0.5 flex items-center gap-2">
                <span className="num text-2xl font-semibold text-ink">{s.rank ? `#${s.rank}` : '—'}</span>
                <span className="text-muted">of {data.rankedStates}</span>
                {s.tier && <Badge tone={TIER_STYLE[s.tier].badge}>{TIER_STYLE[s.tier].label}</Badge>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Priority score</dt>
              <dd className="num mt-0.5 font-semibold text-ink">{s.score === null ? 'Not scored' : `${s.score.toFixed(1)} / 100`}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Intervention type</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-ink">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEGMENT_STYLE[s.segment].color }} aria-hidden />
                {SEGMENT_STYLE[s.segment].label}
              </dd>
              <dd className="mt-1 text-xs leading-relaxed text-muted">{data.segments.find((g) => g.segment === s.segment)?.description}</dd>
            </div>
          </dl>
          <ActionList actions={s.actions} />
        </div>
      )}
    </Panel>
  );
}
