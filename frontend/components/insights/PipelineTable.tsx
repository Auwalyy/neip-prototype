import Link from 'next/link';
import { Badge } from '@/components/shared/Badge';
import { fmtMillions, fmtNumber } from '@/lib/format';
import { TIER_STYLE } from '@/lib/insights';
import type { StateInsight } from '@/types/api';

/** For high-priority states: is there a project pipeline proportionate to the need? */
export function PipelineTable({ states, benchmark }: { states: StateInsight[]; benchmark: number | null }) {
  const rows = states.filter((s) => s.tier === 'VERY_HIGH' || s.tier === 'HIGH');
  return (
    <div className="relative overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">State</th>
            <th scope="col">Tier</th>
            <th scope="col" className="r">Without access</th>
            <th scope="col" className="r">Sites / m unserved</th>
            <th scope="col" className="r">Operational</th>
            <th scope="col" className="r">Under constr.</th>
            <th scope="col" className="r">Planned</th>
            <th scope="col" className="r">To verify</th>
            <th scope="col">Pipeline status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const active = s.projects.operational + s.projects.underConstruction;
            const thin = benchmark !== null && s.infraPerMillionUnserved !== null && s.infraPerMillionUnserved < benchmark * 0.5;
            return (
              <tr key={s.stateId}>
                <td className="whitespace-nowrap"><Link href={`/states/${s.stateId}`} className="font-medium text-navy-600 hover:underline">{s.stateName}</Link></td>
                <td>{s.tier && <Badge tone={TIER_STYLE[s.tier].badge}>{TIER_STYLE[s.tier].label}</Badge>}</td>
                <td className="r num">{fmtMillions(s.unservedMillions, 2)}</td>
                <td className={`r num ${thin ? 'font-semibold text-alert-700' : ''}`}>{fmtNumber(s.infraPerMillionUnserved, 1)}</td>
                <td className="r num">{s.projects.operational}</td>
                <td className="r num">{s.projects.underConstruction}</td>
                <td className="r num">{s.projects.planned}</td>
                <td className="r num">{s.projects.needsVerification}</td>
                <td className="whitespace-nowrap">
                  {active === 0
                    ? <Badge tone="red">No active projects</Badge>
                    : thin ? <Badge tone="amber">Thin coverage</Badge> : <Badge tone="green">Active pipeline</Badge>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
