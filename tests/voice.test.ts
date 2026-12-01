// The couple's voice everywhere (v12), and the shared image (v13).
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { copy } from '../src/data/copy';
import { BANK, originText } from '../src/data/bank';
import { highlightLine, nextStopLines, weVoice, type ExploreEntry } from '../src/lib/explore';
import { posterSvg, LAYOUT } from '../src/lib/shape/poster';
import { buildWorld } from '../src/lib/shape/world';
import type { City } from '../src/lib/places/index';

let id = 1;
const C = (name: string, lat: number, lon: number): City => ({ id: id++, name, lat, lon, cc: 'XX', admin: '', pop: 1, country: 'Somewhere', capital: false, tz: 'UTC', cont: '' });
const goa = C('Goa', 15.45, 73.8), chennai = C('Chennai', 13.08, 80.27), kyoto = C('Kyoto', 35.01, 135.77), lima = C('Lima', -12.05, -77.04);
const E = (place: City, bothDream: boolean, origin: string, went = false): ExploreEntry =>
  ({ place, state: bothDream ? 'neither' : 'one', origin, posterOrigin: origin, group: bothDream ? 1 : 2, went, ask: 'Kabir', bothDream });

const texts = (svg: string) => [...svg.matchAll(/<text[^>]*\by="(-?[\d.]+)"[^>]*>(.*?)<\/text>/g)]
  .map(m => ({ y: Number(m[1]), t: m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() })).filter(x => x.t);

describe('the highlight line before a decision (v10, v13)', () => {
  const list = [E(chennai, false, 'where Kabir was happiest as a kid'), E(kyoto, true, 'we both dream of it'), E(lima, false, 'a place Aanya loves')];
  it('prefers a dream we both named', () => {
    expect(highlightLine(list, { showPlace: true })).toBe('We both dream of Kyoto');
  });
  it('otherwise the first place to explore, with where it came from', () => {
    expect(highlightLine([list[0], list[2]], { showPlace: true })).toBe('Waiting for us: Chennai, where Kabir was happiest as a kid');
  });
  it('is left out with place names hidden (the caption above already says it) or nothing left', () => {
    expect(highlightLine(list, { showPlace: false })).toBeUndefined();
    expect(highlightLine([E(goa, false, 'x', true)], { showPlace: true })).toBeUndefined();
  });
  it('puts every origin phrase in the couple’s own voice', () => {
    for (const q of BANK) {
      if (!q.origin) continue;
      const we = weVoice(originText(q, 'Aanya', 'Kabir'));
      expect(we, q.origin).not.toMatch(/\b(you|your)\b/i);
    }
    expect(weVoice('where you laughed hardest')).toBe('where we laughed hardest');
    expect(weVoice('the trip that changed you')).toBe('the trip that changed us');
  });
});

