// Place states (speclet v7, section 1) and the places-to-explore list built from them (v3 R4).
//
// Every place in the game has exactly one state:
//   together  ★ been together: an Act 2 answer, an Act 1 place marked "We've been together", the
//             "places we've been" and "lived together" lists, a place both named as somewhere they've
//             been, or a place ticked off as "We went"
//   one       ◉ one of you: from one partner's world (Act 1 marked "Not yet", a place they want to show
//             the other, the "places you love" list and the perfect date in "Just met"), or a dream that
//             one of them has been to
//   neither   ○ dreams: a dream neither has been to
// The most explored state wins, and places within 50 km merge, taking the most explored state.
// The places to explore (the hero number, and the rings on the large globe) are the ◉ and ○ places.
import { copy } from '../data/copy';
import type { Decision } from './picks';
import { byId, JUST_MET, originText, type BankQuestion, type Tier } from '../data/bank';
import { distanceKm } from './shape/geo';
import { MERGE_KM } from './shape/polygon';
import type { City } from './places/index';
import type { Person } from '../state/people';

import type { PlaceState } from './shape/world';
export type { PlaceState };
const RANK: Record<PlaceState, number> = { together: 0, one: 1, neither: 2 };
/** The most explored of two states. */
export const moreExplored = (x: PlaceState, y: PlaceState): PlaceState => (RANK[x] <= RANK[y] ? x : y);

export type ExploreEntry = {
  place: City;
  state: 'one' | 'neither';
  /** For the list: "where Ravi was happiest as a kid", "you both dream of it". */
  origin: string;
  /** For the poster's dream line: "where Ravi was happiest as a kid", "where you both want to go". */
  posterOrigin: string;
  /** 1 dreams both named, 2 places from one partner's world, 3 other dreams. */
  group: 1 | 2 | 3;
  /** Ticked off as "We went": kept in the list (so it can be undone) but no longer counted. */
  went: boolean;
  /** The question that produced it, and who to ask about it (the person who named it, or "each other"). */
  questionId?: number;
  ask: string;
  /** A dream both partners named: drawn a little larger on the explore globe, and double weight in Spin (v6). */
  bothDream: boolean;
};

const near = (a: { id: number; lat: number; lon: number }, b: { id: number; lat: number; lon: number }) =>
  a.id === b.id || distanceKm(a, b) <= MERGE_KM;
const nearAny = (p: City, list: City[]) => list.some(q => near(p, q));

export const beenKey = (questionId: number, role: 0 | 1) => `${questionId}:${role}`;

/** Kinds of answer that are places the answerer has been. */
const VISITED = new Set(['past', 'us', 'mine', 'show', 'backTo']);

/** Every place a person named anywhere: answers (except guesses) and lists. */
export function namedBy(p: Person, questions: BankQuestion[]): City[] {
  return [...questions.filter(q => q.kind !== 'guess').map(q => p.answers[q.id]).filter((c): c is City => !!c), ...p.together, ...p.lived];
}

/** Places a person has been: every answer except dreams and guesses, and their lists. */
function visitedBy(p: Person, questions: BankQuestion[]): City[] {
  return [...questions.filter(q => VISITED.has(q.kind)).map(q => p.answers[q.id]).filter((c): c is City => !!c), ...p.together, ...p.lived];
}

/**
 * Has the other partner named this place anywhere in their own answers? Then an Act 1 place is already shared:
 * the "Been there together?" step is skipped (R3).
 */
export function alreadyShared(place: City, other: Person, questions: BankQuestion[]): boolean {
  return nearAny(place, namedBy(other, questions));
}

type Source = { place: City; state: PlaceState; origin: string; posterOrigin: string; group: 1 | 2 | 3; order: number; isDream: boolean;
  questionId?: number; ask: string; bothDream: boolean };

export type StateArgs = { tier: Tier; questions: number[]; a: Person; b: Person; been: Record<string, boolean>; went: number[] };

