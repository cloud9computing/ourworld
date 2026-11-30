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
  /** Places still to explore (the ◉ and ○ places). */
  explore: { count: number };
  /** The highlight line in both voices (v10 section 5; from lib/explore highlightLines). None: no line. */
  highlight?: { we: string; you: string };
  /**
   * v10: 'image' (default) is what gets shared, in the couple's voice, with the footer and link. 'screen' is the
   * in-app poster, in the app's voice: cropped to the safe area, with the number card and its pill, no footer.
   */
  variant?: 'image' | 'screen';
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
 * Where everything sits (v10 section 2). On the 1080 x 1920 story, everything that matters is inside y = 250 to
 * 1670: Instagram covers the top and bottom 250 px. The post (1080 x 1350) drops the small globes.
 * `card` is the in-app number card (screen variant only).
 */
export const LAYOUT = {
  story: {
    names: 335, small: { r: 100, cy: 500, ax: 330, bx: 750, label: 640 }, big: { cy: 950, r: 270 }, legend: 1268,
    hero: 1420, caption: 1466, captionGap: 32, highlight: 1562, footer: 1636,
    card: { x: 190, y: 1286, w: 700, h: 300, pill: 1540 }, appHighlight: 1640,
  },
  feed: {
    names: 150, small: undefined, big: { cy: 540, r: 300 }, legend: 912,
    hero: 1050, caption: 1094, captionGap: 30, highlight: 1172, footer: 1252,
    card: { x: 190, y: 922, w: 700, h: 300, pill: 1176 }, appHighlight: 1278,
  },
} as const;

/** The in-app screen shows the story layout cropped to its safe area (v10): this is the visible part. */
export const SCREEN_VIEW = { y: 240, h: 1450 };

