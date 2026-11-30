// The explore globe (speclet v6): a 3D globe of faded land dots with a pulsing pink ring for each place still
// to explore. Drawn on a canvas each frame, with the land's unit vectors worked out once, so it stays smooth on
// phones. Drag to rotate (with inertia), pinch to zoom, slow idle spin until the first touch.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { LOOK } from '../lib/shape/chart';

export type GlobePin = { id: number; lat: number; lon: number; name: string; big: boolean; one?: boolean };
export type GlobeHandle = {
  /** Turn the globe to centre a place. */
  flyTo: (id: number, ms?: number) => Promise<void>;
  /** Spin fast, slow down over about four seconds and settle on this place. */
  spinTo: (id: number) => Promise<void>;
  /** A burst on a ring (the match celebration). */
  burst: (id: number) => void;
};

const D = Math.PI / 180;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// land dot colours per brightness band as 32-bit pixels (little-endian RGBA, not premultiplied): cream at 6–27%
const BAND_PIXEL = new Uint32Array([0, 1, 2, 3].map(bi => ((Math.round((0.06 + bi * 0.07) * 255) << 24) | (232 << 16) | (240 << 8) | 244) >>> 0));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Where the globe opens (v8): facing the centre point (radians), zoomed in until the farthest ring sits near the
 * edge. With no centre, the old view. Rings beyond a quarter of the globe can't all show at once: no zoom then.
 */
export function fitView(centre: { lat: number; lon: number } | undefined, pins: { lat: number; lon: number }[]) {
  if (!centre) return { lat: 28 * D, lon: 0, zoom: 1 };
  const c = [Math.cos(centre.lat * D) * Math.cos(centre.lon * D), Math.cos(centre.lat * D) * Math.sin(centre.lon * D), Math.sin(centre.lat * D)];
  let far = 0;
  for (const p of pins) {
    const v = [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)];
    far = Math.max(far, Math.acos(Math.max(-1, Math.min(1, c[0] * v[0] + c[1] * v[1] + c[2] * v[2]))));
  }
  const zoom = far >= Math.PI / 2 || far < 1e-6 ? (far < 1e-6 ? 3.5 : 1) : Math.max(1, Math.min(3.5, 0.85 / Math.sin(far)));
  return { lat: centre.lat * D, lon: centre.lon * D, zoom };
}

export const Globe = forwardRef<GlobeHandle, {
  land: ArrayLike<number>; pins: GlobePin[]; selected?: number;
  onPick: (id: number) => void; onTapEmpty: () => void; label: string;
  /** v8: open facing the poster's centre point, zoomed so every ring fits (no lens on the 3D globe). */
  centre?: { lat: number; lon: number };
}>(function Globe({ land, pins, selected, onPick, onTapEmpty, label, centre }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // view: the centre of the globe (lat, lon in radians) and zoom
  const view = useRef({ lat: 89 * D, lon: 0, zoom: 1.15, vLon: 0, vLat: 0, idle: true, opacity: 1 });
  const anim = useRef<((t: number) => boolean) | null>(null);
  const bursts = useRef<{ id: number; t0: number }[]>([]);
  const props = useRef({ pins, selected, onPick, onTapEmpty });
  props.current = { pins, selected, onPick, onTapEmpty };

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
      for (const pin of props.current.pins) {
        const [x, y, d] = p(...vecOf(pin.lat, pin.lon));
        if (d <= 0) continue;
        const px = cx + x * R, py = cy + y * R;
        const base = (pin.big ? 9.5 : 7.5) * (pin.id === sel ? 1.35 : 1);
        const s = 1 + 0.12 * Math.sin(pulse * Math.PI * 2);
        ctx.globalAlpha = v.opacity * (0.55 + 0.45 * d) * (pin.big ? 1 : 0.88);
        ctx.strokeStyle = LOOK.pink; ctx.lineWidth = pin.big ? 2.4 : 2;
        ctx.beginPath(); ctx.arc(px, py, base * s, 0, Math.PI * 2); ctx.stroke();
        // v7 state marker: ◉ (one of you has been) carries a white centre dot, ○ (neither yet) stays hollow
        if (pin.one) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill(); }
        if (pin.id === sel) { ctx.globalAlpha = v.opacity * 0.25; ctx.fillStyle = LOOK.pink; ctx.beginPath(); ctx.arc(px, py, base * 2.2, 0, Math.PI * 2); ctx.fill(); }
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
        ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R, 10 + t * 70, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // the poster's flat chart tilts into the globe: start tipped back from the poster's centre point and ease
    // down to face it, zoomed so every ring fits
    const v = view.current, t0 = performance.now();
    const goal = fitView(centre, props.current.pins);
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
        const { R, cx, cy } = geometry(), p = projector();
        let best: { id: number; dist: number } | null = null;
        for (const pin of props.current.pins) {
          const [px, py, d] = p(...vecOf(pin.lat, pin.lon));
          if (d <= 0) continue;
          const dist = Math.hypot(cx + px * R - x, cy + py * R - y);
          if (dist < 26 && (!best || dist < best.dist)) best = { id: pin.id, dist };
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
    const turnTo = (id: number, ms: number, extraTurns: number, ease: (t: number) => number) => new Promise<void>(resolve => {
      const pin = props.current.pins.find(p => p.id === id);
      if (!pin) { resolve(); return; }
      const v = view.current; v.idle = false; v.vLon = 0; v.vLat = 0;
      const from = { lat: v.lat, lon: v.lon };
      let toLon = pin.lon * D;
      // the shortest way round, plus any extra turns for a spin
      while (toLon - from.lon > Math.PI) toLon -= 2 * Math.PI;
      while (toLon - from.lon < -Math.PI) toLon += 2 * Math.PI;
      toLon += extraTurns * 2 * Math.PI;
      const toLat = Math.max(-70 * D, Math.min(70 * D, pin.lat * D));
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
      spinTo: async id => {
        if (reduceMotion()) {
          // reduced motion: a short fade straight to the chosen place
          const v = view.current;
          for (let i = 0; i <= 10; i++) { v.opacity = 1 - i / 10; await new Promise(r => setTimeout(r, 15)); }
          await turnTo(id, 1, 0, x => x);
          for (let i = 0; i <= 10; i++) { v.opacity = i / 10; await new Promise(r => setTimeout(r, 15)); }
          return;
        }
        await turnTo(id, 4000, -3, easeOut);
      },
      burst: id => { bursts.current.push({ id, t0: performance.now() }); },
    };
  }, []);

  return (
    <div className="globe-wrap">
      <canvas ref={canvas} className="globe" role="img" aria-label={label} />
      {/* the same places as buttons, for screen readers and keyboards */}
      <ul className="sr-only" aria-label="Places on the globe">
        {pins.map(p => <li key={p.id}><button className="globe-pin" data-id={p.id} data-state={p.one ? 'one' : 'neither'} onClick={() => onPick(p.id)}>{p.name}</button></li>)}
      </ul>
    </div>
  );
});
