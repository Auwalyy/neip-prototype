import Link from 'next/link';
import { fmtPct } from '@/lib/format';
import type { RankedState } from '@/types/api';

function List({ title, items, tone }: { title: string; items: RankedState[]; tone: 'high' | 'low' }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-1.5 text-xs font-semibold text-muted">{title}</h3>
      <ol className="space-y-1">
        {items.map((s, i) => (
          <li key={s.stateId} className="flex items-center gap-2 text-[0.8125rem]">
            <span className="num w-4 text-right text-xs text-subtle">{i + 1}</span>
            <Link href={`/states/${s.stateId}`} className="min-w-0 flex-1 truncate text-ink hover:text-navy-600 hover:underline">{s.stateName}</Link>
            <span className={`num font-semibold ${tone === 'high' ? 'text-energy-700' : 'text-alert-700'}`}>{fmtPct(s.value, 0)}</span>
          </li>
        ))}
        {items.length === 0 && <li className="text-xs text-muted">No data</li>}
      </ol>
    </div>
  );
}

/** Highest and lowest states for one indicator. */
export function RankingList({ ranking }: { ranking: { highest: RankedState[]; lowest: RankedState[] } }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <List title="Highest" items={ranking.highest} tone="high" />
      <List title="Lowest" items={ranking.lowest} tone="low" />
    </div>
  );
}
