// Speclet v14: drawing the shared post on a canvas, as a still image (the loop's first frame) or as an 8-second MP4
// made on the phone with the browser's video encoder. Nothing is sent anywhere.
import { LOOK } from '../shape/chart';
import { loadCanvasFonts, loadFontCss } from '../assets';
import type { City } from '../places/index';
import type { ExploreEntry } from '../explore';
import { postHighlight, placeName, statsParts, type Counts, type PostStop } from './content';
import { FPS, LOOP_S, POST_LAYOUT, POST_SIZE, postScene, postView, projector, LABEL_SIZE, type PostFormat, type PostMarker, type View } from './scene';
import { postTextSvg, type Measure } from './text';
import { drawHeart } from '../shape/heart';

export type PostOptions = {
  format: PostFormat; names: [string, string]; showNames: boolean; showPlace: boolean;
  markers: PostMarker[]; counts: Counts; explore: ExploreEntry[];
  /** Our next stop, picked by Our World (v16): the heart on the globe and the highlight. None: no highlight. */
  next?: PostStop;
  isAmbiguous: (c: City) => boolean; land: ArrayLike<number>; link: string;
};

/** Everything a frame needs, worked out once: the text layer as an image, the view, the land as unit vectors. */
export type PostAssets = { o: PostOptions; text: HTMLImageElement; view: View; focusId?: number; label?: string; land: Float32Array };

const landCache = new WeakMap<object, Float32Array>();
function landVectors(land: ArrayLike<number>): Float32Array {
  const hit = landCache.get(land as object);
  if (hit) return hit;
  const n = land.length / 2, a = new Float32Array(n * 3), D = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const lon = land[i * 2] * D, lat = land[i * 2 + 1] * D;
    a[i * 3] = Math.cos(lat) * Math.cos(lon); a[i * 3 + 1] = Math.cos(lat) * Math.sin(lon); a[i * 3 + 2] = Math.sin(lat);
  }
  landCache.set(land as object, a);
  return a;
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not draw the post'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Text widths measured with the same font files the post's text layer embeds. */
function canvasMeasure(): Measure {
  const ctx = document.createElement('canvas').getContext('2d')!;
  return (t, font, size) => {
    ctx.font = font === 'serif' ? `italic ${size}px "Post Serif", serif` : `${font === 'sansBold' ? 600 : 400} ${size}px "Post Sans", sans-serif`;
    return ctx.measureText(t).width;
  };
}

export async function postAssets(o: PostOptions, embedFonts = true): Promise<PostAssets> {
  const [fontCss] = await Promise.all([embedFonts ? loadFontCss() : Promise.resolve(undefined), loadCanvasFonts()]);
  const hl = postHighlight({ next: o.next, showPlace: o.showPlace, showNames: o.showNames, names: o.names, isAmbiguous: o.isAmbiguous });
  const text = await loadImage(postTextSvg({ format: o.format, names: o.names, showNames: o.showNames, stats: statsParts(o.counts),
    highlight: hl && { line: hl.line, sub: hl.sub }, link: o.link, fontCss, measure: canvasMeasure() }));
  // our next stop is the one marker with a label (and the heart, even when place names are hidden)
  const focus = hl ? o.markers.find(m => m.id === hl.place.id) ?? o.markers.find(m => Math.abs(m.lat - hl.place.lat) < 0.5 && Math.abs(m.lon - hl.place.lon) < 0.5) : undefined;
  return {
    o, text, view: postView(o.markers, focus), focusId: focus?.id,
    label: hl && o.showPlace ? placeName(hl.place, o.isAmbiguous) : undefined,
    land: landVectors(o.land),
  };
}

const BAND = [0.16, 0.24, 0.32, 0.4].map(a => `rgba(244,240,232,${a})`);

