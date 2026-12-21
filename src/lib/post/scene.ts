// Speclet v14, v17: the shared post's layout and its globe, as pure geometry. The image is the scene at t = 0; the
// video is 8 seconds of it at 30 fps, one full turn that starts and ends on the landing frame (the heart well in
// view, with our other places beside it), turning more slowly while the heart is near the front.
import { fitView } from '../shape/globeView';
import { landingView } from '../shape/landing';
import { vec } from '../shape/geo';
import { FILL, lensAt, placeLabels, worldFit, type FitMode, type PlacedLabel } from '../shape/worldFit';

const D = Math.PI / 180;

export type PostFormat = 'story' | 'feed';
export const POST_SIZE: Record<PostFormat, { w: number; h: number }> = { story: { w: 1080, h: 1920 }, feed: { w: 1080, h: 1350 } };
export const LOOP_S = 8, FPS = 30, PULSE_S = 2;

/**
 * Where everything sits (v17 section 4). Story: the content fills Instagram's safe area, y = 250 to 1670, the title
 * starting at its top and the link ending at its bottom; the globe is about 76% of the width (820 px). Post:
 * margins of 60 px. Text sizes in px at 1080 wide.
 */
export const POST_LAYOUT = {
  story: { top: 250, bottom: 1670, headlineSize: 100, bylineSize: 47, globe: { cx: 540, cy: 872, r: 410 }, statsSize: 35, statsGap: 22,
    lineSize: 66, subSize: 47, highlightGap: 30, linkSize: 30 },
  feed: { top: 60, bottom: 1290, headlineSize: 80, bylineSize: 40, globe: { cx: 540, cy: 508, r: 290 }, statsSize: 30, statsGap: 20,
    lineSize: 52, subSize: 38, highlightGap: 22, linkSize: 26 },
} as const;

export type PostMarker = { id: number; lat: number; lon: number; state: 'together' | 'one' | 'neither';
  /** v18: names for a zoomed view's labels, with the label order's hints (merged, named by both). */
  name?: string; count?: number; both?: boolean };
/**
 * A frame. v18: a zoomed world (Region or Close) carries its mode, lens and how far it drifts either side (radians);
 * its globe fills the post's circle the way the app's fills its frame.
 */
export type View = { lat: number; lon: number; zoom: number; mode?: FitMode; k?: number; amp?: number };
/** The app's places fill 85% of a frame whose globe is 0.42 of it; the post's frame is the circle itself. */
const POST_FIT = 0.84;
/** v18 A5: the video's drift, at most this far either side (radians), and never more than half the world's spread, so the places stay in the circle. */
export const DRIFT = 15 * D;

/**
 * The frame the loop starts and ends on. With a next stop: the landing frame (as in the app), the heart well in view
 * and high, as much of our world beside it as fits. Without: facing the middle of our places, zoomed so they all fit.
 */
export function postView(markers: PostMarker[], focus?: { lat: number; lon: number; id?: number }): View {
  const fit = markers.length > 1 ? worldFit(markers, focus && 'id' in focus ? focus.id : undefined) : undefined;
  if (fit && fit.mode !== 'world') {
    return { ...fit.view, zoom: fit.view.zoom * POST_FIT, mode: fit.mode, k: fit.k, amp: Math.min(DRIFT, (0.5 * fit.spreadKm) / 6371) };
  }
  if (!focus) return fitView(undefined, markers);
  return landingView(focus, markers.filter(m => m.lat !== focus.lat || m.lon !== focus.lon));
}

/**
 * How the globe moves at time t: the World view turns once (v17); a zoomed view drifts about 15° west, then east,
 * then back, tilting slightly, so it never leaves the region (v18 A5). Both start and end on the landing frame.
 */
export function motionAt(t: number, v: View): { spin: number; tilt: number } {
  if (!v.mode || v.mode === 'world') return { spin: -turnAt(t, v.zoom), tilt: 0 };
  const u = (((t % LOOP_S) + LOOP_S) % LOOP_S) / LOOP_S, amp = v.amp ?? DRIFT;
  return { spin: -amp * Math.sin(2 * Math.PI * u), tilt: Math.min(3 * D, amp * 0.3) * 0.5 * (1 - Math.cos(2 * Math.PI * u)) };
}

