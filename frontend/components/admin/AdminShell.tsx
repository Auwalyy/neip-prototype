'use client';

import { Database, FileClock, LayoutDashboard, LogOut, Menu, Upload, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LogoMark } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/cn';

const ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/datasets', label: 'Datasets', icon: Database, exact: true },
  { href: '/admin/datasets/upload', label: 'Upload dataset', icon: Upload, exact: true, writeOnly: true },
  { href: '/admin/import-logs', label: 'Import logs', icon: FileClock, exact: true },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { admin, logout, canWrite } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const active = (href: string) => pathname === href || (href === '/admin/datasets' && /^\/admin\/datasets\/\d+/.test(pathname));

  const nav = (
    <nav aria-label="Administration" className="flex flex-col gap-0.5">
      {ITEMS.filter((i) => canWrite || !i.writeOnly).map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined}
          className={cn('flex items-center gap-2.5 rounded-[3px] px-3 py-2 text-[0.8125rem] font-medium', active(href) ? 'bg-navy-700 text-white' : 'text-navy-100 hover:bg-navy-800 hover:text-white')}>
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );

  const account = (
    <div className="border-t border-navy-800 pt-3 text-xs">
      <p className="truncate font-medium text-white">{admin.name}</p>
      <p className="truncate text-navy-100">{admin.email}</p>
      <p className="mt-0.5 text-navy-100">Role: {admin.role === 'ADMIN' ? 'Administrator' : 'Analyst (read-only)'}</p>
      <button type="button" onClick={() => void logout()} className="mt-3 inline-flex items-center gap-1.5 rounded-[3px] px-2 py-1.5 text-navy-100 hover:bg-navy-800 hover:text-white">
        <LogOut className="h-3.5 w-3.5" aria-hidden /> Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="hidden flex-col justify-between bg-navy-900 p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div>
          <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-3 text-white">
            <LogoMark size={30} />
            <span>
              <span className="block text-[0.9375rem] font-semibold tracking-wide">NEIP</span>
              <span className="text-[0.6875rem] text-navy-100">Data administration</span>
            </span>
          </Link>
          {nav}
        </div>
        <div className="space-y-3">
          <Link href="/" className="block px-3 text-xs text-navy-100 hover:text-white">View public dashboard ↗</Link>
          {account}
        </div>
      </aside>

      <header className="sticky top-0 z-[1000] flex h-14 items-center justify-between bg-navy-900 px-4 text-white lg:hidden">
        <Link href="/admin" className="flex items-center gap-2 text-sm font-semibold">
          <LogoMark size={26} ticks={false} />
          NEIP · Admin
        </Link>
        <button type="button" className="rounded-[3px] p-1.5 hover:bg-navy-800" aria-expanded={open} aria-controls="admin-mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>
      </header>
      {open && (
        <div id="admin-mobile-nav" className="sticky top-14 z-[999] space-y-3 bg-navy-900 px-4 pb-4 lg:hidden">
          {nav}
          {account}
        </div>
      )}

      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