export function posterSvg(m: WorldModel, o: PosterOptions): string {
  const { w: W, h: H } = FORMATS[o.format];
  const story = o.format === 'story';
  const app = o.variant === 'screen';
  const [na, nb] = o.names.map(n => n.trim() || 'You');
  const L = LAYOUT[o.format];
  const view = app ? `0 ${SCREEN_VIEW.y} ${W} ${SCREEN_VIEW.h}` : `0 0 ${W} ${H}`;
  const [vw, vh] = app ? [W, SCREEN_VIEW.h] : [W, H];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${view}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="540" cy="${L.big.cy}" r="${H * 0.55}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient>`;
  s += `<filter id="heroGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs>`;
  // in the app the poster is the screen itself: no backdrop of its own, just the glow behind the globe
  if (!app) s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/>`;
  s += `<rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * H, rr = rnd() * 0.8 + 0.5, op = rnd() * 0.35 + 0.1;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rr.toFixed(1)}" fill="#fff" fill-opacity="${op.toFixed(2)}"/>`;
  }

  const exploring = o.explore.count > 0;
  const part = (name: string) => (o.build ? `<g class="pb pb-${name}">` : '<g>');

  // 1. names: "Aanya & Kabir", one line, shrinking for long names
  const plainTitle = app ? copy.yourWorldTitle : copy.ourWorld;
  const title = o.showNames ? `${esc(na)} <tspan fill="${LOOK.pink}">&amp;</tspan> ${esc(nb)}` : esc(plainTitle);
  const titleText = o.showNames ? `${na} & ${nb}` : plainTitle;
  let titleSize = story ? 92 : 80;
  while (titleSize > 40 && serifWidth(titleText, titleSize) > W - 180) titleSize -= 2;
  s += part('names') + serif(W / 2, L.names, title, titleSize) + `</g>`;

  // 2. mine + yours: two small silver globes with dim labels and a dim "+" (story only)
  const small = L.small;
  if (small) {
    s += part('small');
    s += chartSvg(m, { cx: small.ax, cy: small.cy, r: small.r, land: o.land, mode: 'a', view: m.view, dreams: false, id: 'pa' });
    s += chartSvg(m, { cx: small.bx, cy: small.cy, r: small.r, land: o.land, mode: 'b', view: m.view, dreams: false, id: 'pb' });
    s += `<text x="${W / 2}" y="${small.cy + 14}" text-anchor="middle" font-family="Inter, sans-serif" font-size="44" font-weight="300" fill="${LOOK.cream}" fill-opacity=".45">+</text>`;
    const la = o.showNames ? copy.yourWorld(na) : copy.mine, lb = o.showNames ? copy.yourWorld(nb) : copy.yours;
    for (const [x, label] of [[small.ax, la], [small.bx, lb]] as [number, string][]) {
      let size = 36;
      while (size > 24 && serifWidth(label, size) > 300) size -= 2;
      s += serif(x, small.label, esc(label), size).replace('<text ', '<text fill-opacity=".6" ');
    }
    s += `</g>`;
  }

  // 3. the large globe: every place in either world, one shape, ★ ◉ ○ markers, ticks, at most one label
  s += part('big');
  s += chartSvg(m, { cx: W / 2, cy: L.big.cy, r: L.big.r, land: o.land, mode: 'ours', view: m.view, ticks: true, dreams: false, id: 'po', drawIn: o.build });
  s += `</g>`;
  // building: ghosts of the two silver shapes slide down from the small globes into the large one
  if (o.build && small) s += ghost(m, 'shapeA', small.ax, small.cy, small.r, W / 2, L.big.cy, L.big.r) + ghost(m, 'shapeB', small.bx, small.cy, small.r, W / 2, L.big.cy, L.big.r);
  s += part('rest');
  if (o.showPlace && m.featured) s += placeLabel(m, L.big, W);
  // 4. the legend: small and faint, a key to the picture
  s += legend(W / 2, L.legend, 14, app ? 'app' : 'image');
  s += `</g>`;

  // 5. the hero number: places still waiting (or, with nothing left, the places explored together)
  const hero = String(exploring ? o.explore.count : m.counts.places);
  const heroSize = story ? 150 : 140;
  const heroText = serif(W / 2, L.hero, hero, heroSize, LOOK.pink);
  if (app && exploring) {
    // the in-app number card: a soft pink outline around the number, caption and pill (tappable on screen)
    const c = L.card;
    s += part('rest') + `<rect class="number-card" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="28" fill="${LOOK.pink}" fill-opacity=".05" stroke="${LOOK.pink}" stroke-opacity=".35" stroke-width="2"/></g>`;
  }
  s += part('hero');
  s += heroText.replace('<text ', '<text filter="url(#heroGlow)" fill-opacity=".7" ');
  s += heroText.replace('<text ', `<text class="hero-num" data-n="${hero}" `);
  s += `</g>`;

  // 6. caption, the in-app number card and its pill, 7. the highlight line, 8. the footer (image only)
  s += part('rest');
  const caption: readonly string[] = !exploring ? [copy.exploredTogether] : app ? copy.captionApp : [copy.captionImage];
  caption.forEach((line, i) => { s += mono(W / 2, L.caption + i * L.captionGap, line, 20, 'fill-opacity=".9"'); });
  if (app && exploring) {
    const c = L.card;
    // the "Where to first? →" pill inside the card
    const pw = 260, ph = 54;
    s += `<rect class="pill" x="${W / 2 - pw / 2}" y="${c.pill - ph / 2}" width="${pw}" height="${ph}" rx="${ph / 2}" fill="none" stroke="${LOOK.pink}" stroke-width="2"/>`;
    s += `<text x="${W / 2}" y="${c.pill + 9}" text-anchor="middle" font-family="Inter, sans-serif" font-size="26" font-weight="600" fill="${LOOK.pink}">${esc(copy.whereFirst)}</text>`;
  }
  const line = app ? o.highlight?.you : o.highlight?.we;
  if (exploring && line) {
    let size = story ? 40 : 36;
    while (size > 22 && serifWidth(line, size) > W - 160) size -= 2;
    s += serif(W / 2, app && exploring ? L.appHighlight : L.highlight, esc(line), size);
  }
  if (!app) {
    // one quiet line: the couple asking their friends, then the link in small pink monospace (no pill)
    const host = o.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const ctaSize = story ? 34 : 30, ctaW = serifWidth(copy.posterCta, ctaSize), linkW = host.length * 18 * 0.62 + host.length * 2;
    const x0 = (W - (ctaW + 24 + linkW)) / 2;
    s += `<text x="${(x0 + ctaW / 2).toFixed(0)}" y="${L.footer}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${ctaSize}" fill="${LOOK.cream}" fill-opacity=".8">${esc(copy.posterCta)}</text>`;
    s += `<text x="${(x0 + ctaW + 24).toFixed(0)}" y="${L.footer - 2}" font-family="Space Mono, monospace" font-size="18" letter-spacing="2" fill="${LOOK.pink}">${esc(host)}</text>`;
  }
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

/** "★ BEEN TOGETHER  ◉ ONE OF US (image) or ONE OF YOU (app)  ○ DREAMS", drawn with the real markers (v10). */
function legend(cx: number, y: number, size: number, voice: 'image' | 'app'): string {
  const items: ['together' | 'one' | 'neither', string][] = [['together', copy.legendTogether], ['one', voice === 'app' ? copy.legendOne : copy.legendOneUs], ['neither', copy.legendNeither]];
  const charW = size * 0.6 + size * 0.28, u = size / 7, markerW = u * 11, gapIn = size * 0.6, sep = size * 2.2;
  const widths = items.map(([, t]) => markerW + gapIn + t.length * charW);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + sep * (items.length - 1)) / 2;
  let out = `<g class="legend" opacity=".5">`;
  items.forEach(([state, t], i) => {
    out += markerSvg(state, { x: x + markerW / 2, y: y - size * 0.35 }, u);
    out += `<text x="${(x + markerW + gapIn).toFixed(1)}" y="${y}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.28).toFixed(1)}" fill="${LOOK.cream}">${esc(t.toUpperCase())}</text>`;
    x += widths[i];
    x += sep;
  });
  return out + `</g>`;
}

/** The in-app number card, as fractions of the on-screen poster (story, cropped to SCREEN_VIEW): the tap target (v10). */
export function cardBox(): { left: number; top: number; width: number; height: number } {
  const c = LAYOUT.story.card, W = FORMATS.story.w;
  return { left: c.x / W, top: (c.y - SCREEN_VIEW.y) / SCREEN_VIEW.h, width: c.w / W, height: c.h / SCREEN_VIEW.h };
}
