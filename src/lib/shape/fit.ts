// Speclet v8: the fitted view. Every globe is an azimuthal equidistant map centred on the couple's world,
// zoomed to fit with a lens when places crowd the middle; overlapping markers are nudged apart, and each
// world's shape is the outer outline (convex hull) of its places, with great-circle edges.
//
// Positions here are in frame units: (0, 0) is the middle of the globe and 1 is its frame radius, so the same
// numbers serve the small globes and the large one ("scale relative to their size").
import { angle, slerp, toLatLon, vec, type LatLon, type Projection, type XY } from './geo';

const D = Math.PI / 180;

/** The large globe's radius on the 1080 px poster (story format): the spec's pixel sizes are measured on it. */
export const BIG_R_PX = 350;
/** Markers closer than this (26 px on the large globe) count as crowded: picks the lens and the nudging. */
export const MIN_SEP = 26 / BIG_R_PX;
/** Lens strengths tried in turn; 3 is the cap, beyond which the world map is hard to recognise. */
export const LENS_STEPS = [0, 0.5, 1, 1.5, 2, 2.5, 3];
/** Places use at most this much of the frame radius. */
export const FILL = 0.9;
/** A world that fits in a small area still shows this much around its centre (degrees), so the land reads. */
export const MIN_RHO_DEG = 10;
/** Edge samples per arc. */
export const ARC_SEGMENTS = 12;

export type Lens = { centre: LatLon; rhoMax: number; k: number };

/** The place with the smallest total great-circle distance to all the others (a medoid). Ties: first in the list. */
export function centreOf<T extends LatLon>(points: T[]): T | undefined {
  let best: T | undefined, bestSum = Infinity;
  const vs = points.map(vec);
  points.forEach((p, i) => {
    let sum = 0;
    for (let j = 0; j < vs.length; j++) sum += angle(vs[i], vs[j]);
    if (sum < bestSum - 1e-12) { best = p; bestSum = sum; }
  });
  return best;
}

/** Angular distance from the centre (radians) and direction (radians clockwise from north). */
function polar(centre: LatLon, p: LatLon): { rho: number; az: number } {
  const p0 = centre.lat * D, l0 = centre.lon * D, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
  const ph = p.lat * D, dl = p.lon * D - l0, sp = Math.sin(ph), cp = Math.cos(ph);
  const rho = Math.acos(Math.max(-1, Math.min(1, sp0 * sp + cp0 * cp * Math.cos(dl))));
  const az = Math.atan2(Math.sin(dl) * cp, cp0 * sp - sp0 * cp * Math.cos(dl));
  return { rho, az };
}

/** f(x) = (1 + k) x / (1 + k x): k = 0 is a plain zoom; larger k magnifies the middle and squeezes the edge. */
export const lensCurve = (k: number) => (x: number) => ((1 + k) * x) / (1 + k * x);

/** Azimuthal equidistant around the centre, north up, with the lens: r = 0.9 f(rho / rhoMax) frame radii. */
export function lensProjection(l: Lens): Projection {
  const f = lensCurve(l.k);
  return p => {
    const { rho, az } = polar(l.centre, p);
    if (rho < 1e-12) return { x: 0, y: 0 };
    const r = FILL * f(rho / l.rhoMax);
    return { x: r * Math.sin(az), y: -r * Math.cos(az) };
  };
}

/** The farthest place from the centre, dreams included, plus 4% margin (radians). */
export function rhoMaxOf(centre: LatLon, points: LatLon[]): number {
  const far = Math.max(0, ...points.map(p => polar(centre, p).rho));
  return Math.max(far * 1.04, MIN_RHO_DEG * D);
}

function closestPair(pts: XY[]): number {
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  }
  return min;
}

/** The first lens strength at which no two markers are closer than the minimum spacing; otherwise the cap. */
export function chooseLens(centre: LatLon, points: LatLon[], minSep = MIN_SEP): Lens {
  const rhoMax = rhoMaxOf(centre, points);
  for (const k of LENS_STEPS) {
    const project = lensProjection({ centre, rhoMax, k });
    if (closestPair(points.map(project)) >= minSep) return { centre, rhoMax, k };
  }
  return { centre, rhoMax, k: LENS_STEPS[LENS_STEPS.length - 1] };
}

/**
 * Push overlapping markers apart along the line between them, up to `rounds` times or until nothing overlaps.
 * No marker moves more than `cap` from its true position; any overlap left after that is accepted.
 */
