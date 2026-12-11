// Speclet v14, v16: what the shared post says, for friends who have never played. Pure: no drawing here.
import { copy } from '../../data/copy';
import type { City } from '../places/index';

export type Counts = { together: number; one: number; neither: number };
export type StatPart = { state: keyof Counts; text: string };

/**
 * "✦ 16 together ◉ 7 to show each other ○ 5 someday": always in this order, each count after its marker (drawn as
 * on the globe), leaving out any count of 0 ("1 place together" for one). All three 0: no line (an empty array).
 */
export function statsParts(c: Counts): StatPart[] {
  const parts: StatPart[] = [];
  if (c.together) parts.push({ state: 'together', text: copy.postTogether(c.together) });
  if (c.one) parts.push({ state: 'one', text: copy.postToShow(c.one) });
  if (c.neither) parts.push({ state: 'neither', text: copy.postSomeday(c.neither) });
  return parts;
}

/** A place as friends will read it: with its country when the name alone is ambiguous ("Victoria, Canada"). */
export function placeName(c: City, isAmbiguous: (c: City) => boolean): string {
  return isAmbiguous(c) ? `${c.name}, ${c.country}` : c.name;
}

/**
 * The highlight (v16 section 6), on two lines: the heart and "Next stop: Edinburgh", then "picked by Our World".
 * No next stop: no highlight. Place names hidden: "Next stop: somewhere new" (the heart still marks the place).
 */
export function postHighlight(o: { next?: City; showPlace: boolean; isAmbiguous: (c: City) => boolean }):
  { line: string; sub: string; place: City } | undefined {
  if (!o.next) return undefined;
  return { line: o.showPlace ? copy.postNext(placeName(o.next, o.isAmbiguous)) : copy.nextStopSomewhere, sub: copy.byOurWorld, place: o.next };
}
