// Speclet v10: poster layout and the voice rule (the app speaks to you; shared images are the couple speaking).
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { copy } from '../src/data/copy';
import { BANK, originText } from '../src/data/bank';
import { highlightLines, weVoice, type ExploreEntry } from '../src/lib/explore';
import { posterSvg, LAYOUT, SCREEN_VIEW } from '../src/lib/shape/poster';
import { buildWorld } from '../src/lib/shape/world';
import type { City } from '../src/lib/places/index';

let id = 1;
const C = (name: string, lat: number, lon: number): City => ({ id: id++, name, lat, lon, cc: 'XX', admin: '', pop: 1, country: 'Somewhere', capital: false, tz: 'UTC', cont: '' });
const goa = C('Goa', 15.45, 73.8), chennai = C('Chennai', 13.08, 80.27), kyoto = C('Kyoto', 35.01, 135.77), lima = C('Lima', -12.05, -77.04);
const E = (place: City, bothDream: boolean, origin: string, went = false): ExploreEntry =>
  ({ place, state: bothDream ? 'neither' : 'one', origin, posterOrigin: origin, group: bothDream ? 1 : 2, went, ask: 'Kabir', bothDream });

const texts = (svg: string) => [...svg.matchAll(/<text[^>]*\by="(-?[\d.]+)"[^>]*>(.*?)<\/text>/g)]
  .map(m => ({ y: Number(m[1]), t: m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() })).filter(x => x.t);

describe('the highlight line (v10 section 5)', () => {
  const list = [E(chennai, false, 'where Kabir was happiest as a kid'), E(kyoto, true, 'you both dream of it'), E(lima, false, 'a place Aanya loves')];
  it('prefers a dream you both named', () => {
    expect(highlightLines(list, { showPlace: true })).toEqual({ we: 'We both dream of Kyoto', you: 'You both dream of Kyoto' });
  });
  it('otherwise the first place to explore, with where it came from', () => {
    expect(highlightLines([list[0], list[2]], { showPlace: true })).toEqual({
      we: 'Waiting for us: Chennai, where Kabir was happiest as a kid', you: 'Waiting for you: Chennai, where Kabir was happiest as a kid' });
  });
  it('becomes "Next stop" after a spin, in both versions', () => {
    expect(highlightLines(list, { showPlace: true, nextStop: 'Bali' })).toEqual({ we: 'Next stop: Bali', you: 'Next stop: Bali' });
  });
  it('names no place when place names are hidden', () => {
    expect(highlightLines(list, { showPlace: false, nextStop: 'Bali' })).toEqual({ we: 'We have places waiting', you: 'You have places waiting' });
  });
  it('is left out when nothing is left to explore', () => {
    expect(highlightLines([E(goa, false, 'x', true)], { showPlace: true })).toBeUndefined();
  });
  it('puts every origin phrase in the couple’s own voice for shared images', () => {
    for (const q of BANK) {
      if (!q.origin) continue;
      const we = weVoice(originText(q, 'Aanya', 'Kabir'));
      expect(we, q.origin).not.toMatch(/\b(you|your)\b/i);
    }
    expect(weVoice('where you laughed hardest')).toBe('where we laughed hardest');
    expect(weVoice('the trip that changed you')).toBe('the trip that changed us');
    expect(weVoice('where Aanya wants to spend your next anniversary')).toBe('where Aanya wants to spend our next anniversary');
  });
});

