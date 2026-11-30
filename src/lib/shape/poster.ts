// The poster (PRD v2, F14 and F15): "mine + yours = ours".
// Story: two small silver charts, a "+", a pink "=", and the large pink chart, all at the same scale and centre.
// Feed: the combined chart only.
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
  /** The one place name on the poster, on the featured star, and the place in the "Next" line. Off hides both. */
  showPlace: boolean;
  /**
   * On screen only (never in the exported image): the poster builds itself (speclet v9). Each part is tagged so
   * CSS can bring it in on the timeline; the silver shapes slide into the large globe and the pink outline draws.
   */
  build?: boolean;
  /** Places still to explore (the ◉ and ○ places), and the first of them with where it came from. */
  explore: { count: number; next?: { name: string; origin: string } };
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

export function posterSvg(m: WorldModel, o: PosterOptions): string {
  const { w: W, h: H } = FORMATS[o.format];
  const story = o.format === 'story';
  const [na, nb] = o.names.map(n => n.trim() || 'You');
  // story: two small charts, then the large one; feed: the large one only
  const L = story
    ? { big: { cy: 905, r: 350 }, legend: 1318, hero: 1410, share: 1580, of: 1630, support: 1690, dream: 1752, cta: 1852 }
    : { big: { cy: 430, r: 330 }, legend: 822, hero: 902, share: 1052, of: 1098, support: 1154, dream: 1208, cta: 1300 };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="540" cy="${L.big.cy}" r="${H * 0.55}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H, rr = rnd() * 0.8 + 0.5, op = rnd() * 0.35 + 0.1;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rr.toFixed(1)}" fill="#fff" fill-opacity="${op.toFixed(2)}"/>`;
  }

  const exploring = o.explore.count > 0;

  // 1. mine + yours: two small silver globes, at the same scale and centre as the large one. Each joins every
  // place in that person's world, dreams included, and shows each place's marker (v7).
  const part = (name: string) => (o.build ? `<g class="pb pb-${name}">` : '<g>');
  if (story) {
    const small = { r: 172, cy: 250, ax: 285, bx: 795 };
    s += part('small');
    s += chartSvg(m, { cx: small.ax, cy: small.cy, r: small.r, land: o.land, mode: 'a', view: m.view, dreams: false, id: 'pa' });
    s += chartSvg(m, { cx: small.bx, cy: small.cy, r: small.r, land: o.land, mode: 'b', view: m.view, dreams: false, id: 'pb' });
    s += `<text x="${W / 2}" y="${small.cy + 22}" text-anchor="middle" font-family="Inter, sans-serif" font-size="64" font-weight="300" fill="${LOOK.cream}">+</text>`;
    const la = o.showNames ? copy.yourWorld(na) : copy.mine, lb = o.showNames ? copy.yourWorld(nb) : copy.yours;
    for (const [x, label] of [[small.ax, la], [small.bx, lb]] as [number, string][]) {
      let size = 46;
      while (size > 28 && serifWidth(label, size) > 420) size -= 2;
      s += serif(x, 478, esc(label), size);
    }
    s += `</g>`;
  }

  // 2. the large pink globe: every place in either world, one shape, ★ ◉ ○ markers, at most one label
  s += part('big');
  s += chartSvg(m, { cx: W / 2, cy: L.big.cy, r: L.big.r, land: o.land, mode: 'ours', view: m.view, ticks: true, dreams: false, id: 'po', drawIn: o.build });
  s += `</g>`;
  // building: ghosts of the two silver shapes slide down from the small globes into the large one
  if (o.build && story) s += ghost(m, 'shapeA', 285, 250, 172, W / 2, L.big.cy, L.big.r) + ghost(m, 'shapeB', 795, 250, 172, W / 2, L.big.cy, L.big.r);
  s += part('rest');
  if (o.showPlace && m.featured) s += placeLabel(m, L.big, W);

  // the legend, between the globe and the names, with the real markers
  s += legend(W / 2, L.legend, story ? 17 : 15);
  s += `</g>`;

  // 3. hero: the two names, then how much is still waiting in each other's worlds
  const title = o.showNames ? `${esc(na)} <tspan fill="${LOOK.pink}">&amp;</tspan> ${esc(nb)}` : esc(copy.ourWorld);
  const titleText = o.showNames ? `${na} & ${nb}` : copy.ourWorld;
  let titleSize = story ? 66 : 58;
  while (titleSize > 34 && serifWidth(titleText, titleSize) > W - 160) titleSize -= 2;
  s += part('names') + serif(W / 2, L.hero, title, titleSize) + `</g>`;
  const bigSize = story ? 200 : 170;
  // nothing left to explore: the number is the places they've been together
  const hero = String(exploring ? o.explore.count : m.counts.places);
  s += part('hero') + serif(W / 2, L.share, hero, bigSize, LOOK.pink).replace('<text ', `<text class="hero-num" data-n="${hero}" `) + `</g>`;
  s += part('rest');
  s += mono(W / 2, L.of, exploring ? copy.toExplore : copy.exploredTogether, story ? 21 : 19, 'fill-opacity=".85"');
  const stats = copy.placesBetween(m.counts.places, m.counts.countries);
  s += `<text x="${W / 2}" y="${L.support}" text-anchor="middle" font-family="Inter, sans-serif" font-size="${story ? 26 : 23}" fill="${LOOK.cream}" fill-opacity=".85">${esc(stats)}</text>`;

  // 4. the next place to explore, and whose world it comes from (left out when there's nothing left)
  if (exploring) {
    const line = !o.showPlace || !o.explore.next ? copy.nextSomewhere : copy.nextLine(o.explore.next.name, o.explore.next.origin);
    let size = story ? 38 : 34;
    while (size > 22 && serifWidth(line, size) > W - 140) size -= 2;
    s += serif(W / 2, L.dream, esc(line), size);
  }

  // 5. footer: the challenge and the link
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const ctaSize = story ? 46 : 38;
  const pillW = Math.max(200, host.length * 13 + 48), ctaW = serifWidth(copy.posterCta, ctaSize);
  const total = ctaW + 28 + pillW, x0 = (W - total) / 2;
  s += `<text x="${(x0 + ctaW / 2).toFixed(0)}" y="${L.cta}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${ctaSize}" fill="${LOOK.cream}">${esc(copy.posterCta)}</text>`;
  const px = x0 + ctaW + 28;
  s += `<rect x="${px.toFixed(0)}" y="${L.cta - 34}" width="${pillW.toFixed(0)}" height="48" rx="24" fill="none" stroke="${LOOK.pink}" stroke-width="2"/>`;
  s += `<text x="${(px + pillW / 2).toFixed(0)}" y="${L.cta - 3}" text-anchor="middle" font-family="Space Mono, monospace" font-size="20" letter-spacing="2" fill="${LOOK.pink}">${esc(host)}</text>`;
  s += `</g>`;
  return s + `</svg>`;
}

/** A silver shape, drawn at the large globe's size, that starts over its small globe (CSS moves it, v9). */
function ghost(m: WorldModel, which: 'shapeA' | 'shapeB', sx: number, sy: number, sr: number, bx: number, by: number, br: number): string {
  const shape = m[which];
  if (shape.kind !== 'loop' && shape.kind !== 'line') return '';
  const d = 'M' + shape.path.map(p => `${(bx + p.x * br).toFixed(1)} ${(by + p.y * br).toFixed(1)}`).join(' L') + (shape.kind === 'loop' ? ' Z' : '');
  const style = `--dx:${(sx - bx).toFixed(0)}px;--dy:${(sy - by).toFixed(0)}px;--s:${(sr / br).toFixed(3)};transform-origin:${bx}px ${by}px`;
  return `<path class="pb-ghost" style="${style}" d="${d}" fill="none" stroke="${LOOK.silver}" stroke-width="2.5" stroke-linejoin="round"/>`;
}

/**
 * The one label (v7, section 6): the featured "been together" star's name, beside it, in a spot that overlaps
 * no marker and stays inside the globe. If no spot is clear, no label.
 */
export function placeLabel(m: WorldModel, big: { cy: number; r: number }, W: number): string {
  const f = m.featured!;
  const k = big.r / m.view.reach;
  const at = (p: { lat: number; lon: number; at?: { x: number; y: number } }) => {
    const q = p.at ?? m.project(p);
    return { x: W / 2 + (q.x - m.view.ox) * k, y: big.cy + (q.y - m.view.oy) * k };
  };
  const { x, y } = at(f);
  const text = f.name.toUpperCase(), size = 20, tw = text.length * size * 0.74, th = size;
  const u = Math.max(big.r / 160, 1), clear = u * 6; // marker radius, glow included
  const markers = m.dots.map(at);
  const fits = (lx: number, ly: number) => {
    const box = { x0: lx - 4, x1: lx + tw + 4, y0: ly - th, y1: ly + 6 };
    const inside = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]]
      .every(([px, py]) => Math.hypot(px - W / 2, py - big.cy) < big.r - 6);
    const hitsMarker = markers.some(p => p.x + clear > box.x0 && p.x - clear < box.x1 && p.y + clear > box.y0 && p.y - clear < box.y1);
    return inside && !hitsMarker;
  };
  const gap = clear + 6;
  for (const [lx, ly] of [[x + gap, y + th * 0.35], [x - gap - tw, y + th * 0.35], [x - tw / 2, y - gap], [x - tw / 2, y + gap + th]] as [number, number][]) {
    if (fits(lx, ly)) {
      return `<text class="place-label" x="${lx.toFixed(0)}" y="${ly.toFixed(0)}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.14).toFixed(1)}" fill="${LOOK.cream}">${esc(text)}</text>`;
    }
  }
  return '';
}

/** "★ BEEN TOGETHER · ◉ ONE OF YOU · ○ NEITHER YET", drawn with the real markers. */
function legend(cx: number, y: number, size: number): string {
  const items: ['together' | 'one' | 'neither', string][] = [['together', copy.legendTogether], ['one', copy.legendOne], ['neither', copy.legendNeither]];
  const charW = size * 0.6 + size * 0.28, u = size / 7, markerW = u * 11, gapIn = size * 0.6, sep = size * 2.2;
  const widths = items.map(([, t]) => markerW + gapIn + t.length * charW);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + sep * (items.length - 1)) / 2;
  let out = `<g class="legend" opacity=".72">`;
  items.forEach(([state, t], i) => {
    out += markerSvg(state, { x: x + markerW / 2, y: y - size * 0.35 }, u);
    out += `<text x="${(x + markerW + gapIn).toFixed(1)}" y="${y}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.28).toFixed(1)}" fill="${LOOK.cream}">${esc(t.toUpperCase())}</text>`;
    x += widths[i];
    if (i < items.length - 1) out += `<text x="${(x + sep / 2).toFixed(1)}" y="${y}" text-anchor="middle" font-family="Space Mono, monospace" font-size="${size}" fill="${LOOK.cream}">·</text>`;
    x += sep;
  });
  return out + `</g>`;
}

/** Where the hero number sits on the poster, as fractions of its width and height: the tap target (v6). */
export function heroBox(format: PosterFormat): { left: number; top: number; width: number; height: number } {
  const { w, h } = FORMATS[format];
  const y = format === 'story' ? 1580 : 1052, size = format === 'story' ? 200 : 170;
  return { left: (w / 2 - 220) / w, top: (y - size * 0.8) / h, width: 440 / w, height: (size * 0.8 + 60) / h };
}
