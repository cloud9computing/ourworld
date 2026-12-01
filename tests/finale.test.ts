// Speclet v12: the final payoff — secret picks, the decision and the poster's highlight line.
import { describe, expect, it } from 'vitest';
import { setFor } from '../src/data/bank';
import { distanceLine, highlightLine, type ExploreEntry } from '../src/lib/explore';
import { comparePicks, decideBetween, globeChoice, pickOrder, type Pick } from '../src/lib/picks';
import { promptLine } from '../src/screens/World';
import { posterSvg } from '../src/lib/shape/poster';
import { buildWorld } from '../src/lib/shape/world';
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

describe('the poster highlight line (v12 section 7)', () => {
  const sam: Pick = { who: 'Sam', place: lisbon }, ram: Pick = { who: 'Ram', place: kyoto };
  it('names the decision', () => {
    expect(highlightLine(entries, { showPlace: true, decision: { place: kyoto, how: 'same' } })).toBe('Next stop: Kyoto · we both picked it');
    expect(highlightLine(entries, { showPlace: true, decision: decideBetween(sam, ram, 'chosen', sam) })).toBe('Next stop: Lisbon · we chose it together');
    expect(highlightLine(entries, { showPlace: true, decision: decideBetween(sam, ram, 'globe', sam) })).toBe('Next stop: Lisbon · the globe decided');
  });
  it('before a decision: the shared dream, or the first place waiting', () => {
    expect(highlightLine(entries, { showPlace: true })).toBe('We both dream of Kyoto');
    expect(highlightLine([entries[1]], { showPlace: true })).toBe('Waiting for us: Chennai, where Ram was happiest as a kid');
  });
  it('never names a place when place names are hidden', () => {
    expect(highlightLine(entries, { showPlace: false, decision: { place: kyoto, how: 'same' } })).toBe('We have places waiting');
  });
  it('puts the decision on the shared image and the in-app poster alike', () => {
    const w = buildWorld({ name: 'A', visited: [goa, chennai], dreams: [kyoto] }, { name: 'B', visited: [goa], dreams: [kyoto] });
    const line = highlightLine(entries, { showPlace: true, decision: { place: kyoto, how: 'same' } });
    for (const variant of ['image', 'screen'] as const) {
      const s = posterSvg(w, { format: 'story', variant, names: ['Ram', 'Sam'], showNames: true, showPlace: true, explore: { count: 2 }, highlight: line, land: [], link: 'https://x.example/s' });
      expect(s).toContain('Next stop: Kyoto · we both picked it');
      expect(s).not.toMatch(/number-card|class="pill"|Where to first/);
    }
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
