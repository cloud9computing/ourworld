// Speclet v14: the shared post's text and background, drawn once as an SVG (fonts embedded); the globe goes on top.
import { copy } from '../../data/copy';
import { LOOK } from '../shape/chart';
import { POST_LAYOUT, POST_SIZE, type PostFormat } from './scene';

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const serifW = (t: string, size: number) => t.length * size * 0.42;
const sansW = (t: string, size: number) => t.length * size * 0.52;

/** The stats line's parts, on one line or, when too wide, on two, breaking only at a " · ". */
export function statsLines(parts: string[], size: number, room: number): string[][] {
  const width = (ps: string[]) => sansW(ps.join(' · '), size);
  if (!parts.length) return [];
  if (width(parts) <= room) return [parts];
  for (let cut = parts.length - 1; cut > 0; cut--) if (width(parts.slice(0, cut)) <= room) return [parts.slice(0, cut), parts.slice(cut)];
  return parts.map(p => [p]);
}

export type PostText = {
  format: PostFormat; names: [string, string]; showNames: boolean;
  stats: string[]; highlight?: string; link: string; fontCss?: string;
};

/** Every y the text sits at, so tests can check order and the safe area. */
export function postTextLayout(o: PostText) {
  const L = POST_LAYOUT[o.format], { w: W } = POST_SIZE[o.format];
  const lines = statsLines(o.stats, 30, W - 120);
  const statsY = lines.map((_, i) => L.stats + i * L.statsGap);
  const highlightY = (statsY.length ? statsY[statsY.length - 1] : L.stats - L.statsGap) + 70;
  return { L, lines, statsY, highlightY };
}

export function postTextSvg(o: PostText): string {
  const { w: W, h: H } = POST_SIZE[o.format];
  const { L, lines, statsY, highlightY } = postTextLayout(o);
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
  // 4. the stats line: each number a little brighter than its words
  lines.forEach((parts, i) => {
    const spans = parts.map(p => {
      const [n, ...rest] = p.split(' ');
      return `<tspan fill-opacity="1" font-weight="600">${esc(n)}</tspan><tspan fill-opacity=".8"> ${esc(rest.join(' '))}</tspan>`;
    }).join(`<tspan fill-opacity=".5"> · </tspan>`);
    s += `<text class="post-stats" x="${W / 2}" y="${statsY[i]}" text-anchor="middle" font-family="Inter, sans-serif" font-size="30" fill="${LOOK.cream}">${spans}</text>`;
  });
  // 5. the highlight line, pink
  if (o.highlight) s += serif(highlightY, esc(o.highlight), fit(o.highlight, 40, 26), LOOK.pink, 'class="post-highlight"');
  // 6. the call to action, 7. the link
  s += `<text class="post-cta" x="${W / 2}" y="${L.cta}" text-anchor="middle" font-family="Inter, sans-serif" font-size="26" fill="${LOOK.cream}" fill-opacity=".9">${esc(copy.postCta)}</text>`;
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/s?$/, '').replace(/\/$/, '');
  s += `<text class="post-link" x="${W / 2}" y="${L.link}" text-anchor="middle" font-family="Space Mono, monospace" font-size="24" letter-spacing="1" fill="${LOOK.pink}">${esc(host)}</text>`;
  return s + `</svg>`;
}
