// Speclet v16 section 1: our next stop, picked by Our World once the swap is complete and kept with the game.
// Pure: the seed comes from the game id (it travels in the invite), so both phones pick the same place.
import type { City } from './places/index';
import type { ExploreEntry } from './explore';

/** Our next stop, as the shared post and the ending show it: always picked by Our World. */
export type NextStop = { place: City; how: 'world' };

/** What the game remembers: the place, and its state when it was picked (a change of state picks again). */
export type StoredStop = { id: number; state: 'one' | 'neither' };

/** 1: a ○ dream we both named. 2: a ◉ place one of us can show the other. 3: a ○ dream only one of us named. */
export const stopTier = (e: ExploreEntry): 1 | 2 | 3 => (e.state === 'neither' && e.bothDream ? 1 : e.state === 'one' ? 2 : 3);

/** A whole number from a string (FNV-1a), for a seed both phones share. */
export function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * The next stop: kept while the place stored before is still on our list in the same state; otherwise picked at
 * random (from the seed) within the highest tier that has any places. Never a ★ place, never one ticked off as
 * "We went". Nothing to explore: no next stop.
 */
export function pickNextStop(entries: ExploreEntry[], seed: string, previous?: StoredStop): ExploreEntry | undefined {
  const open = entries.filter(e => !e.went);
  if (previous) {
    const kept = open.find(e => e.place.id === previous.id && e.state === previous.state);
    if (kept) return kept;
  }
  if (!open.length) return undefined;
  const best = Math.min(...open.map(stopTier));
  // ordered by place id, so the order of the list on either phone doesn't change the pick
  const pool = open.filter(e => stopTier(e) === best).sort((x, y) => x.place.id - y.place.id);
  return pool[seedOf(`${seed}:next`) % pool.length];
}

/** The origin line under the next stop: whose place it is, in our voice. */
export function stopOrigin(e: Pick<ExploreEntry, 'bothDream' | 'state' | 'been' | 'ask'>, names: [string, string], copy: {
  dreamWeShare: string; toShow: (who: string, other: string) => string; someday: (who: string) => string;
}): string {
  if (e.bothDream) return copy.dreamWeShare;
  if (e.state === 'one') {
    const who = e.been ?? e.ask, other = names.find(n => n !== who) ?? names[1];
    return copy.toShow(who, other);
  }
  return copy.someday(e.ask);
}
