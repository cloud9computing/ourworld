// Speclet v14: the shared post's text and background, drawn once as an SVG (fonts embedded); the globe goes on top.
import { copy } from '../../data/copy';
import { LOOK } from '../shape/chart';
import { POST_LAYOUT, POST_SIZE, type PostFormat } from './scene';
import { heartSvg } from '../shape/heart';
import type { StatPart } from './content';

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const serifW = (t: string, size: number) => t.length * size * 0.42;
const sansW = (t: string, size: number) => t.length * size * 0.52;

/** How wide a run of text is drawn: measured on a canvas in the browser; estimated in tests. */
export type Measure = (text: string, font: 'sans' | 'sansBold' | 'serif', size: number) => number;
export const estimate: Measure = (t, font, size) => (font === 'serif' ? serifW(t, size) : sansW(t, size) * (font === 'sansBold' ? 1.05 : 1));

export const STATS_SIZE = 30;
/** The marker before each count, the space after it, and the space between items (v16 section 6). */
const MARK_W = 26, MARK_GAP = 10, ITEM_GAP = 36;

/** One stats item: its marker, the number (a little bolder) and its words, with every width worked out. */
function statItem(p: StatPart, m: Measure) {
  const [num, ...rest] = p.text.split(' ');
  const words = ` ${rest.join(' ')}`;
  const nw = m(num, 'sansBold', STATS_SIZE), ww = m(words, 'sans', STATS_SIZE);
  return { p, num, words, nw, ww, w: MARK_W + MARK_GAP + nw + ww };
}
const lineWidth = (items: ReturnType<typeof statItem>[]) => items.reduce((s, i) => s + i.w, 0) + ITEM_GAP * Math.max(0, items.length - 1);

/** The stats line's parts, on one line or, when too wide, on two, breaking only between items. */
export function statsLines(parts: StatPart[], room: number, m: Measure = estimate): StatPart[][] {
  if (!parts.length) return [];
  const w = (ps: StatPart[]) => lineWidth(ps.map(p => statItem(p, m)));
  if (w(parts) <= room) return [parts];
  for (let cut = parts.length - 1; cut > 0; cut--) if (w(parts.slice(0, cut)) <= room) return [parts.slice(0, cut), parts.slice(cut)];
  return parts.map(p => [p]);
}

/** A state marker in SVG, drawn as on the post's globe: ★ a white four-point star with a pink glow, ◉ and ○ pink rings. */
export function statMarker(state: StatPart['state'], x: number, y: number, k = 1): string {
  if (state === 'together') {
    const r = 11 * k, b = r * 0.24;
    const pts = [[0, -r], [b, -b], [r, 0], [b, b], [0, r], [-b, b], [-r, 0], [-b, -b]].map(([a, c]) => `${(x + a).toFixed(1)},${(y + c).toFixed(1)}`).join(' ');
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(13 * k).toFixed(1)}" fill="${LOOK.pink}" fill-opacity=".4"/><polygon points="${pts}" fill="#fff"/>`;
  }
  let s = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(9 * k).toFixed(1)}" fill="none" stroke="${LOOK.pink}" stroke-width="${(2.8 * k).toFixed(1)}"/>`;
  if (state === 'one') s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3.8 * k).toFixed(1)}" fill="#fff"/>`;
  return s;
}

export type PostText = {
  format: PostFormat; names: [string, string]; showNames: boolean;
  stats: StatPart[];
  /** "Next stop: Edinburgh" (after the heart), then "picked by Our World". */
  highlight?: { line: string; sub: string };
  link: string; fontCss?: string; measure?: Measure;
};

export const HIGHLIGHT_SIZE = 40, SUB_SIZE = 28, SUB_GAP = 42;

/** Every y the text sits at, so tests can check order and the safe area. */
export function postTextLayout(o: PostText) {
  const L = POST_LAYOUT[o.format], { w: W } = POST_SIZE[o.format];
  const lines = statsLines(o.stats, W - 120, o.measure);
  const statsY = lines.map((_, i) => L.stats + i * L.statsGap);
  const highlightY = (statsY.length ? statsY[statsY.length - 1] : L.stats - L.statsGap) + 70;
  return { L, lines, statsY, highlightY, subY: highlightY + SUB_GAP };
}

