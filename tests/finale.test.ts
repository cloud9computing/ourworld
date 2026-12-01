// Speclet v12: the final payoff — secret picks, the decision and the poster's highlight line.
import { describe, expect, it } from 'vitest';
import { setFor } from '../src/data/bank';
import { distanceLine, nextStopLines, type ExploreEntry } from '../src/lib/explore';
import { comparePicks, decideBetween, globeChoice, pickOrder, type Pick } from '../src/lib/picks';
import { promptLine } from '../src/screens/World';
import type { City } from '../src/lib/places/index';

let id = 1;
const C = (name: string, lat: number, lon: number): City => ({ id: id++, name, lat, lon, cc: 'XX', admin: '', pop: 1, country: 'Somewhere', capital: false, tz: 'UTC', cont: '' });
const kyoto = C('Kyoto', 35.01, 135.77), chennai = C('Chennai', 13.08, 80.27), lisbon = C('Lisbon', 38.72, -9.14), goa = C('Goa', 15.45, 73.8);
const E = (place: City, bothDream: boolean, questionId: number | undefined, ask: string, origin: string): ExploreEntry =>
  ({ place, state: bothDream ? 'neither' : 'one', origin, posterOrigin: origin, group: bothDream ? 1 : 2, went: false, questionId, ask, bothDream });
const q12 = setFor(2);
const entries = [E(kyoto, true, q12[8], 'each other', 'we both dream of it'), E(chennai, false, q12[0], 'Ram', 'where Ram was happiest as a kid')];

describe('secret picks (v12 section 5)', () => {
  it('gives the invited partner the first pick', () => {
    const ram: { name: string; role: 0 | 1 } = { name: 'Ram', role: 0 }, sam: { name: string; role: 0 | 1 } = { name: 'Sam', role: 1 };
    expect(pickOrder([ram, sam]).map(p => p.name)).toEqual(['Sam', 'Ram']);
    expect(pickOrder([sam, ram]).map(p => p.name)).toEqual(['Sam', 'Ram']);
  });
  const sam: Pick = { who: 'Sam', place: lisbon }, ram: Pick = { who: 'Ram', place: kyoto };
  it('celebrates the same pick', () => {
    expect(comparePicks(sam, { who: 'Ram', place: lisbon })).toEqual({ kind: 'same', decision: { place: lisbon, how: 'same' } });
  });
  it('offers two good ideas when the picks differ, and either can be chosen', () => {
    expect(comparePicks(sam, ram)).toEqual({ kind: 'different' });
    expect(decideBetween(sam, ram, 'chosen', sam)).toEqual({ place: lisbon, how: 'chosen', by: 'Sam', other: kyoto });
  });
  it('lets the globe decide 50/50 between the two picks only', () => {
    expect(globeChoice(sam, ram, 0.49)).toBe(sam);
    expect(globeChoice(sam, ram, 0.5)).toBe(ram);
    let s = 0;
    for (let i = 0; i < 1000; i++) if (globeChoice(sam, ram, i / 1000) === sam) s++;
    expect(s).toBe(500);
  });
});

describe('after a decision, the next stop leads (v13 section 4)', () => {
  const sam: Pick = { who: 'Sam', place: lisbon }, ram: Pick = { who: 'Ram', place: kyoto };
  it('says how it was decided', () => {
    expect(nextStopLines({ place: kyoto, how: 'same' }, true)).toEqual({ hero: 'Next stop: Kyoto', sub: 'We both picked it. Without a word.' });
    expect(nextStopLines(decideBetween(sam, ram, 'chosen', sam), true)).toEqual({ hero: 'Next stop: Lisbon', sub: 'We chose it together.' });
    expect(nextStopLines(decideBetween(sam, ram, 'globe', sam), true)).toEqual({ hero: 'Next stop: Lisbon', sub: 'The globe decided.' });
  });
  it('names no place when place names are hidden', () => {
    expect(nextStopLines({ place: kyoto, how: 'same' }, false).hero).toBe('Next stop: somewhere new');
  });
});

describe('place cards on "This is our world"', () => {
  it('use the same prompt the reveal showed, for the right person', () => {
    expect(promptLine(entries[1], 1)).toBe('Ask Ram: what did a perfect day there look like?');
    expect(promptLine({ ask: 'Sam' }, 1)).toBe('Ask Sam: what do you love about it?');
  });
  it('give the distance from the nearest place we have been together', () => {
    expect(distanceLine(chennai, [goa, lisbon])!.from.name).toBe('Goa');
    expect(distanceLine(chennai, [])).toBeNull();
  });
});
