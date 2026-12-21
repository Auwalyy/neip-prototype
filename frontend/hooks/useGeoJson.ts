'use client';

import { useEffect, useState } from 'react';
import { apiFetchRaw, ApiRequestError } from '@/lib/api';

/** Fetch a bare GeoJSON endpoint (e.g. /map/projects?...). Pass null to skip. */
export function useGeoJson<T>(path: string | null) {
  const [state, setState] = useState<{ data?: T; error?: ApiRequestError; loading: boolean }>({ loading: path !== null });
  useEffect(() => {
    if (!path) return setState({ loading: false });
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: undefined }));
    apiFetchRaw<T>(path, controller.signal)
      .then((data) => setState({ data, loading: false }))
      .catch((e: Error) => {
        if (e.name !== 'AbortError') setState({ loading: false, error: e instanceof ApiRequestError ? e : new ApiRequestError(0, 'NETWORK_ERROR', e.message) });
      });
    return () => controller.abort();
  }, [path]);
  return state;
}
