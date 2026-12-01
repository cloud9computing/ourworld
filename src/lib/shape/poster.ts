// The shared image (PRD v2 F14/F15, revised up to speclet v13): the couple's names, one globe of every place with
// its marker, the legend with counts, and either the number still waiting or, once decided, the next stop leading.
import { chartSvg, LOOK, markerSvg } from './chart';
import type { WorldModel } from './world';
import { copy } from '../../data/copy';

export type PosterFormat = 'story' | 'feed';
export const FORMATS: Record<PosterFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  feed: { w: 1080, h: 1350 },
};

export type PosterOptions = {
  format: PosterFormat;
  names: [string, string];
  showNames: boolean;
  /** The one place name on the image (the next stop, or the featured star before a decision). Off hides it. */
  showPlace: boolean;
  /** Places in each state (lib/explore stateCounts): the legend's counts; ◉ + ○ is the number still waiting. */
  counts: { together: number; one: number; neither: number };
  /** Before a decision: the highlight line (lib/explore highlightLine). None: no line. */
  highlight?: string;
  /** After a decision, the next stop leads (v13 section 4): the hero line, how it was decided, and the place. */
  nextStop?: { hero: string; sub: string; placeId: number };
  land: ArrayLike<number>;
  link: string;
  fontCss?: string;
};

export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Rough width of serif italic text, enough to pick a size that fits. */
const serifWidth = (text: string, size: number) => text.length * size * 0.42;

const mono = (x: number, y: number, text: string, size: number, extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.32).toFixed(1)}" fill="${LOOK.cream}" ${extra}>${esc(text.toUpperCase())}</text>`;
const serif = (x: number, y: number, text: string, size: number, fill: string = LOOK.cream) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${fill}">${text}</text>`;

/**
 * Where everything sits (v13 section 4). On the 1080 x 1920 story everything that matters is inside y = 250 to
 * 1670 (Instagram covers the top and bottom 250 px). `before`: before a decision; `after`: the next stop leads.
 * The post (1080 x 1350) has the same content in the same order, with a smaller globe.
 */
export const LAYOUT = {
  story: {
    before: { names: 345, big: { cy: 790, r: 330 }, legend: 1205, hero: 1365, caption: 1418, highlight: 1500, cta: 1585, link: 1636 },
    after: { names: 330, next: 452, sub: 515, big: { cy: 915, r: 320 }, legend: 1310, waiting: 1372, cta: 1585, link: 1636 },
  },
  feed: {
    before: { names: 140, big: { cy: 485, r: 255 }, legend: 815, hero: 955, caption: 1003, highlight: 1075, cta: 1222, link: 1272 },
    after: { names: 118, next: 215, sub: 268, big: { cy: 600, r: 250 }, legend: 925, waiting: 980, cta: 1222, link: 1272 },
  },
} as const;

export function posterSvg(m: WorldModel, o: PosterOptions): string {
  const { w: W, h: H } = FORMATS[o.format];
  const story = o.format === 'story';
  const [na, nb] = o.names.map(n => n.trim() || 'You');
  const after = !!o.nextStop;
  const L = after ? LAYOUT[o.format].after : LAYOUT[o.format].before;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="540" cy="${L.big.cy}" r="${H * 0.55}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient>`;
  s += `<filter id="heroGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H, rr = rnd() * 0.8 + 0.5, op = rnd() * 0.35 + 0.1;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rr.toFixed(1)}" fill="#fff" fill-opacity="${op.toFixed(2)}"/>`;
  }
  const glow = (text: string) => text.replace('<text ', '<text filter="url(#heroGlow)" fill-opacity=".7" ') + text;
  const fit = (text: string, size: number, min: number, room = W - 160) => { while (size > min && serifWidth(text, size) > room) size -= 2; return size; };
  const waiting = o.counts.one + o.counts.neither;

  // 1. names: "Ravi & Tara", one line, shrinking for long names (smaller after a decision: the next stop leads)
  const title = o.showNames ? `${esc(na)} <tspan fill="${LOOK.pink}">&amp;</tspan> ${esc(nb)}` : esc(copy.ourWorld);
  const titleText = o.showNames ? `${na} & ${nb}` : copy.ourWorld;
  s += serif(W / 2, L.names, title, fit(titleText, after ? (story ? 64 : 54) : (story ? 92 : 80), 36, W - 180));

  // after a decision: "Next stop: Marrakesh", the biggest text on the image, then how it was decided
  if (o.nextStop && 'next' in L) {
    const size = fit(o.nextStop.hero, story ? 100 : 84, 56, W - 120);
    s += glow(serif(W / 2, L.next, esc(o.nextStop.hero), size, LOOK.pink).replace('<text ', '<text class="next-stop" '));
    s += `<text x="${W / 2}" y="${L.sub}" text-anchor="middle" font-family="Inter, sans-serif" font-size="${story ? 32 : 28}" fill="${LOOK.cream}" fill-opacity=".9">${esc(o.nextStop.sub)}</text>`;
  }

  // 2. the globe: every place, markers only (no outline), fitted so every marker sits inside it
  s += chartSvg(m, { cx: W / 2, cy: L.big.cy, r: L.big.r, land: o.land, mode: 'ours', view: m.view, ticks: true, dreams: false, id: 'po', outline: false, focus: o.nextStop?.placeId });
  // at most one label: the next stop after a decision, or the shared star before one
  if (o.showPlace) {
    const target = o.nextStop ? m.dots.find(d => d.members.some(x => x.id === o.nextStop!.placeId)) : m.featured;
    if (target) s += placeLabel(m, L.big, W, target);
  }

  // 3. the legend, with a count for each kind of place
  s += legend(W / 2, L.legend, 14, o.counts);

  if ('hero' in L) {
    // before a decision: the number still waiting, the caption, and the highlight line
    const exploring = waiting > 0;
    const hero = String(exploring ? waiting : m.counts.places);
    s += glow(serif(W / 2, L.hero, hero, story ? 150 : 130, LOOK.pink).replace('<text ', `<text class="hero-num" data-n="${hero}" `));
    s += mono(W / 2, L.caption, exploring ? copy.posterCaption : copy.exploredTogether, 20, 'fill-opacity=".9"');
    if (exploring && o.highlight) s += serif(W / 2, L.highlight, esc(o.highlight), fit(o.highlight, story ? 40 : 36, 22));
  } else if ('waiting' in L && waiting > 0) {
    // after a decision: what's still waiting, small
    s += mono(W / 2, L.waiting, copy.stillWaiting(waiting), 18, 'fill-opacity=".85"');
  }

  // the footer: the couple asking their friends, then the link in pink monospace, big enough to read
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
  s += serif(W / 2, L.cta, esc(copy.posterCta), story ? 36 : 32).replace('<text ', '<text fill-opacity=".85" ');
  const linkSize = Math.min(32, Math.floor((W - 120) / (host.length * 0.62 + 0.06 * host.length)));
  s += `<text class="poster-link" x="${W / 2}" y="${L.link}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${linkSize}" letter-spacing="${(linkSize * 0.06).toFixed(1)}" fill="${LOOK.pink}">${esc(host)}</text>`;
  return s + `</svg>`;
}

