import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'navy' | 'green' | 'amber' | 'red';

const tones: Record<Tone, string> = {
  neutral: 'bg-canvas text-muted border-line',
  navy: 'bg-navy-50 text-navy-800 border-navy-100',
  green: 'bg-energy-50 text-energy-700 border-energy-100',
  amber: 'bg-amber-50 text-amber-800 border-amber-100',
  red: 'bg-alert-50 text-alert-700 border-alert-100',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-[3px] border px-1.5 py-px text-[0.6875rem] font-semibold leading-4', tones[tone], className)}>
      {children}
    </span>
  );
}

/** Provenance class label, shown wherever data appears. */
export function ProvenanceBadge({ provenanceClass }: { provenanceClass: 'DEMO' | 'VERIFIED' }) {
  return provenanceClass === 'DEMO' ? <Badge tone="amber">DEMO DATA</Badge> : <Badge tone="green">VERIFIED</Badge>;
}
