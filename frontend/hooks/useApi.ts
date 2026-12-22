'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSeed } from '@/components/shared/ApiSeed';
import { apiFetch, ApiRequestError, type ApiEnvelope } from '@/lib/api';

export interface ApiState<T, M> {
  data: T | undefined;
  meta: M | undefined;
  error: ApiRequestError | undefined;
  loading: boolean;
  reload: () => void;
}

/**
 * Fetch an API path and track loading / error state. Pass null to skip.
 * Requests are aborted when the path changes or the component unmounts, and
 * the previous data stays visible while a refetch is in flight.
 * If the server prefetched this exact path (see <ApiSeed>), the first render
 * uses that response and the initial browser request is skipped.
 */
export function useApi<T, M = Record<string, unknown>>(path: string | null): ApiState<T, M> {
  const seed = useSeed<T, M>(path);
  const [state, setState] = useState<{ data?: T; meta?: M; error?: ApiRequestError; loading: boolean }>(() =>
    seed ? { data: seed.data, meta: seed.meta, loading: false } : { loading: path !== null },
  );
  const [tick, setTick] = useState(0);
  const current = useRef(path);
  current.current = path;
  const seededPath = useRef<string | null>(seed ? path : null);

  useEffect(() => {
    if (path === null) {
      setState({ loading: false });
      return;
    }
    if (path === seededPath.current && tick === 0) {
      seededPath.current = null; // use the server response once; later changes fetch normally
      return;
    }
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: undefined }));
    apiFetch<T, M>(path, { signal: controller.signal })
      .then((res: ApiEnvelope<T, M>) => {
        if (current.current === path) setState({ data: res.data, meta: res.meta, loading: false });
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setState((s) => ({ ...s, loading: false, error: err instanceof ApiRequestError ? err : new ApiRequestError(0, 'UNKNOWN', err.message) }));
      });
    return () => controller.abort();
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload } as ApiState<T, M>;
}
