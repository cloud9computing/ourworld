import { describe, expect, it } from 'vitest';
import { setFor, byId } from '../src/data/bank';
import { beenKey, placeStates, type StateArgs } from '../src/lib/explore';
import type { City } from '../src/lib/places/index';
import type { Person } from '../src/state/people';

let nextId = 1;
const C = (name: string, lat: number, lon: number, cc: string): City =>
  ({ id: nextId++, name, lat, lon, cc, admin: '', pop: 1, country: cc, capital: false, tz: 'UTC', cont: '' });
const chennai = C('Chennai', 13.08, 80.27, 'IN'), vienna = C('Vienna', 48.21, 16.37, 'AT'), goa = C('Goa', 15.45, 73.8, 'IN');
const lisbon = C('Lisbon', 38.72, -9.14, 'PT'), rome = C('Rome', 41.9, 12.5, 'IT'), paris = C('Paris', 48.86, 2.35, 'FR');
const kyoto = C('Kyoto', 35.01, 135.77, 'JP'), reykjavik = C('Reykjavik', 64.15, -21.94, 'IS'), kochi = C('Kochi', 9.93, 76.27, 'IN');
const bali = C('Bali', -8.41, 115.19, 'ID'), hanoi = C('Hanoi', 21.03, 105.85, 'VN'), lima = C('Lima', -12.05, -77.04, 'PE');
const seville = C('Seville', 37.39, -5.99, 'ES'), versailles = C('Versailles', 48.80, 2.13, 'FR'); // Versailles: 17 km from Paris

function person(name: string, role: 0 | 1, tier: 0 | 2, answers: (City | undefined)[], together: City[] = []): Person {
  const ids = setFor(tier), byQ: Record<number, City | undefined> = {};
  ids.forEach((id, i) => { byQ[id] = answers[i]; });
  const visited = ids.filter(id => byId.get(id)!.kind !== 'dream' && byId.get(id)!.kind !== 'guess').map(id => byQ[id]).filter((c): c is City => !!c);
  const dreams = ids.filter(id => byId.get(id)!.kind === 'dream').map(id => byQ[id]).filter((c): c is City => !!c);
  return { name, role, answers: byQ, together, lived: [], ordered: visited, places: { name, visited, dreams } };
}

// "1–3 years": Act 1 = 4 past places, Act 2 = 4 shared, Act 3 = dream, dream, show, dream
const q = setFor(2);
// Ravi's Act 2 "Where you saw me happiest" is Seville, which only Ravi named; Ravi dreams of Lisbon, where Ravi grew
// up a little (Act 1); Tara dreams of Versailles, 17 km from Paris, where they've been together
const ravi = person('Ravi', 0, 2, [chennai, vienna, goa, lisbon, rome, seville, rome, rome, kyoto, reykjavik, chennai, lisbon]);
const tara = person('Tara', 1, 2, [kochi, bali, hanoi, paris, rome, rome, paris, rome, kyoto, lima, hanoi, versailles]);
const been = {
  [beenKey(q[0], 0)]: false, // Chennai: not yet
  [beenKey(q[1], 0)]: true, // Vienna: we've been together
  [beenKey(q[2], 0)]: false, // Goa: not yet
  [beenKey(q[0], 1)]: false, // Kochi: not yet
  [beenKey(q[1], 1)]: false, // Bali: not yet
  [beenKey(q[2], 1)]: true, // Hanoi: we've been together
};
const args: StateArgs = { tier: 2, questions: q, a: ravi, b: tara, been, went: [] };

import { allPlaces, cardChange, colouredCount, lastColouringStep, paintAt } from '../src/lib/colouring';
import { revealSteps } from '../src/lib/reveal/steps';
import { copy } from '../src/data/copy';

const steps = revealSteps(q.map(id => byId.get(id)!), ravi, tara);
const finals = allPlaces(args);

describe('colouring in our world (v15 sections 2 and 3)', () => {
  it('the opening counts every distinct place once', () => {
    expect(finals.length).toBe(placeStates(args).length);
    const ids = finals.map(f => f.place.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('before any card, every place is grey', () => {
    expect(paintAt(args, steps, 0, finals).size).toBe(0);
    expect(colouredCount(paintAt(args, steps, 0, finals), finals)).toBe(0);
  });
  it('after the last card every place shows its final state: N of N', () => {
    const last = paintAt(args, steps, steps.length - 1, finals);
    expect(colouredCount(last, finals)).toBe(finals.length);
    for (const f of finals) expect(last.get(f.place.id)).toBe(f.state);
  });
  it('the last colouring card already reaches N of N', () => {
    const i = lastColouringStep(args, steps, finals);
    expect(i).toBeGreaterThan(0);
    expect(colouredCount(paintAt(args, steps, i, finals), finals)).toBe(finals.length);
    expect(colouredCount(paintAt(args, steps, i - 1, finals), finals)).toBeLessThan(finals.length);
  });
  it('the count never goes down as cards are shown, and Back undoes it', () => {
    let prev = 0;
    for (let i = 0; i < steps.length; i++) {
      const c = colouredCount(paintAt(args, steps, i, finals), finals);
      expect(c).toBeGreaterThanOrEqual(prev);
      prev = c;
    }
    // Back: the paint is worked out from the card we're on, so going back gives the earlier paint again
    const at3 = paintAt(args, steps, 3, finals);
    paintAt(args, steps, 4, finals);
    expect(paintAt(args, steps, 3, finals)).toEqual(at3);
  });
  it('a card that adds a place shows "+1 …" and faces it', () => {
    const p1 = paintAt(args, steps, 1, finals);
    const ch = cardChange(paintAt(args, steps, 0, finals), p1);
    expect(ch.chips).toEqual([{ text: 'new', state: 'one', n: 1 }]); // Chennai: not yet
    expect(ch.focus).toBe(chennai.id);
    expect(copy.chipNew('one')).toBe('+1 to show each other');
    expect(copy.chipNew('together')).toBe('+1 together');
    expect(copy.chipNew('neither')).toBe('+1 for someday');
  });
  it('a place that changes state shows "Now ★ together"', () => {
    const before = new Map([[1, 'neither' as const]]), after = new Map([[1, 'together' as const]]);
    expect(cardChange(before, after).chips).toEqual([{ text: 'now', state: 'together', n: 1 }]);
    expect(copy.chipNow('together')).toBe('Now ★ together');
  });
  it('the progress line', () => {
    expect(copy.colouredIn(12, 27)).toBe('12 of 27 places coloured in');
  });
});

describe('places still to explore together (v15 section 1)', () => {
  it('one phrase, singular and plural', () => {
    expect(copy.toExploreCount(1)).toBe('place still to explore together');
    expect(copy.toExploreCount(11)).toBe('places still to explore together');
    expect(copy.listSubtitle(11)).toBe('11 places still to explore together');
    expect(copy.oneOf(11)).toBe('1 of 11 places still to explore together');
    expect(copy.soFarLine(1)).toBe('place between us. Let’s find out what it means to us.');
  });
  it('no other words for places on our list', () => {
    const all: string[] = [];
    for (const v of Object.values(copy)) {
      if (typeof v === 'string') all.push(v);
      else if (typeof v === 'function') { try { all.push(String((v as (...a: unknown[]) => unknown)(3, 'X', 'Y'))); } catch { /* not text */ } }
    }
    const bad = all.filter(t => /left to explore|places? (still )?waiting|waiting to be explored|\bto go\b/i.test(t) && !/want to go|to go next|still waiting to be explored/i.test(t));
    expect(bad).toEqual([]);
  });
});
