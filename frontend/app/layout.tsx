import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { ApiSeed } from '@/components/shared/ApiSeed';
import { DataProvider } from '@/context/DataContext';
import { prefetch } from '@/lib/server-api';
import 'leaflet/dist/leaflet.css';
import './globals.css';

const plexSans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex-sans', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'NEIP — Nigeria Energy Intelligence Platform', template: '%s · NEIP' },
  description: 'Explore electricity access and energy indicators across Nigerian states. Prototype running on synthetic demonstration data.',
};

export const viewport: Viewport = { themeColor: '#0b1f3a', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const seed = await prefetch(['/meta']);
  return (
    <html lang="en-NG" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[2000] focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm">
          Skip to content
        </a>
        <ApiSeed data={seed}>
          <DataProvider>{children}</DataProvider>
        </ApiSeed>
      </body>
    </html>
  );
}
