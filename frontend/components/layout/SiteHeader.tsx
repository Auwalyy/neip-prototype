'use client';

import { BarChart3, Info, LayoutDashboard, Lightbulb, Map as MapIcon, Menu, X, Zap, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { DatasetStatus } from './DatasetStatus';
import { YearSelector } from './YearSelector';

export const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/insights', label: 'Insights', icon: Lightbulb },
  { href: '/states', label: 'State Intelligence', icon: MapIcon },
  { href: '/projects', label: 'Energy Projects', icon: Zap },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/about', label: 'About & Methodology', icon: Info },
];

export function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Wordmark() {
  return (
    <Link
      href="/"
      className="group flex min-w-0 items-center gap-3 rounded-[4px] text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      aria-label="NEIP — Nigeria Energy Intelligence Platform, home"
    >
      <svg width="30" height="30" viewBox="0 0 26 26" className="shrink-0" aria-hidden>
        <rect x="0.5" y="0.5" width="25" height="25" rx="5" fill="#12305a" stroke="#7fb59a" />
        <path d="M7 19V7l6 8V7M15 19h4M15 13h3M15 7h4" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="square" />
      </svg>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-base font-semibold tracking-[0.08em]">NEIP</span>
        <span className="hidden truncate text-[0.6875rem] tracking-wide text-navy-100/75 sm:block">
          Nigeria Energy Intelligence Platform
        </span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-[1000] bg-navy-900 text-white shadow-[0_1px_0_rgba(255,255,255,0.06),0_6px_16px_-10px_rgba(8,22,39,0.6)]">
      {/* Tier 1: identity and data context */}
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />

        <div className="hidden shrink-0 items-center gap-3 md:flex">
          <DatasetStatus />
          <span className="h-6 w-px bg-white/15" aria-hidden />
          <YearSelector />
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>
      </div>

      {/* Tier 2: section navigation; labels never wrap, the row scrolls if space runs out */}
      <div className="hidden border-t border-white/10 bg-navy-950/60 md:block">
        <nav aria-label="Main" className="mx-auto max-w-[1400px] px-2 sm:px-4">
          <ul className="no-scrollbar flex items-stretch gap-1 overflow-x-auto">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href} className="shrink-0">
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex h-12 items-center gap-2 whitespace-nowrap px-3.5 text-[0.8125rem] font-medium tracking-[0.01em] transition-colors',
                      'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white',
                      'after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors',
                      active
                        ? 'text-white after:bg-[#7fb59a]'
                        : 'text-navy-100/75 after:bg-transparent hover:text-white hover:after:bg-white/25',
                    )}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-[#7fb59a]' : 'opacity-80')} aria-hidden />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-nav" className="border-t border-white/10 bg-navy-900 md:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-[1400px] px-3 py-3">
            <ul className="flex flex-col gap-0.5">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-[6px] border-l-[3px] px-3 py-3 text-sm',
                        active ? 'border-[#7fb59a] bg-white/10 font-medium text-white' : 'border-transparent text-navy-100 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-[#7fb59a]' : 'opacity-80')} aria-hidden />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-col items-start gap-3 border-t border-white/10 px-3 pt-4 pb-1">
              <DatasetStatus />
              <YearSelector id="reporting-year-mobile" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
