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

/** The marker before each count, the space after it, and the space between items, at a size (v16, v17). */
const markW = (size: number) => size * 0.86, markGap = (size: number) => size * 0.3, itemGap = (size: number) => size * 0.95;

/** One stats item: its marker, the number and its words (all bold, v17), with every width worked out. */
function statItem(p: StatPart, m: Measure, size: number) {
  const [num, ...rest] = p.text.split(' ');
  const words = ` ${rest.join(' ')}`;
  const nw = m(num, 'sansBold', size), ww = m(words, 'sansBold', size);
  return { p, num, words, nw, ww, w: markW(size) + markGap(size) + nw + ww };
}
const lineWidth = (items: ReturnType<typeof statItem>[], size: number) => items.reduce((s, i) => s + i.w, 0) + itemGap(size) * Math.max(0, items.length - 1);
export const statsWidth = (parts: StatPart[], size: number, m: Measure = estimate) => lineWidth(parts.map(p => statItem(p, m, size)), size);

/** The stats line's parts, on one line or, when too wide, on two, breaking only between items. */
export function statsLines(parts: StatPart[], room: number, m: Measure = estimate, size = 30): StatPart[][] {
  if (!parts.length) return [];
  const w = (ps: StatPart[]) => statsWidth(ps, size, m);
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

/** Leftover room in the safe area is shared between these two gaps (v17 section 4), never left as one band. */
export function postTextLayout(o: PostText) {
  const L = POST_LAYOUT[o.format], { w: W } = POST_SIZE[o.format], m = o.measure ?? estimate, room = W - 100;
  // the stats line: one line at about 35 px, a little smaller if it must, wrapping only as a last resort
  let statsSize: number = L.statsSize;
  while (statsSize > L.statsSize - 7 && o.stats.length && statsWidth(o.stats, statsSize, m) > room) statsSize -= 1;
  const lines = statsLines(o.stats, room, m, statsSize);
  // from the top: the headline starts at the top of the safe area, the byline right below it
  const headlineY = L.top + L.headlineSize * 0.8;
  const bylineY = headlineY + L.bylineSize * 1.3;
  const globeBottom = L.globe.cy + L.globe.r;
  // from the bottom: the signature ends at the bottom of the safe area
  const linkY = L.bottom - L.linkSize * 0.25;
  const signatureY = linkY - L.linkSize * 1.15 - 8;
  const signatureTop = signatureY - L.signatureSize * 0.8;
  // in between: the stats line and the highlight, with the room left over shared out evenly
  const statsH = lines.length ? lines.length * statsSize * 1.35 : 0;
  const hlH = o.highlight ? L.highlightGap + L.lineSize * 1.05 + L.subSize * 1.25 : 0;
  const spare = Math.max(0, signatureTop - globeBottom - L.statsGap - statsH - hlH - 24);
  const statsTop = globeBottom + L.statsGap + spare / 2;
  const statsY = lines.map((_, i) => statsTop + statsSize * 0.8 + i * statsSize * 1.35);
  const groupTop = statsTop + statsH;
  const highlightY = groupTop + (lines.length ? L.highlightGap : 0) + L.lineSize * 0.8;
  const subY = highlightY + L.subSize * 1.25;
  return { L, lines, statsSize, statsY, headlineY, bylineY, highlightY, subY, signatureY, linkY };
}

export function postTextSvg(o: PostText): string {
  const { w: W, h: H } = POST_SIZE[o.format];
  const { L, lines, statsSize, statsY, headlineY, bylineY, highlightY, subY, signatureY, linkY } = postTextLayout(o);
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
  const fit = (t: string, size: number, min: number, w = (x: string, z: number) => m(x, 'serif', z)) => { while (size > min && w(t, size) > W - 120) size -= 2; return size; };

  // 1. the headline, 2. the byline (left out when names are hidden)
  s += serif(headlineY, esc(copy.postHeadline), L.headlineSize, LOOK.cream, 'class="post-headline"');
  if (o.showNames) {
    const [a, b] = o.names.map(n => n.trim() || 'You');
    s += serif(bylineY, `${esc(a)} <tspan fill="${LOOK.pink}" fill-opacity="1">&amp;</tspan> ${esc(b)}`, fit(`${a} & ${b}`, L.bylineSize, 30), LOOK.cream, 'fill-opacity=".72" class="post-byline"');
  }
  // 4. the stats line: a marker before each count, each number a little brighter than its words
  lines.forEach((parts, i) => {
    const items = parts.map(p => statItem(p, m, statsSize));
    let x = W / 2 - lineWidth(items, statsSize) / 2;
    const y = statsY[i];
    let g = `<g class="post-stats-line">`;
    for (const it of items) {
      g += statMarker(it.p.state, x + markW(statsSize) / 2, y - statsSize * 0.36, statsSize / 30);
      x += markW(statsSize) + markGap(statsSize);
      g += `<text class="post-stats" data-state="${it.p.state}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Inter, sans-serif" font-weight="600" font-size="${statsSize}" fill="${LOOK.cream}"><tspan fill-opacity="1">${esc(it.num)}</tspan><tspan fill-opacity=".85">${esc(it.words)}</tspan></text>`;
      x += it.nw + it.ww + itemGap(statsSize);
    }
    s += g + `</g>`;
  });
  // 5. the highlight, on two lines: the heart and "Next stop: Edinburgh" in pink, then the origin line in cream
  if (o.highlight) {
    const size = fit(o.highlight.line, L.lineSize, 30, (t, z) => m(t, 'serif', z) + z * 1.3);
    // the heart's sparkle reaches about twice its size from its middle: the words start clear of it
    const tw = m(o.highlight.line, 'serif', size), hr = size * 0.36, gap = hr * 1.5;
    const x0 = W / 2 - (hr * 2 + gap + tw) / 2;
    s += `<g class="post-heart">${heartSvg(x0 + hr, highlightY - size * 0.3, hr)}</g>`;
    s += `<text x="${(x0 + hr * 2 + gap).toFixed(1)}" y="${highlightY.toFixed(1)}" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${LOOK.pink}" class="post-highlight">${esc(o.highlight.line)}</text>`;
    s += serif(Math.round(subY), esc(o.highlight.sub), fit(o.highlight.sub, L.subSize, 28), LOOK.cream, 'fill-opacity=".85" class="post-highlight-sub"');
  }
  // 6. the signature: Our World, and the link under it, quiet, at the bottom of the safe area
  s += serif(Math.round(signatureY), esc(copy.signature), L.signatureSize, LOOK.cream, 'fill-opacity=".8" class="post-signature"');
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/s?$/, '').replace(/\/$/, '');
  s += `<text class="post-link" x="${W / 2}" y="${Math.round(linkY)}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${L.linkSize}" letter-spacing="1" fill="${LOOK.pink}" fill-opacity=".85">${esc(host)}</text>`;
  return s + `</svg>`;
}
