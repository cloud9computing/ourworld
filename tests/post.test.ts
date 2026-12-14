// Speclet v14: the shared post (video and image).
import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import land from '../data/land.json';
import { buildIndex } from '../src/lib/places/index';
import { postHighlight, placeName, shareCaption, statsParts, type PostStop } from '../src/lib/post/content';
import { postTextLayout, postTextSvg, statsLines } from '../src/lib/post/text';
import { LOOP_S, POST_LAYOUT, postScene, postView, type PostMarker } from '../src/lib/post/scene';
import { distanceKm } from '../src/lib/shape/geo';

const index = buildIndex(data as never);
const c = (n: string) => { const x = index.search(n, 1)[0]; if (!x) throw new Error(n); return x; };
const amb = index.isAmbiguous;

describe('the stats line (v16 section 6)', () => {
  const texts = (c: Parameters<typeof statsParts>[0]) => statsParts(c).map(p => p.text);
  it('reads ✦ together ◉ to show each other ○ someday, in that order, each after its marker', () => {
    expect(statsParts({ together: 16, one: 7, neither: 5 })).toEqual([
      { state: 'together', text: '16 together' }, { state: 'one', text: '7 to show each other' }, { state: 'neither', text: '5 someday' }]);
  });
  it('leaves out zero counts, and says "1 place together"', () => {
    expect(texts({ together: 18, one: 0, neither: 4 })).toEqual(['18 together', '4 someday']);
    expect(texts({ together: 1, one: 1, neither: 1 })).toEqual(['1 place together', '1 to show each other', '1 someday']);
    expect(statsParts({ together: 0, one: 0, neither: 0 })).toEqual([]);
  });
  it('wraps to two lines only between items', () => {
    const parts = statsParts({ together: 18, one: 5, neither: 4 });
    expect(statsLines(parts, 2000)).toEqual([parts]);
    const two = statsLines(parts, 600);
    expect(two.length).toBe(2);
    expect(two.flat()).toEqual(parts);
  });
  it('draws a marker before each count, and no " · " between them', () => {
    const svg = postTextSvg({ format: 'story', names: ['A', 'B'], showNames: true, stats: statsParts({ together: 16, one: 7, neither: 5 }), link: 'x' });
    const line = svg.slice(svg.indexOf('post-stats-line'));
    expect(line.indexOf('<polygon')).toBeLessThan(line.indexOf('data-state="together"'));
    expect([...line.matchAll(/data-state="(\w+)"/g)].map(m => m[1])).toEqual(['together', 'one', 'neither']);
    expect(svg).not.toContain(' · </tspan>');
  });
});

describe('the highlight (v17 section 3)', () => {
  const kyoto = c('Kyoto'), victoria = c('Victoria');
  const names: [string, string] = ['Tara', 'Ravi'];
  const stop = (place: ReturnType<typeof c>, o: Partial<PostStop> = {}): PostStop => ({ place, state: 'neither', bothDream: true, ask: 'each other', ...o });
  const hl = (next: PostStop | undefined, o: { showPlace?: boolean; showNames?: boolean } = {}) =>
    postHighlight({ next, showPlace: o.showPlace ?? true, showNames: o.showNames ?? true, names, isAmbiguous: amb });
  it('our next stop on two lines: the place, then whose place it is (never "picked by Our World")', () => {
    expect(hl(stop(kyoto))).toEqual({ line: 'Next stop: Kyoto', sub: 'a dream we share', place: kyoto });
    expect(hl(stop(kyoto, { state: 'one', bothDream: false, been: 'Tara' }))!.sub).toBe('Tara’s to show Ravi');
    expect(hl(stop(kyoto, { state: 'neither', bothDream: false, ask: 'Tara' }))!.sub).toBe('on Tara’s someday list');
  });
  it('no next stop: no highlight', () => {
    expect(hl(undefined)).toBeUndefined();
  });
  it('adds the country to an ambiguous name', () => {
    expect(placeName(victoria, amb)).toBe('Victoria, Canada');
    expect(placeName(kyoto, amb)).toBe('Kyoto');
    expect(hl(stop(victoria))!.line).toBe('Next stop: Victoria, Canada');
  });
  it('names no place with place names off', () => {
    const h = hl(stop(kyoto), { showPlace: false })!;
    expect([h.line, h.sub]).toEqual(['Next stop: somewhere new', 'a dream we share']);
  });
  it('names nobody with names off', () => {
    expect(hl(stop(kyoto, { state: 'one', bothDream: false, been: 'Tara' }), { showNames: false })!.sub).toBe('one of us is showing the other');
    expect(hl(stop(kyoto, { state: 'neither', bothDream: false, ask: 'Tara' }), { showNames: false })!.sub).toBe('on one of our someday lists');
  });
  it('the caption that goes with the video (v17 section 5)', () => {
    const o = { next: stop(c('Auckland')), showPlace: true, showNames: true, names, isAmbiguous: amb };
    expect(shareCaption(o, 'https://ourworld.love')).toBe('This is our world 💖 Next stop: Auckland, a dream we share.\nMake yours: https://ourworld.love');
    expect(shareCaption({ ...o, showPlace: false }, 'https://ourworld.love')).toBe('This is our world 💖 Make yours: https://ourworld.love');
    expect(shareCaption({ ...o, next: undefined }, 'https://ourworld.love')).toBe('This is our world 💖 Make yours: https://ourworld.love');
  });
});

