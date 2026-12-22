import { cn } from '@/lib/cn';

/**
 * NEIP logo mark: a gauge arc (measurement, intelligence) around a lightning bolt (energy),
 * on the platform's navy tile. Decorative by default; give `title` when it stands alone.
 */
export function LogoMark({ size = 32, className, title, ticks = true }: { size?: number; className?: string; title?: string; ticks?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" fill="#12305a" stroke="#2b5287" strokeWidth="1.5" />
      <path d="M7.1 22.2A10 10 0 1 1 24.9 22.2" fill="none" stroke="#7fb59a" strokeWidth="2.4" strokeLinecap="round" />
      {ticks && <path d="M7.6 13.4l1.7.7M16 5.9v1.8M24.4 13.4l-1.7.7" stroke="#7fb59a" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />}
      <path d="M17.9 9.2 11.6 18h4.1l-1.3 7.4 6.4-9.1h-4.2z" fill="#f2b23d" stroke="#f2b23d" strokeWidth="0.6" strokeLinejoin="round" />
    </svg>
  );
}
