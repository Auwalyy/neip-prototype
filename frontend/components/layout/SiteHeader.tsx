'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { DatasetStatus } from './DatasetStatus';
import { YearSelector } from './YearSelector';

export const NAV_ITEMS = [
  { href: '/', label: 'Overview' },
  { href: '/states', label: 'State Intelligence' },
  { href: '/projects', label: 'Energy Projects' },
  { href: '/analytics', label: 'Analytics' },
  { href: '/about', label: 'About & Methodology' },
];

export function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-white" aria-label="NEIP — Nigeria Energy Intelligence Platform, home">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <rect x="0.5" y="0.5" width="25" height="25" rx="4" fill="none" stroke="#7fb59a" />
        <path d="M7 19V7l6 8V7M15 19h4M15 13h3M15 7h4" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="square" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[0.9375rem] font-semibold tracking-wide">NEIP</span>
        <span className="mt-0.5 hidden text-[0.6875rem] text-navy-100 sm:block">Nigeria Energy Intelligence Platform</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-[1000] bg-navy-900 text-white">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
        <Wordmark />
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                  className={cn(
                    'rounded-[3px] px-3 py-1.5 text-[0.8125rem] font-medium transition-colors',
                    isActive(pathname, item.href) ? 'bg-navy-700 text-white' : 'text-navy-100 hover:bg-navy-800 hover:text-white',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-4 md:flex">
          <DatasetStatus />
          <YearSelector />
        </div>
        <button
          type="button"
          className="rounded-[3px] p-1.5 text-white hover:bg-navy-800 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-navy-800 bg-navy-900 lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-[1400px] px-4 py-2 sm:px-6">
            <ul className="flex flex-col">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                    className={cn('block rounded-[3px] px-3 py-2.5 text-sm', isActive(pathname, item.href) ? 'bg-navy-700 font-medium' : 'text-navy-100 hover:bg-navy-800')}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-col gap-3 border-t border-navy-800 px-3 py-3 md:hidden">
              <DatasetStatus />
              <YearSelector id="reporting-year-mobile" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
