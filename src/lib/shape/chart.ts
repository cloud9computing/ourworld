// Draws one circular chart as an SVG fragment. Silver for one person's world, pink for "our world"
// (PRD v2 rule 6). Used by the quiz map, the sealed screen, the reveal and the poster.
import type { XY } from './geo';
import { lensProjection } from './fit';
import { greatCircle, type Shape } from './polygon';
import type { View, WorldModel } from './world';

export const LOOK = {
  bg: '#05050A',
  frameFill: '#0B0A12',
  cream: '#F4F0E8',
  silver: '#CFCFD8',
  pink: '#FF2E7E',
};

export type ChartMode = 'a' | 'b' | 'ours';

export type ChartOptions = {
  cx: number; cy: number; r: number;
  land: ArrayLike<number>;
  mode: ChartMode;
  /** Defaults to the model's own view; the poster passes the combined view to all three charts. */
  view?: View;
  /** 0..1 of the outline drawn. */
  progress?: number;
  /**
   * Draw the outline in with a CSS animation (the final beat). The SVG is built once and the browser animates
   * the stroke: rebuilding the chart every frame was heavy enough to make phones reload the page.
   */
  drawIn?: boolean;
  dreams?: boolean;
  ticks?: boolean;
  /** Id of a place to pulse (the newest answer). */
  pulse?: number;
  /** Unique prefix for ids inside the SVG. */
  id: string;
  /** false: markers only, no shape (v13: the shared image's globe, like the in-app globe). */
  outline?: boolean;
  /** A place id whose marker is drawn larger and glowing (v13: the next stop). */
  focus?: number;
};

/** Above this many places to explore, rings get thinner lines and a fainter pulse so the chart stays readable (v4 2.4). */
export const MANY_TO_EXPLORE = 20;

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

