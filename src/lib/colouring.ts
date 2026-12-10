// Speclet v15 sections 2 and 3: "colouring in our world". Every place starts as a grey pin; each reveal card colours
// in the places it shows, using the same state rules as the end, applied only to what has been revealed so far. So a
// place can change on a later card (a dream becomes ★ once the other partner's visit is revealed). A place is
// "coloured in" once it shows its final state.
import { alreadyShared, beenKey, placeStates, type MergedPlace, type PlaceState, type StateArgs } from './explore';
import { byId, type BankQuestion } from '../data/bank';
import type { Step } from './reveal/steps';
import type { Person } from '../state/people';

/** The places on the opening globe: every place from both partners' answers, merged; a place both named counts once. */
export const allPlaces = (args: StateArgs): MergedPlace[] => placeStates(args);

/** The answers revealed by the first `upto` cards (and the current card, once it's been shown in full). */
function revealedArgs(args: StateArgs, steps: Step[], upto: number): StateArgs {
  const shown = new Map<Person, Set<number>>([[args.a, new Set()], [args.b, new Set()]]);
  const qs = args.questions.map(id => byId.get(id)).filter((q): q is BankQuestion => !!q);
  // an Act 1 place the other already named elsewhere: the card says "A place we already share", so it's ★ already
  const been = { ...args.been };
  let lists = false;
  steps.slice(0, upto + 1).forEach(s => {
    if (s.kind === 'past') {
      shown.get(s.owner)!.add(s.q.id);
      const place = s.owner.answers[s.q.id];
      if (place && alreadyShared(place, s.other, qs)) been[beenKey(s.q.id, s.owner.role)] = true;
    }
    else if (s.kind === 'pair') { shown.get(args.a)!.add(s.q.id); shown.get(args.b)!.add(s.q.id); }
    else if (s.kind === 'lists') lists = true;
  });
  const prune = (p: Person): Person => {
    const ids = shown.get(p)!;
    const answers: Person['answers'] = {};
    for (const [q, c] of Object.entries(p.answers)) if (ids.has(Number(q))) answers[Number(q)] = c;
    return { ...p, answers, together: lists ? p.together : [], lived: lists ? p.lived : [] };
  };
  return { ...args, been, a: prune(args.a), b: prune(args.b) };
}

export type Paint = Map<number, PlaceState>;

/**
 * Each final place's colour after the first `upto` cards (index into steps; -1: none yet). Places not revealed yet
 * aren't in the map (grey). Keyed by the final place's id.
 */
export function paintAt(args: StateArgs, steps: Step[], upto: number, finals = allPlaces(args)): Paint {
  const paint: Paint = new Map();
  if (upto < 0) return paint;
  const sofar = placeStates(revealedArgs(args, steps, upto));
  const RANK: Record<PlaceState, number> = { together: 0, one: 1, neither: 2 };
  for (const f of finals) {
    const ids = new Set(f.members.map(m => m.id));
    for (const m of sofar) {
      if (!m.members.some(x => ids.has(x.id))) continue;
      const cur = paint.get(f.place.id);
      if (!cur || RANK[m.state] < RANK[cur]) paint.set(f.place.id, m.state);
    }
  }
  return paint;
}

export type Chip = { text: 'new' | 'now'; state: PlaceState; n: number };

/** What a card changed: new colours (+1 together…) and changed colours (Now ★ together), and the place to face. */
export function cardChange(before: Paint, after: Paint): { chips: Chip[]; focus?: number } {
  const added = new Map<PlaceState, number>(), changed: PlaceState[] = [];
  let focus: number | undefined;
  for (const [id, st] of after) {
    const was = before.get(id);
    if (was === st) continue;
    focus ??= id;
    if (!was) added.set(st, (added.get(st) ?? 0) + 1); else changed.push(st);
  }
  const chips: Chip[] = [];
  for (const st of ['together', 'one', 'neither'] as PlaceState[]) if (added.get(st)) chips.push({ text: 'new', state: st, n: added.get(st)! });
  for (const st of [...new Set(changed)]) chips.push({ text: 'now', state: st, n: 1 });
  return { chips, focus };
}

/** How many places show their final colour ("12 of 27 places coloured in"). */
export function colouredCount(paint: Paint, finals: MergedPlace[]): number {
  return finals.filter(f => paint.get(f.place.id) === f.state).length;
}

/** The index of the last card that changes any colour: once it's been shown, every place is coloured in. */
export function lastColouringStep(args: StateArgs, steps: Step[], finals = allPlaces(args)): number {
  let last = -1, prev = paintAt(args, steps, -1, finals);
  steps.forEach((_, i) => {
    const p = paintAt(args, steps, i, finals);
    if (cardChange(prev, p).chips.length) last = i;
    prev = p;
  });
  return last;
}
