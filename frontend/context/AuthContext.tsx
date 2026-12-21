'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch, ApiRequestError } from '@/lib/api';
import type { AdminUser } from '@/types/api';

interface AuthValue {
  admin: AdminUser;
  expiresAt: string;
  canWrite: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Verifies the session with /auth/me and redirects to login when it is missing or expired. */
export function AuthProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<{ admin: AdminUser; expiresAt: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ admin: AdminUser; expiresAt: string }>('/auth/me')
      .then((r) => active && setSession(r.data))
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiRequestError && err.status === 401) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}${err.code === 'TOKEN_EXPIRED' ? '&expired=1' : ''}`);
        } else setFailure(err.message);
      });
    return () => {
      active = false;
    };
  }, [router, pathname]);

  // Return to login when the token expires while the page is open.
  useEffect(() => {
    if (!session) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const t = setTimeout(() => router.replace('/login?expired=1'), Math.max(0, Math.min(ms, 2 ** 31 - 1)));
    return () => clearTimeout(t);
  }, [session, router]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login?signedOut=1');
    }
  }, [router]);

  if (failure) return <div className="p-6 text-sm text-alert-700">Could not verify your session: {failure}</div>;
  if (!session) return <>{fallback}</>;
  return <AuthContext.Provider value={{ ...session, canWrite: session.admin.role === 'ADMIN', logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
