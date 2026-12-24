// The explore globe (speclet v6): a 3D globe of faded land dots with a pulsing pink ring for each place still
// to explore. Drawn on a canvas each frame, with the land's unit vectors worked out once, so it stays smooth on
// phones. Drag to rotate (with inertia), pinch to zoom, slow idle spin until the first touch.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { LOOK } from '../lib/shape/chart';
import { nudge } from '../lib/shape/fit';
import { drawHeart, GLINT, glintAlpha } from '../lib/shape/heart';
import { FILL, GLOBE_R, LABEL_PX, MAX_LABELS, placeLabels, type FitMode, type LabelBox, type LabelItem, type PlacedLabel } from '../lib/shape/worldFit';
import { coastline, detailDots, type LandMask } from '../lib/landMask';

/** v16: how long the light-up wave takes to cross the globe, west to east. */
export const WAVE_MS = 2000;
/** v16: the heartbeat when the globe lands on our next stop. */
const BEAT_MS = 650;

/** Rings closer than this on screen (px) are nudged apart. */
const RING_SEP = 24;

export type GlobePin = {
  id: number; lat: number; lon: number; name: string; big: boolean; one?: boolean;
  /** v12: every place shows its state marker: ★ been together, ◉ to show each other, ○ someday. */
  state?: 'together' | 'one' | 'neither' | 'grey';
  /** v18: places merged into this marker (a ×N badge from 2), named by both partners, not opened yet (two glints). */
  count?: number; both?: boolean; glint?: boolean;
};
const stateOf = (p: GlobePin) => p.state ?? (p.one ? 'one' : 'neither');
export type GlobeHandle = {
  /** Turn the globe to centre a place. */
  flyTo: (id: number, ms?: number) => Promise<void>;
  /** Spin fast, slow down over about four seconds and settle on this place. */
  spinTo: (id: number, ms?: number) => Promise<void>;
  /** A burst on a ring (the match celebration). */
  burst: (id: number) => void;
  /**
   * v12 opening: the globe turns once, slowly; each marker lights up as it comes round into view (onLit), then the
   * globe settles facing the couple's world, fitted to every marker.
   */
  tour: (ms: number, onLit: (id: number) => void) => Promise<void>;
  /** Skip straight to the settled view, every marker lit. */
  settle: () => void;
  /** v16: about 1.5 turns, easing in and out, landing with this place facing us a little above the middle. */
  land: (to: LandingView, ms: number) => Promise<void>;
  /** v16: straight to the landed view (a tap skips the ending; coming back from Our list). */
  face: (to: LandingView) => void;
  /** A slow turn the shortest way round to this view, easing out (the landing page's loop). */
  turn: (to: LandingView, ms: number) => void;
  /** Turn and zoom in until this place is centred (v13: the globe behind a result card). */
  focus: (id: number, ms?: number, zoom?: number) => Promise<void>;
  /** v18: ease (in and out) to a view, the shortest way round: the ending's dive into Our World. */
  dive: (to: LandingView, ms: number) => Promise<void>;
  /** v18: a slow drift either side (radians) that settles on this view: the zoomed views' spin. */
  drift: (to: LandingView, ms: number, amp: number) => Promise<void>;
  /** v18 explore: bring a place to the upper third of the screen; `turns` whole turns on the way (Take us somewhere). */
  bring: (id: number, ms?: number, turns?: number) => Promise<void>;
  /** The view right now (radians and zoom). */
  view: () => LandingView;
};

const D = Math.PI / 180;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// land dot colours per brightness band as 32-bit pixels (little-endian RGBA, not premultiplied): cream at 6–27%
const BAND_PIXEL = new Uint32Array([0, 1, 2, 3].map(bi => ((Math.round((0.06 + bi * 0.07) * 255) << 24) | (232 << 16) | (240 << 8) | 244) >>> 0));
/** v17: the landing frame (radians, with its zoom): see landingView. */
type LandingView = { lat: number; lon: number; zoom: number };
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** [lon, lat, ...] pairs as unit vectors [x, y, z, ...], worked out once. */
function toXYZ(ll: Float32Array): Float32Array {
  const out = new Float32Array((ll.length / 2) * 3), D1 = Math.PI / 180;
  for (let i = 0, j = 0; i < ll.length; i += 2, j += 3) {
    const lo = ll[i] * D1, la = ll[i + 1] * D1;
    out[j] = Math.cos(la) * Math.cos(lo); out[j + 1] = Math.cos(la) * Math.sin(lo); out[j + 2] = Math.sin(la);
  }
  return out;
}
/** v8 section 3 nudging, with about twice the room around the heart so nothing touches its glow (v18 A2). */
function nudgeWithHeart(pts: { x: number; y: number; heart: boolean }[], sep: number, rounds: number) {
  const out = nudge(pts, sep, rounds);
  const hi = pts.findIndex(p => p.heart);
  if (hi < 0) return out;
  const hp = out[hi];
  out.forEach((q, i) => {
    if (i === hi) return;
    const dx = q.x - hp.x, dy = q.y - hp.y, d = Math.hypot(dx, dy) || 1;
    if (d >= sep * 2) return;
    // pushed out from the heart, but never more than a marker's width from where it really is
    const want = { x: hp.x + (dx / d) * sep * 2, y: hp.y + (dy / d) * sep * 2 };
    const ox = want.x - pts[i].x, oy = want.y - pts[i].y, off = Math.hypot(ox, oy), cap = sep * 1.2;
    out[i] = off <= cap ? want : { x: pts[i].x + (ox / off) * cap, y: pts[i].y + (oy / off) * cap };
  });
  return out;
}
/** v18: the land dot spacing (degrees) for how far in we are: 1.6° from afar, about 0.33° for a region, 0.1° close up. */
const bandOf = (pxPerDeg: number): FitMode => (pxPerDeg * 0.1 >= 2.5 ? 'close' : pxPerDeg * 0.33 >= 2.5 ? 'region' : 'world');
const STEP: Record<FitMode, number> = { world: 1.6, region: 0.33, close: 0.1 };
type Detail = { band: FitMode; step: number; lat: number; lon: number; radius: number; xyz: Float32Array; cosR: number; c: [number, number, number]; coast?: Float32Array };
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

import { fitView } from '../lib/shape/globeView';
export { fitView };

