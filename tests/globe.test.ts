import { describe, expect, it } from 'vitest';
import { setFor } from '../src/data/bank';
import { distanceLine, spinPick, type ExploreEntry } from '../src/lib/explore';
import { promptLine } from '../src/screens/ExploreGlobe';
import { nextStopSvg } from '../src/lib/shape/nextStop';
import { posterSvg } from '../src/lib/shape/poster';
import { buildWorld } from '../src/lib/shape/world';
import type { City } from '../src/lib/places/index';

let id = 1;
const C = (name: string, lat: number, lon: number): City => ({ id: id++, name, lat, lon, cc: 'XX', admin: '', pop: 1, country: 'Somewhere', capital: false, tz: 'UTC', cont: '' });
const kyoto = C('Kyoto', 35.01, 135.77), chennai = C('Chennai', 13.08, 80.27), lima = C('Lima', -12.05, -77.04), goa = C('Goa', 15.45, 73.8);
const E = (place: City, bothDream: boolean, questionId: number | undefined, ask: string, origin: string): ExploreEntry =>
  ({ place, state: bothDream ? 'neither' : 'one', origin, posterOrigin: origin, group: bothDream ? 1 : 2, went: false, questionId, ask, bothDream });
const q12 = setFor(2);
const entries = [
  E(kyoto, true, q12[8], 'each other', 'you both dream of it'),
  E(chennai, false, q12[0], 'Ravi', 'where Ravi was happiest as a kid'),
  E(lima, false, undefined, 'Tara', 'a place Tara loves'),
];

describe('spin (v6 section 4)', () => {
  it('always lands on a place in the list', () => {
    for (let i = 0; i < 200; i++) expect(entries).toContain(spinPick(entries, Math.random()));
  });
  it('gives a dream both partners named double weight', () => {
    // weights 2, 1, 1 out of 4: Kyoto covers [0, 0.5), Chennai [0.5, 0.75), Lima [0.75, 1)
    expect(spinPick(entries, 0.49).place.name).toBe('Kyoto');
    expect(spinPick(entries, 0.5).place.name).toBe('Chennai');
    expect(spinPick(entries, 0.99).place.name).toBe('Lima');
    let kyotoHits = 0;
    for (let i = 0; i < 4000; i++) if (spinPick(entries, i / 4000).place.name === 'Kyoto') kyotoHits++;
    expect(kyotoHits).toBe(2000);
  });
  it('still lands with one place in the list', () => expect(spinPick([entries[1]], 0.7).place.name).toBe('Chennai'));
});

describe('place card (v6 section 3)', () => {
  it('uses the same prompt the reveal showed, for the right person', () => {
    expect(promptLine(entries[1], 1)).toBe('Ask Ravi: what did a perfect day there look like?');
    expect(promptLine(entries[1], 2)).toBe('Ask Ravi: who made it so happy?');
    expect(promptLine(entries[0], 1)).toMatch(/^Ask each other: /);
    expect(promptLine(entries[2], 1)).toBe('Ask Tara: what do you love about it?');
  });
  it('gives the distance from the nearest place they have been together', () => {
    const d = distanceLine(chennai, [goa, lima])!;
    expect(d.from.name).toBe('Goa');
    expect(d.km).toBeGreaterThan(500);
    expect(distanceLine(chennai, [])).toBeNull();
  });
});

describe('"Next stop" share image (v6 section 4)', () => {
  const svg = (showNames: boolean) => nextStopSvg({ place: kyoto, origin: 'you both dream of it', names: ['Ravi', 'Tara'], showNames, land: [], link: 'https://x.example/s' });
  const texts = (s: string) => [...s.matchAll(/>([^<]+)</g)].map(m => m[1].trim()).filter(Boolean).join(' | ');
  it('shows the place, where it came from and the footer, at 1080 x 1350', () => {
    const s = svg(true);
    expect(s).toContain('width="1080" height="1350"');
    expect(texts(s)).toMatch(/Next stop: \| Kyoto/);
    expect(texts(s)).toContain('You both dream of it');
    expect(texts(s)).toContain('What’s waiting in yours?');
    expect(s).toContain('class="next-ring"');
  });
  it('never contains a prompt', () => expect(texts(svg(true))).not.toMatch(/Ask |\?.*\?/));
  it('hides the names when the poster hides them', () => {
    expect(texts(svg(true))).toMatch(/Ravi/);
    expect(texts(svg(false))).not.toMatch(/Ravi|Tara/);
  });
});

describe('poster build (v9)', () => {
  const w = buildWorld({ name: 'A', visited: [goa, chennai, lima], dreams: [] }, { name: 'B', visited: [goa, kyoto], dreams: [] });
  const make = (build: boolean, count = 3) => posterSvg(w, { format: 'story', names: ['Ravi', 'Tara'], showNames: true, showPlace: true, build, explore: { count, next: count ? { name: 'Kyoto', origin: 'x' } : undefined }, land: [], link: 'https://x.example/s' });
  it('has no "Tap to explore" hint any more', () => {
    expect(make(true)).not.toContain('TAP TO EXPLORE');
    expect(make(false)).not.toContain('TAP TO EXPLORE');
  });
  it('tags each part for the build on screen, in order', () => {
    const s = make(true);
    const order = ['pb-small', 'pb-big', 'pb-rest', 'pb-names', 'pb-hero'].map(c => s.indexOf(`class="pb ${c}"`));
    expect(order.every(i => i > 0)).toBe(true);
    expect(s).toContain('class="pb-ghost"');
    expect(s).toContain('class="draw-in"');
    expect(s).toMatch(/class="hero-num" data-n="3"/);
  });
  it('never puts the build in the exported image', () => {
    const s = make(false);
    expect(s).not.toMatch(/class="pb |pb-ghost|draw-in|mk-in/);
  });
});
