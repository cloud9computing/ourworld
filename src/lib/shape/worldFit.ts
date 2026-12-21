// Speclet v18 Part A: zoom to Our World. How spread out the places are picks the view (World, Region or Close); a
// zoomed view fills about 85% of the frame with our places, with the v8 lens when markers crowd, and up to 8 names.
// Pure geometry, shared by the in-app globe and the shared video.
import { centreOf, lensCurve } from './fit';
import { fitView } from './globeView';
import { landingView, screenOf, type View } from './landing';
import { distanceKm, type LatLon } from './geo';

const D = Math.PI / 180;
export type FitMode = 'world' | 'region' | 'close';
/** Over this spread (km): the World view. */
export const WORLD_KM = 3000;
/** Under this spread (km): the Close view. */
export const CLOSE_KM = 800;
/** A zoomed view's places fill this much of the frame (from the middle to the frame's edge). */
export const FILL = 0.85;
/** The globe's radius as a fraction of the frame's shorter side, at zoom 1 (as the in-app globe draws it). */
export const GLOBE_R = 0.42;
/** The ending's globe frame at 390 px wide (the screen's padding either side): where the spacing is measured. */
export const FRAME_390 = 358;
/** Markers at least this far apart (app px at 390 wide) once the lens is on. */
export const MARKER_SEP = 24;
/** Lens strengths tried in turn (v18 caps the lens at 2). */
export const LENS_K = [0, 0.5, 1, 1.5, 2];
/** The most zoom a view can have (a handful of places in one town). */
export const MAX_ZOOM = 60;
/** Land dot spacing per view (degrees). */
export const DOT_STEP: Record<FitMode, number> = { world: 1.6, region: 0.33, close: 0.1 };

export type FitPlace = LatLon & { id: number; state: 'together' | 'one' | 'neither' | 'grey' };

export type WorldFit = {
  mode: FitMode;
  /** Largest distance (km) from the centre to a place that counts towards the spread. */
  spreadKm: number;
  /** The fitted centre (v8 section 1, degrees). */
  centre: LatLon;
  /** Far-off dreams left out of the spread (still shown, still counted). */
  excluded: number[];
  /** The landing frame: radians and zoom. */
  view: View;
  /** The lens strength (0 in the World view). */
  k: number;
};

/**
 * The spread (A1): the largest great-circle distance from the fitted centre to any place, dreams included, leaving
 * out at most two far-off dreams: a ○ more than 3 times farther from the centre than the next farthest place, that
 * isn't the next stop.
 */
export function spreadOf(places: FitPlace[], nextId?: number): { centre: LatLon; spreadKm: number; excluded: number[] } {
  const c = centreOf(places);
  if (!c) return { centre: { lat: 20, lon: 0 }, spreadKm: 0, excluded: [] };
  const far = places.map(p => ({ p, km: distanceKm(c, p) })).sort((x, y) => y.km - x.km);
  const excluded: number[] = [];
  let i = 0;
  while (excluded.length < 2 && i + 1 < far.length) {
    const { p, km } = far[i];
    if (p.state !== 'neither' || p.id === nextId || km <= 3 * far[i + 1].km) break;
    excluded.push(p.id); i++;
  }
  return { centre: { lat: c.lat, lon: c.lon }, spreadKm: far[i]?.km ?? 0, excluded };
}

export const modeOf = (spreadKm: number): FitMode => (spreadKm > WORLD_KM ? 'world' : spreadKm < CLOSE_KM ? 'close' : 'region');

/** The zoomed frame: facing the middle of the places, zoomed until the farthest sits at 85% of the frame. */
export function zoomedView(places: LatLon[]): View {
  const v = fitView(undefined, places);
  const c = { lat: v.lat / D, lon: v.lon / D };
  const rho = Math.max(...places.map(p => distanceKm(c, p) / 6371), 1e-4);
  return { lat: v.lat, lon: v.lon, zoom: Math.min(MAX_ZOOM, Math.max(1, FILL / (2 * GLOBE_R * Math.sin(Math.min(rho, Math.PI / 2))))) };
}

/** Marker positions (px, from the frame's middle) for a view, in a frame `frame` px across. */
export function framePositions(view: View, places: LatLon[], frame = FRAME_390): { x: number; y: number; d: number }[] {
  const R = frame * GLOBE_R;
  return places.map(p => { const s = screenOf(view, p); return { x: s.x * R, y: s.y * R, d: s.d }; });
}

/** The lens around the frame's middle (A2): `rMax` px is left where it is, nearer points are pushed out. */
export function lensAt(k: number, rMax: number) {
  const f = lensCurve(k);
  return (x: number, y: number): [number, number] => {
    const r = Math.hypot(x, y);
    if (k === 0 || r < 1e-9 || rMax <= 0) return [x, y];
    const s = (f(r / rMax) * rMax) / r;
    return [x * s, y * s];
  };
}
/** The lens undone: where a point on screen was before the lens. */
export function unlensAt(k: number, rMax: number) {
  return (x: number, y: number): [number, number] => {
    const r = Math.hypot(x, y);
    if (k === 0 || r < 1e-9 || rMax <= 0) return [x, y];
    const u = Math.min(r / rMax, (1 + k) / k - 1e-6);
    const s = ((u / (1 + k - k * u)) * rMax) / r;
    return [x * s, y * s];
  };
}