export function postTextSvg(o: PostText): string {
  const { w: W, h: H } = POST_SIZE[o.format];
  const { L, lines, statsY, highlightY, subY } = postTextLayout(o);
  const m = o.measure ?? estimate;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="540" cy="${L.globe.cy}" r="${H * 0.55}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H, rr = rnd() * 0.8 + 0.5, op = rnd() * 0.35 + 0.1;
    // keep the stars off the globe
    if (Math.hypot(x - L.globe.cx, y - L.globe.cy) < L.globe.r + 6) continue;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rr.toFixed(1)}" fill="#fff" fill-opacity="${op.toFixed(2)}"/>`;
  }
  const serif = (y: number, text: string, size: number, fill: string = LOOK.cream, extra = '') =>
    `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;
  const fit = (t: string, size: number, min: number, w = serifW) => { while (size > min && w(t, size) > W - 120) size -= 2; return size; };

  // 1. the headline, 2. the byline (left out when names are hidden)
  s += serif(L.headline, esc(copy.postHeadline), L.headlineSize, LOOK.cream, 'class="post-headline"');
  if (o.showNames) {
    const [a, b] = o.names.map(n => n.trim() || 'You');
    s += serif(L.byline, `${esc(a)} <tspan fill="${LOOK.pink}" fill-opacity="1">&amp;</tspan> ${esc(b)}`, fit(`${a} & ${b}`, L.bylineSize, 30), LOOK.cream, 'fill-opacity=".72" class="post-byline"');
  }
  // 4. the stats line: a marker before each count, each number a little brighter than its words
  lines.forEach((parts, i) => {
    const items = parts.map(p => statItem(p, m));
    let x = W / 2 - lineWidth(items) / 2;
    const y = statsY[i];
    let g = `<g class="post-stats-line">`;
    for (const it of items) {
      g += statMarker(it.p.state, x + MARK_W / 2, y - STATS_SIZE * 0.36);
      x += MARK_W + MARK_GAP;
      g += `<text class="post-stats" data-state="${it.p.state}" x="${x.toFixed(1)}" y="${y}" font-family="Inter, sans-serif" font-size="${STATS_SIZE}" fill="${LOOK.cream}"><tspan fill-opacity="1" font-weight="600">${esc(it.num)}</tspan><tspan fill-opacity=".8">${esc(it.words)}</tspan></text>`;
      x += it.nw + it.ww + ITEM_GAP;
    }
    s += g + `</g>`;
  });
  // 5. the highlight, on two lines: the heart and "Next stop: Edinburgh" in pink, then "picked by Our World"
  if (o.highlight) {
    const size = fit(o.highlight.line, HIGHLIGHT_SIZE, 26, (t, z) => m(t, 'serif', z) + z * 1.3);
    // the heart's sparkle reaches about twice its size from its middle: the words start clear of it
    const tw = m(o.highlight.line, 'serif', size), hr = size * 0.36, gap = hr * 1.5;
    const x0 = W / 2 - (hr * 2 + gap + tw) / 2;
    s += `<g class="post-heart">${heartSvg(x0 + hr, highlightY - size * 0.3, hr)}</g>`;
    s += `<text x="${(x0 + hr * 2 + gap).toFixed(1)}" y="${highlightY}" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${LOOK.pink}" class="post-highlight">${esc(o.highlight.line)}</text>`;
    s += serif(subY, esc(o.highlight.sub), SUB_SIZE, LOOK.pink, 'fill-opacity=".8" class="post-highlight-sub"');
  }
  // 6. the call to action, 7. the link
  s += `<text class="post-cta" x="${W / 2}" y="${L.cta}" text-anchor="middle" font-family="Inter, sans-serif" font-size="26" fill="${LOOK.cream}" fill-opacity=".9">${esc(copy.postCta)}</text>`;
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/s?$/, '').replace(/\/$/, '');
  s += `<text class="post-link" x="${W / 2}" y="${L.link}" text-anchor="middle" font-family="Space Mono, monospace" font-size="24" letter-spacing="1" fill="${LOOK.pink}">${esc(host)}</text>`;
  return s + `</svg>`;
}
