import type { ReactNode } from 'react';
import { DemoDataBanner } from '@/components/layout/DemoDataBanner';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <DemoDataBanner />
      <main id="main" className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-6">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
