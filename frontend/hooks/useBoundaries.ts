'use client';

import type { FeatureCollection, Geometry } from 'geojson';
import { useEffect, useState } from 'react';
import { apiFetchRaw, ApiRequestError } from '@/lib/api';
import type { StateFeatureProps } from '@/types/api';

type Boundaries = FeatureCollection<Geometry, StateFeatureProps>;
let cache: Promise<Boundaries> | null = null;

/** State boundary GeoJSON from PostGIS (fetched once per page load). */
export function useBoundaries() {
  const [data, setData] = useState<Boundaries>();
  const [error, setError] = useState<ApiRequestError>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    cache ??= apiFetchRaw<Boundaries>('/map/states');
    cache
      .then((d) => active && setData(d))
      .catch((e) => {
        cache = null;
        if (active) setError(e instanceof ApiRequestError ? e : new ApiRequestError(0, 'NETWORK_ERROR', 'Could not load state boundaries.'));
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return { data, error, loading: !data && !error, retry: () => { setError(undefined); setAttempt((a) => a + 1); } };
}
