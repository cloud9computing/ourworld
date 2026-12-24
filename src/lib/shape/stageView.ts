// v19: where the reveal's stage looks on each beat.
import type { WorldFit } from './worldFit';

const D = Math.PI / 180;

/** Where the stage looks: the couple's world, one place, a few places (two answers, a list), or the whole planet. */
export type Aim =
  | { kind: 'home' }
  | { kind: 'place'; id: number }
  | { kind: 'fit'; ids: number[] }
  | { kind: 'world' };

export const aimKey = (a: Aim) => (a.kind === 'place' ? `p${a.id}` : a.kind === 'fit' ? `f${a.ids.join(',')}` : a.kind);

type View = { lat: number; lon: number; zoom: number };

/** How much a place is zoomed in on, relative to the couple's world: a little closer, never a dive. */
export const PLACE_ZOOM = { world: 1.6, region: 1.2, close: 1.15 } as const;
/** How far below the middle a place sits (a fraction of the stage's height), clear of the question over its top. */
export const BELOW = 0.06;
/**
 * A few places keep within this fraction of the stage's height from its middle: the question covers its top and the
 * cards its bottom, so the clear band is the middle half or so.
 */
export const BAND = 0.27;

/** The view (radians, zoom as on the globe: its radius is half the stage's height at zoom 1) for an aim. */
export function stageView(aim: Aim, pins: { id: number; lat: number; lon: number }[], fit: Pick<WorldFit, 'mode' | 'view' | 'centre'>): View {
  const home = fit.view;
  if (aim.kind === 'home') return home;
  if (aim.kind === 'world') return { lat: fit.centre.lat * D, lon: fit.centre.lon * D, zoom: 1 };
  const chosen = pins.filter(p => (aim.kind === 'place' ? p.id === aim.id : aim.ids.includes(p.id)));
  if (!chosen.length) return home;
  const close = home.zoom * PLACE_ZOOM[fit.mode];
  if (chosen.length === 1) return lower({ lat: chosen[0].lat * D, lon: chosen[0].lon * D, zoom: close });
  // a few places: faced from their middle, zoomed out until the farthest keeps to the clear band (two places half a
  // world apart pull right back), but never closer in than a place on its own
  const vs = chosen.map(p => [Math.cos(p.lat * D) * Math.cos(p.lon * D), Math.cos(p.lat * D) * Math.sin(p.lon * D), Math.sin(p.lat * D)]);
  const sum = vs.reduce((m, v) => [m[0] + v[0], m[1] + v[1], m[2] + v[2]], [0, 0, 0]), len = Math.hypot(...sum);
  const c = len > 1e-6 ? sum.map(x => x / len) : vs[0];
  const far = Math.max(...vs.map(v => Math.acos(Math.max(-1, Math.min(1, v[0] * c[0] + v[1] * c[1] + v[2] * c[2])))));
  const zoom = Math.max(0.55, Math.min(close, (2 * BAND) / Math.sin(Math.min(far, 89 * D) || 1e-3)));
  return lower({ lat: Math.asin(c[2]), lon: Math.atan2(c[1], c[0]), zoom });
}

/** Turn the view a little north, so what it faces sits a little below the stage's middle. */
const lower = (v: View): View =>
  ({ ...v, lat: Math.max(-85 * D, Math.min(85 * D, v.lat + Math.asin(Math.min(0.5, BELOW / (0.5 * v.zoom))))) });
