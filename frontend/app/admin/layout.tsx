import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { LoadingBlock } from '@/components/shared/StateMessage';
import { AuthProvider } from '@/context/AuthContext';

export const metadata: Metadata = { title: { default: 'Administration', template: '%s · NEIP Admin' }, robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider fallback={<div className="mx-auto max-w-md p-10"><LoadingBlock label="Verifying session…" /></div>}>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
