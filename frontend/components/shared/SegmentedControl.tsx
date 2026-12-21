'use client';

import { cn } from '@/lib/cn';

interface Option<T extends string> {
  value: T;
  label: string;
}

/** Accessible single-choice toggle (radio group semantics). */
export function SegmentedControl<T extends string>({ options, value, onChange, label, className }: { options: Option<T>[]; value: T; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex max-w-full overflow-x-auto rounded-[5px] border border-line-strong bg-surface p-0.5', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-7 shrink-0 rounded-[3px] px-2.5 text-[0.8125rem] font-medium transition-colors',
              active ? 'bg-navy-900 text-white' : 'text-muted hover:bg-canvas hover:text-ink',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
