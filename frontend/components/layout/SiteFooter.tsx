import Link from 'next/link';
import { LogoMark } from '@/components/brand/Logo';

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-6 text-xs leading-5 text-muted sm:px-6 md:flex-row md:justify-between">
        <div className="max-w-2xl space-y-1">
          <p className="flex items-center gap-2 font-medium text-ink">
            <LogoMark size={20} ticks={false} />
            NEIP — Nigeria Energy Intelligence Platform (prototype)
          </p>
          <p>
            Indicators and project records currently loaded are synthetic demonstration data for software testing and are not official statistics.
            State boundaries: geoBoundaries (GRID3 Nigeria State Boundaries, 2022), CC BY 4.0. Project maps use OpenStreetMap tiles © OpenStreetMap contributors.
          </p>
        </div>
        <nav aria-label="Footer" className="flex shrink-0 gap-4">
          <Link href="/about" className="hover:text-ink">Data methodology</Link>
          <Link href="/login" className="hover:text-ink">Administrator sign-in</Link>
        </nav>
      </div>
    </footer>
  );
}
