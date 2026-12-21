import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface PanelProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
  id?: string;
}

/** The standard bordered container for a section, chart or table. */
export function Panel({ title, description, actions, footer, className, bodyClassName, children, id }: PanelProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={title ? headingId : undefined} className={cn('min-w-0 rounded-[5px] border border-line bg-surface', className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            {title && <h2 id={headingId} className="text-[0.9375rem] font-semibold leading-6 text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[0.8125rem] leading-5 text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
      {footer && <footer className="border-t border-line px-4 py-2.5 text-xs text-muted">{footer}</footer>}
    </section>
  );
}
