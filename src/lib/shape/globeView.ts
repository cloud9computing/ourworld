// Where a 3D globe opens: facing the places, zoomed so they all fit (v8, v11). Shared by the in-app globe and the
// shared post (v14).
const D = Math.PI / 180;

const unit = (p: { lat: number; lon: number }) =>
  [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)];
const angleTo = (u: number[], v: number[]) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));

/**
 * Where the globe opens (v11 section 7): facing its rings (the point that keeps the farthest ring closest),
 * zoomed until every ring fits with about 12% margin. Rings spread too far to all face you at once: facing the
 * ring closest to all the others, with no zoom. With no rings, facing `centre` (the poster's centre point).
 */
export function fitView(centre: { lat: number; lon: number } | undefined, pins: { lat: number; lon: number }[]) {
  if (!pins.length) return centre ? { lat: centre.lat * D, lon: centre.lon * D, zoom: 1 } : { lat: 28 * D, lon: 0, zoom: 1 };
  const vs = pins.map(unit);
  // candidates: every ring, their average, and the poster's centre; keep the one whose farthest ring is nearest
  const mean = vs.reduce((m, v) => [m[0] + v[0], m[1] + v[1], m[2] + v[2]], [0, 0, 0]);
  const cands = [...vs, ...(Math.hypot(...mean) > 1e-6 ? [mean.map(x => x / Math.hypot(...mean))] : []), ...(centre ? [unit(centre)] : [])];
  let best = cands[0], bestFar = Infinity;
  for (const c of cands) {
    const far = Math.max(...vs.map(v => angleTo(c, v)));
    if (far < bestFar) { bestFar = far; best = c; }
  }
  // rings spread too far to face all at once: face the one closest to all the others, so most rings face you
  if (bestFar >= 80 * D) {
    let bestSum = Infinity;
    for (const c of vs) { const sum = vs.reduce((t, v) => t + angleTo(c, v), 0); if (sum < bestSum) { bestSum = sum; best = c; } }
    bestFar = Math.PI / 2;
  }
  const lat = Math.asin(Math.max(-1, Math.min(1, best[2]))), lon = Math.atan2(best[1], best[0]);
  const zoom = bestFar >= Math.PI / 2 ? 1 : bestFar < 1e-6 ? 3.5 : Math.max(1, Math.min(3.5, 0.88 / Math.sin(bestFar)));
  return { lat, lon, zoom };
}

