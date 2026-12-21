/** Display formatting. Missing values always render as an em dash, never as 0. */

export const MISSING = '—';

const nf = (digits: number) => new Intl.NumberFormat('en-NG', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function fmtNumber(v: number | null | undefined, digits = 0): string {
  return v === null || v === undefined || Number.isNaN(v) ? MISSING : nf(digits).format(v);
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  return v === null || v === undefined ? MISSING : `${nf(digits).format(v)}%`;
}

export function fmtMillions(v: number | null | undefined, digits = 1): string {
  return v === null || v === undefined ? MISSING : `${nf(digits).format(v)}m`;
}

export function fmtKw(v: number | null | undefined): string {
  if (v === null || v === undefined) return MISSING;
  return v >= 1000 ? `${nf(2).format(v / 1000)} MW` : `${nf(0).format(v)} kW`;
}

export function fmtTariff(v: number | null | undefined): string {
  return v === null || v === undefined ? MISSING : `₦${nf(2).format(v)}/kWh`;
}

export function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return MISSING;
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime && { hour: '2-digit', minute: '2-digit' }),
  });
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString('en-NG')} ${n === 1 ? one : many}`;
}