/** Every place both partners named, each with its state, before merging. */
function sources(args: StateArgs): Source[] {
  const { tier, a, b, been } = args;
  const qs = args.questions.map(id => byId.get(id)).filter((q): q is BankQuestion => !!q);
  const justMet = tier === JUST_MET;
  const visA = visitedBy(a, qs), visB = visitedBy(b, qs);
  const went = new Set(args.went);
  const out: Source[] = [];

  qs.forEach((q, qi) => {
    if (q.kind === 'guess') return; // a guess is about the other person, not a place in anyone's world
    for (const [owner, other] of [[a, b], [b, a]] as [Person, Person][]) {
      const place = owner.answers[q.id];
      if (!place) continue;
      const order = qi * 2 + owner.role;
      // v12: one voice, the couple's: "where you laughed hardest" reads "where we laughed hardest"
      const origin = weVoice(originText(q, owner.name, other.name));
      const ownVisits = owner === a ? visA : visB, otherVisits = owner === a ? visB : visA;
      let state: PlaceState;
      if (q.kind === 'us' || q.kind === 'backTo') {
        state = justMet ? (nearAny(place, otherVisits) ? 'together' : 'one') : 'together';
      } else if (q.kind === 'past') {
        if (justMet) state = nearAny(place, namedBy(other, qs)) ? 'together' : 'one';
        else if (been[beenKey(q.id, owner.role)] === true) state = 'together';
        else if (been[beenKey(q.id, owner.role)] === false) state = 'one';
        // not decided on this phone (the reveal ran on the other one): shared if the other named it, else one of you
        else state = alreadyShared(place, other, qs) ? 'together' : 'one';
      } else if (q.kind === 'mine' || q.kind === 'show') {
        state = nearAny(place, otherVisits) ? 'together' : 'one';
      } else {
        // a dream (○), unless one or both of you have been there
        const mine = nearAny(place, ownVisits), theirs = nearAny(place, otherVisits);
        state = mine && theirs ? 'together' : mine || theirs ? 'one' : 'neither';
      }
      if (went.has(place.id)) state = 'together';
      const dream = q.kind === 'dream';
      const sharedDream = dream && nearAny(place, qs.filter(x => x.kind === 'dream').map(x => other.answers[x.id]).filter((c): c is City => !!c));
      out.push({
        place, state, isDream: dream, order,
        origin: sharedDream ? 'we both dream of it' : origin,
        posterOrigin: sharedDream ? 'where we both want to go' : origin,
        group: sharedDream && state === 'neither' ? 1 : state === 'one' ? 2 : 3,
        questionId: q.id, ask: sharedDream ? 'each other' : owner.name, bothDream: sharedDream,
      });
    }
  });

  // the lists: "places we've been" and "lived together" are shared; in "Just met" the list is each person's own
  const listOrder = qs.length * 2;
  for (const [owner, other] of [[a, b], [b, a]] as [Person, Person][]) {
    for (const place of [...owner.together, ...owner.lived]) {
      let state: PlaceState = justMet ? (nearAny(place, namedBy(other, qs)) ? 'together' : 'one') : 'together';
      if (went.has(place.id)) state = 'together';
      const origin = `a place ${owner.name} loves`;
      out.push({ place, state, isDream: false, order: listOrder + owner.role, origin, posterOrigin: origin, group: 2, ask: owner.name, bothDream: false });
    }
  }
  return out;
}

export type MergedPlace = Source & { members: City[] };

/** Places merged within 50 km, each with the most explored state of its members. */
export function placeStates(args: StateArgs): MergedPlace[] {
  // the most explored sources first, so each merged place is named after its most important source
  const all = sources(args).sort((x, y) => RANK[x.state] - RANK[y.state] || x.group - y.group || x.order - y.order);
  const merged: MergedPlace[] = [];
  for (const s of all) {
    const hit = merged.find(m => m.members.some(p => near(p, s.place)));
    if (hit) { if (!hit.members.some(p => p.id === s.place.id)) hit.members.push(s.place); hit.state = moreExplored(hit.state, s.state); }
    else merged.push({ ...s, members: [s.place] });
  }
  return merged;
}