describe('the shared image (v13 section 4)', () => {
  const people = [{ name: 'A', visited: [goa, chennai], dreams: [kyoto] }, { name: 'B', visited: [goa, lima], dreams: [kyoto] }];
  const states = [
    { members: [goa], state: 'together' as const }, { members: [chennai], state: 'one' as const },
    { members: [lima], state: 'one' as const }, { members: [kyoto], state: 'neither' as const },
  ];
  const counts = { together: 1, one: 2, neither: 1 };
  const world = (centre?: City) => buildWorld(people[0], people[1], { states, mentions: [goa], centre });
  const before = (format: 'story' | 'feed' = 'story', showPlace = true) =>
    posterSvg(world(), { format, names: ['Ravi', 'Tara'], showNames: true, showPlace, counts, highlight: showPlace ? 'We both dream of Kyoto' : undefined, land: [], link: 'https://ourworld.cloud9trt.workers.dev/s' });
  const after = (how: 'same' | 'chosen' | 'globe' = 'same', format: 'story' | 'feed' = 'story', showPlace = true) =>
    posterSvg(world(kyoto), { format, names: ['Ravi', 'Tara'], showNames: true, showPlace, counts,
      nextStop: { ...nextStopLines({ place: kyoto, how }, showPlace), placeId: kyoto.id }, land: [], link: 'https://ourworld.cloud9trt.workers.dev/s' });
  const sizes = (svg: string) => [...svg.matchAll(/<text[^>]*font-size="(\d+)"[^>]*>(.*?)<\/text>/g)].map(m => ({ size: Number(m[1]), t: m[2].replace(/<[^>]+>/g, '').trim() }));

  it('before a decision: names, globe, legend with counts, the number, the caption, the highlight, the footer', () => {
    const t = texts(before()), yOf = (re: RegExp) => t.find(x => re.test(x.t))!.y;
    const order = [/Ravi & Tara/, /BEEN TOGETHER/, /^3$/, /PLACES STILL WAITING FOR US/, /We both dream of Kyoto/, /What’s waiting in yours/, /ourworld/].map(yOf);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(before()).not.toMatch(/id="pac"|id="pbc"/); // no small globes
  });
  it('after a decision: the next stop leads, as the biggest text, then how it was decided', () => {
    const svg = after(), t = texts(svg), yOf = (re: RegExp) => t.find(x => re.test(x.t))!.y;
    const order = [/Ravi & Tara/, /^Next stop: Kyoto$/, /We both picked it/, /BEEN TOGETHER/, /3 PLACES STILL WAITING FOR US/, /What’s waiting in yours/].map(yOf);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    const biggest = sizes(svg).sort((x, y) => y.size - x.size)[0];
    expect(biggest.t).toBe('Next stop: Kyoto');
    expect(texts(after('chosen')).map(x => x.t)).toContain('We chose it together.');
    expect(texts(after('globe')).map(x => x.t)).toContain('The globe decided.');
  });
  it('labels only the next stop, and glows its marker', () => {
    const svg = after();
    expect((svg.match(/class="place-label"/g) ?? []).length).toBeLessThanOrEqual(1);
    if (svg.includes('place-label')) expect(svg).toMatch(/class="place-label".*KYOTO/);
    expect(svg).toContain('class="focus-glow"');
  });
  it('turning off place names: "Next stop: somewhere new", and no label', () => {
    const svg = after('same', 'story', false);
    expect(texts(svg).map(x => x.t)).toContain('Next stop: somewhere new');
    expect(svg).not.toContain('place-label');
    expect(svg).not.toContain('Kyoto');
  });
  it('keeps everything that matters inside y = 250 to 1670 on the story, with a link at least 22 px tall', () => {
    for (const svg of [before(), after()]) {
      for (const { y, t } of texts(svg)) { expect(y, t).toBeGreaterThanOrEqual(250); expect(y, t).toBeLessThanOrEqual(1670); }
      const link = svg.match(/class="poster-link"[^>]*font-size="(\d+)"/)!;
      expect(Number(link[1]) * 0.7).toBeGreaterThanOrEqual(22); // cap height of the monospace link
    }
  });
  it('fits the globe so every marker sits fully inside it, turned to the next stop after a decision', () => {
    for (const w of [world(), world(kyoto)]) for (const d of w.dots) expect(Math.hypot(d.at!.x, d.at!.y)).toBeLessThan(0.95);
    const w = world(kyoto);
    expect(w.lens.centre).toMatchObject({ lat: kyoto.lat, lon: kyoto.lon });
  });
  it('post format: the same content, in the same order, with a smaller globe', () => {
    expect(LAYOUT.feed.before.big.r).toBeLessThan(LAYOUT.story.before.big.r);
    const t = texts(after('same', 'feed')).map(x => x.t);
    expect(t).toEqual(expect.arrayContaining(['Next stop: Kyoto', 'We both picked it. Without a word.', '3 PLACES STILL WAITING FOR US', 'What’s waiting in yours?']));
  });
});

describe('copy review (v10 section 1)', () => {
  const sample = (v: unknown): string => typeof v === 'function' ? String((v as (...a: unknown[]) => unknown)('Aanya', 'Kabir', 'Goa')) : Array.isArray(v) ? v.join(' ') : String(v);
  it('speaks as the couple: no "you/your" for the two of them (v12 section 1)', () => {
    // lines for one named partner, prompts one partner asks the other, and the shared image's footer to friends
    const ONE_PERSON = new Set(['invited', 'haveYouBeen', 'tapToSee', 'lovedPrompt', 'posterCta', 'yours', 'showYours']);
    for (const [k, v] of Object.entries(copy)) {
      if (ONE_PERSON.has(k)) continue;
      expect(sample(v), k).not.toMatch(/\b(you|your|you’re|you’ve|you’ll|you’d)\b/i);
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
