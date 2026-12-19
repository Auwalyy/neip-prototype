import type { Prisma } from '@prisma/client';

/** Convert a Prisma Decimal / number / null to a JS number or null. */
export function num(value: Prisma.Decimal | number | bigint | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function round(value: number | null, digits = 2): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
