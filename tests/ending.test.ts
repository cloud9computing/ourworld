// Speclet v16: the self-playing ending. Our next stop, picked by Our World; the origin line; the brand.
import { describe, expect, it } from 'vitest';
import { pickNextStop, seedOf, stopOrigin, stopTier } from '../src/lib/nextStop';
import { copy } from '../src/data/copy';
import type { ExploreEntry } from '../src/lib/explore';
import type { City } from '../src/lib/places/index';

let id = 100;
const C = (name: string): City => ({ id: id++, name, lat: 10, lon: id, cc: 'XX', admin: '', pop: 1, country: 'Somewhere', capital: false, tz: 'UTC', cont: '' });
const E = (name: string, state: 'one' | 'neither', o: Partial<ExploreEntry> = {}): ExploreEntry =>
  ({ place: C(name), state, origin: 'x', posterOrigin: 'x', group: 2, went: false, ask: 'Tara', bothDream: false, ...o });
const origin = { dreamWeShare: copy.dreamWeShare, toShow: copy.toShowOther, someday: copy.onSomeday };

describe('our next stop (v16 section 1)', () => {
  const kyoto = E('Kyoto', 'neither', { bothDream: true, ask: 'each other' });
  const lisbon = E('Lisbon', 'one', { been: 'Tara' });
  const lima = E('Lima', 'neither', { ask: 'Ravi' });
  const hanoi = E('Hanoi', 'one', { been: 'Ravi', ask: 'Ravi' });
  it('tiers: ○ we both dream of, then ◉, then ○ only one of us named', () => {
    expect([kyoto, lisbon, lima].map(stopTier)).toEqual([1, 2, 3]);
  });
  it('picks from the highest tier that has any places', () => {
    expect(pickNextStop([lima, lisbon, kyoto], 'abc')).toBe(kyoto);
    expect([lisbon, hanoi]).toContain(pickNextStop([lima, lisbon, hanoi], 'abc'));
    expect(pickNextStop([lima], 'abc')).toBe(lima);
  });
  it('picks at random within a tier, from the seed: both phones pick the same, whatever the list order', () => {
    const tier = [lisbon, hanoi, E('Seoul', 'one'), E('Lima2', 'one')];
    const picks = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const seed = `game${i}`;
      const a = pickNextStop(tier, seed)!, b = pickNextStop([...tier].reverse(), seed)!;
      expect(b).toBe(a);
      picks.add(a.place.id);
    }
    expect(picks.size).toBeGreaterThan(1);
    expect(seedOf('a')).not.toBe(seedOf('b'));
  });
  it('never a place we went to; nothing left to explore: no next stop', () => {
    const went = { ...kyoto, went: true };
    expect(pickNextStop([went, lima], 'abc')).toBe(lima);
    expect(pickNextStop([went], 'abc')).toBeUndefined();
    expect(pickNextStop([], 'abc')).toBeUndefined();
  });
  it('keeps the place picked before while its state is unchanged; picks again if it changed', () => {
    expect(pickNextStop([kyoto, lima], 'abc', { id: lima.place.id, state: 'neither' })).toBe(lima);
    expect(pickNextStop([kyoto, { ...lima, state: 'one' }], 'abc', { id: lima.place.id, state: 'neither' })).toBe(kyoto);
    expect(pickNextStop([kyoto, { ...lima, went: true }], 'abc', { id: lima.place.id, state: 'neither' })).toBe(kyoto);
  });
});

describe('the origin line (v16 section 2)', () => {
  const names: [string, string] = ['Ravi', 'Tara'];
  it('a dream we share, a place to show, a someday list', () => {
    expect(stopOrigin(E('Kyoto', 'neither', { bothDream: true }), names, origin)).toBe('A dream we share');
    expect(stopOrigin(E('Lisbon', 'one', { been: 'Tara' }), names, origin)).toBe('Tara’s to show Ravi');
    expect(stopOrigin(E('Hanoi', 'one', { been: 'Ravi' }), names, origin)).toBe('Ravi’s to show Tara');
    expect(stopOrigin(E('Lima', 'neither', { ask: 'Tara' }), names, origin)).toBe('On Tara’s someday list');
  });
});

describe('the brand (v16 section 5)', () => {
  it('Our World when it means the product or the whole map', () => {
    expect(copy.thisIsOurWorld).toBe('This is Our World');
    expect(copy.postHeadline).toBe('This is Our World');
    expect(copy.soFarTitle).toBe('Our World, so far');
    expect(copy.trayLabel).toBe('Our World, colouring in');
    expect(copy.byOurWorld).toBe('picked by Our World');
    expect(copy.shareOurWorld).toBe('Share Our World');
    expect(copy.wrappingUp).toBe('Wrapping up Our World…');
  });
  it('plain "our" otherwise; "From Tara’s world" stays lowercase', () => {
    expect(copy.ourNextStop).toBe('Our next stop');
    expect(copy.ourList).toBe('Our list');
    expect(copy.yourPlacesToExplore).toBe('Our places to explore');
    expect(copy.fromWorld('Tara')).toBe('From Tara’s world');
  });
  it('no decisions and no words about the video', () => {
    const all = Object.values(copy).map(v => (typeof v === 'function' ? String((v as (...a: unknown[]) => unknown)(3, 'X', 'Y')) : String(v))).join('\n');
    expect(all).not.toMatch(/Spin the globe|Spin again|hell yes|Pick in secret|Share more|Share our next stop|video is nearly ready/i);
  });
});
