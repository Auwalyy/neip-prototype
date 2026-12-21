/** Thin fetch wrapper for the NEIP API. All calls are same-origin (/api/v1). */

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface ApiEnvelope<T, M = Record<string, unknown>> {
  data: T;
  meta?: M;
}

export type QueryValue = string | number | boolean | null | undefined | (string | number)[];

export function buildQuery(params: Record<string, QueryValue>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) {
      if (v.length) sp.set(k, v.join(','));
    } else sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

async function parseError(res: Response): Promise<ApiRequestError> {
  try {
    const body = await res.json();
    if (body?.error) return new ApiRequestError(res.status, body.error.code, body.error.message, body.error.details);
  } catch {
    /* non-JSON error body */
  }
  const msg = res.status >= 500 ? 'The data service is unavailable. Please try again shortly.' : `Request failed (${res.status})`;
  return new ApiRequestError(res.status, 'HTTP_ERROR', msg);
}

export async function apiFetch<T, M = Record<string, unknown>>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<ApiEnvelope<T, M>> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      credentials: 'same-origin',
      ...rest,
      headers: { Accept: 'application/json', ...(json !== undefined && { 'Content-Type': 'application/json' }), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Could not reach the data service. Check your connection.');
  }
  if (!res.ok) throw await parseError(res);
  return res.json();
}

/** For endpoints that return a bare document (GeoJSON) rather than an envelope. */
export async function apiFetchRaw<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/api/v1${path}`, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw await parseError(res);
  return res.json();
}