export function nudge(truePos: XY[], minSep = MIN_SEP, rounds = 80, cap = 0.7 * minSep): XY[] {
  const pos = truePos.map(p => ({ ...p }));
  for (let round = 0; round < rounds; round++) {
    let moved = false;
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      let dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y;
      let d = Math.hypot(dx, dy);
      if (d >= minSep - 1e-9) continue;
      if (d < 1e-9) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; } // same spot: split along a fixed direction
      const push = (minSep - Math.hypot(pos[j].x - pos[i].x, pos[j].y - pos[i].y)) / 2;
      const ux = dx / d, uy = dy / d;
      pos[i].x -= ux * push; pos[i].y -= uy * push;
      pos[j].x += ux * push; pos[j].y += uy * push;
      for (const k of [i, j]) {
        const ox = pos[k].x - truePos[k].x, oy = pos[k].y - truePos[k].y, off = Math.hypot(ox, oy);
        if (off > cap) { pos[k].x = truePos[k].x + (ox / off) * cap; pos[k].y = truePos[k].y + (oy / off) * cap; }
      }
      moved = true;
    }
    if (!moved) break;
  }
  return pos;
}

/** Indices of the convex hull, counter-clockwise on screen, without collinear points (Andrew's monotone chain). */
export function hull(pts: XY[]): number[] {
  const idx = pts.map((_, i) => i).sort((a, b) => pts[a].x - pts[b].x || pts[a].y - pts[b].y);
  if (idx.length < 3) return idx;
  const cross = (o: number, a: number, b: number) =>
    (pts[a].x - pts[o].x) * (pts[b].y - pts[o].y) - (pts[a].y - pts[o].y) * (pts[b].x - pts[o].x);
  const lower: number[] = [], upper: number[] = [];
  for (const i of idx) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], i) <= 1e-12) lower.pop();
    lower.push(i);
  }
  for (const i of [...idx].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], i) <= 1e-12) upper.pop();
    upper.push(i);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * A great-circle edge from a to b through the projection, bent so its ends meet the nudged markers: each sample
 * is shifted by a blend of the two ends' nudges.
 */
export function edge(a: LatLon, b: LatLon, aAt: XY, bAt: XY, project: Projection, segments = ARC_SEGMENTS): XY[] {
  const pa = project(a), pb = project(b);
  const da = { x: aAt.x - pa.x, y: aAt.y - pa.y }, db = { x: bAt.x - pb.x, y: bAt.y - pb.y };
  const va = vec(a), vb = vec(b), out: XY[] = [];
  for (let j = 0; j <= segments; j++) {
    const t = j / segments, q = project(toLatLon(slerp(va, vb, t)));
    out.push({ x: q.x + da.x * (1 - t) + db.x * t, y: q.y + da.y * (1 - t) + db.y * t });
  }
  return out;
}

/** How hard the outline hugs its places (v10 section 7): lower hugs tighter, higher is smoother. */
export const HUG_RATIO = 1.5;

/** Do segments ab and cd cross (touching at a shared end doesn't count)? */
function crosses(a: XY, b: XY, c: XY, d: XY): boolean {
  const o = (p: XY, q: XY, r: XY) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const same = (p: XY, q: XY) => Math.abs(p.x - q.x) < 1e-12 && Math.abs(p.y - q.y) < 1e-12;
  if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) return false;
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/**
 * Speclet v10: an outline that hugs its places. Start from the outer outline; then, taking the longest edge
 * first, find the inside place whose farther distance to the edge's two ends is smallest. If the edge is at
 * least `ratio` times that distance, dig the outline in to that place, as long as the two new edges cross no
 * existing edge. Stop when no edge qualifies. Three places or fewer: the plain outline.
 * Returns indices into `pts`, in order around the outline.
 */
export function hugOutline(pts: XY[], ratio = HUG_RATIO): number[] {
  const ring = hull(pts);
  if (pts.length <= 3 || ring.length < 3) return ring;
  const inside = new Set(pts.map((_, i) => i).filter(i => !ring.includes(i)));
  const len = (i: number, j: number) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
  for (;;) {
    let dug = false;
    // edges, longest first
    const edges = ring.map((a, k) => ({ k, a, b: ring[(k + 1) % ring.length] })).sort((u, v) => len(v.a, v.b) - len(u.a, u.b));
    for (const { k, a, b } of edges) {
      let best = -1, bestD = Infinity;
      for (const p of inside) {
        const d = Math.max(len(p, a), len(p, b));
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best < 0 || len(a, b) / bestD < ratio) continue;
      const clear = ring.every((c, m) => {
        const d = ring[(m + 1) % ring.length];
        if (m === k) return true;
        return !crosses(pts[a], pts[best], pts[c], pts[d]) && !crosses(pts[best], pts[b], pts[c], pts[d]);
      });
      if (!clear) continue;
      ring.splice(k + 1, 0, best);
      inside.delete(best);
      dug = true;
      break;
    }
    if (!dug) return ring;
  }
}
