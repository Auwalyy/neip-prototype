'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { ApiEnvelope } from '@/lib/api';

type SeedMap = Record<string, ApiEnvelope<unknown, unknown>>;

const SeedContext = createContext<SeedMap>({});

/** Provides server-prefetched API responses to `useApi` for the first render. Nested seeds merge. */
export function ApiSeed({ data, children }: { data: SeedMap; children: ReactNode }) {
  const parent = useContext(SeedContext);
  const merged = useMemo(() => ({ ...parent, ...data }), [parent, data]);
  return <SeedContext.Provider value={merged}>{children}</SeedContext.Provider>;
}

export function useSeed<T, M>(path: string | null): ApiEnvelope<T, M> | undefined {
  const seeds = useContext(SeedContext);
  return path === null ? undefined : (seeds[path] as ApiEnvelope<T, M> | undefined);
}