/**
 * The one label (v7, section 6): the featured "been together" star's name, beside it, in a spot that overlaps
 * no marker and stays inside the globe. If no spot is clear, no label.
 */
export function placeLabel(m: WorldModel, big: { cy: number; r: number }, W: number, target = m.featured): string {
  if (!target) return '';
  const f = target;
  const k = big.r / m.view.reach;
  const at = (p: { lat: number; lon: number; at?: { x: number; y: number } }) => {
    const q = p.at ?? m.project(p);
    return { x: W / 2 + (q.x - m.view.ox) * k, y: big.cy + (q.y - m.view.oy) * k };
  };
  const { x, y } = at(f);
  const text = f.name.toUpperCase(), size = 18, tw = text.length * size * 0.74, th = size;
  const u = Math.max(big.r / 160, 1), clear = u * 6; // marker radius, glow included
  const markers = m.dots.map(at);
  const fits = (box: { x0: number; x1: number; y0: number; y1: number }) => {
    const inside = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]]
      .every(([px, py]) => Math.hypot(px - W / 2, py - big.cy) < big.r - 6);
    const hitsMarker = markers.some(p => p.x + clear > box.x0 && p.x - clear < box.x1 && p.y + clear > box.y0 && p.y - clear < box.y1);
    return inside && !hitsMarker;
  };
  // v10: the label sits beside its star, joined by a short leader line (about 22 px); it may move out to 60 px
  // to find a clear spot, and otherwise there's no label. Left and right first, then the four diagonals.
  const dirs: [number, number][] = [[-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const lead of [22, 32, 44, 60]) {
    for (const [dx, dy] of dirs) {
      const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
      const sx = x + ux * clear, sy = y + uy * clear;           // leader starts at the star's edge
      const ex = sx + ux * lead, ey = sy + uy * lead;            // and ends at the label
      const gap = 6;
      const x0 = dx < 0 ? ex - gap - tw : ex + gap;
      const base = ey + th * 0.35;
      const box = { x0: x0 - 4, x1: x0 + tw + 4, y0: base - th, y1: base + 6 };
      if (!fits(box)) continue;
      return `<g class="place-label"><line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${LOOK.cream}" stroke-opacity=".6" stroke-width="1.5"/>` +
        `<text x="${x0.toFixed(0)}" y="${base.toFixed(0)}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.14).toFixed(1)}" fill="${LOOK.cream}">${esc(text)}</text></g>`;
    }
  }
  return '';
}

/** "★ BEEN TOGETHER  ◉ TO SHOW EACH OTHER  ○ SOMEDAY", drawn with the real markers. */
function legend(cx: number, y: number, size: number, counts?: { together: number; one: number; neither: number }): string {
  const items: ['together' | 'one' | 'neither', string][] = [['together', copy.legendTogether], ['one', copy.legendOne], ['neither', copy.legendNeither]];
  const charW = size * 0.6 + size * 0.28, u = size / 7, markerW = u * 11, gapIn = size * 0.6, sep = size * 2.2;
  const countOf = (st: 'together' | 'one' | 'neither') => (counts ? `${counts[st]} ` : '');
  const widths = items.map(([st, t]) => markerW + gapIn + (countOf(st) + t).length * charW);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + sep * (items.length - 1)) / 2;
  let out = `<g class="legend" opacity=".8">`;
  items.forEach(([state, t], i) => {
    out += markerSvg(state, { x: x + markerW / 2, y: y - size * 0.35 }, u);
    // the count, slightly brighter than its label
    out += `<text x="${(x + markerW + gapIn).toFixed(1)}" y="${y}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.28).toFixed(1)}" fill="${LOOK.cream}">` +
      (counts ? `<tspan class="legend-count" fill-opacity="1">${counts[state]} </tspan>` : '') + `<tspan fill-opacity=".62">${esc(t.toUpperCase())}</tspan></text>`;
    x += widths[i] + sep;
  });
  return out + `</g>`;
}

