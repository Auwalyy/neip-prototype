'use client';

import { X } from 'lucide-react';

/** Multi-select for states: choose from a list, remove via chips. */
export function StatePicker({ id, options, selected, onChange, label = 'States' }: { id: string; options: { id: number; name: string }[]; selected: number[]; onChange: (ids: number[]) => void; label?: string }) {
  const remaining = options.filter((o) => !selected.includes(o.id));
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <select id={id} className="field" value="" onChange={(e) => e.target.value && onChange([...selected, Number(e.target.value)])}>
        <option value="">{selected.length ? 'Add another state…' : 'All states — add to filter…'}</option>
        {remaining.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {selected.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Selected states">
          {selected.map((sid) => {
            const name = options.find((o) => o.id === sid)?.name ?? `#${sid}`;
            return (
              <li key={sid}>
                <button type="button" onClick={() => onChange(selected.filter((s) => s !== sid))} className="inline-flex items-center gap-1 rounded-[3px] border border-navy-100 bg-navy-50 px-2 py-0.5 text-xs font-medium text-navy-800 hover:bg-navy-100" aria-label={`Remove ${name}`}>
                  {name} <X className="h-3 w-3" aria-hidden />
                </button>
              </li>
            );
          })}
          <li><button type="button" className="px-1 text-xs text-muted underline hover:text-ink" onClick={() => onChange([])}>Clear</button></li>
        </ul>
      )}
    </div>
  );
}
