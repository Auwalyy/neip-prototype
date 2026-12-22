'use client';

import { useState, type ReactNode } from 'react';
import { Panel } from '@/components/shared/Panel';
import { SegmentedControl } from '@/components/shared/SegmentedControl';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/shared/StateMessage';

interface ChartFrameProps {
  title: string;
  description?: ReactNode;
  /** Units / method note shown under the chart. */
  footnote?: ReactNode;
  controls?: ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  empty?: boolean;
  emptyMessage?: string;
  chart: ReactNode;
  table: ReactNode;
  className?: string;
}

/** A chart with a title, units, loading/empty/error states, and an equivalent table view. */
export function ChartFrame({ title, description, footnote, controls, loading, error, onRetry, empty, emptyMessage, chart, table, className }: ChartFrameProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <Panel
      title={title}
      description={description}
      className={className}
      actions={
        <>
          {controls}
          <SegmentedControl label={`${title} view`} value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />
        </>
      }
      footer={footnote}
    >
      {error ? (
        <ErrorBlock message={error} onRetry={onRetry} />
      ) : loading ? (
        <LoadingBlock rows={5} className="py-6" />
      ) : empty ? (
        <EmptyBlock title={emptyMessage ?? 'No records match the current filters.'} />
      ) : view === 'chart' ? (
        <>
          {/* The table is also present, visually hidden, so screen readers and non-JS readers get the values. */}
          <div aria-hidden>{chart}</div>
          <div className="sr-only">{table}</div>
        </>
      ) : (
        <div className="max-h-[480px] overflow-auto">{table}</div>
      )}
    </Panel>
  );
}