export function chartSvg(m: WorldModel, o: ChartOptions): string {
  const { cx, cy, r, mode } = o;
  const view = o.view ?? m.view;
  const k = r / view.reach;
  const px = (p: XY): XY => ({ x: cx + (p.x - view.ox) * k, y: cy + (p.y - view.oy) * k });
  const at = (p: { lat: number; lon: number }) => px(m.project(p));
  const w = r / 160; // line unit
  const together = mode === 'ours';
  const col = together ? LOOK.pink : LOOK.silver;
  const shape: Shape = mode === 'a' ? m.shapeA : mode === 'b' ? m.shapeB : m.ours;
  const dots = mode === 'ours' ? m.dots : m.dots.filter(d => d.who === mode || d.who === 'both');
  const id = o.id;

  const d = o.outline === false ? '' : pathD(shape, px, o.progress ?? 1);
  let s = `<defs><clipPath id="${id}c"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}"/></clipPath>`;
  if (together) s += `<filter id="${id}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f1(w * 3.5)}"/></filter>`;
  if (d && shape.kind === 'loop') s += `<clipPath id="${id}p"><path d="${d}"/></clipPath>`;
  s += `</defs>`;
  s += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${LOOK.frameFill}" stroke="${LOOK.cream}" stroke-opacity=".22" stroke-width="${f1(Math.max(1, w * 0.7))}"/>`;
  if (o.ticks) {
    for (let a = 0; a < 360; a += 5) {
      const t = (a * Math.PI) / 180, len = a % 30 === 0 ? r * 0.04 : r * 0.018, r0 = r * 1.04;
      s += `<line x1="${f1(cx + r0 * Math.sin(t))}" y1="${f1(cy - r0 * Math.cos(t))}" x2="${f1(cx + (r0 + len) * Math.sin(t))}" y2="${f1(cy - (r0 + len) * Math.cos(t))}" stroke="${LOOK.cream}" stroke-opacity=".2"/>`;
    }
  }
  s += `<g clip-path="url(#${id}c)">`;
  // faded land dots, drawn as a few paths of zero-length strokes (fast to draw and to export)
  const bands = landBands(o.land, at, cx, cy, r);
  // land samples are ~0.77 degrees apart; keep each dot about half that so they stay dots at any zoom
  const spacingPx = (0.77 * Math.PI / 180) / m.lens.rhoMax * 0.9 * k * (1 + m.lens.k);
  const dotW = f1(Math.max(1, Math.min(r / 110, spacingPx * 0.62)));
  bands.forEach((path, i) => {
    if (path) s += `<path d="${path}" stroke="${LOOK.cream}" stroke-opacity="${(0.07 + i * 0.05).toFixed(3)}" stroke-width="${dotW}" stroke-linecap="round" fill="none"/>`;
  });
  if (together && d && shape.kind === 'loop' && (o.progress ?? 1) >= 1) {
    s += `<g clip-path="url(#${id}p)"${o.drawIn ? ' class="fill-in"' : ''}>`;
    bands.forEach((path, i) => { if (path) s += `<path d="${path}" stroke="${LOOK.pink}" stroke-opacity="${(0.06 + i * 0.045).toFixed(3)}" stroke-width="${dotW}" stroke-linecap="round" fill="none"/>`; });
    s += `</g>`;
  }

  // the shape
  if (d) {
    const full = (o.progress ?? 1) >= 1;
    const draw = o.drawIn ? ` class="draw-in" pathLength="1" stroke-dasharray="1"` : '';
    if (together) s += `<path${draw} d="${d}" fill="none" stroke="${LOOK.pink}" stroke-width="${f1(w * 5)}" stroke-opacity=".55" filter="url(#${id}g)"/>`;
    if (o.drawIn && shape.kind === 'loop') {
      // the fill fades in once the outline has drawn itself
      s += `<path class="fill-in" d="${d}" fill="${col}" fill-opacity="${together ? '.09' : '.05'}" stroke="none"/>`;
      s += `<path${draw} d="${d}" fill="none" stroke="${col}" stroke-width="${f1(w * (together ? 1.6 : 1.15))}" stroke-linejoin="round" stroke-linecap="round"/>`;
    } else {
      s += `<path d="${d}" fill="${col}" fill-opacity="${full && shape.kind === 'loop' ? (together ? '.09' : '.05') : '0'}" stroke="${col}" stroke-width="${f1(w * (together ? 1.6 : 1.15))}" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
  }

  // dreams: a dotted line out from the nearest place and a dashed ring
  if (o.dreams !== false) {
    for (const dr of m.dreams) {
      if (mode !== 'ours' && dr.who !== mode && dr.who !== 'both') continue;
      const q = at(dr);
      const c = together ? LOOK.pink : LOOK.silver, op = dr.who === 'both' && together ? 1 : 0.75;
      if (dr.from) {
        const line = greatCircle(dr.from, dr, 24).map(at);
        s += `<path d="M${line.map(p => `${f1(p.x)} ${f1(p.y)}`).join(' L')}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${f1(w * 0.8)}" stroke-dasharray="${f1(w * 0.2)} ${f1(w * 2.2)}" stroke-linecap="round"/>`;
      }
      s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 4)}" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${f1(w * 0.7)}" stroke-dasharray="${f1(w * 1.2)} ${f1(w * 1.2)}"/>`;
      if (dr.who === 'both' && together) s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 7)}" fill="${LOOK.pink}" fill-opacity=".18"/>`;
    }
  }

  // places: with states (the poster, v7) every place is ★ been together, ◉ one of you or ○ a dream,
  // the same on every globe; without states (the quiz map) a white dot with a halo
  const ringCount = m.dots.filter(d => d.state === 'one' || d.state === 'neither').length;
  const many = ringCount > MANY_TO_EXPLORE;
  const u = Math.max(w, 1); // never below 6 px across on the 1080 px poster
  for (const dot of dots) {
    // v8: markers sit at their nudged spot, the same relative spot on every globe
    let q = dot.at ? px(dot.at) : at(dot);
    if (dot.state) {
      // a place beyond the frame (far south) sits on the frame edge, in its direction
      const dx = q.x - cx, dy = q.y - cy, dist = Math.hypot(dx, dy), max = r - u * 5;
      if (dist > max) q = { x: cx + (dx / dist) * max, y: cy + (dy / dist) * max };
      const focused = o.focus !== undefined && dot.members.some(mm => mm.id === o.focus);
      // the next stop: a larger marker in a soft pink glow
      if (focused) s += `<circle class="focus-glow" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(u * 11)}" fill="${LOOK.pink}" fill-opacity=".45" filter="url(#${id}g)"/>`;
      const mk = markerSvg(dot.state, q, focused ? u * 1.7 : u, { pulse: together, many, glowFilter: together ? `${id}g` : undefined });
      // v9 build: each marker appears as the outline drawing past it reaches it (--d: 0..1 along the line)
      s += o.drawIn && together ? `<g class="mk-in" style="--d:${alongOutline(shape, dot.at ?? m.project(dot)).toFixed(2)}">${mk}</g>` : mk;
    } else if (together && dot.who === 'both') {
      s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 6)}" fill="${LOOK.pink}" fill-opacity=".35" filter="url(#${id}g)"/>`;
      s += star(q, w * 4.2);
    } else {
      s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 3.2)}" fill="${col}" fill-opacity="${together ? '.28' : '.18'}"/>`;
      s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 1.5)}" fill="#fff"/>`;
    }
    if (o.pulse !== undefined && dot.members.some(mm => mm.id === o.pulse)) {
      s += `<circle class="pulse" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(w * 3)}" fill="none" stroke="#fff" stroke-width="${f1(w * 0.6)}"/>`;
    }
  }
  s += `</g>`;
  return s;
}

