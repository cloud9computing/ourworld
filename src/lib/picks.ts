// Speclet v12: "Where to first?" — two secret picks, then a decision. Nothing here is saved: picks and the
// decision last for the session only.
import type { City } from './places/index';

/** How the next stop was decided. 'only': one place was left, so there was nothing to pick. 'spin': the globe picked it and we said hell yes (v15). */
export type DecisionHow = 'same' | 'chosen' | 'globe' | 'only' | 'spin';
export type Decision = {
  place: City; how: DecisionHow;
  /** Whose pick it was (chosen together, or the globe's choice). */
  by?: string;
  /** The other pick, when the two differed. */
  other?: City;
};

/** The partner who started the game picks second, so the invited partner gets the first pick (v12 section 5). */
export function pickOrder<P extends { role: 0 | 1 }>(people: [P, P]): [P, P] {
  const invited = people.find(p => p.role === 1) ?? people[1];
  const starter = people.find(p => p !== invited) ?? people[0];
  return [invited, starter];
}

export type Pick = { who: string; place: City };

/** What two locked picks lead to: a match, or two good ideas to choose between. */
export function comparePicks(first: Pick, second: Pick): { kind: 'same'; decision: Decision } | { kind: 'different' } {
  if (first.place.id === second.place.id) return { kind: 'same', decision: { place: first.place, how: 'same' } };
  return { kind: 'different' };
}

/** Choosing one of two different picks: by hand ("Go with this one") or by the globe, 50/50. */
export function decideBetween(first: Pick, second: Pick, how: 'chosen' | 'globe', chosen: Pick): Decision {
  const other = chosen === first ? second : first;
  return { place: chosen.place, how, by: chosen.who, other: other.place };
}

/** The globe's tie-break: a fair coin between the two picks. */
export const globeChoice = (first: Pick, second: Pick, random: number): Pick => (random < 0.5 ? first : second);
