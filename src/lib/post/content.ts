// Speclet v14: what the shared post says, for friends who have never played. Pure: no drawing here.
import { copy } from '../../data/copy';
import type { City } from '../places/index';
import type { ExploreEntry } from '../explore';
import type { Decision } from '../picks';

export type Counts = { together: number; one: number; neither: number };

/**
 * "18 places together · 5 to show each other · 4 for someday": always in this order, leaving out any count of 0
 * ("1 place together" for one). All three 0: no line (an empty array).
 */
export function statsParts(c: Counts): string[] {
  const parts: string[] = [];
  if (c.together) parts.push(copy.postTogether(c.together));
  if (c.one) parts.push(copy.postToShow(c.one));
  if (c.neither) parts.push(copy.postSomeday(c.neither));
  return parts;
}

/** A place as friends will read it: with its country when the name alone is ambiguous ("Victoria, Canada"). */
export function placeName(c: City, isAmbiguous: (c: City) => boolean): string {
  return isAmbiguous(c) ? `${c.name}, ${c.country}` : c.name;
}

/**
 * The highlight line, and the one place it names (the only label on the globe). After a decision, the next stop
 * and how it was decided; before one, a dream we both named, or else the first place on our list. Nothing left:
 * no line. Place names hidden: a line that names no place (the place's marker still glows; it just has no label).
 */
export function postHighlight(entries: ExploreEntry[], o: { decision?: Decision; showPlace: boolean; isAmbiguous: (c: City) => boolean }):
  { line: string; place: City } | undefined {
  const name = (c: City) => placeName(c, o.isAmbiguous);
  if (o.decision) {
    const p = o.decision.place;
    const line = !o.showPlace ? copy.nextStopSomewhere
      : o.decision.how === 'same' ? copy.postNextSame(name(p)) : o.decision.how === 'globe' ? copy.postNextGlobe(name(p))
        : o.decision.how === 'spin' ? copy.postNextSpin(name(p)) : copy.postNextChosen(name(p));
    return { line, place: p };
  }
  const open = entries.filter(e => !e.went);
  if (!open.length) return undefined;
  const dream = open.find(e => e.bothDream);
  if (dream) return { line: o.showPlace ? copy.postDream(name(dream.place)) : copy.postDreamHidden, place: dream.place };
  return { line: o.showPlace ? copy.postNextOnList(name(open[0].place)) : copy.postListHidden, place: open[0].place };
}