/**
 * How far the globe has turned at time t: one full turn in 8 seconds, slower near the start and end of the loop
 * (where the heart faces us), faster on the far side. Starts and ends on the same frame.
 */
export const easeTurn = (zoom = 1) => Math.min(0.92, 0.2 + 0.2 * zoom);
// v17 section 4: the heart shows for about 3 of the 8 seconds. Closer in, a full turn sweeps the heart past faster,
// so the turn eases harder around the landing frame (always still moving: the ease stays under 1).
export function turnAt(t: number, zoom = 1): number {
  const u = (((t % LOOP_S) + LOOP_S) % LOOP_S) / LOOP_S;
  return 2 * Math.PI * u - easeTurn(zoom) * Math.sin(2 * Math.PI * u);
}

export type SceneItem = { id: number; x: number; y: number; depth: number; state: PostMarker['state']; focus: boolean; glow: number };
export type Scene = {
  /** The globe's turn so far, radians. */
  spin: number;
  items: SceneItem[];
  /** The heart's glow, 0..1, pulsing about once every 2 seconds. */
  pulse: number;
  /** The name in a pill beside the heart, on the side towards the globe's middle. */
  label?: { text: string; box: { x0: number; y0: number; w: number; h: number } };
  /** How much of the heart is showing (0 behind the globe, 1 in full view): the fixed "♥ place" note fades the other way. */
  heartShown: number;
  /** v18 A3: a zoomed view's place names, on screen the whole loop. */
  names: PlacedLabel[];
};

/** Orthographic projection for a view turned by `spin` around the Earth's axis (v18: with the view's lens). */
export function projector(v: View, spin: number, g: { cx: number; cy: number; r: number }) {
  const sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon + spin), co = Math.cos(v.lon + spin), R = g.r * v.zoom;
  const lens = v.k ? lensAt(v.k, FILL * g.r) : undefined;
  return (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * co + y * so, y1 = -x * so + y * co;
    const dx = y1 * R, dy = -(z * cl - x1 * sl) * R;
    if (!lens) return [g.cx + dx, g.cy + dy, x1 * cl + z * sl];
    const [lx, ly] = lens(dx, dy);
    return [g.cx + lx, g.cy + ly, x1 * cl + z * sl];
  };
}

/** v18: the post's names are the app's 10 px, scaled with the globe (the app's frame half is 179 px at 390 wide). */
export const nameSize = (g: { r: number }) => Math.round((10 * g.r) / 179);

