// Speclet v14, v16: what the shared post says, for friends who have never played. Pure: no drawing here.
import { copy } from '../../data/copy';
import type { City } from '../places/index';
import type { ExploreEntry } from '../explore';
import { stopOrigin } from '../nextStop';

export type Counts = { together: number; one: number; neither: number };
export type StatPart = { state: keyof Counts; text: string };

/**
 * "✦ 16 together ◉ 7 to show each other ○ 5 someday": always in this order, each count after its marker (drawn as
 * on the globe), leaving out any count of 0 ("1 place together" for one). All three 0: no line (an empty array).
 */
export function statsParts(c: Counts): StatPart[] {
  const parts: StatPart[] = [];
  if (c.together) parts.push({ state: 'together', text: copy.postTogether(c.together) });
  if (c.one) parts.push({ state: 'one', text: copy.postToShowCount(c.one) });
  if (c.neither) parts.push({ state: 'neither', text: copy.postSomeday(c.neither) });
  return parts;
}

/** A place as friends will read it: with its country when the name alone is ambiguous ("Victoria, Canada"). */
export function placeName(c: City, isAmbiguous: (c: City) => boolean): string {
  return isAmbiguous(c) ? `${c.name}, ${c.country}` : c.name;
}

/** The next stop as the post sees it: the place, its state, and whose place it is. */
export type PostStop = Pick<ExploreEntry, 'place' | 'state' | 'bothDream' | 'ask' | 'been'>;

/**
 * The origin line under the next stop, lowercase as on the post (v17 section 3): "a dream we share", "Tara's to show
 * Ravi", "on Tara's someday list". With names hidden: "one of us is showing the other", "on one of our someday lists".
 */
export function postOrigin(e: PostStop, names: [string, string], showNames: boolean): string {
  if (e.bothDream) return copy.postDreamShare;
  if (!showNames) return e.state === 'one' ? copy.postShowingHidden : copy.postSomedayHidden;
  return stopOrigin(e, names, { dreamWeShare: copy.postDreamShare, toShow: copy.postToShow, someday: copy.postOnSomeday });
}

/**
 * The highlight, on two lines (v17 section 3): the heart and "Next stop: Edinburgh", then the origin line. No next
 * stop: no highlight. Place names hidden: "Next stop: somewhere new" (the heart still marks the place).
 */
export function postHighlight(o: { next?: PostStop; showPlace: boolean; showNames: boolean; names: [string, string]; isAmbiguous: (c: City) => boolean }):
  { line: string; sub: string; place: City } | undefined {
  if (!o.next) return undefined;
  return {
    line: o.showPlace ? copy.postNext(placeName(o.next.place, o.isAmbiguous)) : copy.nextStopSomewhere,
    sub: postOrigin(o.next, o.names, o.showNames), place: o.next.place,
  };
}

/** The text that goes with the shared video (v17 section 5): WhatsApp and X use it as the caption, with the link. */
export function shareCaption(o: { next?: PostStop; showPlace: boolean; showNames: boolean; names: [string, string]; isAmbiguous: (c: City) => boolean }, url: string): string {
  if (!o.next || !o.showPlace) return copy.captionPlain(url);
  return copy.captionNext(placeName(o.next.place, o.isAmbiguous), postOrigin(o.next, o.names, o.showNames), url);
}
