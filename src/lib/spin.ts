// Speclet v15 section 6: Spin the globe. Pure: the random number comes in from outside.
import type { ExploreEntry } from './explore';

/** The places the globe can land on: ◉/○ places not yet visited and not turned down this session. */
export const spinCandidates = (entries: ExploreEntry[], turnedDown: number[]): ExploreEntry[] =>
  entries.filter(e => !e.went && !turnedDown.includes(e.place.id));

/** A place both of us dream of counts twice. */
export const spinWeight = (e: ExploreEntry) => (e.bothDream ? 2 : 1);

/** Where the globe lands for a random number in [0, 1): weighted, never a turned-down place. None left: undefined. */
export function spinPick(entries: ExploreEntry[], turnedDown: number[], random: number): ExploreEntry | undefined {
  const pool = spinCandidates(entries, turnedDown);
  const total = pool.reduce((s, e) => s + spinWeight(e), 0);
  let at = Math.min(Math.max(random, 0), 0.999999) * total;
  for (const e of pool) {
    at -= spinWeight(e);
    if (at < 0) return e;
  }
  return pool[pool.length - 1];
}

/** "From Tara’s world" / "We both dream of it": whose world a place came from. */
export const spinOrigin = (e: ExploreEntry, fromWorld: (who: string) => string, both: string) =>
  e.bothDream || e.ask === 'each other' ? both : fromWorld(e.ask);
