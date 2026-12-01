// Speclet v14: the shared post's layout and its globe, as pure geometry. The image is the scene at t = 0; the video
// is 8 seconds of it at 30 fps, one slow full turn that ends exactly where it began.
import { fitView } from '../shape/globeView';
import { angle, slerp, toLatLon, vec } from '../shape/geo';

export type PostFormat = 'story' | 'feed';
export const POST_SIZE: Record<PostFormat, { w: number; h: number }> = { story: { w: 1080, h: 1920 }, feed: { w: 1080, h: 1350 } };
export const LOOP_S = 8, FPS = 30, PULSE_S = 2;

/** Where everything sits. Story: inside y = 250 to 1670 (Instagram covers the rest). Post: margins of at least 60 px. */
export const POST_LAYOUT = {
  story: { headline: 360, headlineSize: 96, byline: 432, bylineSize: 44, globe: { cx: 540, cy: 842, r: 380 }, stats: 1294, statsGap: 44, cta: 1562, link: 1608 },
  feed: { headline: 132, headlineSize: 80, byline: 192, bylineSize: 40, globe: { cx: 540, cy: 508, r: 280 }, stats: 866, statsGap: 42, cta: 1222, link: 1268 },
} as const;

export type PostMarker = { id: number; lat: number; lon: number; state: 'together' | 'one' | 'neither' };
export type View = { lat: number; lon: number; zoom: number };

const D = Math.PI / 180;

/**
 * The frame the loop starts and ends on: facing the middle of our places, zoomed so they all fit with a margin.
 * The highlight place must face us at the start, so if it's far round the back the view turns most of the way to it.
 */
export function postView(markers: PostMarker[], focus?: { lat: number; lon: number }): View {
  const v = fitView(undefined, markers);
  if (!focus) return v;
  const c = toLatLon(vec({ lat: v.lat / D, lon: v.lon / D }));
  if (angle(vec(c), vec(focus)) <= 55 * D) return v;
  const towards = toLatLon(slerp(vec(c), vec(focus), 0.6));
  // re-fit around the new centre, keeping the zoom that still fits
  const far = Math.max(...markers.map(m => angle(vec(towards), vec(m))));
  const zoom = far >= Math.PI / 2 ? 1 : Math.max(1, Math.min(3.5, 0.88 / Math.sin(far)));
  return { lat: towards.lat * D, lon: towards.lon * D, zoom };
}

export type SceneItem = { id: number; x: number; y: number; depth: number; state: PostMarker['state']; focus: boolean; glow: number };
export type Scene = {
  /** The globe's turn so far, radians. */
  spin: number;
  items: SceneItem[];
  /** The focus marker's glow, 0..1, pulsing about once every 2 seconds. */
  pulse: number;
  label?: { x: number; y: number; text: string; anchor: 'start' | 'end'; lead: [number, number, number, number] };
};

/** Orthographic projection for a view turned by `spin` around the Earth's axis. */
export function projector(v: View, spin: number, g: { cx: number; cy: number; r: number }) {
  const sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon + spin), co = Math.cos(v.lon + spin), R = g.r * v.zoom;
  return (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * co + y * so, y1 = -x * so + y * co;
    return [g.cx + y1 * R, g.cy - (z * cl - x1 * sl) * R, x1 * cl + z * sl];
  };
}

export const LABEL_SIZE = 24;

/** Everything on the globe at time t (seconds into the loop). */
export function postScene(o: { markers: PostMarker[]; view: View; globe: { cx: number; cy: number; r: number }; focusId?: number; label?: string }, t: number): Scene {
  const tt = ((t % LOOP_S) + LOOP_S) % LOOP_S;
  const spin = (2 * Math.PI * tt) / LOOP_S;
  const { cx, cy, r } = o.globe, k = r / 380;
  const p = projector(o.view, spin, o.globe);
  const items: SceneItem[] = [];
  for (const m of o.markers) {
    const [x, y, d] = p(...(vec(m) as [number, number, number]));
    // on the near side and inside the globe's disc (a zoomed globe is clipped to it)
    if (d <= 0 || Math.hypot(x - cx, y - cy) > r - 10 * k) continue;
    items.push({ id: m.id, x, y, depth: d, state: m.state, focus: m.id === o.focusId, glow: 1 });
  }
  // dense clusters: where five or more stars sit within about 40 px, their glow halves, so they read as stars
  const stars = items.filter(i => i.state === 'together');
  for (const s of stars) if (stars.filter(o2 => Math.hypot(o2.x - s.x, o2.y - s.y) <= 40 * k).length >= 5) s.glow = 0.5;
  const pulse = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / PULSE_S);
  return { spin, items, pulse, label: o.label ? placeLabel(items, o.focusId, o.label, o.globe) : undefined };
}

/** The one label, beside the focus marker: clear of every other marker, inside the globe; out of view, no label. */
function placeLabel(items: SceneItem[], focusId: number | undefined, text: string, g: { cx: number; cy: number; r: number }): Scene['label'] {
  const f = items.find(i => i.id === focusId);
  if (!f || f.depth < 0.25) return undefined;
  const k = g.r / 380, size = LABEL_SIZE, tw = text.length * size * 0.62 + text.length * size * 0.1, th = size;
  const clear = 14 * k;
  for (const lead of [22, 34, 48, 60]) {
    for (const dir of [1, -1]) for (const dy of [0, -1, 1]) {
      const n = Math.hypot(1, dy), ux = dir / n, uy = dy / n;
      const sx = f.x + ux * clear, sy = f.y + uy * clear, ex = sx + ux * lead * k, ey = sy + uy * lead * k;
      const x0 = dir > 0 ? ex + 6 : ex - 6 - tw, base = ey + th * 0.35;
      const box = { x0: x0 - 4, x1: x0 + tw + 4, y0: base - th, y1: base + 6 };
      const inside = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].every(([px, py]) => Math.hypot(px - g.cx, py - g.cy) < g.r - 8);
      const hits = items.some(i => i !== f && i.x + clear > box.x0 && i.x - clear < box.x1 && i.y + clear > box.y0 && i.y - clear < box.y1);
      if (inside && !hits) return { x: dir > 0 ? x0 : x0 + tw, y: base, text, anchor: dir > 0 ? 'start' : 'end', lead: [sx, sy, ex, ey] };
    }
  }
  return undefined;
}
