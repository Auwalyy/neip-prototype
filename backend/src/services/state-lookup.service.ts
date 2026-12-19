import { prisma } from '../config/prisma';
import { normaliseStateName, STATES } from '../data/reference';
import type { StateLookupEntry } from './dataset-validation';

/** Build a resolver that maps any accepted state spelling or code to its DB record. */
export async function buildStateResolver(): Promise<(name: string) => StateLookupEntry | undefined> {
  const states = await prisma.state.findMany({ select: { id: true, name: true, stateCode: true, isoCode: true } });
  const index = new Map<string, StateLookupEntry>();
  for (const s of states) {
    const entry = { id: s.id, name: s.name, stateCode: s.stateCode };
    index.set(normaliseStateName(s.name), entry);
    const ref = STATES.find((r) => r.name === s.name);
    for (const alias of ref?.aliases ?? []) index.set(normaliseStateName(alias), entry);
  }
  return (name: string) => index.get(normaliseStateName(name));
}