describe('the post’s text (v14 sections 1 and 7)', () => {
  const base = { names: ['Ravi', 'Tara'] as [string, string], showNames: true, stats: statsParts({ together: 18, one: 5, neither: 4 }), highlight: { line: 'Next stop: Marrakesh', sub: 'a dream we share' }, link: 'https://ourworld.cloud9trt.workers.dev/s' };
  const attr = (tag: string, a: string) => tag.match(new RegExp(`\\s${a}="([^"]*)"`))?.[1] ?? '';
  const texts = (svg: string) => [...svg.matchAll(/<text([^>]*)>(.*?)<\/text>/g)]
    .map(m => ({ cls: attr(m[1], 'class'), y: Number(attr(m[1], 'y')), size: Number(attr(m[1], 'font-size')), t: m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') }));
  for (const format of ['story', 'feed'] as const) {
    it(`${format}: headline, byline, globe, stats, highlight, signature, link — in that order`, () => {
      const svg = postTextSvg({ ...base, format });
      const t = texts(svg), y = (cls: string) => t.find(x => x.cls === cls)!.y;
      const g = POST_LAYOUT[format].globe;
      expect(y('post-headline')).toBeLessThan(y('post-byline'));
      expect(y('post-byline')).toBeLessThan(g.cy - g.r);
      expect(g.cy + g.r).toBeLessThan(y('post-stats'));
      expect(y('post-stats')).toBeLessThan(y('post-highlight'));
      expect(y('post-highlight')).toBeLessThan(y('post-highlight-sub'));
      expect(y('post-highlight-sub')).toBeLessThan(y('post-signature'));
      expect(svg.indexOf('post-heart')).toBeLessThan(svg.indexOf('post-highlight'));
      expect(y('post-signature')).toBeLessThan(y('post-link'));
      expect(y('post-link')).toBeLessThanOrEqual(POST_LAYOUT[format].bottom);
      expect(t.find(x => x.cls === 'post-headline')!.t).toBe('This is Our World');
      expect(t.find(x => x.cls === 'post-highlight-sub')!.t).toBe('a dream we share');
      expect(t.find(x => x.cls === 'post-signature')!.t).toBe('Our World');
      expect(svg).not.toMatch(/picked by Our World|Make yours|10-minute game/);
      expect(t.find(x => x.cls === 'post-link')!.t).toBe('ourworld.cloud9trt.workers.dev');
      // no text smaller than 22 px
      for (const x of t) expect(x.size, x.t).toBeGreaterThanOrEqual(22);
      // nothing from the old poster
      expect(svg).not.toMatch(/still waiting for us|What’s waiting in yours|BEEN TOGETHER|SOMEDAY|hero-num/);
    });
  }
  it('keeps everything on the story inside y = 250 to 1670', () => {
    const t = texts(postTextSvg({ ...base, format: 'story' }));
    for (const x of t) { expect(x.y - x.size * 0.8, x.t).toBeGreaterThanOrEqual(250); expect(x.y, x.t).toBeLessThanOrEqual(1670); }
    const g = POST_LAYOUT.story.globe;
    expect(g.cy - g.r).toBeGreaterThanOrEqual(250);
    // the globe about 76% of the width, starting about 200 px below the top of the safe area
    expect(g.r * 2).toBe(820);
    expect(g.cy - g.r - 250).toBeGreaterThan(150);
    expect(g.cy - g.r - 250).toBeLessThan(260);
  });
  it('fills the story’s safe area: title at the top, signature at the bottom, no empty band over 120 px', () => {
    const L = postTextLayout({ ...base, format: 'story' }), g = POST_LAYOUT.story.globe;
    expect(L.headlineY - 100 * 0.8).toBeGreaterThanOrEqual(248);
    expect(L.headlineY - 100 * 0.8).toBeLessThan(270);
    expect(L.linkY).toBeGreaterThan(1640);
    expect(L.linkY).toBeLessThanOrEqual(1670);
    const bands = [
      g.cy - g.r - Number(L.bylineY),
      (L.statsY[0] - L.statsSize) - (g.cy + g.r),
      (L.signatureY - 39 * 0.8) - L.subY,
    ];
    for (const b of bands) { expect(b).toBeGreaterThan(0); expect(b).toBeLessThanOrEqual(120); }
    // the stats on one line, about 35 px
    expect(L.lines.length).toBe(1);
    expect(L.statsSize).toBeGreaterThanOrEqual(28);
  });
  it('drops the byline when names are hidden, and the stats line when there are no places', () => {
    const svg = postTextSvg({ ...base, format: 'story', showNames: false });
    expect(svg).not.toContain('post-byline');
    expect(postTextSvg({ ...base, format: 'story', stats: [] })).not.toContain('post-stats');
  });
  it('moves the highlight below a stats line that wraps', () => {
    const one = postTextLayout({ ...base, format: 'feed', stats: statsParts({ together: 1, one: 0, neither: 0 }) });
    const wide = postTextLayout({ ...base, format: 'feed', stats: [...statsParts({ together: 188888, one: 155555, neither: 144444 }), { state: 'neither', text: '199 more somewhere else entirely' }] });
    expect(wide.lines.length).toBe(2);
    expect(wide.highlightY).toBeGreaterThan(one.highlightY);
  });
});

describe('the globe (v14 section 3)', () => {
  const places: [string, PostMarker['state']][] = [['Goa', 'together'], ['Mumbai', 'together'], ['Pune', 'together'], ['Bengaluru', 'together'], ['Hyderabad', 'together'],
    ['Chennai', 'one'], ['Delhi', 'one'], ['Kyoto', 'neither'], ['London', 'one'], ['Reykjavik', 'neither'], ['Lima', 'neither'], ['Cape Town', 'one']];
  const markers: PostMarker[] = places.map(([n, state]) => { const x = c(n); return { id: x.id, lat: x.lat, lon: x.lon, state }; });
  const g = POST_LAYOUT.story.globe;
  const kyoto = markers.find(m => m.state === 'neither')!;
  const view = postView(markers, kyoto);
  const scene = (t: number) => postScene({ markers, view, globe: g, focusId: kyoto.id, label: 'Kyoto' }, t);
  it('loops seamlessly: the last moment returns exactly to the first frame', () => {
    const a = scene(0), b = scene(LOOP_S);
    expect(b.items.map(i => [i.id, i.x.toFixed(3), i.y.toFixed(3)])).toEqual(a.items.map(i => [i.id, i.x.toFixed(3), i.y.toFixed(3)]));
    expect(b.pulse).toBeCloseTo(a.pulse);
    expect(Math.abs(scene(4).spin)).toBeCloseTo(Math.PI); // half way round at 4 s
  });
  it('turns slowly near the heart: it shows for about 3 of the 8 seconds, from the first frame (v17 section 4)', () => {
    let shown = 0; const n = 240;
    for (let i = 0; i < n; i++) if (scene((i / n) * LOOP_S).heartShown > 0.5) shown++;
    expect(shown / n * LOOP_S).toBeGreaterThan(2.4);
    expect(shown / n * LOOP_S).toBeLessThan(4.5);
    expect(scene(0).heartShown).toBeGreaterThan(0.9);
  });
  it('keeps markers inside the globe, with the highlight place facing us at the start', () => {
    const s = scene(0);
    for (const i of s.items) expect(Math.hypot(i.x - g.cx, i.y - g.cy)).toBeLessThan(g.r);
    expect(s.items.find(i => i.focus)).toBeDefined();
  });
  it('labels exactly one place, our next stop, in a pill beside the heart and clear of every other marker', () => {
    const s = scene(0);
    expect(s.label?.text).toBe('Kyoto');
    const f = s.items.find(i => i.focus)!, b = s.label!.box;
    const cx = b.x0 + b.w / 2, cy = b.y0 + b.h / 2;
    expect(Math.hypot(cx - f.x, cy - f.y)).toBeLessThan(160);
    expect(f.x > b.x0 && f.x < b.x0 + b.w && f.y > b.y0 && f.y < b.y0 + b.h).toBe(false);
    for (const i of s.items) if (!i.focus) expect(i.x > b.x0 - 4 && i.x < b.x0 + b.w + 4 && i.y > b.y0 - 4 && i.y < b.y0 + b.h + 4, `${i.id}`).toBe(false);
  });
  it('halves the glow of dense clusters of stars, so they read as separate stars', () => {
    const s = postScene({ markers, view: { ...view, zoom: 1 }, globe: { cx: 540, cy: 842, r: 120 } }, 0);
    const stars = s.items.filter(i => i.state === 'together');
    expect(stars.some(i => i.glow === 0.5)).toBe(true);
    expect(s.items.filter(i => i.state !== 'together').every(i => i.glow === 1)).toBe(true);
  });
  it('pulses the highlight glow about once every 2 seconds', () => {
    expect(scene(0).pulse).toBeCloseTo(scene(2).pulse);
    expect(scene(0.5).pulse).not.toBeCloseTo(scene(1.5).pulse);
  });
});

describe('land for the whole planet (v14 section 3)', () => {
  const pts: { lat: number; lon: number }[] = [];
  for (let i = 0; i < (land as number[]).length; i += 2) pts.push({ lon: (land as number[])[i], lat: (land as number[])[i + 1] });
  it.each(['Lima', 'Cape Town', 'Sydney', 'Buenos Aires', 'Auckland', 'Reykjavik', 'Ushuaia', 'Hobart', 'Perth', 'Anchorage'])('%s sits on or near land', n => {
    const p = c(n);
    const near = pts.reduce((best, q) => Math.min(best, Math.abs(q.lat - p.lat) > 3 ? best : distanceKm(p, q)), Infinity);
    expect(near).toBeLessThan(120);
  });
});
