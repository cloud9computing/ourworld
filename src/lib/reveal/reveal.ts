import { distanceKm } from '../shape/geo';
import { MERGE_KM, type Place } from '../shape/polygon';
import { isInside } from '../places/index';

export type Match = 'same' | 'region' | 'different' | 'onlyA' | 'onlyB' | 'none';

export const REGION_KM = 300;

/** v20: one answer is a state and the other a city in it ("Meghalaya" and "Shillong"): [the city, the state]. */
export function cityInRegion<T extends Place>(a?: T, b?: T): [T, T] | undefined {
  if (!a || !b) return undefined;
  return isInside(a, b) ? [a, b] : isInside(b, a) ? [b, a] : undefined;
}

/** How two answers to the same question relate. All three main outcomes get equal weight in the reveal. */
export function classify(a?: Place, b?: Place, isSmall: (cc: string) => boolean = () => false): Match {
  if (!a && !b) return 'none';
  if (!b) return 'onlyA';
  if (!a) return 'onlyB';
  if (a.id === b.id) return 'same';
  if (cityInRegion(a, b)) return distanceKm(a, b) <= MERGE_KM ? 'same' : 'region';
  // a state is a big place: another one, or a city outside it, is never the same however near its middle is
  if (!a.region && !b.region && distanceKm(a, b) <= MERGE_KM) return 'same';
  if (distanceKm(a, b) <= REGION_KM || (a.cc === b.cc && isSmall(a.cc))) return 'region';
  return 'different';
}

/** Places both people listed (within the merge distance), and places only one of them listed. */
export function compareLists<T extends Place>(a: T[], b: T[]) {
  const near = (p: T, list: T[]) => list.some(q => q.id === p.id || distanceKm(p, q) <= MERGE_KM);
  const both = a.filter(p => near(p, b));
  return { both, onlyA: a.filter(p => !near(p, b)), onlyB: b.filter(p => !near(p, a)) };
}
