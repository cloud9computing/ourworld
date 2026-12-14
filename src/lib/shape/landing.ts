// Speclet v17 section 1 (and section 4, the video's first frame): where the globe lands on our next stop. The heart
// must be fully in view (at least 25% of the radius in from the edge), in the upper two-thirds where possible, and as
// many of our other places as can be in view with it. A next stop far from the rest (Auckland, with our places in
// India) gets a centre between the two, and the globe tips south so a southern place doesn't sit on the lower edge.
import { fitView } from './globeView';

const D = Math.PI / 180;
export type LatLon = { lat: number; lon: number };
/** A view: the point facing us (radians) and the zoom. */
export type View = { lat: number; lon: number; zoom: number };

const unit = (p: LatLon): [number, number, number] =>
  [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)];

/** Where a place sits for a view, in units of the globe's radius: x right, y down (0,0 the middle), d > 0 facing us. */
export function screenOf(v: View, p: LatLon): { x: number; y: number; d: number } {
  const [x, y, z] = unit(p), sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon), co = Math.cos(v.lon);
  const x1 = x * co + y * so, y1 = -x * so + y * co;
  return { x: y1 * v.zoom, y: -(z * cl - x1 * sl) * v.zoom, d: x1 * cl + z * sl };
}

/** The heart is fully in view: facing us, at least 25% of the radius in from the edge. */
export const heartInView = (s: { x: number; y: number; d: number }) => s.d > 0.25 && Math.hypot(s.x, s.y) <= 0.75;
/** In the upper two-thirds of the globe (y down, from -1 to 1). */
export const upperTwoThirds = (s: { y: number }) => s.y <= 1 / 3;

/**
 * The landing frame: centred somewhere between the heart and the middle of our other places, tipped south when that
 * lifts the heart, zoomed no further than every place needs. Picks the view that keeps the heart in view (and high)
 * and shows the most of our other places.
 */
export function landingView(heart: LatLon, others: LatLon[]): View {
  const all = fitView(undefined, [heart, ...others]);
  const cluster = others.length ? fitView(undefined, others) : { lat: heart.lat * D, lon: heart.lon * D, zoom: 1 };
  const h = unit(heart), c = unit({ lat: cluster.lat / D, lon: cluster.lon / D });
  const dot = Math.max(-1, Math.min(1, h[0] * c[0] + h[1] * c[1] + h[2] * c[2])), theta = Math.acos(dot);
  const zooms = [...new Set([all.zoom, Math.min(all.zoom, 1.6), Math.min(all.zoom, 1.25), 1])];
  let best: { v: View; score: number } | undefined;
  for (let f = 0; f <= 1.0001; f += 0.1) {
    // a point a fraction f of the way from the heart to the middle of our places
    let m: [number, number, number];
    if (theta < 1e-6) m = h;
    else {
      const a = Math.sin((1 - f) * theta) / Math.sin(theta), b = Math.sin(f * theta) / Math.sin(theta);
      m = [h[0] * a + c[0] * b, h[1] * a + c[1] * b, h[2] * a + c[2] * b];
    }
    const lat0 = Math.asin(Math.max(-1, Math.min(1, m[2]))), lon = Math.atan2(m[1], m[0]);
    for (let tip = 0; tip <= 40; tip += 5) {
      const lat = Math.max(-70 * D, lat0 - tip * D);
      for (const zoom of zooms) {
        const v = { lat, lon, zoom }, s = screenOf(v, heart);
        if (!heartInView(s)) continue;
        const shown = others.filter(o => { const q = screenOf(v, o); return q.d > 0.05 && Math.hypot(q.x, q.y) <= 0.95; }).length;
        // the heart in the upper two-thirds first (one more place in view never pushes it to the bottom), then the
        // most places in view, the heart a little higher still, a little closer in, and the least tipping
        const score = (upperTwoThirds(s) ? 5000 : 0) + shown * 150 - Math.max(0, s.y - 0.1) * 300 + zoom * 10 - tip * 0.1;
        if (!best || score > best.score) best = { v, score };
      }
    }
  }
  return best?.v ?? { lat: Math.max(-70 * D, heart.lat * D - 12 * D), lon: heart.lon * D, zoom: 1 };
}
