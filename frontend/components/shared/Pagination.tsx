import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, totalPages, total, onPage, label = 'records' }: { page: number; totalPages: number; total: number; onPage: (p: number) => void; label?: string }) {
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 text-[0.8125rem] text-muted">
      <span className="num">
        {total.toLocaleString('en-NG')} {label} · page {page} of {totalPages}
      </span>
      <div className="flex gap-1">
        <button type="button" className="btn btn-secondary h-8 px-2" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className="btn btn-secondary h-8 px-2" onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