export const LABEL_SIZE = 28;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Everything on the globe at time t (seconds into the loop). */
export function postScene(o: { markers: PostMarker[]; view: View; globe: { cx: number; cy: number; r: number }; focusId?: number; label?: string }, t: number): Scene {
  // the globe turns westward, as in the app, so places come in from the east (a zoomed view drifts instead)
  const { spin, tilt } = motionAt(t, o.view);
  const { cx, cy, r } = o.globe, k = r / 410;
  const p = projector({ ...o.view, lat: o.view.lat + tilt }, spin, o.globe);
  const items: SceneItem[] = [];
  let heartShown = 0;
  for (const m of o.markers) {
    const [x, y, d] = p(...(vec(m) as [number, number, number]));
    const edge = Math.hypot(x - cx, y - cy) / r;
    // (a zoomed view's places reach 85% of the circle, so the heart only fades right at its edge)
    const [e0, e1] = o.view.mode && o.view.mode !== 'world' ? [0.92, 0.99] : [0.82, 0.95];
    if (m.id === o.focusId) heartShown = d <= 0 ? 0 : smooth(0.05, 0.3, d) * (1 - smooth(e0, e1, edge));
    // on the near side and inside the globe's disc (a zoomed globe is clipped to it)
    if (d <= 0 || Math.hypot(x - cx, y - cy) > r - 12 * k) continue;
    items.push({ id: m.id, x, y, depth: d, state: m.state, focus: m.id === o.focusId, glow: 1 });
  }
  // dense clusters: where five or more stars sit within about 44 px, their glow halves, so they read as stars
  const stars = items.filter(i => i.state === 'together');
  for (const s of stars) if (stars.filter(o2 => Math.hypot(o2.x - s.x, o2.y - s.y) <= 44 * k).length >= 5) s.glow = 0.5;
  const pulse = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / PULSE_S);
  const label = o.label && heartShown > 0.5 ? placeLabel(items, o.focusId, o.label, o.globe) : undefined;
  // v18 A3: up to 8 names in a zoomed view, clear of every marker, of each other and of the heart's pill
  let names: PlacedLabel[] = [];
  if (o.view.mode && o.view.mode !== 'world') {
    const px = nameSize(o.globe), byId = new Map(o.markers.map(m => [m.id, m]));
    const named = items.filter(i => !i.focus && byId.get(i.id)?.name);
    names = placeLabels(named.map(i => {
      const m = byId.get(i.id)!;
      return { id: i.id, x: i.x, y: i.y, r: 16 * k, text: m.name!, merged: (m.count ?? 1) > 1, both: m.both, dist: Math.hypot(i.x - cx, i.y - cy) };
    }), {
      w: cx + r, h: cy + r, px, measure: text => text.length * px * 0.56,
      avoid: label ? [{ x: label.box.x0, y: label.box.y0, w: label.box.w, h: label.box.h }] : [],
      circles: items.filter(i => i.focus).map(i => ({ x: i.x, y: i.y, r: 46 * k })),
      inside: b => [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].every(([x, y]) => Math.hypot(x - cx, y - cy) < r - 10 * k),
    });
  }
  return { spin, items, pulse, heartShown, label, names };
}

/** The pill's size for a name (the same estimate the tests use). */
export const labelBox = (text: string, k = 1) => ({ w: (text.length * LABEL_SIZE * 0.58 + 40) * Math.max(k, 0.7), h: (LABEL_SIZE + 22) * Math.max(k, 0.7) });

/** The one label, a pill beside the heart on the side towards the middle: clear of other markers, inside the globe. */
function placeLabel(items: SceneItem[], focusId: number | undefined, text: string, g: { cx: number; cy: number; r: number }): Scene['label'] {
  const f = items.find(i => i.id === focusId);
  if (!f) return undefined;
  const k = g.r / 410, { w, h } = labelBox(text), clear = 16 * k, gap = 36 * k;
  const right = { x0: f.x + gap, y0: f.y - h / 2 }, left = { x0: f.x - gap - w, y0: f.y - h / 2 };
  const inward = f.x > g.cx ? [left, right] : [right, left];
  const vert = f.y > g.cy ? [{ x0: f.x - w / 2, y0: f.y - gap - h }, { x0: f.x - w / 2, y0: f.y + gap }] : [{ x0: f.x - w / 2, y0: f.y + gap }, { x0: f.x - w / 2, y0: f.y - gap - h }];
  const spots = [...inward, ...vert, { ...inward[0], y0: inward[0].y0 - h / 2 - 10 * k }, { ...inward[0], y0: inward[0].y0 + h / 2 + 10 * k },
    { ...inward[0], x0: inward[0].x0 + (inward[0] === right ? gap : -gap) }];
  const inside = (b: { x0: number; y0: number }) => [[b.x0, b.y0], [b.x0 + w, b.y0], [b.x0, b.y0 + h], [b.x0 + w, b.y0 + h]].every(([px, py]) => Math.hypot(px - g.cx, py - g.cy) < g.r - 8);
  const hits = (b: { x0: number; y0: number }) => items.some(i => i !== f && i.x + clear > b.x0 && i.x - clear < b.x0 + w && i.y + clear > b.y0 && i.y - clear < b.y0 + h);
  const b = spots.find(sp => inside(sp) && !hits(sp)) ?? spots.find(inside);
  return b ? { text, box: { ...b, w, h } } : undefined;
}
