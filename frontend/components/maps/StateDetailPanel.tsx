'use client';

import { ArrowRight, X } from 'lucide-react';
import Link from 'next/link';
import { ProvenanceBadge } from '@/components/shared/Badge';
import { ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';
import { useApi } from '@/hooks/useApi';
import { fmtDate, fmtMillions, fmtNumber, fmtPct, fmtTariff } from '@/lib/format';
import type { StateDetail } from '@/types/api';

function Row({ label, value, rank }: { label: string; value: string; rank?: { position: number; of: number } | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="text-right">
        <span className="num text-sm font-semibold text-ink">{value}</span>
        {rank && <span className="num ml-1.5 text-xs text-subtle">#{rank.position} of {rank.of}</span>}
      </dd>
    </div>
  );
}

/** Indicators for the selected state, fetched from /states/:id for the active year. */
export function StateDetailPanel({ stateId, year, onClose }: { stateId: number; year: number | null; onClose?: () => void }) {
  const { data, error, loading, reload } = useApi<StateDetail>(`/states/${stateId}${year ? `?year=${year}` : ''}`);
  const ind = data?.indicators;
  const dataset = data?.provenance.datasets.find((d) => d.id === ind?.datasetId);

  return (
    <div aria-live="polite" className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <p className="eyebrow">Selected state</p>
          <h3 className="truncate text-lg font-semibold text-ink">{data?.name ?? '…'}</h3>
          {data && <p className="text-xs text-muted">{data.region.name} · {data.areaKm2 ? `${fmtNumber(data.areaKm2)} km²` : 'Area unavailable'}</p>}
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-ghost h-8 px-2" aria-label="Clear selected state">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="flex-1 px-4 py-2">
        {loading && !data && <LoadingBlock rows={6} className="py-3" />}
        {error && <ErrorBlock message={error.message} onRetry={reload} className="my-3" />}
        {data && !ind && (
          <p className="py-4 text-sm text-muted">No indicator record for {data.name} in {year ?? 'the selected year'}. Missing values are not estimated.</p>
        )}
        {data && ind && (
          <>
            <dl>
              <Row label="Electricity access" value={fmtPct(ind.electricityAccessPct, 0)} rank={data.ranks.electricityAccessPct} />
              <Row label="Grid supply reliability" value={fmtPct(ind.gridSupplyReliabilityPct, 0)} rank={data.ranks.gridSupplyReliabilityPct} />
              <Row label="Clean cooking access" value={fmtPct(ind.cleanCookingAccessPct, 0)} rank={data.ranks.cleanCookingAccessPct} />
              <Row label="Population (indicator)" value={fmtMillions(ind.populationMillions)} />
              <Row label="Mini-grid sites" value={fmtNumber(ind.miniGridSites)} />
              <Row label="Solar public facility projects" value={fmtNumber(ind.solarPublicFacilityProjects)} />
              <Row label="Average tariff (illustrative)" value={fmtTariff(ind.averageTariffNgnKwh)} />
              <Row label="Reporting year" value={String(ind.reportingYear)} />
            </dl>
            <div className="mt-3 space-y-1.5 rounded-[5px] bg-canvas p-3 text-xs leading-5 text-muted">
              <div className="flex items-center gap-2">
                <span className="font-medium text-ink">Provenance</span>
                <ProvenanceBadge provenanceClass={ind.provenanceClass} />
              </div>
              <p>{ind.dataStatus}</p>
              <p>Source: {ind.source}{dataset?.importedAt ? ` · imported ${fmtDate(dataset.importedAt)}` : ''}</p>
            </div>
          </>
        )}
      </div>
      {data && (
        <div className="border-t border-line px-4 py-2.5">
          <Link href={`/states/${data.id}`} className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-navy-600 hover:underline">
            Full state profile <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}