/**
 * The three place markers (speclet v7): ★ been together (white star, pink glow), ◉ one of you (pink ring with a
 * solid white dot), ○ a dream (empty pink ring). Rings knock out the shape's line behind them. `u` is the size unit. Rings on the large globe pulse on screen.
 */
export function markerSvg(state: 'together' | 'one' | 'neither', q: XY, u: number,
  o: { pulse?: boolean; many?: boolean; glowFilter?: string } = {}): string {
  if (state === 'together') {
    const glow = o.glowFilter ? ` filter="url(#${o.glowFilter})"` : '';
    return `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(u * 5.5)}" fill="${LOOK.pink}" fill-opacity=".35"${glow}/>` + star(q, u * 4.2, 'state-star');
  }
  const cls = o.pulse ? `explore-ring${o.many ? ' many' : ''}` : 'state-ring';
  const sw = u * (o.many ? 0.75 : 1.05), rr = u * 3.6;
  // a knockout: a disc in the globe's background colour hides the shape's line inside the ring, so an empty
  // ring reads as empty and a ring with a dot reads clearly, even where the line runs through the marker
  let s = `<circle class="knockout" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(rr + sw * 0.9)}" fill="${LOOK.frameFill}"/>`;
  s += `<circle class="${cls}" data-state="${state}" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(rr)}" fill="none" stroke="${LOOK.pink}" stroke-width="${f1(sw)}"/>`;
  // one of you: a solid white dot, like the dot of a place someone has been
  if (state === 'one') s += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(u * 1.55)}" fill="#fff"/>`;
  return s;
}

/** How far along the outline (0 at its start, 1 at its end) the point nearest to `p` is. */
function alongOutline(shape: Shape, p: XY): number {
  if (shape.kind !== 'loop' && shape.kind !== 'line') return 0;
  let best = 0, bd = Infinity;
  shape.path.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = i; } });
  return best / Math.max(1, shape.path.length - 1);
}

function star(c: XY, size: number, cls = ''): string {
  const a = size, b = size * 0.22;
  const pts = [[0, -a], [b, -b], [a, 0], [b, b], [0, a], [-b, b], [-a, 0], [-b, -b]].map(([x, y]) => `${f1(c.x + x)},${f1(c.y + y)}`).join(' ');
  return `<polygon${cls ? ` class="${cls}"` : ''} points="${pts}" fill="#fff"/>`;
}

function pathD(shape: Shape, px: (p: XY) => XY, progress: number): string {
  if (shape.kind !== 'loop' && shape.kind !== 'line') return '';
  const pts = shape.path.map(px);
  const n = Math.max(2, Math.round(pts.length * Math.min(1, progress)));
  const d = 'M' + pts.slice(0, n).map(p => `${f1(p.x)} ${f1(p.y)}`).join(' L');
  return shape.kind === 'loop' && progress >= 1 ? d + ' Z' : d;
}