/** One frame of the post at time t (seconds into the loop). */
export function drawPost(ctx: CanvasRenderingContext2D, A: PostAssets, t: number) {
  const { w: W, h: H } = POST_SIZE[A.o.format], g = POST_LAYOUT[A.o.format].globe, k = g.r / 410;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(A.text, 0, 0, W, H);
  const sc = postScene({ markers: A.o.markers, view: A.view, globe: g, focusId: A.focusId, label: A.label }, t);

  // the globe's disc
  const disc = ctx.createRadialGradient(g.cx - g.r * 0.3, g.cy - g.r * 0.3, g.r * 0.1, g.cx, g.cy, g.r);
  disc.addColorStop(0, '#15111f'); disc.addColorStop(1, '#09080f');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(244,240,232,.22)'; ctx.lineWidth = 2 * k; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r - 1, 0, Math.PI * 2); ctx.clip();

  // land for the whole planet, never fading out entirely, so every marker sits on visible land
  const p = projector(A.view, sc.spin, g), a = A.land, dot = Math.max(2.2, (g.r * A.view.zoom) / 165);
  const bands: number[][] = [[], [], [], []];
  for (let i = 0; i < a.length; i += 3) {
    const [x, y, d] = p(a[i], a[i + 1], a[i + 2]);
    if (d <= 0.02) continue;
    bands[d >= 0.75 ? 3 : (d * 4) | 0].push(x, y);
  }
  bands.forEach((pts, b) => {
    ctx.fillStyle = BAND[b];
    for (let j = 0; j < pts.length; j += 2) ctx.fillRect(pts[j] - dot / 2, pts[j + 1] - dot / 2, dot, dot);
  });

  // markers: ★ been together, ◉ to show each other, ○ someday; our next stop is the heart, inside its glow
  const glowDisc = (x: number, y: number, r: number, alpha: number) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,46,126,${alpha})`); gr.addColorStop(1, 'rgba(255,46,126,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  // v17: markers about 1.5 to 2 times their in-app size: ✦ about 26 px across, rings about 22 px, the heart about
  // 40 px with its glow
  for (const m of [...sc.items].sort((u, v) => Number(u.focus) - Number(v.focus))) {
    const fade = 0.6 + 0.4 * m.depth;
    ctx.globalAlpha = fade;
    if (m.focus) {
      ctx.globalAlpha = sc.heartShown;
      glowDisc(m.x, m.y, 46 * k, 0.32 + 0.3 * sc.pulse);
      ctx.globalAlpha = 0.45 * sc.heartShown; ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 2 * k;
      for (const rr of [28, 40]) { ctx.beginPath(); ctx.arc(m.x, m.y, rr * k * (1 + 0.06 * sc.pulse), 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = sc.heartShown;
      // the glints twinkle on the glow's beat (both every 2 seconds), so the loop stays seamless
      drawHeart(ctx, m.x, m.y, 17 * k, t);
      continue;
    }
    if (m.state === 'together') {
      glowDisc(m.x, m.y, 22 * k, 0.6 * m.glow);
      const r = 13 * k, b = r * 0.24;
      ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.moveTo(m.x, m.y - r); ctx.lineTo(m.x + b, m.y - b); ctx.lineTo(m.x + r, m.y); ctx.lineTo(m.x + b, m.y + b);
      ctx.lineTo(m.x, m.y + r); ctx.lineTo(m.x - b, m.y + b); ctx.lineTo(m.x - r, m.y); ctx.lineTo(m.x - b, m.y - b); ctx.closePath(); ctx.fill();
    } else {
      const r = 9.5 * k;
      ctx.fillStyle = LOOK.frameFill; ctx.beginPath(); ctx.arc(m.x, m.y, r + 2.5 * k, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = LOOK.pink; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, Math.PI * 2); ctx.stroke();
      // ◉: a white centre dot, as in the app and the legend
      if (m.state === 'one') { ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(m.x, m.y, 4 * k, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // the one label, a pill beside the heart, clear of every other marker
  const pill = (x0: number, y0: number, w: number, h: number, text: string, alpha: number, heart = false) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(11,10,18,.9)'; ctx.beginPath(); ctx.roundRect(x0, y0, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,46,126,.75)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = `600 ${LABEL_SIZE}px "Post Sans", Inter, sans-serif`;
    ctx.fillStyle = LOOK.cream; ctx.textBaseline = 'middle';
    if (heart) {
      // the fixed note: a small heart, then the name
      const hr = LABEL_SIZE * 0.36, tw = ctx.measureText(text).width, x = x0 + (w - (hr * 2 + 10 + tw)) / 2;
      ctx.globalAlpha = alpha; drawHeart(ctx, x + hr, y0 + h / 2 + 1, hr, 0, { still: true, alpha, sparkle: false });
      ctx.globalAlpha = alpha; ctx.fillStyle = LOOK.cream; ctx.textAlign = 'left'; ctx.fillText(text, x + hr * 2 + 10, y0 + h / 2 + 1);
    } else { ctx.textAlign = 'center'; ctx.fillText(text, x0 + w / 2, y0 + h / 2 + 1); }
    ctx.globalAlpha = 1;
  };
  if (sc.label) pill(sc.label.box.x0, sc.label.box.y0, sc.label.box.w, sc.label.box.h, sc.label.text, Math.min(1, (sc.heartShown - 0.5) * 4));
  // while the heart is round the back: a fixed "♥ place" note beside the globe, fading the other way
  // (a crossfade with the label at the same moment, so the two never show together)
  const note = Math.min(1, Math.max(0, (0.5 - sc.heartShown) * 4));
  if (A.label && note > 0) {
    ctx.font = `600 ${LABEL_SIZE}px "Post Sans", Inter, sans-serif`;
    const w = ctx.measureText(A.label).width + LABEL_SIZE * 0.72 + 10 + 40, h = LABEL_SIZE + 22;
    pill(Math.min(W - 40 - w, g.cx + g.r * 0.62), g.cy - g.r - h / 2 + 30 * k, w, h, A.label, note, true);
  }
}

/** The still image: the loop's first frame. */
export async function postImage(o: PostOptions): Promise<Blob> {
  const A = await postAssets(o);
  const { w, h } = POST_SIZE[o.format];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  drawPost(c.getContext('2d')!, A, 0);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not make the image'))), 'image/png'));
}

/** Can this phone encode the video? (H.264 at the post's size.) Without it, the share sheet offers only Image. */
export async function canMakeVideo(format: PostFormat = 'story'): Promise<boolean> {
  try {
    if (typeof VideoEncoder === 'undefined') return false;
    const { w, h } = POST_SIZE[format];
    const s = await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: w, height: h, bitrate: 6_000_000, framerate: FPS });
    return !!s.supported;
  } catch { return false; }
}

/** Thrown when this phone encodes too slowly at full size: the video is made at 720×1280 instead (v15 section 8). */
export class TooSlow extends Error { name = 'TooSlow'; }

export type VideoRun = {
  /** 1 for 1080 wide, 2/3 for 720 wide: the whole frame (text included) is drawn scaled. */
  scale?: number;
  /** Awaited before each frame: holds the job while the phone is locked or another job goes first. */
  gate?: () => Promise<void>;
  /** Checked before each frame: true stops the job (it throws an AbortError). */
  cancelled?: () => boolean;
  /** Full-size encodes that would take longer than this (projected from the first second of video) throw TooSlow. */
  budgetMs?: number;
};

/** The video: 8 seconds at 30 fps, one slow full turn that returns exactly to its first frame. MP4 (H.264), no sound. */
export async function postVideo(o: PostOptions, onProgress?: (f: number) => void, run: VideoRun = {}): Promise<Blob> {
  const A = await postAssets(o);
  const { w, h } = POST_SIZE[o.format], scale = run.scale ?? 1;
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const ctx = c.getContext('2d')!;
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource } = await import('mediabunny');
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(c, { codec: 'avc', bitrate: scale < 1 ? 3_500_000 : 6_000_000, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();
  const frames = LOOP_S * FPS;
  // only the time spent working counts towards the budget (not time held at the gate)
  let busy = 0;
  try {
    for (let i = 0; i < frames; i++) {
      if (run.gate) await run.gate();
      if (run.cancelled?.()) throw new DOMException('Cancelled', 'AbortError');
      const t0 = performance.now();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawPost(ctx, A, i / FPS);
      await source.add(i / FPS, 1 / FPS);
      busy += performance.now() - t0;
      if (run.budgetMs && i + 1 === FPS && (busy * frames) / FPS > run.budgetMs) throw new TooSlow('Encoding is slow on this phone');
      onProgress?.((i + 1) / frames);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  }
  return new Blob([output.target.buffer!], { type: 'video/mp4' });
}
