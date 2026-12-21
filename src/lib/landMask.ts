// Speclet v18 A2: finer land for the Region and Close views. A 0.1° land mask of the planet (built by
// scripts/build-land-mask.mjs), loaded only when a zoomed view needs it, gives evenly spaced land dots at any spacing
// and, for the Close view, a thin coastline.
import maskUrl from '../../data/land-mask.bin?url';

export type LandMask = { w: number; h: number; bits: Uint8Array };

/** Decode the run-length file: rows north to south, columns west to east, runs alternating sea and land. */
export function decodeMask(buf: ArrayBuffer): LandMask {
  const dv = new DataView(buf);
  const w = dv.getUint16(4, true), h = dv.getUint16(6, true), bits = new Uint8Array(Math.ceil((w * h) / 8));
  let o = 8;
  for (let y = 0; y < h; y++) {
    const n = dv.getUint16(o, true); o += 2;
    let x = 0;
    for (let i = 0; i < n; i++) {
      const len = dv.getUint16(o, true); o += 2;
      if (i % 2 === 1) for (let k = x; k < x + len; k++) { const b = y * w + k; bits[b >> 3] |= 1 << (b & 7); }
      x += len;
    }
  }
  return { w, h, bits };
}

let mask: Promise<LandMask> | null = null;
export function loadLandMask(): Promise<LandMask> {
  mask ??= fetch(maskUrl).then(r => { if (!r.ok) throw new Error('Could not load the coastline'); return r.arrayBuffer(); }).then(decodeMask);
  return mask;
}

const cell = (m: LandMask, lat: number, lon: number) => {
  const r = Math.min(m.h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * m.h)));
  const c = ((Math.floor(((lon + 180) / 360) * m.w) % m.w) + m.w) % m.w;
  return r * m.w + c;
};
export const isLand = (m: LandMask, lat: number, lon: number) => { const b = cell(m, lat, lon); return (m.bits[b >> 3] >> (b & 7)) & 1; };

const bit = (m: LandMask, r: number, c: number) => {
  const b = Math.min(m.h - 1, Math.max(0, r)) * m.w + (((c % m.w) + m.w) % m.w);
  return (m.bits[b >> 3] >> (b & 7)) & 1;
};
/** How much of the 3 × 3 cells around a cell is land (0 to 1): softens the mask's square steps. */
const soft = (m: LandMask, r: number, c: number) => {
  let n = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += bit(m, r + i, c + j);
  return n / 9;
};
/** The softened mask between cell middles (bilinear): land where it is at least a half. */
export function landShare(m: LandMask, lat: number, lon: number): number {
  const s = 180 / m.h, fr = (90 - lat) / s - 0.5, fc = (lon + 180) / s - 0.5;
  const r = Math.floor(fr), c = Math.floor(fc), u = fr - r, v = fc - c;
  return soft(m, r, c) * (1 - u) * (1 - v) + soft(m, r, c + 1) * (1 - u) * v + soft(m, r + 1, c) * u * (1 - v) + soft(m, r + 1, c + 1) * u * v;
}

/**
 * Land dots on an even grid `step` degrees apart (wider in longitude away from the equator), within `radius` degrees
 * of a point. Finer than the mask (close up) the softened mask decides, so the dots follow the coastline's curves.
 */
export function detailDots(m: LandMask, centre: { lat: number; lon: number }, radius: number, step: number): Float32Array {
  const out: number[] = [], fine = step < 180 / m.h * 0.99;
  const lat0 = Math.max(-89.9, centre.lat - radius), lat1 = Math.min(89.9, centre.lat + radius);
  for (let i = Math.ceil(lat0 / step); i * step <= lat1; i++) {
    const lat = i * step, cl = Math.max(0.05, Math.cos((lat * Math.PI) / 180)), sl = step / cl;
    const span = Math.min(180, radius / cl);
    for (let j = Math.ceil((centre.lon - span) / sl); j * sl <= centre.lon + span; j++) {
      const lon = j * sl;
      if (fine ? landShare(m, lat, lon) >= 0.5 : isLand(m, lat, lon)) out.push(((lon + 540) % 360) - 180, lat);
    }
  }
  return new Float32Array(out);
}

/**
 * The coastline near a point (the Close view): where the softened mask crosses a half, traced between cell middles
 * (marching squares, with the crossing placed along each edge). Returns segments as [lon, lat, lon, lat, ...].
 */
export function coastline(m: LandMask, centre: { lat: number; lon: number }, radius: number): Float32Array {
  const s = 180 / m.h, out: number[] = [];
  const r0 = Math.max(1, Math.floor((90 - centre.lat - radius) / s)), r1 = Math.min(m.h - 3, Math.ceil((90 - centre.lat + radius) / s));
  const span = Math.min(180, radius / Math.max(0.05, Math.cos((centre.lat * Math.PI) / 180)));
  const c0 = Math.floor((centre.lon - span + 180) / s), c1 = Math.ceil((centre.lon + span + 180) / s);
  const cols = c1 - c0 + 2, field = new Float32Array((r1 - r0 + 2) * cols);
  for (let r = r0; r <= r1 + 1; r++) for (let c = c0; c <= c1 + 1; c++) field[(r - r0) * cols + (c - c0)] = soft(m, r, c);
  const f = (r: number, c: number) => field[(r - r0) * cols + (c - c0)];
  const lon = (c: number) => -180 + (c + 0.5) * s, lat = (r: number) => 90 - (r + 0.5) * s;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const a = f(r, c), b = f(r, c + 1), d = f(r + 1, c + 1), e = f(r + 1, c);
    const k = (a >= 0.5 ? 1 : 0) | (b >= 0.5 ? 2 : 0) | (d >= 0.5 ? 4 : 0) | (e >= 0.5 ? 8 : 0);
    if (k === 0 || k === 15) continue;
    const t = (p: number, q: number) => (Math.abs(q - p) < 1e-6 ? 0.5 : (0.5 - p) / (q - p));
    // the crossings on the four edges: top (a→b), right (b→d), bottom (e→d), left (a→e)
    const T: [number, number] = [lon(c + t(a, b)), lat(r)], Rt: [number, number] = [lon(c + 1), lat(r + t(b, d))];
    const B: [number, number] = [lon(c + t(e, d)), lat(r + 1)], L: [number, number] = [lon(c), lat(r + t(a, e))];
    const seg = (p: [number, number], q: [number, number]) => out.push(p[0], p[1], q[0], q[1]);
    switch (k) {
      case 1: case 14: seg(L, T); break;
      case 2: case 13: seg(T, Rt); break;
      case 3: case 12: seg(L, Rt); break;
      case 4: case 11: seg(Rt, B); break;
      case 6: case 9: seg(T, B); break;
      case 7: case 8: seg(L, B); break;
      case 5: seg(L, T); seg(Rt, B); break;
      case 10: seg(T, Rt); seg(L, B); break;
    }
  }
  return new Float32Array(out);
}