/** Land dots grouped into 6 opacity bands that fade toward the frame edge. */
function landBands(land: ArrayLike<number>, at: (p: { lat: number; lon: number }) => XY, cx: number, cy: number, r: number): string[] {
  const bands = ['', '', '', '', '', ''];
  for (let i = 0; i < land.length; i += 2) {
    const q = at({ lon: land[i], lat: land[i + 1] });
    const dist = Math.hypot(q.x - cx, q.y - cy) / r;
    if (dist > 0.99) continue;
    const band = Math.min(5, Math.floor((1 - Math.pow(dist, 1.6)) * 6));
    if (band < 0) continue;
    bands[band] += `M${f1(q.x)} ${f1(q.y)}h0`;
  }
  return bands;
}

/** A small square crop of the dot map around one place, for the reveal cards. */
export function cropSvg(place: { lat: number; lon: number }, land: ArrayLike<number>, w = 160, h = 100): string {
  const halfLat = 9, halfLon = halfLat * (w / h) / Math.max(0.35, Math.cos((place.lat * Math.PI) / 180));
  const sx = w / (2 * halfLon), sy = h / (2 * halfLat);
  let path = '';
  for (let i = 0; i < land.length; i += 2) {
    let dl = land[i] - place.lon;
    if (dl > 180) dl -= 360; else if (dl < -180) dl += 360;
    const dp = land[i + 1] - place.lat;
    if (Math.abs(dl) > halfLon || Math.abs(dp) > halfLat) continue;
    path += `M${f1(w / 2 + dl * sx)} ${f1(h / 2 - dp * sy)}h0`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">` +
    `<path d="${path}" stroke="${LOOK.cream}" stroke-opacity=".28" stroke-width="2.6" stroke-linecap="round" fill="none"/>` +
    `<circle cx="${w / 2}" cy="${h / 2}" r="9" fill="${LOOK.pink}" fill-opacity=".3"/>` +
    `<circle cx="${w / 2}" cy="${h / 2}" r="6" fill="none" stroke="#fff" stroke-width="1.5"/>` +
    `<circle cx="${w / 2}" cy="${h / 2}" r="2.6" fill="${LOOK.pink}"/></svg>`;
}

/** Land samples per square degree (the land map is ~70,000 evenly spaced points over the whole sphere). */
const LAND_PER_DEG2 = 70000 / 41253;

/**
 * The map inside a reveal card (v11 section 6): the poster's projection (azimuthal equidistant) centred on the
 * place, zoomed out from about 1,000 km until at least a quarter of the crop is land, so it never shows mostly
 * empty ocean. The place's state marker sits at the centre.
 */
export function cardCropSvg(place: { lat: number; lon: number }, land: ArrayLike<number>,
  state: 'together' | 'one' | 'neither' = 'one', w = 300, h = 200): string {
  const D = Math.PI / 180;
  const pts: number[] = [];
  let rho = 9;
  for (;;) {
    const project = lensProjection({ centre: place, rhoMax: rho * D, k: 0 });
    const s = (w / 2) / 0.9; // frame units to px: rho reaches the left and right edges
    pts.length = 0;
    for (let i = 0; i < land.length; i += 2) {
      const lat = land[i + 1], lon = land[i];
      if (Math.abs(lat - place.lat) > rho * 2.5) continue; // quick reject, well outside the crop
      const q = project({ lat, lon });
      const x = w / 2 + q.x * s, y = h / 2 + q.y * s;
      if (x >= 0 && x <= w && y >= 0 && y <= h) pts.push(x, y);
    }
    const halfW = rho / 0.9, halfH = halfW * (h / w);
    const share = pts.length / 2 / (4 * halfW * halfH * LAND_PER_DEG2);
    if (share >= 0.25 || rho >= 40) break;
    rho *= 1.35;
  }
  const spacing = (0.77 / (rho / 0.9)) * (w / 2);
  const r = Math.max(0.9, Math.min(2.2, spacing * 0.3));
  let path = '';
  for (let i = 0; i < pts.length; i += 2) path += `M${f1(pts[i])} ${f1(pts[i + 1])}h0`;
  const c = { x: w / 2, y: h / 2 };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">` +
    `<path d="${path}" stroke="${LOOK.cream}" stroke-opacity=".38" stroke-width="${f1(r * 2)}" stroke-linecap="round" fill="none"/>` +
    `<circle cx="${c.x}" cy="${c.y}" r="16" fill="${LOOK.pink}" fill-opacity=".28"/>` +
    markerSvg(state, c, 2.6) + `</svg>`;
}
