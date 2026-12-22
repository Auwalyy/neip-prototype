'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { Badge } from '@/components/shared/Badge';
import { cn } from '@/lib/cn';
import { fmtMillions, fmtPct } from '@/lib/format';
import { COMPONENT_LABELS, SEGMENT_STYLE, TIER_STYLE } from '@/lib/insights';
import type { StateInsight } from '@/types/api';
import { ActionList } from './ActionList';

function ScoreBar({ score, tier }: { score: number | null; tier: StateInsight['tier'] }) {
  if (score === null || !tier) return <span className="text-xs text-muted">Not scored</span>;
  return (
    <div className="flex items-center gap-2">
      <span className="num w-9 text-right text-[0.8125rem] font-semibold text-ink">{score.toFixed(0)}</span>
      <span className="h-2 w-20 overflow-hidden rounded-full bg-line" aria-hidden>
        <span className="block h-full rounded-full" style={{ width: `${score}%`, background: TIER_STYLE[tier].bar }} />
      </span>
    </div>
  );
}

function Breakdown({ s }: { s: StateInsight }) {
  return (
    <dl className="grid gap-1.5">
      {COMPONENT_LABELS.map(({ key, label }) => {
        const v = s.components[key];
        return (
          <div key={key} className="grid grid-cols-[9.5rem_1fr_2.5rem] items-center gap-2 text-xs">
            <dt className="text-muted">{label}</dt>
            <dd className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
              {v !== null && <span className="block h-full rounded-full bg-navy-600" style={{ width: `${v}%` }} />}
            </dd>
            <dd className="num text-right text-ink">{v === null ? '—' : v.toFixed(0)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** States ranked by priority score; each row expands to its score breakdown and recommended actions. */
export function PriorityTable({ states, limit }: { states: StateInsight[]; limit?: number }) {
  const [open, setOpen] = useState<number | null>(states[0]?.stateId ?? null);
  const [showAll, setShowAll] = useState(false);
  const visible = limit && !showAll ? states.slice(0, limit) : states;

  return (
    <div>
      <div className="relative overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col" className="r">Rank</th>
              <th scope="col">State</th>
              <th scope="col">Priority score</th>
              <th scope="col">Tier</th>
              <th scope="col" className="r">Without access</th>
              <th scope="col">Action segment</th>
              <th scope="col">Top recommendation</th>
              <th scope="col"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => {
              const expanded = open === s.stateId;
              const seg = SEGMENT_STYLE[s.segment];
              return (
                <Fragment key={s.stateId}>
                  <tr className={cn(expanded && 'bg-navy-50/60')}>
                    <td className="r num font-semibold">{s.rank || '—'}</td>
                    <td className="whitespace-nowrap">
                      <Link href={`/states/${s.stateId}`} className="font-medium text-navy-600 hover:underline">{s.stateName}</Link>
                      <span className="ml-1.5 text-xs text-muted">{s.regionCode}</span>
                    </td>
                    <td><ScoreBar score={s.score} tier={s.tier} /></td>
                    <td>{s.tier ? <Badge tone={TIER_STYLE[s.tier].badge}>{TIER_STYLE[s.tier].label}</Badge> : '—'}</td>
                    <td className="r num">{fmtMillions(s.unservedMillions, 2)}</td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[0.8125rem]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: seg.color }} aria-hidden />
                        {seg.short}
                      </span>
                    </td>
                    <td className="min-w-[14rem] text-[0.8125rem]">{s.actions[0]?.title ?? <span className="text-muted">No flags</span>}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setOpen(expanded ? null : s.stateId)}
                        aria-expanded={expanded}
                        aria-controls={`insight-${s.stateId}`}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-[4px] px-2 py-1 text-xs font-medium text-navy-600 hover:bg-navy-50"
                      >
                        {expanded ? 'Hide' : 'Why?'}
                        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} aria-hidden />
                        <span className="sr-only"> {s.stateName}</span>
                      </button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`insight-${s.stateId}`}>
                      <td colSpan={8} className="bg-navy-50/40">
                        <div className="grid gap-5 py-2 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Score breakdown (0–100, higher = more need)</p>
                            <Breakdown s={s} />
                            <p className="mt-3 text-xs text-muted">
                              Access {fmtPct(s.electricityAccessPct)} · reliability {fmtPct(s.gridSupplyReliabilityPct)} · clean cooking {fmtPct(s.cleanCookingAccessPct)}
                              {' '}· {s.projects.total} project{s.projects.total === 1 ? '' : 's'} recorded ({s.projects.operational + s.projects.underConstruction} active)
                              {s.completeness < 1 && ` · ${Math.round(s.completeness * 100)}% of inputs available`}
                            </p>
                          </div>
                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Recommended actions</p>
                            <ActionList actions={s.actions} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {limit && states.length > limit && (
        <div className="border-t border-line px-4 py-3 text-center">
          <button type="button" className="btn btn-secondary" onClick={() => setShowAll((v) => !v)}>
            {showAll ? `Show top ${limit} only` : `Show all ${states.length} states`}
          </button>
        </div>
      )}
    </div>
  );
}