const closest = (pts: { x: number; y: number }[]) => {
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return min;
};

/** Where the lens leaves the farthest place: the radius it is measured against (px from the frame's middle). */
export const lensRadius = (pos: { x: number; y: number }[]) => Math.max(1, ...pos.map(p => Math.hypot(p.x, p.y)));

/** The smallest lens strength at which no two markers are closer than 24 px (A2); the cap otherwise. */
export function chooseK(pos: { x: number; y: number }[], sep = MARKER_SEP): number {
  const rMax = lensRadius(pos);
  for (const k of LENS_K) {
    const lens = lensAt(k, rMax);
    if (closest(pos.map(p => { const [x, y] = lens(p.x, p.y); return { x, y }; })) >= sep) return k;
  }
  return LENS_K[LENS_K.length - 1];
}

/**
 * The whole fit for a couple's world: the mode from the spread, the landing frame (the v17 landing in the World view;
 * the zoomed frame otherwise) and the lens.
 */
export function worldFit(places: FitPlace[], nextId?: number): WorldFit {
  const { centre, spreadKm, excluded } = spreadOf(places, nextId);
  const mode = modeOf(spreadKm);
  const heart = places.find(p => p.id === nextId);
  if (mode === 'world' || places.length < 2) {
    const view = heart ? landingView(heart, places.filter(p => p !== heart)) : fitView(undefined, places);
    return { mode: places.length < 2 && mode !== 'world' ? mode : 'world', spreadKm, centre, excluded, view, k: 0 };
  }
  const inner = places.filter(p => !excluded.includes(p.id));
  const view = zoomedView(inner);
  const pos = framePositions(view, inner).filter(p => p.d > 0);
  return { mode, spreadKm, centre, excluded, view, k: chooseK(pos) };
}

// ---- labels (A3) ----

export type LabelItem = {
  id: number; x: number; y: number; text: string;
  /** Marker radius (px): a label keeps clear of every marker. */
  r: number;
  merged?: boolean; both?: boolean;
  /** Distance from the frame's middle: farther first among the rest. */
  dist: number;
};
export type LabelBox = { x: number; y: number; w: number; h: number };
export type PlacedLabel = LabelBox & { id: number; text: string };
export const LABEL_PX = 10;
export const MAX_LABELS = 8;

const overlaps = (a: LabelBox, b: LabelBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const touchesCircle = (b: LabelBox, cx: number, cy: number, r: number) => {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w)), ny = Math.max(b.y, Math.min(cy, b.y + b.h));
  return Math.hypot(nx - cx, ny - cy) < r;
};

/** Who gets a name, in order: merged places, places both named, then the rest farthest from the middle first. */
export const labelOrder = (items: LabelItem[]) =>
  [...items].sort((a, b) => Number(!!b.merged) - Number(!!a.merged) || Number(!!b.both) - Number(!!a.both) || b.dist - a.dist);

/**
 * Up to `max` names beside their markers, each on whichever side has room: never touching another marker, another
 * label, anything in `avoid` (the next stop's pill) or the frame's edge. Text is never shrunk: a name that won't fit
 * is left out.
 */
export function placeLabels(items: LabelItem[], o: { w: number; h: number; measure: (t: string) => number; avoid?: LabelBox[]; circles?: { x: number; y: number; r: number }[]; max?: number; px?: number; inside?: (b: LabelBox) => boolean }): PlacedLabel[] {
  const px = o.px ?? LABEL_PX, h = Math.round(px * 1.3), gap = 4, pad = 2, out: PlacedLabel[] = [];
  const boxes: LabelBox[] = [...(o.avoid ?? [])];
  for (const it of labelOrder(items)) {
    if (out.length >= (o.max ?? MAX_LABELS)) break;
    const w = Math.ceil(o.measure(it.text));
    const spots: LabelBox[] = [
      { x: it.x + it.r + gap, y: it.y - h / 2, w, h },
      { x: it.x - it.r - gap - w, y: it.y - h / 2, w, h },
      { x: it.x - w / 2, y: it.y - it.r - gap - h, w, h },
      { x: it.x - w / 2, y: it.y + it.r + gap, w, h },
    ];
    const fits = (b: LabelBox) => b.x >= pad && b.y >= pad && b.x + b.w <= o.w - pad && b.y + b.h <= o.h - pad && (!o.inside || o.inside(b))
      && !boxes.some(q => overlaps(b, q)) && ![...items, ...(o.circles ?? [])].some(m => touchesCircle(b, m.x, m.y, m.r + 1));
    const b = spots.find(fits);
    if (!b) continue;
    boxes.push(b);
    out.push({ ...b, id: it.id, text: it.text });
  }
  return out;
}
