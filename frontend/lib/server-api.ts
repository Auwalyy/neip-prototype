/**
 * Server-side API prefetch for first render.
 *
 * Public pages fetch the data their components will ask for, on the server, so
 * the HTML that is sent already contains real figures instead of loading
 * placeholders. Responses are cached for 60 seconds (Next.js data cache). Any
 * failure is ignored: the page then falls back to fetching in the browser.
 * Only ever imported by server components.
 */
import type { ApiEnvelope } from '@/lib/api';
import type { Meta } from '@/types/api';

export type Seed = Record<string, ApiEnvelope<unknown, unknown>>;

const BACKEND_URL = (process.env.BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');
// Short enough that a dataset imported in admin reaches public pages within a minute.
const REVALIDATE_SECONDS = 60;

function request(path: string): Promise<Response> {
  return fetch(`${BACKEND_URL}/api/v1${path}`, {
    next: { revalidate: REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(8000),
    headers: { accept: 'application/json' },
  });
}

async function fetchOne(path: string): Promise<[string, ApiEnvelope<unknown, unknown>] | null> {
  try {
    const res = await request(path);
    if (!res.ok) return null;
    const body = (await res.json()) as ApiEnvelope<unknown, unknown>;
    return body && 'data' in body ? [path, body] : null;
  } catch {
    return null;
  }
}

/** Fetch several API paths in parallel; failed paths are simply left out. */
export async function prefetch(paths: (string | false | 0 | null | undefined)[]): Promise<Seed> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const results = await Promise.all(unique.map(fetchOne));
  return Object.fromEntries(results.filter((r): r is [string, ApiEnvelope<unknown, unknown>] => r !== null));
}

/**
 * True only when the API positively answers 404 for this path, so a detail page
 * can send a real "not found" status. Outages return false (the page then renders
 * and shows its own error state with a retry).
 */
export async function isMissing(path: string): Promise<boolean> {
  try {
    return (await request(path)).status === 404;
  } catch {
    return false;
  }
}

/** The year the client will select on first render: the latest year with data. */
export async function latestYear(): Promise<number | null> {
  const seed = await prefetch(['/meta']);
  const meta = seed['/meta']?.data as Meta | undefined;
  return meta?.latestYear ?? null;
}

/** Read a single search-param value from Next.js page props. */
export function param(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  return (Array.isArray(v) ? v[0] : v) ?? '';
}