/** A lookup from any place to its state (most explored of everything within 50 km). */
export function stateLookup(args: StateArgs): (p: { id: number; lat: number; lon: number }) => PlaceState | undefined {
  const merged = placeStates(args);
  return p => {
    let best: PlaceState | undefined;
    for (const m of merged) if (m.members.some(x => near(x, p))) best = best ? moreExplored(best, m.state) : m.state;
    return best;
  };
}

/**
 * The places to explore: every ◉ and ○ place, ordered dreams both named first, then places from one partner's
 * world, then other dreams (ties keep question order). Places ticked off as "We went" stay in the list, marked.
 */
export function exploreList(args: StateArgs): ExploreEntry[] {
  const open = placeStates({ ...args, went: [] }).filter(m => m.state !== 'together');
  const went = new Set(args.went);
  return open
    .sort((x, y) => x.group - y.group || x.order - y.order)
    .map(m => ({
      place: m.place, state: m.state as 'one' | 'neither', origin: m.origin, posterOrigin: m.posterOrigin, group: m.group,
      questionId: m.questionId, ask: m.ask, bothDream: m.bothDream,
      went: m.members.some(p => went.has(p.id)),
    }));
}

/** How many places are still to explore: everything not ticked off. */
export const exploreCount = (list: ExploreEntry[]) => list.filter(e => !e.went).length;
export const nextToExplore = (list: ExploreEntry[]) => list.find(e => !e.went);

/** Places the couple has been together (★), for "2,100 km from Goa" on the place card. */
export function togetherPlaces(args: StateArgs): City[] {
  return placeStates(args).filter(m => m.state === 'together').map(m => m.place);
}

/** "2,100 km from Goa": distance to the nearest place they've been together, or null if there's none. */
export function distanceLine(place: { lat: number; lon: number; id: number }, together: City[]): { km: number; from: City } | null {
  let best: { km: number; from: City } | null = null;
  for (const t of together) {
    if (t.id === place.id) continue;
    const km = distanceKm(place, t);
    if (!best || km < best.km) best = { km, from: t };
  }
  return best;
}


/**
 * An origin phrase in the couple's own voice, for shared images (v10 section 1): "where you laughed hardest" →
 * "where we laughed hardest", "your next anniversary" → "our next anniversary", "changed you" → "changed us".
 * Phrases that only use names are unchanged.
 */
export function weVoice(origin: string): string {
  return origin
    .replace(/\byour\b/g, 'our').replace(/\bYour\b/g, 'Our')
    .replace(/\byou (both|were|laughed|met|had|went|knew|fell|saw)\b/g, 'we $1').replace(/\bYou (both)\b/g, 'We $1')
    .replace(/\byou\b/g, 'us');
}

/**
 * The shared image's highlight line before a decision (v10, v13): the first dream both named, or the first place
 * in the explore list with where it came from. Place names hidden, or nothing left to explore: no line (the caption
 * right above already says "places still waiting for us", and a line mustn't repeat it).
 */
export function highlightLine(entries: ExploreEntry[], o: { showPlace: boolean }): string | undefined {
  const open = entries.filter(e => !e.went);
  if (!open.length || !o.showPlace) return undefined;
  const dream = open.find(e => e.bothDream);
  if (dream) return copy.bothDream(dream.place.name);
  const first = open[0];
  return copy.waitingFor(first.place.name, weVoice(first.origin));
}

/** After a decision, the next stop leads the shared image (v13 section 4): "Next stop: Marrakesh", then how. */
export function nextStopLines(d: Decision, showPlace: boolean): { hero: string; sub: string } {
  return {
    hero: showPlace ? copy.nextStopLine(d.place.name) : copy.nextStopSomewhere,
    sub: d.how === 'same' ? copy.decidedSame : d.how === 'globe' ? copy.decidedGlobe : copy.decidedChosen,
  };
}

/** How many places are in each state, after merging nearby places (v13 section 1). ◉ + ○ is the hero number. */
export function stateCounts(states: { state: PlaceState }[]): { together: number; one: number; neither: number } {
  const c = { together: 0, one: 0, neither: 0 };
  for (const m of states) c[m.state]++;
  return c;
}

/** Capitalise the first letter: "we both dream of it" → "We both dream of it". */
export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
