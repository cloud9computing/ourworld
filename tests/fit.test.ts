// Speclet v8: fitted view, lens, nudging and outer outlines.
import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import { buildIndex } from '../src/lib/places/index';
import { buildWorld, type PlaceState, type WorldModel } from '../src/lib/shape/world';
import { BIG_R_PX, LENS_STEPS, chooseLens, hull, lensProjection, nudge, MIN_SEP } from '../src/lib/shape/fit';
import { distanceKm, type XY } from '../src/lib/shape/geo';
import { fitView } from '../src/components/Globe';

const index = buildIndex(data as never);
const c = (n: string) => { const x = index.search(n, 1)[0]; if (!x) throw new Error(`no city ${n}`); return x; };
type List = [string, PlaceState][];

function world(a: List, b: List): WorldModel {
  const states = new Map<number, { members: ReturnType<typeof c>[]; state: PlaceState }>();
  const person = (list: List, name: string) => {
    const visited: ReturnType<typeof c>[] = [], dreams: ReturnType<typeof c>[] = [];
    for (const [n, st] of list) {
      const p = c(n); (st === 'neither' ? dreams : visited).push(p);
      if (!states.has(p.id)) states.set(p.id, { members: [p], state: st });
    }
    return { name, visited, dreams };
  };
  return buildWorld(person(a, 'A'), person(b, 'B'), { states: [...states.values()] });
}

const INDIA = {
  a: [['Goa', 'together'], ['Mumbai', 'together'], ['Bengaluru', 'together'], ['Pune', 'together'], ['Delhi', 'one'], ['Jaipur', 'one'], ['Udaipur', 'one'], ['Kochi', 'one'], ['London', 'one'], ['Reykjavik', 'neither'], ['Paris', 'neither']] as List,
  b: [['Goa', 'together'], ['Mumbai', 'together'], ['Bengaluru', 'together'], ['Hyderabad', 'together'], ['Chennai', 'one'], ['Mysuru', 'one'], ['Kolkata', 'one'], ['Varanasi', 'one'], ['Dubai', 'one'], ['Bali', 'neither'], ['Kyoto', 'neither']] as List,
};
const SPREAD = {
  a: [['New York', 'together'], ['London', 'one'], ['Rio de Janeiro', 'one'], ['Mexico City', 'neither']] as List,
  b: [['New York', 'together'], ['Tokyo', 'one'], ['Nairobi', 'one'], ['Sydney', 'neither'], ['Delhi', 'one']] as List,
};
const ONE_COUNTRY = {
  a: [['Rome', 'together'], ['Florence', 'together'], ['Milan', 'one'], ['Venice', 'neither']] as List,
  b: [['Rome', 'together'], ['Naples', 'one'], ['Palermo', 'one'], ['Turin', 'neither']] as List,
};
const ONE_PLACE = { a: [['Lisbon', 'together']] as List, b: [['Lisbon', 'together'], ['Madrid', 'one'], ['Paris', 'one'], ['Rome', 'neither']] as List };
const FAR_DREAM = { a: [['Pune', 'together'], ['Mumbai', 'one'], ['Goa', 'one']] as List, b: [['Pune', 'together'], ['Bengaluru', 'one'], ['Lima', 'neither']] as List };

const px = (p: XY) => ({ x: p.x * BIG_R_PX, y: p.y * BIG_R_PX });
const closest = (w: WorldModel) => {
  const pts = w.dots.map(d => px(d.at!));
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return min;
};
const maxNudge = (w: WorldModel) => Math.max(...w.dots.map(d => { const t = w.project(d); return Math.hypot(t.x - d.at!.x, t.y - d.at!.y) * BIG_R_PX; }));
const corners = (w: WorldModel, which: 'shapeA' | 'shapeB' | 'ours'): XY[] => {
  const s = w[which];
  if (s.kind === 'loop') return s.order.map(o => (o as unknown as { at: XY }).at);
  if (s.kind === 'line') return [s.path[0], s.path[s.path.length - 1]];
  if (s.kind === 'dot') return [s.at];
  return [];
};
/** Inside (or on) a convex polygon given in order. */
const inside = (poly: XY[], p: XY) => {
  if (poly.length < 3) return true;
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const cr = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (Math.abs(cr) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(cr); else if (Math.sign(cr) !== sign) return false;
  }
  return true;
};
const isConvex = (poly: XY[]) => poly.length < 3 || poly.every(p => inside(poly, p)) && hull(poly).length === poly.length;