export const Globe = forwardRef<GlobeHandle, {
  land: ArrayLike<number>; pins: GlobePin[]; selected?: number;
  onPick: (id: number) => void; onTapEmpty: () => void; label: string;
  /** v8: open facing the poster's centre point, zoomed so every ring fits (no lens on the 3D globe). */
  centre?: { lat: number; lon: number };
  /** 'tilt' (default): ease in from above. 'tour': wait, markers hidden, for tour() or settle(). 'still': no intro, no idle spin. */
  intro?: 'tilt' | 'tour' | 'still';
  /** v13 legend filter: only markers in this state at full strength; the rest dimmed to about 25%. */
  only?: 'together' | 'one' | 'neither';
  /** v15 opening: the pins drop in one by one, about a second in all. */
  dropIn?: boolean;
  /** v15 tray: a small globe; markers drawn at this fraction of their size. */
  mini?: number;
  /** v16: grey pins light up to their markers in a wave from west to east, starting at this moment (performance.now()). */
  wave?: number;
  /** v16: our next stop, drawn as the heart with its sparkle and a name label; `at` is when it landed (one heartbeat). */
  heart?: { id: number; label: string; at: number };
  /** v17: no dragging (the ending's landing can't be pushed off course by a touch). */
  locked?: boolean;
  /**
   * v18: the fitted view's mode, lens strength and zoom. Zoomed views draw finer land (from `mask`), a coastline close
   * up, and up to 8 names; the lens (around the frame's middle) relaxes as you zoom in past `zoom`.
   */
  fit?: { mode: FitMode; k: number; zoom: number };
  mask?: LandMask;
  /** The globe's radius as a fraction of the frame's shorter side, at zoom 1 (explore mode: larger, edges off screen). */
  scale?: number;
  /** Pinch limits (zoom values). */
  zoomRange?: [number, number];
  /** v18 B6: taps only, no drag or pinch (a very slow phone). */
  noDrag?: boolean;
  /** Most names to show (v18 A3), when the view is zoomed in. */
  labels?: number;
  /** Open on the whole planet (zoom 1) rather than fitted to the markers. */
  whole?: boolean;
  /** v19: a dotted pink arc between two places (two different answers on a reveal card), drawing in. */
  arc?: [number, number];
  /** v19: a small label beside a place for about two seconds (what a reveal card just changed). */
  tag?: { id: number; text: string; at: number };
  /** v19: no breathing rings, and no frames drawn while nothing moves (the reveal's stage rests as a still canvas). */
  calm?: boolean;
  /** The places as hidden buttons for screen readers (off where the globe is only a picture of the cards). */
  pinList?: boolean;
  /** Not drawing (hidden under explore mode). */
  paused?: boolean;
  /** Frames are coming too slowly to drag smoothly (v18 B6). */
  onSlow?: () => void;
}>(function Globe({ land, pins, selected, onPick, onTapEmpty, label, centre, intro = 'tilt', only, dropIn = false, mini = 1, wave, heart, locked = false,
  fit, mask, scale = GLOBE_R, zoomRange = [0.7, 3.5], noDrag = false, labels = 0, whole = false, arc, tag, calm = false, pinList = true, paused = false, onSlow }, ref) {
  const born = useRef(performance.now());
  const canvas = useRef<HTMLCanvasElement>(null);
  // view: the centre of the globe (lat, lon in radians) and zoom
  const view = useRef({ lat: 89 * D, lon: 0, zoom: 1.15, vLon: 0, vLat: 0, idle: true, opacity: 1 });
  const anim = useRef<((t: number) => boolean) | null>(null);
  const bursts = useRef<{ id: number; t0: number }[]>([]);
  const placed = useRef(new Map<number, { x: number; y: number }>());
  // during the opening tour, only markers already lit are drawn
  const lit = useRef<Set<number> | null>(intro === 'tour' ? new Set() : null);
  const props = useRef({ pins, selected, onPick, onTapEmpty, only, wave, heart, locked, fit, mask, zoomRange, noDrag, labels, paused, onSlow, arc, tag, calm });
  props.current = { pins, selected, onPick, onTapEmpty, only, wave, heart, locked, fit, mask, zoomRange, noDrag, labels, paused, onSlow, arc, tag, calm };
  // a calm globe draws a frame only when something changed: every render may have
  const dirty = useRef(true);
  dirty.current = true;
  const arcAt = useRef<{ key: string; t0: number } | null>(null);
  const lastSize = useRef('');
  const detail = useRef<Detail | null>(null);
  const textW = useRef(new Map<string, number>());
  /** The lens as last drawn: strength and the radius it leaves alone (px), around the frame's middle. */
  const lensNow = useRef({ k: 0, rMax: 1 });
  // the wave's order: each pin's moment, from its longitude relative to where the globe faces when the wave starts
  const waveAt = useRef<{ start: number; at: Map<number, number> } | null>(null);

  // land as unit vectors, computed once
  const landXYZ = useRef<Float32Array | null>(null);
  const landCanvas = useRef<HTMLCanvasElement | null>(null);
  const landPixels = useRef<ImageData | null>(null);
  if (!landXYZ.current || landXYZ.current.length !== (land.length / 2) * 3) {
    const n = land.length / 2, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const lon = land[i * 2] * D, lat = land[i * 2 + 1] * D;
      a[i * 3] = Math.cos(lat) * Math.cos(lon); a[i * 3 + 1] = Math.cos(lat) * Math.sin(lon); a[i * 3 + 2] = Math.sin(lat);
    }
    landXYZ.current = a;
  }

  /** Orthographic projection for the current view: returns [x, y, depth] with depth > 0 on the near side. */
  const projector = () => {
    const v = view.current, sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon), co = Math.cos(v.lon);
    return (x: number, y: number, z: number): [number, number, number] => {
      // rotate so the view centre faces the viewer: first around z by -lon, then tilt by lat
      const x1 = x * co + y * so, y1 = -x * so + y * co;
      const depth = x1 * cl + z * sl;
      return [y1, -(z * cl - x1 * sl), depth];
    };
  };
  const vecOf = (lat: number, lon: number): [number, number, number] =>
    [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];

  const geometry = () => {
    const c = canvas.current!, w = c.clientWidth, h = c.clientHeight;
    const R = Math.min(w, h) * scale * view.current.zoom;
    return { w, h, R, cx: w / 2, cy: h / 2 };
  };

  /** Move to a view the shortest way round (plus `turns` whole turns), with an easing; `wobble` adds a drift on the way. */
  const ease = (to: LandingView, ms: number, fn: (t: number) => number, turns = 0, wobble?: (t: number) => number) => new Promise<void>(resolve => {
    const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0;
    let s0 = to.lon - v.lon;
    while (s0 > Math.PI) s0 -= 2 * Math.PI;
    while (s0 < -Math.PI) s0 += 2 * Math.PI;
    s0 -= turns * 2 * Math.PI;
    const from = { lat: v.lat, lon: v.lon, zoom: v.zoom }, t0 = performance.now();
    if (ms <= 1) { anim.current = null; v.lon = from.lon + s0; v.lat = to.lat; v.zoom = to.zoom; resolve(); return; }
    anim.current = now => {
      const t = Math.min(1, (now - t0) / ms), e = fn(t);
      v.lon = from.lon + s0 * e + (wobble ? wobble(t) : 0); v.lat = from.lat + (to.lat - from.lat) * e;
      // zoom eases in proportion (a dive from afar doesn't rush the last bit)
      v.zoom = from.zoom * Math.pow(to.zoom / from.zoom, e);
      if (t >= 1) resolve();
      return t < 1;
    };
  });

  // drawing loop
  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0, last = performance.now();
    let slowN = 0, slowSum = 0, slowDone = false;
    const frame = (now: number) => {
      // unmounting: React lets go of the canvas before this effect's cleanup cancels the loop
      if (!canvas.current) return;
      const dt = Math.min(64, now - last); last = now;
      raf = requestAnimationFrame(frame);
      const P = props.current;
      if (P.paused) return;
      // v18 B6: a phone that can't keep up (under about 22 fps over the first couple of seconds) gets a still globe
      if (P.onSlow && !slowDone && now - born.current > 600) {
        slowN++; slowSum += dt;
        if (slowN >= 60) { slowDone = true; if (slowSum / slowN > 45) P.onSlow(); }
      }
      const v = view.current;
      if (anim.current && !anim.current(now)) anim.current = null;
      if (!anim.current) {
        if (v.idle) v.lon += dt * 0.00012; // slow idle spin until the first touch
        else if (Math.abs(v.vLon) + Math.abs(v.vLat) > 1e-5) {
          v.lon += v.vLon * dt; v.lat = Math.max(-80 * D, Math.min(80 * D, v.lat + v.vLat * dt));
          v.vLon *= Math.pow(0.94, dt / 16); v.vLat *= Math.pow(0.94, dt / 16);
        }
      }
      const { w, h, R, cx, cy } = geometry();
      if (P.calm) {
        const size = `${w}x${h}`, arcKey = P.arc ? P.arc.join('-') : '';
        const busy = !!anim.current || v.idle || Math.abs(v.vLon) + Math.abs(v.vLat) > 1e-5 || bursts.current.length > 0
          || (P.tag && now - P.tag.at < 2600) || (arcKey && arcAt.current?.key === arcKey && now - arcAt.current.t0 < 800)
          || (dropIn && now - born.current < 1500) || size !== lastSize.current;
        lastSize.current = size;
        if (!busy && !dirty.current) return;
        dirty.current = false;
      }
      // a full-screen globe (explore mode) draws at up to 1.5x: sharp enough, and far fewer pixels to fill each frame
      // (the reveal's stage too: it turns on every card, and the cards' own animation shares the frame)
      const dpr = Math.min(w * h > 250000 || P.calm ? 1.5 : 2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = v.opacity;
      // v18 A2: the lens around the frame's middle. It leaves the farthest place of the fitted view where it is
      // (85% of the frame) and relaxes as you zoom in past the fitted view.
      const fz = P.fit, half = Math.min(w, h) / 2;
      // (zoomed out towards the whole planet, it fades away: none at 60% of the fitted zoom)
      const ratio = fz ? v.zoom / fz.zoom : 1;
      const lk = fz && fz.k > 0 ? fz.k * (ratio >= 1 ? 1 / ratio : Math.max(0, (ratio - 0.6) / 0.4)) : 0;
      const rMax = fz ? FILL * half * (scale / GLOBE_R) * (v.zoom / fz.zoom) : 1;
      lensNow.current = { k: lk, rMax };
      const lensS = (r: number) => (lk ? (1 + lk) / (1 + (lk * r) / rMax) : 1);
      const zoomed = !!fz && fz.mode !== 'world';
      // the globe's disc (its edge may be well off the frame in a zoomed view)
      const Rl = R * lensS(R);
      const g = ctx.createRadialGradient(cx - Rl * 0.3, cy - Rl * 0.3, Rl * 0.1, cx, cy, Rl);
      g.addColorStop(0, '#15111f'); g.addColorStop(1, '#09080f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rl, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(244,240,232,.18)'; ctx.lineWidth = 1; ctx.stroke();
      // Land: faded dots, brighter towards the middle of the near side, in four brightness bands. Written straight
      // into a pixel buffer and drawn in one go: with ~12,000 dots on screen this is several times faster on
      // phones than drawing each dot as a rectangle.
      const p = projector();
      // the land layer's resolution: the screen's, but no more than about 350,000 pixels (a full-screen globe at 2x
      // would be 1.3 million, too many to clear and copy every frame on a phone); drawn scaled up
      const ls = Math.min(dpr, Math.sqrt(350000 / (w * h)));
      const W = Math.round(w * ls), H = Math.round(h * ls);
      let lc = landCanvas.current;
      if (!lc) lc = landCanvas.current = document.createElement('canvas');
      if (lc.width !== W || lc.height !== H || !landPixels.current) {
        lc.width = W; lc.height = H;
        landPixels.current = lc.getContext('2d')!.createImageData(W, H);
      }
      const img = landPixels.current, px32 = new Uint32Array(img.data.buffer);
      px32.fill(0);
      const sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon), co = Math.cos(v.lon);
      // v18: finer land once zoomed in, worked out once per zoom band (and again only if the view moves well away)
      const pxPerDeg = R * D, band = P.mask ? bandOf(pxPerDeg) : 'world';
      let det = detail.current;
      if (band === 'world') det = null;
      else {
        const vlat = v.lat / D, vlon = ((v.lon / D) % 360 + 540) % 360 - 180;
        // what the screen shows, from its middle to its corners
        // (out at the corners the lens squeezes the land so tightly that the coarse dots are plenty)
        const radius = Math.min(50, Math.asin(Math.min(1, Math.hypot(w, h) / 2 / R)) / D + 1);
        const far = det ? Math.acos(Math.max(-1, Math.min(1, Math.sin(vlat * D) * Math.sin(det.lat * D) + Math.cos(vlat * D) * Math.cos(det.lat * D) * Math.cos((vlon - det.lon) * D)))) / D : 0;
        if (!det || det.band !== band || far > det.radius * 0.12 || radius > det.radius || radius < det.radius / 3
          || (band === 'close' && Math.abs(Math.log(det.step * pxPerDeg / 4.5)) > 0.7 && det.step > 0.031 && det.step < 0.099)) {
          // close up, dots about 4.5 px apart (finer than 0.1° when zoomed right in)
          const step = band === 'close' ? Math.max(0.03, Math.min(0.1, 4.5 / pxPerDeg)) : STEP[band];
          const ll = detailDots(P.mask!, { lat: vlat, lon: vlon }, radius * 1.15, step), xyz = new Float32Array((ll.length / 2) * 3);
          for (let i = 0, j = 0; i < ll.length; i += 2, j += 3) {
            const lo = ll[i] * D, la = ll[i + 1] * D;
            xyz[j] = Math.cos(la) * Math.cos(lo); xyz[j + 1] = Math.cos(la) * Math.sin(lo); xyz[j + 2] = Math.sin(la);
          }
          det = { band, step, lat: vlat, lon: vlon, radius: radius * 1.15, xyz, cosR: Math.cos(radius * 1.15 * D), c: vecOf(vlat, vlon),
            coast: band === 'close' ? toXYZ(coastline(P.mask!, { lat: vlat, lon: vlon }, radius * 1.15)) : undefined };
        }
      }
      detail.current = det;
      const Rd = R * ls, cxd = cx * ls, cyd = cy * ls, halfD = half * ls, rMaxD = rMax * ls;
      const drawDots = (a: Float32Array, size: number, skipNear: Detail | null) => {
        const off = size / 2, maxX = W - size, maxY = H - size;
        for (let i = 0; i < a.length; i += 3) {
          // the same projection as projector(), inlined: this loop runs for every land dot, every frame
          const x = a[i], y = a[i + 1], z = a[i + 2];
          if (skipNear && x * skipNear.c[0] + y * skipNear.c[1] + z * skipNear.c[2] > skipNear.cosR) continue;
          const x1 = x * co + y * so;
          const d = x1 * cl + z * sl;
          if (d <= 0.02) continue;
          let dx = (-x * so + y * co) * Rd, dy = -(z * cl - x1 * sl) * Rd;
          let bi = d >= 0.75 ? 3 : (d * 4) | 0;
          if (lk || zoomed) {
            const r = Math.sqrt(dx * dx + dy * dy);
            if (lk) { const s = (1 + lk) / (1 + (lk * r) / rMaxD); dx *= s; dy *= s; }
            // v18: fade towards the edge of the frame
            if (zoomed) { const e = Math.sqrt(dx * dx + dy * dy) / halfD; bi = Math.min(bi, e < 0.6 ? 3 : e < 0.8 ? 2 : e < 1 ? 1 : 0); }
          }
          const X = (cxd + dx - off) | 0, Y = (cyd + dy - off) | 0;
          if (X < 0 || Y < 0 || X > maxX || Y > maxY) continue;
          const col = BAND_PIXEL[bi];
          for (let ddy = 0, o = Y * W + X; ddy < size; ddy++, o += W) for (let ddx = 0; ddx < size; ddx++) px32[o + ddx] = col;
        }
      };
      drawDots(landXYZ.current!, Math.max(1, Math.round(Math.min(3, Math.max(1.1, R / 170)) * ls)), det);
      if (det) drawDots(det.xyz, Math.max(1, Math.round(Math.min(2.6, Math.max(1, det.step * pxPerDeg * 0.4)) * ls)), null);
      const lctx = lc.getContext('2d')!;
      lctx.putImageData(img, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0, c.width, c.height); ctx.restore();
      /** A point on the sphere to the screen, with the lens: [x, y, depth]. */
      const screen = (x: number, y: number, z: number): [number, number, number] => {
        const q = p(x, y, z), dx = q[0] * R, dy = q[1] * R, s = lensS(Math.hypot(dx, dy));
        return [cx + dx * s, cy + dy * s, q[2]];
      };
      // v18: a thin coastline close up
      if (det?.coast) {
        const cs = det.coast;
        ctx.globalAlpha = v.opacity * 0.4; ctx.strokeStyle = LOOK.cream; ctx.lineWidth = 0.8; ctx.beginPath();
        for (let i = 0; i < cs.length; i += 6) {
          if (cs[i] * co * cl + cs[i + 1] * so * cl + cs[i + 2] * sl <= 0) continue;
          const a1 = screen(cs[i], cs[i + 1], cs[i + 2]), b1 = screen(cs[i + 3], cs[i + 4], cs[i + 5]);
          if (a1[2] <= 0 || b1[2] <= 0) continue;
          ctx.moveTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]);
        }
        ctx.stroke();
        ctx.globalAlpha = v.opacity;
      }
      // rings: one per place still to explore, pulsing gently; dreams both named are larger and brighter
      const pulse = (now / 1000) % 2.4 / 2.4;
      const sel = P.selected;
      const hz = P.heart;
      // overlapping rings are nudged apart on screen, as on the poster (v8 section 3); the heart needs about twice
      // the room, so nothing touches its glow
      const shown = P.pins.filter(pin => !lit.current || lit.current.has(pin.id))
        .map(pin => ({ pin, q: screen(...vecOf(pin.lat, pin.lon)) })).filter(x => x.q[2] > 0);
      const at = nudgeWithHeart(shown.map(x => ({ x: x.q[0], y: x.q[1], heart: x.pin.id === hz?.id })), RING_SEP * mini, 30 * mini);
      placed.current = new Map(shown.map((x, i) => [x.pin.id, at[i]]));
      const wv = P.wave;
      if (wv !== undefined && waveAt.current?.start !== wv) {
        const rel = (lon: number) => { let r = lon * D - v.lon; r = ((r + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return r; };
        const order = [...P.pins].sort((x, y) => rel(x.lon) - rel(y.lon));
        waveAt.current = { start: wv, at: new Map(order.map((pin, i) => [pin.id, wv + (i * WAVE_MS) / Math.max(1, order.length - 1)])) };
      }
      const still = reduceMotion();
      let heartAt: { x: number; y: number; d: number } | undefined;
      const badges: LabelBox[] = [];
      const glints: { x: number; y: number; r: number; ph: number }[] = [];
      for (const [i, { pin, q }] of shown.entries()) {
        const d = q[2], px = at[i].x;
        let py = at[i].y;
        if (dropIn && !still) {
          // each pin drops in at its own moment: about a second for all of them
          const idx = P.pins.indexOf(pin), appear = born.current + (idx * 1000) / Math.max(1, P.pins.length);
          if (now < appear) continue;
          const k = Math.min(1, (now - appear) / 260);
          py -= (1 - k) * 22;
        }
        // a legend filter dims every other kind of marker
        const dim = P.only && stateOf(pin) !== P.only ? 0.25 : 1;
        const op0 = v.opacity; v.opacity = op0 * dim;
        const base = (pin.big ? 9.5 : 7.5) * (pin.id === sel || pin.id === hz?.id ? 1.35 : 1) * mini;
        const s = P.calm ? 1 : 1 + 0.12 * Math.sin(pulse * Math.PI * 2);
        // v16: still grey until the wave reaches it
        const unlit = wv !== undefined && now < (waveAt.current?.at.get(pin.id) ?? 0);
        if (!unlit && stateOf(pin) !== 'grey') {
          // v18: a ×N badge for merged places, and two glints beside a place not opened yet
          if ((pin.count ?? 1) > 1) badges.push({ x: px + 5 * mini, y: py - 15 * mini, w: 0, h: 12, id: pin.id, n: pin.count! } as LabelBox & { id: number; n: number });
          if (pin.glint) glints.push({ x: px, y: py, r: base, ph: (pin.id % 7) / 7 });
        }
        if (hz && pin.id === hz.id && !unlit) {
          // our next stop: the heart, inside the two soft glow rings (drawn last, on top of everything)
          ctx.globalAlpha = v.opacity * 0.35; ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 1;
          for (const k of [2.1, 3.1]) { ctx.beginPath(); ctx.arc(px, py, base * k * s, 0, Math.PI * 2); ctx.stroke(); }
          ctx.globalAlpha = v.opacity * 0.22; ctx.fillStyle = LOOK.pink; ctx.beginPath(); ctx.arc(px, py, base * 1.6, 0, Math.PI * 2); ctx.fill();
          heartAt = { x: px, y: py, d };
          v.opacity = op0;
          continue;
        }
        if (pin.id === sel) {
          // the selected place: two soft rings around it
          ctx.globalAlpha = v.opacity * 0.35; ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 1;
          for (const k of [2.1, 3.1]) { ctx.beginPath(); ctx.arc(px, py, base * k * s, 0, Math.PI * 2); ctx.stroke(); }
        }
        if (stateOf(pin) === 'grey' || unlit) {
          // v15: a place not coloured in yet: a plain grey pin
          ctx.globalAlpha = v.opacity * (0.5 + 0.5 * d); ctx.fillStyle = '#8d8698';
          ctx.beginPath(); ctx.arc(px, py, 3.6 * Math.max(mini, 0.6), 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(244,240,232,.35)'; ctx.lineWidth = 1; ctx.stroke();
          v.opacity = op0;
          continue;
        }
        if (stateOf(pin) === 'together') {
          // ★ been together: a white four-point star with a pink glow
          ctx.globalAlpha = v.opacity * (0.6 + 0.4 * d) * 0.35; ctx.fillStyle = LOOK.pink;
          ctx.beginPath(); ctx.arc(px, py, 9 * mini, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = v.opacity * (0.6 + 0.4 * d); ctx.fillStyle = '#fff';
          const a = 8 * mini, b2 = a * 0.24;
          ctx.beginPath(); ctx.moveTo(px, py - a); ctx.lineTo(px + b2, py - b2); ctx.lineTo(px + a, py); ctx.lineTo(px + b2, py + b2);
          ctx.lineTo(px, py + a); ctx.lineTo(px - b2, py + b2); ctx.lineTo(px - a, py); ctx.lineTo(px - b2, py - b2); ctx.closePath(); ctx.fill();
          v.opacity = op0;
          continue;
        }
        ctx.globalAlpha = v.opacity * (0.55 + 0.45 * d) * (pin.big ? 1 : 0.88);
        ctx.strokeStyle = LOOK.pink; ctx.lineWidth = (pin.big ? 2.4 : 2) * Math.max(mini, 0.6);
        ctx.beginPath(); ctx.arc(px, py, base * s, 0, Math.PI * 2); ctx.stroke();
        // v7 state marker: ◉ (one of you has been) carries a white centre dot, ○ (a dream) stays hollow
        if (stateOf(pin) === 'one') { ctx.globalAlpha = v.opacity * (0.8 + 0.2 * d); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 2.6 * Math.max(mini, 0.6), 0, Math.PI * 2); ctx.fill(); }
        if (pin.id === sel) { ctx.globalAlpha = v.opacity * 0.25; ctx.fillStyle = LOOK.pink; ctx.beginPath(); ctx.arc(px, py, base * 2.2, 0, Math.PI * 2); ctx.fill(); }
        v.opacity = op0;
      }
      // v18 B3: two small "+" glints beside each place not opened yet, twinkling at staggered times
      ctx.strokeStyle = GLINT; ctx.lineCap = 'round'; ctx.lineWidth = 1.2;
      for (const gl of glints) {
        for (const [gx, gy, gs, ph] of [[1.25, -1.2, 0.42, 0], [-1.35, -0.75, 0.3, 0.45]] as const) {
          ctx.globalAlpha = v.opacity * glintAlpha(gl.ph + ph, now / 1000, still);
          const x0 = gl.x + gx * gl.r * 1.15, y0 = gl.y + gy * gl.r * 1.15, ss = gs * gl.r * 1.1;
          ctx.beginPath(); ctx.moveTo(x0 - ss, y0); ctx.lineTo(x0 + ss, y0); ctx.moveTo(x0, y0 - ss); ctx.lineTo(x0, y0 + ss); ctx.stroke();
        }
      }
      // v18 A2: the ×N badges, small pink pills at the marker's upper right
      ctx.font = '700 9px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      for (const b of badges as (LabelBox & { n: number })[]) {
        const t = `×${b.n}`;
        b.w = ctx.measureText(t).width + 8;
        ctx.globalAlpha = v.opacity; ctx.fillStyle = LOOK.pink;
        ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(t, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      }
      // the heart and its one name label, a pill beside it, clear of the other markers
      let pill: LabelBox | undefined;
      if (hz && heartAt) {
        const r = 8.5 * Math.max(mini, 0.7);
        ctx.globalAlpha = v.opacity;
        drawHeart(ctx, heartAt.x, heartAt.y, r, now / 1000, { still, beat: still ? undefined : (now - hz.at) / BEAT_MS });
        ctx.font = '600 12px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(hz.label).width, pw = tw + 20, ph = 24, gap = r * 2.6;
        const others = [...placed.current].filter(([id]) => id !== hz.id).map(([, q]) => q);
        // v17: beside the heart on the side towards the globe's middle, never past the globe's edge
        const right = { x: heartAt.x + gap, y: heartAt.y - ph / 2 }, left = { x: heartAt.x - gap - pw, y: heartAt.y - ph / 2 };
        const inward = heartAt.x > cx ? [left, right] : [right, left];
        const vert = heartAt.y > cy ? [{ x: heartAt.x - pw / 2, y: heartAt.y - gap - ph }, { x: heartAt.x - pw / 2, y: heartAt.y + gap }]
          : [{ x: heartAt.x - pw / 2, y: heartAt.y + gap }, { x: heartAt.x - pw / 2, y: heartAt.y - gap - ph }];
        const spots = [...inward, ...vert, { ...inward[0], y: inward[0].y - ph / 2 - 6 }, { ...inward[0], y: inward[0].y + ph / 2 + 6 }];
        const edge = Math.min(Rl, Math.min(w, h) / 2) - 3;
        const inside = (b: { x: number; y: number }) => [[b.x, b.y], [b.x + pw, b.y], [b.x, b.y + ph], [b.x + pw, b.y + ph]]
          .every(([px, py]) => Math.hypot(px - cx, py - cy) <= edge && px >= 2 && px <= w - 2 && py >= 2 && py <= h - 2);
        const clear = (b: { x: number; y: number }) => !others.some(q => q.x > b.x - 9 && q.x < b.x + pw + 9 && q.y > b.y - 9 && q.y < b.y + ph + 9);
        const b = spots.find(sp => inside(sp) && clear(sp)) ?? spots.find(inside) ?? inward[0];
        pill = { x: b.x, y: b.y, w: pw, h: ph };
        ctx.globalAlpha = v.opacity * 0.92; ctx.fillStyle = '#0b0a12';
        ctx.beginPath(); ctx.roundRect(b.x, b.y, pw, ph, ph / 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,46,126,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.globalAlpha = v.opacity; ctx.fillStyle = LOOK.cream; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(hz.label, b.x + 10, b.y + ph / 2 + 0.5);
        canvas.current!.dataset.label = `${Math.round(b.x)},${Math.round(b.y)},${Math.round(pw)},${Math.round(ph)}`;
        canvas.current!.dataset.heart = `${Math.round(heartAt.x)},${Math.round(heartAt.y)}`;
      }
      // v18 A3: up to 8 names in a zoomed view (more as you zoom in further), never overlapping anything
      const maxLabels = P.labels && (zoomed || (fz && v.zoom / fz.zoom >= 1.5))
        ? Math.min(16, Math.round(Math.min(P.labels, MAX_LABELS) + 4 * Math.max(0, Math.log2(v.zoom / (fz?.zoom ?? v.zoom))))) : 0;
      let names: PlacedLabel[] = [];
      if (maxLabels > 0 && (wv === undefined || now > (waveAt.current ? Math.max(...waveAt.current.at.values()) : 0))) {
        ctx.font = `500 ${LABEL_PX}px Inter, system-ui, sans-serif`;
        const measure = (t: string) => { let m = textW.current.get(t); if (m === undefined) { m = ctx.measureText(t).width; textW.current.set(t, m); } return m; };
        const items: LabelItem[] = [];
        shown.forEach(({ pin }, i) => {
          if (pin.id === hz?.id || stateOf(pin) === 'grey') return;
          const q = at[i];
          if (q.x < 0 || q.y < 0 || q.x > w || q.y > h) return;
          items.push({ id: pin.id, x: q.x, y: q.y, r: 10 * mini, text: pin.name, merged: (pin.count ?? 1) > 1, both: pin.both, dist: Math.hypot(q.x - cx, q.y - cy) });
        });
        names = placeLabels(items, {
          w, h, measure, max: maxLabels, avoid: [...(pill ? [pill] : []), ...badges], circles: heartAt ? [{ x: heartAt.x, y: heartAt.y, r: 22 }] : [],
        });
        ctx.globalAlpha = v.opacity * 0.85; ctx.fillStyle = LOOK.cream; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        for (const l of names) ctx.fillText(l.text, l.x, l.y + l.h / 2 + 0.5);
      }
      canvas.current!.dataset.labels = names.map(l => `${l.id}:${Math.round(l.x)},${Math.round(l.y)},${Math.round(l.w)},${Math.round(l.h)}`).join(' ');
      canvas.current!.dataset.band = band;
      // v19: the arc between two places: a dotted great circle in pink, drawing in over about 600 ms
      if (P.arc) {
        const key = P.arc.join('-');
        if (arcAt.current?.key !== key) arcAt.current = { key, t0: now };
        const [a1, b1] = P.arc.map(id => P.pins.find(x => x.id === id));
        if (a1 && b1) {
          const va = vecOf(a1.lat, a1.lon), vb = vecOf(b1.lat, b1.lon);
          const om = Math.acos(Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])));
          const grow = still ? 1 : Math.min(1, (now - arcAt.current.t0) / 600);
          const N = Math.max(8, Math.round(om / D / 2)), end = Math.round(N * grow);
          ctx.globalAlpha = v.opacity * 0.85; ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 1.6; ctx.setLineDash([2, 5]); ctx.lineCap = 'round';
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= end; i++) {
            const t = i / N, sa = om > 1e-6 ? Math.sin((1 - t) * om) / Math.sin(om) : 1 - t, sb = om > 1e-6 ? Math.sin(t * om) / Math.sin(om) : t;
            // lifted a little off the surface in the middle, so it reads as a path between them
            const lift = 1 + 0.08 * Math.sin(Math.PI * t) * Math.min(1, om);
            const q = screen((va[0] * sa + vb[0] * sb) * lift, (va[1] * sa + vb[1] * sb) * lift, (va[2] * sa + vb[2] * sb) * lift);
            if (q[2] <= 0) { pen = false; continue; }
            if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
            pen = true;
          }
          ctx.stroke(); ctx.setLineDash([]);
        }
      } else arcAt.current = null;
      // v19: a label beside a place for about two seconds, fading out
      if (P.tag) {
        const age = now - P.tag.at, q = placed.current.get(P.tag.id);
        if (q && age < 2600) {
          const fade = still ? (age < 2200 ? 1 : 0) : Math.min(1, age / 250) * Math.min(1, Math.max(0, (2600 - age) / 400));
          ctx.font = '600 11px Inter, system-ui, sans-serif';
          const tw = ctx.measureText(P.tag.text).width, pw = tw + 18, ph = 22, gap = 16;
          let bx = q.x + gap;
          if (bx + pw > w - 4) bx = q.x - gap - pw;
          const by = Math.max(4, Math.min(h - ph - 4, q.y - ph / 2));
          ctx.globalAlpha = v.opacity * 0.92 * fade; ctx.fillStyle = '#0b0a12';
          ctx.beginPath(); ctx.roundRect(bx, by, pw, ph, ph / 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,46,126,.7)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.globalAlpha = v.opacity * fade; ctx.fillStyle = LOOK.cream; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(P.tag.text, bx + 9, by + ph / 2 + 0.5);
        }
      }
      canvas.current!.dataset.view = `${(v.lat / D).toFixed(2)},${(v.lon / D).toFixed(2)},${v.zoom.toFixed(3)}`;
      // bursts: the match celebration's pink ring, expanding and fading
      bursts.current = bursts.current.filter(b => now - b.t0 < 1400);
      for (const b of bursts.current) {
        const pin = P.pins.find(x => x.id === b.id);
        if (!pin) continue;
        const [x, y, d] = screen(...vecOf(pin.lat, pin.lon));
        if (d <= 0) continue;
        const t = (now - b.t0) / 1400;
        ctx.globalAlpha = v.opacity * (1 - t);
        ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 3 * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(x, y, (10 + t * 70) * mini, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    // the poster's flat chart tilts into the globe: start tipped back from the poster's centre point and ease
    // down to face it, zoomed so every ring fits
    const v = view.current, t0 = performance.now();
    const goal = fitView(centre, props.current.pins);
    // the small globe while answering keeps the whole planet in view
    if (whole) goal.zoom = 1;
    if (intro !== 'tilt') {
      // the opening tour starts one turn back from the couple's world; a still globe just faces it
      v.idle = false; v.lat = goal.lat; v.zoom = intro === 'tour' ? Math.min(goal.zoom, 1.15) : goal.zoom;
      v.lon = intro === 'tour' ? goal.lon - 2 * Math.PI : goal.lon;
      return () => cancelAnimationFrame(raf);
    }
    v.lon = goal.lon; v.lat = Math.min(89 * D, goal.lat + 30 * D); v.zoom = goal.zoom * 1.15;
    const from = { lat: v.lat, zoom: v.zoom };
    if (!reduceMotion()) {
      anim.current = now => {
        const t = Math.min(1, (now - t0) / 1000), e = easeInOut(t);
        v.lat = from.lat + (goal.lat - from.lat) * e; v.zoom = from.zoom + (goal.zoom - from.zoom) * e;
        return t < 1;
      };
    } else { v.lat = goal.lat; v.zoom = goal.zoom; }
    return () => cancelAnimationFrame(raf);
  }, []);

  // gestures: drag with inertia, pinch to zoom, tap a ring
  useEffect(() => {
    const c = canvas.current!;
    const pointers = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; t: number } | null = null, moved = false, pinch0 = 0, zoom0 = 1, lastMove = 0;
    let lastTap: { x: number; y: number; t: number } | null = null;
    const down = (e: PointerEvent) => {
      if (props.current.locked) return;
      if (props.current.noDrag && pointers.size >= 1) return;
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0; anim.current = null;
      if (pointers.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = false; }
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = v.zoom; moved = true; }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const now = performance.now(), v = view.current, { R } = geometry();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const [z0, z1] = props.current.zoomRange;
        v.zoom = Math.max(z0, Math.min(z1, zoom0 * Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1)));
        return;
      }
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) moved = true;
      if (props.current.noDrag) return;
      // the lens magnifies the middle: the globe follows the finger there
      const Rf = R * (1 + lensNow.current.k);
      v.lon -= dx / Rf; v.lat = Math.max(-80 * D, Math.min(80 * D, v.lat + dy / Rf));
      const dt = Math.max(1, now - lastMove); lastMove = now;
      v.vLon = -dx / Rf / dt; v.vLat = dy / Rf / dt;
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (performance.now() - lastMove > 80) { view.current.vLon = 0; view.current.vLat = 0; }
      if (!moved && start && pointers.size === 0) {
        // a tap: the nearest ring within reach, or close the card
        const rect = c.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
        let best: { id: number; dist: number } | null = null;
        // where each ring was drawn last frame (after nudging)
        for (const [id, q] of placed.current) {
          const dist = Math.hypot(q.x - x, q.y - y);
          if (dist < 26 && (!best || dist < best.dist)) best = { id, dist };
        }
        if (best) { props.current.onPick(best.id); lastTap = null; }
        else {
          const now = performance.now();
          // v18 B2: a double tap zooms in on the spot
          if (lastTap && now - lastTap.t < 320 && Math.hypot(lastTap.x - x, lastTap.y - y) < 40 && !props.current.noDrag) { lastTap = null; zoomAt(x, y); }
          else { lastTap = { x, y, t: now }; props.current.onTapEmpty(); }
        }
      }
      if (pointers.size === 0) start = null;
    };
    /** Zoom in twice as far, turning the tapped spot to the middle. */
    const zoomAt = (x: number, y: number) => {
      const v = view.current, { R, cx, cy } = geometry(), { k, rMax } = lensNow.current;
      let dx = x - cx, dy = y - cy;
      if (k) { const r = Math.hypot(dx, dy), u = Math.min(r / rMax, (1 + k) / k - 1e-3), s = r > 1e-6 ? (u / (1 + k - k * u)) * rMax / r : 1; dx *= s; dy *= s; }
      const X = dx / R, U = -dy / R, q = X * X + U * U;
      if (q >= 1) return;
      const d = Math.sqrt(1 - q), sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon), co = Math.cos(v.lon);
      const x1 = d * cl - U * sl, z = d * sl + U * cl, wx = x1 * co - X * so, wy = x1 * so + X * co;
      const to = { lat: Math.asin(Math.max(-1, Math.min(1, z))), lon: Math.atan2(wy, wx), zoom: Math.min(props.current.zoomRange[1], v.zoom * 2) };
      ease(to, reduceMotion() ? 1 : 450, easeInOut);
    };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    return () => {
      c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up);
    };
  }, []);

  useImperativeHandle(ref, () => {
    const turnTo = (id: number, ms: number, extraTurns: number, ease: (t: number) => number, below = 0) => new Promise<void>(resolve => {
      const pin = props.current.pins.find(p => p.id === id);
      if (!pin) { resolve(); return; }
      const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0;
      const from = { lat: v.lat, lon: v.lon };
      let toLon = pin.lon * D;
      // the shortest way round, plus any extra turns for a spin
      while (toLon - from.lon > Math.PI) toLon -= 2 * Math.PI;
      while (toLon - from.lon < -Math.PI) toLon += 2 * Math.PI;
      toLon += extraTurns * 2 * Math.PI;
      const toLat = Math.max(-70 * D, Math.min(70 * D, pin.lat * D - below));
      const t0 = performance.now();
      anim.current = now => {
        const t = Math.min(1, (now - t0) / ms), e = ease(t);
        v.lon = from.lon + (toLon - from.lon) * e; v.lat = from.lat + (toLat - from.lat) * e;
        if (t >= 1) resolve();
        return t < 1;
      };
    });
    return {
      flyTo: (id, ms = 700) => (reduceMotion() ? turnTo(id, 1, 0, x => x) : turnTo(id, ms, 0, easeInOut)),
      spinTo: async (id, ms = 4000) => {
        if (reduceMotion()) {
          // reduced motion: a short fade straight to the chosen place
          const v = view.current;
          for (let i = 0; i <= 10; i++) { v.opacity = 1 - i / 10; await new Promise(r => setTimeout(r, 15)); }
          await turnTo(id, 1, 0, x => x);
          for (let i = 0; i <= 10; i++) { v.opacity = i / 10; await new Promise(r => setTimeout(r, 15)); }
          return;
        }
        await turnTo(id, ms, ms < 3000 ? -2 : -3, easeOut);
      },
      land: (to, ms) => new Promise<void>(resolve => {
        // a turn and a half, give or take: the shortest way round plus one or two whole turns (1 to 2 turns in all)
        const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0;
        let s0 = to.lon - v.lon;
        while (s0 > Math.PI) s0 -= 2 * Math.PI;
        while (s0 < -Math.PI) s0 += 2 * Math.PI;
        if (reduceMotion()) { anim.current = null; v.lon = to.lon; v.lat = to.lat; v.zoom = to.zoom; resolve(); return; }
        const from = { lat: v.lat, lon: v.lon, zoom: v.zoom }, toLon = v.lon + s0 + (s0 <= 0 ? -1 : -2) * 2 * Math.PI, t0 = performance.now();
        anim.current = now => {
          const t = Math.min(1, (now - t0) / ms), e = easeInOut(t);
          v.lon = from.lon + (toLon - from.lon) * e; v.lat = from.lat + (to.lat - from.lat) * e; v.zoom = from.zoom + (to.zoom - from.zoom) * e;
          if (t >= 1) resolve();
          return t < 1;
        };
      }),
      turn: (to, ms) => {
        const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0;
        if (reduceMotion()) { anim.current = null; v.lon = to.lon; v.lat = to.lat; v.zoom = to.zoom; return; }
        let s0 = to.lon - v.lon;
        while (s0 > Math.PI) s0 -= 2 * Math.PI;
        while (s0 < -Math.PI) s0 += 2 * Math.PI;
        const from = { lat: v.lat, lon: v.lon, zoom: v.zoom }, t0 = performance.now();
        anim.current = now => {
          const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 2);
          v.lon = from.lon + s0 * e; v.lat = from.lat + (to.lat - from.lat) * e; v.zoom = from.zoom + (to.zoom - from.zoom) * e;
          return t < 1;
        };
      },
      dive: (to, ms) => ease(to, reduceMotion() ? 1 : ms, easeInOut),
      drift: (to, ms, amp) => (reduceMotion() ? ease(to, 1, x => x)
        // east, then west, then settling on the view: about `amp` either side
        : ease(to, ms, easeInOut, 0, t => amp * Math.sin(2 * Math.PI * t) * Math.pow(1 - t, 0.7))),
      bring: (id, ms = 800, turns = 0) => {
        const pin = props.current.pins.find(p => p.id === id);
        if (!pin) return Promise.resolve();
        const v = view.current, { h, R } = geometry(), { k } = lensNow.current;
        // the upper third: a sixth of the screen above the middle
        const below = Math.asin(Math.min(0.9, h / 6 / (R * (1 + k * 0.6))));
        const to = { lat: Math.max(-75 * D, Math.min(75 * D, pin.lat * D - below)), lon: pin.lon * D, zoom: v.zoom };
        return ease(to, reduceMotion() ? 1 : ms, turns ? easeOut : easeInOut, turns);
      },
      view: () => ({ lat: view.current.lat, lon: view.current.lon, zoom: view.current.zoom }),
      face: to => { const v = view.current; anim.current = null; v.idle = false; v.vLon = 0; v.vLat = 0; v.lon = to.lon; v.lat = to.lat; v.zoom = to.zoom; },
      burst: id => { bursts.current.push({ id, t0: performance.now() }); },
      tour: (ms, onLit) => new Promise<void>(resolve => {
        const v = view.current, goal = fitView(centre, props.current.pins);
        const startLon = goal.lon - 2 * Math.PI, zoom0 = v.zoom;
        // each marker lights up when the turn brings it to the middle of the view: a fixed moment per marker
        const at = props.current.pins.map(pin => {
          let rel = pin.lon * D - startLon;
          rel = ((rel % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          return { id: pin.id, f: rel / (2 * Math.PI) };
        });
        const turnMs = ms * 0.8, t0 = performance.now();
        anim.current = now => {
          const t = Math.min(1, (now - t0) / turnMs);
          v.lon = startLon + 2 * Math.PI * easeInOut(t);
          const f = v.lon === startLon ? 0 : (v.lon - startLon) / (2 * Math.PI);
          for (const m of at) if (m.f <= f + 1e-9 && lit.current && !lit.current.has(m.id)) { lit.current.add(m.id); onLit(m.id); }
          if (t < 1) return true;
          // then settle: fitted to every marker
          const s0 = performance.now();
          anim.current = n2 => {
            const u = Math.min(1, (n2 - s0) / (ms - turnMs)), e = easeInOut(u);
            v.zoom = zoom0 + (goal.zoom - zoom0) * e;
            if (u >= 1) { lit.current = null; resolve(); }
            return u < 1;
          };
          return true;
        };
      }),
      focus: async (id, ms = 1500, zoom = 2.2) => {
        const v = view.current, z0 = v.zoom, t0 = performance.now();
        if (reduceMotion()) { await turnTo(id, 1, 0, x => x); v.zoom = zoom; return; }
        const turning = turnTo(id, ms, 0, easeInOut);
        const step = () => { const t = Math.min(1, (performance.now() - t0) / ms); v.zoom = z0 + (zoom - z0) * easeInOut(t); if (t < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
        await turning;
      },
      settle: () => {
        const v = view.current, goal = fitView(centre, props.current.pins);
        anim.current = null; lit.current = null;
        v.lon = goal.lon; v.lat = goal.lat; v.zoom = goal.zoom; v.idle = false; v.opacity = 1;
      },
    };
  }, []);

  return (
    <div className="globe-wrap">
      <canvas ref={canvas} className="globe" role="img" aria-label={label} />
      {/* the same places as buttons, for screen readers and keyboards */}
      {pinList && <ul className="sr-only" aria-label="Places on the globe">
        {pins.map(p => <li key={p.id}><button className="globe-pin" data-id={p.id} data-state={stateOf(p)} onClick={() => onPick(p.id)}>{p.name}</button></li>)}
      </ul>}
    </div>
  );
});
