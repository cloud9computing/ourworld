// The explore globe (speclet v6): a 3D globe of faded land dots with a pulsing pink ring for each place still
// to explore. Drawn on a canvas each frame, with the land's unit vectors worked out once, so it stays smooth on
// phones. Drag to rotate (with inertia), pinch to zoom, slow idle spin until the first touch.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { LOOK } from '../lib/shape/chart';
import { nudge } from '../lib/shape/fit';
import { drawHeart } from '../lib/shape/heart';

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
};

const D = Math.PI / 180;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// land dot colours per brightness band as 32-bit pixels (little-endian RGBA, not premultiplied): cream at 6–27%
const BAND_PIXEL = new Uint32Array([0, 1, 2, 3].map(bi => ((Math.round((0.06 + bi * 0.07) * 255) << 24) | (232 << 16) | (240 << 8) | 244) >>> 0));
/** v17: the landing frame (radians, with its zoom): see landingView. */
type LandingView = { lat: number; lon: number; zoom: number };
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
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
}>(function Globe({ land, pins, selected, onPick, onTapEmpty, label, centre, intro = 'tilt', only, dropIn = false, mini = 1, wave, heart, locked = false }, ref) {
  const born = useRef(performance.now());
  const canvas = useRef<HTMLCanvasElement>(null);
  // view: the centre of the globe (lat, lon in radians) and zoom
  const view = useRef({ lat: 89 * D, lon: 0, zoom: 1.15, vLon: 0, vLat: 0, idle: true, opacity: 1 });
  const anim = useRef<((t: number) => boolean) | null>(null);
  const bursts = useRef<{ id: number; t0: number }[]>([]);
  const placed = useRef(new Map<number, { x: number; y: number }>());
  // during the opening tour, only markers already lit are drawn
  const lit = useRef<Set<number> | null>(intro === 'tour' ? new Set() : null);
  const props = useRef({ pins, selected, onPick, onTapEmpty, only, wave, heart, locked });
  props.current = { pins, selected, onPick, onTapEmpty, only, wave, heart, locked };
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
    const R = Math.min(w, h) * 0.42 * view.current.zoom;
    return { w, h, R, cx: w / 2, cy: h / 2 };
  };

  // drawing loop
  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(64, now - last); last = now;
      const v = view.current;
      if (anim.current && !anim.current(now)) anim.current = null;
      if (!anim.current) {
        if (v.idle) v.lon += dt * 0.00012; // slow idle spin until the first touch
        else if (Math.abs(v.vLon) + Math.abs(v.vLat) > 1e-5) {
          v.lon += v.vLon * dt; v.lat = Math.max(-80 * D, Math.min(80 * D, v.lat + v.vLat * dt));
          v.vLon *= Math.pow(0.94, dt / 16); v.vLat *= Math.pow(0.94, dt / 16);
        }
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { w, h, R, cx, cy } = geometry();
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = v.opacity;
      // the globe's disc
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      g.addColorStop(0, '#15111f'); g.addColorStop(1, '#09080f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(244,240,232,.18)'; ctx.lineWidth = 1; ctx.stroke();
      // land: faded dots, brighter towards the middle of the near side, in four brightness bands
      // Land: faded dots, brighter towards the middle of the near side, in four brightness bands. Written straight
      // into a pixel buffer and drawn in one go: with ~12,000 dots on screen this is several times faster on
      // phones than drawing each dot as a rectangle.
      const p = projector(), a = landXYZ.current!;
      const W = c.width, H = c.height, size = Math.max(1, Math.round(Math.max(1.1, R / 170) * dpr));
      let lc = landCanvas.current;
      if (!lc) lc = landCanvas.current = document.createElement('canvas');
      if (lc.width !== W || lc.height !== H || !landPixels.current) {
        lc.width = W; lc.height = H;
        landPixels.current = lc.getContext('2d')!.createImageData(W, H);
      }
      const img = landPixels.current, px32 = new Uint32Array(img.data.buffer);
      px32.fill(0);
      const sl = Math.sin(v.lat), cl = Math.cos(v.lat), so = Math.sin(v.lon), co = Math.cos(v.lon);
      const Rd = R * dpr, cxd = cx * dpr - size / 2, cyd = cy * dpr - size / 2, maxX = W - size, maxY = H - size;
      for (let i = 0; i < a.length; i += 3) {
        // the same projection as projector(), inlined: this loop runs for every land dot, every frame
        const x = a[i], y = a[i + 1], z = a[i + 2];
        const x1 = x * co + y * so;
        const d = x1 * cl + z * sl;
        if (d <= 0.02) continue;
        const X = (cxd + (-x * so + y * co) * Rd) | 0, Y = (cyd - (z * cl - x1 * sl) * Rd) | 0;
        if (X < 0 || Y < 0 || X > maxX || Y > maxY) continue;
        const col = BAND_PIXEL[d >= 0.75 ? 3 : (d * 4) | 0];
        for (let dy = 0, o = Y * W + X; dy < size; dy++, o += W) for (let dx = 0; dx < size; dx++) px32[o + dx] = col;
      }
      const lctx = lc.getContext('2d')!;
      lctx.putImageData(img, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0); ctx.restore();
      // rings: one per place still to explore, pulsing gently; dreams both named are larger and brighter
      const pulse = (now / 1000) % 2.4 / 2.4;
      const sel = props.current.selected;
      // overlapping rings are nudged apart on screen, as on the poster (v8 section 3)
      const shown = props.current.pins.filter(pin => !lit.current || lit.current.has(pin.id))
        .map(pin => ({ pin, q: p(...vecOf(pin.lat, pin.lon)) })).filter(x => x.q[2] > 0);
      const at = nudge(shown.map(x => ({ x: cx + x.q[0] * R, y: cy + x.q[1] * R })), RING_SEP * mini, 30 * mini);
      placed.current = new Map(shown.map((x, i) => [x.pin.id, at[i]]));
      const wv = props.current.wave, hz = props.current.heart;
      if (wv !== undefined && waveAt.current?.start !== wv) {
        const rel = (lon: number) => { let r = lon * D - v.lon; r = ((r + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return r; };
        const order = [...props.current.pins].sort((x, y) => rel(x.lon) - rel(y.lon));
        waveAt.current = { start: wv, at: new Map(order.map((pin, i) => [pin.id, wv + (i * WAVE_MS) / Math.max(1, order.length - 1)])) };
      }
      let heartAt: { x: number; y: number; d: number } | undefined;
      for (const [i, { pin, q }] of shown.entries()) {
        const d = q[2], px = at[i].x;
        let py = at[i].y;
        if (dropIn && !reduceMotion()) {
          // each pin drops in at its own moment: about a second for all of them
          const idx = props.current.pins.indexOf(pin), appear = born.current + (idx * 1000) / Math.max(1, props.current.pins.length);
          if (now < appear) continue;
          const k = Math.min(1, (now - appear) / 260);
          py -= (1 - k) * 22;
        }
        // a legend filter dims every other kind of marker
        const dim = props.current.only && stateOf(pin) !== props.current.only ? 0.25 : 1;
        const op0 = v.opacity; v.opacity = op0 * dim;
        const base = (pin.big ? 9.5 : 7.5) * (pin.id === sel || pin.id === hz?.id ? 1.35 : 1) * mini;
        const s = 1 + 0.12 * Math.sin(pulse * Math.PI * 2);
        // v16: still grey until the wave reaches it
        const unlit = wv !== undefined && now < (waveAt.current?.at.get(pin.id) ?? 0);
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
      // the heart and its one name label, a pill beside it, clear of the other markers
      if (hz && heartAt) {
        const r = 8.5 * Math.max(mini, 0.7);
        ctx.globalAlpha = v.opacity;
        drawHeart(ctx, heartAt.x, heartAt.y, r, now / 1000, { still: reduceMotion(), beat: reduceMotion() ? undefined : (now - hz.at) / BEAT_MS });
        ctx.font = '600 12px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(hz.label).width, pw = tw + 20, ph = 24, gap = r * 2.6;
        const others = [...placed.current].filter(([id]) => id !== hz.id).map(([, q]) => q);
        // v17: beside the heart on the side towards the globe's middle, never past the globe's edge
        const right = { x: heartAt.x + gap, y: heartAt.y - ph / 2 }, left = { x: heartAt.x - gap - pw, y: heartAt.y - ph / 2 };
        const inward = heartAt.x > cx ? [left, right] : [right, left];
        const vert = heartAt.y > cy ? [{ x: heartAt.x - pw / 2, y: heartAt.y - gap - ph }, { x: heartAt.x - pw / 2, y: heartAt.y + gap }]
          : [{ x: heartAt.x - pw / 2, y: heartAt.y + gap }, { x: heartAt.x - pw / 2, y: heartAt.y - gap - ph }];
        const spots = [...inward, ...vert, { ...inward[0], y: inward[0].y - ph / 2 - 6 }, { ...inward[0], y: inward[0].y + ph / 2 + 6 }];
        const edge = Math.min(R, Math.min(w, h) / 2) - 3;
        const inside = (b: { x: number; y: number }) => [[b.x, b.y], [b.x + pw, b.y], [b.x, b.y + ph], [b.x + pw, b.y + ph]]
          .every(([px, py]) => Math.hypot(px - cx, py - cy) <= edge && px >= 2 && px <= w - 2 && py >= 2 && py <= h - 2);
        const clear = (b: { x: number; y: number }) => !others.some(q => q.x > b.x - 9 && q.x < b.x + pw + 9 && q.y > b.y - 9 && q.y < b.y + ph + 9);
        const b = spots.find(sp => inside(sp) && clear(sp)) ?? spots.find(inside) ?? inward[0];
        ctx.globalAlpha = v.opacity * 0.92; ctx.fillStyle = '#0b0a12';
        ctx.beginPath(); ctx.roundRect(b.x, b.y, pw, ph, ph / 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,46,126,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.globalAlpha = v.opacity; ctx.fillStyle = LOOK.cream; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(hz.label, b.x + 10, b.y + ph / 2 + 0.5);
        canvas.current!.dataset.label = `${Math.round(b.x)},${Math.round(b.y)},${Math.round(pw)},${Math.round(ph)}`;
        canvas.current!.dataset.heart = `${Math.round(heartAt.x)},${Math.round(heartAt.y)}`;
      }
      // bursts: the match celebration's pink ring, expanding and fading
      bursts.current = bursts.current.filter(b => now - b.t0 < 1400);
      for (const b of bursts.current) {
        const pin = props.current.pins.find(x => x.id === b.id);
        if (!pin) continue;
        const [x, y, d] = p(...vecOf(pin.lat, pin.lon));
        if (d <= 0) continue;
        const t = (now - b.t0) / 1400;
        ctx.globalAlpha = v.opacity * (1 - t);
        ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 3 * (1 - t) + 0.5;
        ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R, (10 + t * 70) * mini, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // the poster's flat chart tilts into the globe: start tipped back from the poster's centre point and ease
    // down to face it, zoomed so every ring fits
    const v = view.current, t0 = performance.now();
    const goal = fitView(centre, props.current.pins);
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
    const down = (e: PointerEvent) => {
      if (props.current.locked) return;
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
        v.zoom = Math.max(0.7, Math.min(3.5, zoom0 * Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1)));
        return;
      }
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) moved = true;
      v.lon -= dx / R; v.lat = Math.max(-80 * D, Math.min(80 * D, v.lat + dy / R));
      const dt = Math.max(1, now - lastMove); lastMove = now;
      v.vLon = -dx / R / dt; v.vLat = dy / R / dt;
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
        if (best) props.current.onPick(best.id); else props.current.onTapEmpty();
      }
      if (pointers.size === 0) start = null;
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
      <ul className="sr-only" aria-label="Places on the globe">
        {pins.map(p => <li key={p.id}><button className="globe-pin" data-id={p.id} data-state={stateOf(p)} onClick={() => onPick(p.id)}>{p.name}</button></li>)}
      </ul>
    </div>
  );
});