describe('centre (v8 section 1)', () => {
  it('is the visited place with the smallest total distance to the others', () => {
    const w = world(INDIA.a, INDIA.b);
    const visited = w.dots.filter(d => d.state !== 'neither');
    const total = (p: (typeof visited)[number]) => visited.reduce((s, q) => s + distanceKm(p, q), 0);
    const best = visited.reduce((x, y) => (total(y) < total(x) ? y : x));
    expect(w.lens.centre.lat).toBe(best.lat);
    expect(w.lens.centre.lon).toBe(best.lon);
  });
  it('never moves for a dream', () => {
    const before = world(FAR_DREAM.a, FAR_DREAM.b.filter(([n]) => n !== 'Lima')).lens.centre;
    const after = world(FAR_DREAM.a, FAR_DREAM.b).lens.centre;
    expect([after.lat, after.lon]).toEqual([before.lat, before.lon]);
  });
  it('sits at the middle of the globe, north up', () => {
    const w = world(SPREAD.a, SPREAD.b);
    expect(w.project(w.lens.centre)).toEqual({ x: 0, y: 0 });
    const north = w.project({ lat: w.lens.centre.lat + 1, lon: w.lens.centre.lon });
    expect(Math.abs(north.x)).toBeLessThan(1e-9);
    expect(north.y).toBeLessThan(0);
  });
});

describe('zoom and lens (v8 section 2)', () => {
  it('picks the first lens step that keeps markers 26 px apart, capped at 3', () => {
    for (const cp of [INDIA, SPREAD, ONE_COUNTRY, ONE_PLACE, FAR_DREAM]) {
      const w = world(cp.a, cp.b);
      expect(LENS_STEPS).toContain(w.lens.k);
      expect(w.lens.k).toBeLessThanOrEqual(3);
      // every gentler step was too crowded
      for (const k of LENS_STEPS.filter(k => k < w.lens.k)) {
        const pr = lensProjection({ ...w.lens, k }), pts = w.dots.map(pr);
        const ok = pts.every((p, i) => pts.every((q, j) => i === j || Math.hypot(p.x - q.x, p.y - q.y) >= MIN_SEP));
        expect(ok).toBe(false);
      }
    }
  });
  it('gives a well-spread couple no lens', () => expect(world(SPREAD.a, SPREAD.b).lens.k).toBe(0));
  it('needs the lens for the India-heavy couple', () => expect(world(INDIA.a, INDIA.b).lens.k).toBeGreaterThan(0));
  it('keeps every place inside the frame, far-off dreams included', () => {
    for (const cp of [INDIA, SPREAD, ONE_COUNTRY, ONE_PLACE, FAR_DREAM]) {
      const w = world(cp.a, cp.b);
      for (const d of w.dots) expect(Math.hypot(w.project(d).x, w.project(d).y)).toBeLessThanOrEqual(0.9 + 1e-9);
      for (const d of w.dots) expect(Math.hypot(d.at!.x, d.at!.y)).toBeLessThan(0.97);
    }
    const w = world(FAR_DREAM.a, FAR_DREAM.b);
    expect(w.dots.find(d => d.name === 'Lima')).toBeDefined();
  });
  it('magnifies the middle and squeezes the edge, keeping order', () => {
    const w = world(INDIA.a, INDIA.b);
    const plain = lensProjection({ ...w.lens, k: 0 });
    const gap = (pr: (p: { lat: number; lon: number }) => XY, a: string, b: string) => { const p = pr(c(a)), q = pr(c(b)); return Math.hypot(p.x - q.x, p.y - q.y); };
    // the lens spreads places near the middle and draws places near the edge together
    const middle = gap(w.project, 'Goa', 'Pune') / gap(plain, 'Goa', 'Pune');
    const edge = gap(w.project, 'Reykjavik', 'London') / gap(plain, 'Reykjavik', 'London');
    expect(middle).toBeGreaterThan(1.5);
    expect(edge).toBeLessThan(middle / 2);
  });
  it('gives a single place a sensible view', () => {
    const l = chooseLens(c('Lisbon'), [c('Lisbon')]);
    expect(l.k).toBe(0);
    expect(l.rhoMax).toBeGreaterThan(0);
  });
});

