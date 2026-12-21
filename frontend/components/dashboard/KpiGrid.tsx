import { StatCard } from '@/components/shared/StatCard';
import { fmtMillions, fmtNumber, fmtPct } from '@/lib/format';
import type { Overview } from '@/types/api';

function coverage(n: number, total: number) {
  return n === total ? `All ${total} states reporting` : `${n} of ${total} states reporting`;
}

/** The eight headline metrics, all computed server-side from stored indicator records. */
export function KpiGrid({ kpis, scopeLabel }: { kpis: Overview['kpis']; scopeLabel?: string }) {
  const t = kpis.totalStates;
  return (
    <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-[5px] border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="States covered" value={`${kpis.statesCovered}`} unit={`of ${t}`} note={scopeLabel ? `States in the ${scopeLabel} zone` : '36 states and the FCT'} />
      <StatCard label="Electricity access" value={fmtPct(kpis.electricityAccessPct.value)} note={`Population-weighted · simple mean ${fmtPct(kpis.electricityAccessSimpleAvgPct.value)}`} />
      <StatCard label="Population represented" value={fmtMillions(kpis.populationMillions.value)} note={coverage(kpis.populationMillions.coverage, t)} />
      <StatCard label="Population without access" value={fmtMillions(kpis.populationWithoutAccessMillions.value)} note="Σ population × (1 − access)" />
      <StatCard label="Grid supply reliability" value={fmtPct(kpis.gridSupplyReliabilityPct.value)} note={`Population-weighted · simple mean ${fmtPct(kpis.gridSupplyReliabilitySimpleAvgPct.value)}`} />
      <StatCard label="Clean cooking access" value={fmtPct(kpis.cleanCookingAccessPct.value)} note={`Population-weighted · ${coverage(kpis.cleanCookingAccessPct.coverage, t)}`} />
      <StatCard label="Mini-grid sites" value={fmtNumber(kpis.miniGridSites.value)} note="Total recorded sites" />
      <StatCard label="Solar public facility projects" value={fmtNumber(kpis.solarPublicFacilityProjects.value)} note="Total recorded projects" />
    </dl>
  );
}
