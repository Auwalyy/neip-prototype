import { legendClasses, metricDef, NO_DATA_FILL, type MapMetric } from '@/lib/metrics';

/** Legend for the selected indicator; also reports how many states lack data. */
export function MapLegend({ metric, missingCount }: { metric: MapMetric; missingCount: number }) {
  const def = metricDef(metric);
  return (
    <figure aria-label={`Legend: ${def.label}`} className="text-xs text-muted">
      <figcaption className="mb-1.5 font-medium text-ink">
        {def.label} <span className="font-normal text-muted">({def.unit})</span>
      </figcaption>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {legendClasses().map((c) => (
          <li key={c.label} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-5 rounded-[2px] border border-black/10" style={{ background: c.color }} aria-hidden />
            <span className="num">{c.label}</span>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-[2px] border border-black/10" style={{ background: `repeating-linear-gradient(45deg, ${NO_DATA_FILL} 0 3px, #f3f4f6 3px 6px)` }} aria-hidden />
          <span>No data{missingCount > 0 ? ` (${missingCount})` : ''}</span>
        </li>
      </ul>
    </figure>
  );
}
