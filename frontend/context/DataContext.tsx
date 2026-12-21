'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApi } from '@/hooks/useApi';
import type { ApiRequestError } from '@/lib/api';
import type { Meta } from '@/types/api';

interface DataContextValue {
  meta: Meta | undefined;
  metaError: ApiRequestError | undefined;
  metaLoading: boolean;
  /** Selected reporting year (null until metadata has loaded, or if there is no data). */
  year: number | null;
  setYear: (year: number) => void;
}

const DataContext = createContext<DataContextValue | null>(null);
const STORAGE_KEY = 'neip.reportingYear';

/** Holds platform metadata and the reporting year selected in the header. */
export function DataProvider({ children }: { children: ReactNode }) {
  const { data: meta, error, loading } = useApi<Meta>('/meta');
  const [year, setYearState] = useState<number | null>(null);

  useEffect(() => {
    if (!meta) return;
    const stored = Number(typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : NaN);
    setYearState(meta.reportingYears.includes(stored) ? stored : meta.latestYear);
  }, [meta]);

  const setYear = useCallback((y: number) => {
    setYearState(y);
    window.localStorage.setItem(STORAGE_KEY, String(y));
  }, []);

  const value = useMemo(() => ({ meta, metaError: error, metaLoading: loading, year, setYear }), [meta, error, loading, year, setYear]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function usePlatformData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('usePlatformData must be used inside <DataProvider>');
  return ctx;
}