describe('nudging (v8 section 3)', () => {
  it('keeps the India-heavy couple readable: markers 20 px apart, none moved more than 18 px', () => {
    const w = world(INDIA.a, INDIA.b);
    expect(closest(w)).toBeGreaterThanOrEqual(20);
    expect(maxNudge(w)).toBeLessThanOrEqual(18.2 + 1e-6);
  });
  it('never moves a marker more than 70% of the spacing, even when crowded', () => {
    const pts = Array.from({ length: 12 }, (_, i) => ({ x: (i % 3) * 0.001, y: Math.floor(i / 3) * 0.001 }));
    const out = nudge(pts);
    out.forEach((p, i) => expect(Math.hypot(p.x - pts[i].x, p.y - pts[i].y)).toBeLessThanOrEqual(0.7 * MIN_SEP + 1e-9));
  });
  it('leaves markers that are already apart where they are', () => {
    const pts = [{ x: 0, y: 0 }, { x: 0.5, y: 0 }];
    expect(nudge(pts)).toEqual(pts);
  });
  it('draws the shape through the nudged markers', () => {
    const w = world(INDIA.a, INDIA.b);
    if (w.ours.kind !== 'loop') throw new Error('expected an outline');
    const at = (w.ours.order[0] as unknown as { at: XY }).at;
    expect(Math.hypot(w.ours.path[0].x - at.x, w.ours.path[0].y - at.y)).toBeLessThan(1e-9);
  });
});

/** Does the closed polygon cross itself? */
const selfIntersects = (poly: XY[]) => {
  const cross = (a: XY, b: XY, c: XY, d: XY) => {
    const o = (p: XY, q: XY, r: XY) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  const n = poly.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (cross(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return true;
  }
  return false;
};

describe('outlines that hug their places (v10 section 7)', () => {
  for (const [name, cp] of Object.entries({ INDIA, SPREAD, ONE_COUNTRY, ONE_PLACE, FAR_DREAM })) {
    it(`${name}: every outline is a simple shape that never crosses itself`, () => {
      const w = world(cp.a, cp.b);
      for (const which of ['shapeA', 'shapeB', 'ours'] as const) {
        const c = corners(w, which);
        if (c.length >= 3) expect(selfIntersects(c)).toBe(false);
      }
    });
  }
  it('digs in between distant clusters on the India-heavy couple', () => {
    const w = world(INDIA.a, INDIA.b);
    const c = corners(w, 'ours');
    expect(c.length).toBeGreaterThan(hull(c).length); // not just the rubber band
    expect(isConvex(c)).toBe(false);
  });
  it('stops only when no edge qualifies: no edge is 1.5 times the reach of an unused place (unless digging would cross)', () => {
    for (const cp of [INDIA, SPREAD]) {
      const w = world(cp.a, cp.b);
      const c = corners(w, 'ours'), all = w.dots.map(d => d.at!);
      const unused = all.filter(p => !c.some(q => q.x === p.x && q.y === p.y));
      const len = (p: XY, q: XY) => Math.hypot(p.x - q.x, p.y - q.y);
      c.forEach((a, i) => {
        const b = c[(i + 1) % c.length];
        let best: XY | undefined, bestD = Infinity;
        for (const p of unused) { const d = Math.max(len(p, a), len(p, b)); if (d < bestD) { bestD = d; best = p; } }
        if (!best || len(a, b) / bestD < 1.5) return;
        // it qualified, so digging in must have crossed an existing edge
        const tried = [...c.slice(0, i + 1), best, ...c.slice(i + 1)];
        expect(selfIntersects(tried)).toBe(true);
      });
    }
  });
  it('keeps the plain outline for a world of three places', () => {
    const w = world([['Lisbon', 'together'], ['Cairo', 'one']], [['Lisbon', 'together'], ['Tokyo', 'one']]);
    expect(corners(w, 'ours')).toHaveLength(3);
    expect(isConvex(corners(w, 'ours'))).toBe(true);
  });
  it('draws only the marker for a world of one place, and a line for two', () => {
    const w = world(ONE_PLACE.a, ONE_PLACE.b);
    expect(w.shapeA.kind).toBe('dot');
    const two = world([['Lisbon', 'together']], [['Lisbon', 'together'], ['Madrid', 'one']]);
    expect(two.ours.kind).toBe('line');
  });
});

describe('explore globe (v11 section 7)', () => {
  const D = Math.PI / 180;
  const ang = (v: { lat: number; lon: number }, p: { lat: number; lon: number }) => distanceKm({ lat: v.lat / D, lon: v.lon / D }, p) / 6371;
  it('opens facing its rings, zoomed so every ring fits with about 12% margin', () => {
    const pins = [c('Delhi'), c('Chennai'), c('Kolkata'), c('Mumbai')];
    const v = fitView({ lat: 51.5, lon: -0.1 }, pins); // the poster's centre (London) doesn't decide it
    const far = Math.max(...pins.map(p => ang(v, p)));
    expect(far).toBeLessThan(15 * D);
    expect(v.zoom).toBeGreaterThan(2);
    for (const p of pins) expect(Math.sin(ang(v, p)) * v.zoom).toBeLessThanOrEqual(0.88 + 1e-9);
  });
  it('stays at normal zoom when the rings span more than half the globe', () => {
    expect(fitView(undefined, [c('Delhi'), c('Lima')]).zoom).toBe(1);
  });
});