describe('poster layout (v10 sections 2 and 3)', () => {
  const w = buildWorld({ name: 'A', visited: [goa, chennai], dreams: [kyoto] }, { name: 'B', visited: [goa, lima], dreams: [kyoto] });
  const highlight = { we: 'We both dream of Kyoto', you: 'You both dream of Kyoto' };
  const make = (variant: 'image' | 'screen', format: 'story' | 'feed' = 'story', count = 3) =>
    posterSvg(w, { format, variant, names: ['Aanya', 'Kabir'], showNames: true, showPlace: true, explore: { count }, highlight, land: [], link: 'https://ourworld.example/s' });

  it('keeps everything that matters inside y = 250 to 1670 on the story', () => {
    for (const v of ['image', 'screen'] as const) for (const { y, t } of texts(make(v))) {
      expect(y, t).toBeGreaterThanOrEqual(250);
      expect(y, t).toBeLessThanOrEqual(1670);
    }
    expect(SCREEN_VIEW.y).toBeLessThanOrEqual(250);
    expect(SCREEN_VIEW.y + SCREEN_VIEW.h).toBeGreaterThanOrEqual(1670);
  });
  it('runs names, small globes, large globe, legend, number, caption, highlight, bottom', () => {
    const L = LAYOUT.story;
    const order = [L.names, L.small.cy, L.big.cy, L.legend, L.hero, L.caption, L.highlight, L.footer];
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    const t = texts(make('image'));
    const yOf = (s: string) => t.find(x => x.t.includes(s))!.y;
    expect(yOf('Aanya & Kabir')).toBeLessThan(yOf('Aanya’s world'));
    expect(yOf('BEEN TOGETHER')).toBeLessThan(yOf('3'));
    expect(yOf('3')).toBeLessThan(yOf('PLACES STILL WAITING FOR US'));
    expect(yOf('PLACES STILL WAITING FOR US')).toBeLessThan(yOf('We both dream of Kyoto'));
    expect(yOf('We both dream of Kyoto')).toBeLessThan(yOf('What’s waiting in yours?'));
  });
  it('shared image: the couple’s voice, the footer with the link, nothing tappable', () => {
    for (const f of ['story', 'feed'] as const) {
      const s = make('image', f), t = texts(s).map(x => x.t);
      expect(t).toEqual(expect.arrayContaining(['PLACES STILL WAITING FOR US', 'ONE OF US', 'DREAMS', 'We both dream of Kyoto', 'What’s waiting in yours?', 'ourworld.example/s']));
      expect(s).not.toMatch(/number-card|class="pill"|Where to first/);
      // no "you" except the footer question
      expect(t.filter(x => x !== copy.posterCta).join(' | ')).not.toMatch(/\b(you|your)\b/i);
    }
    expect(texts(make('image', 'feed')).map(x => x.t)).not.toContain('Aanya’s world');
  });
  it('in-app screen: the app’s voice, the number card with its pill, no footer or link', () => {
    const s = make('screen'), t = texts(s).map(x => x.t);
    expect(t).toEqual(expect.arrayContaining(['PLACES YOU’RE YET TO EXPLORE', 'IN EACH OTHER’S WORLDS', 'ONE OF YOU', 'You both dream of Kyoto', 'Where to first? →']));
    expect(s).toContain('class="number-card"');
    expect(s).toContain('class="pill"');
    expect(t).not.toContain(copy.posterCta);
    expect(s).not.toContain('ourworld.example');
    expect(t.join(' | ')).not.toMatch(/\b(we|us|our)\b/i);
  });
  it('nothing left to explore: no card, no pill, no highlight line', () => {
    const s = make('screen', 'story', 0);
    expect(s).not.toMatch(/number-card|class="pill"/);
    expect(texts(s).map(x => x.t)).toContain(copy.exploredTogether.toUpperCase());
  });
  it('drops the stats line and the separate world title', () => {
    const t = texts(make('image')).map(x => x.t).join(' | ');
    expect(t).not.toMatch(/places between you|countries/);
  });
});

describe('copy review (v10 section 1)', () => {
  // the shared-image lines and the landing headline (the couple speaking) are allowed "we/us/our"
  const COUPLE_VOICE = new Set(['brand', 'landingTitle', 'previewTitle', 'inviteShare', 'ourWorld', 'captionImage', 'bothDreamWe', 'waitingWe', 'placesWaitingWe', 'legendOneUs']);
  const sample = (v: unknown): string => typeof v === 'function' ? String((v as (...a: unknown[]) => unknown)('Aanya', 'Kabir', 'Goa')) : Array.isArray(v) ? v.join(' ') : String(v);
  it('no app copy uses "we" or "us"', () => {
    for (const [k, v] of Object.entries(copy)) {
      if (COUPLE_VOICE.has(k)) continue;
      expect(sample(v), k).not.toMatch(/\b(we|us|we’[a-z]+)\b/i);
    }
  });
  it('never calls the couple "them" or "they"', () => {
    for (const [k, v] of Object.entries(copy)) expect(sample(v), k).not.toMatch(/\b(they|them|their)\b/i);
  });
  it('"Neither yet" appears nowhere', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? files(`${dir}/${d.name}`) : [`${dir}/${d.name}`]);
    for (const f of files('src')) expect(readFileSync(f, 'utf8'), f).not.toMatch(/neither yet/i);
  });
});
