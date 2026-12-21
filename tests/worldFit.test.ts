import { describe, expect, it } from 'vitest';
import { nudge } from '../src/lib/shape/fit';
import { screenOf } from '../src/lib/shape/landing';
import {
  FRAME_390, GLOBE_R, MARKER_SEP, chooseK, framePositions, lensAt, lensRadius, placeLabels, spreadOf, unlensAt, worldFit, type FitPlace, type LabelItem,
} from '../src/lib/shape/worldFit';

let id = 1;
const P = (lat: number, lon: number, state: FitPlace['state'] = 'one'): FitPlace => ({ id: id++, lat, lon, state });

// fixed test data (v18 section C)
const india = [
  P(28.61, 77.21, 'together'), P(19.08, 72.88), P(12.97, 77.59, 'together'), P(22.57, 88.36, 'neither'), P(26.91, 75.79),
  P(15.45, 73.8, 'together'), P(13.08, 80.27), P(25.32, 83.01, 'neither'), P(34.15, 77.58, 'neither'), P(9.93, 76.27),
  P(17.38, 78.48, 'together'), P(24.58, 73.71, 'neither'), P(31.1, 77.17), P(30.09, 78.27, 'neither'),
];
const kerala = [
  P(9.93, 76.27, 'together'), P(10.09, 77.06), P(9.49, 76.34, 'neither'), P(8.52, 76.94, 'together'), P(11.26, 75.78),
  P(8.73, 76.72, 'neither'), P(11.6, 76.08), P(9.6, 76.43, 'together'),
];
const reykjavik = P(64.15, -21.94, 'neither');
const continents = [P(48.86, 2.35, 'together'), P(40.71, -74.0), P(35.68, 139.69, 'neither'), P(-33.87, 151.21, 'neither'), P(19.08, 72.88, 'together')];
const three = [P(48.86, 2.35, 'together'), P(51.51, -0.13), P(52.37, 4.9, 'neither')];

/** Marker positions as drawn on a 390-wide screen: lens, then nudged apart (v8 section 3). */
function drawn(places: FitPlace[]) {
  const f = worldFit(places);
  const pos = framePositions(f.view, places).filter(p => p.d > 0);
  const lens = lensAt(f.k, lensRadius(pos));
  return { f, at: nudge(pos.map(p => { const [x, y] = lens(p.x, p.y); return { x, y }; }), MARKER_SEP, 30) };
}
const minGap = (pts: { x: number; y: number }[]) => {
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return m;
};

describe('zoom to Our World (v18 A1)', () => {
  it('all in one country opens in the Region view, filling about 85% of the frame', () => {
    const f = worldFit(india);
    expect(f.mode).toBe('region');
    const pos = framePositions(f.view, india);
    const far = Math.max(...pos.map(p => Math.hypot(p.x, p.y)));
    expect(far / (FRAME_390 / 2)).toBeGreaterThan(0.8);
    expect(far / (FRAME_390 / 2)).toBeLessThan(0.9);
  });

  it('no two markers are closer than 20 px at 390 wide', () => {
    for (const set of [india, kerala, three]) expect(minGap(drawn(set).at)).toBeGreaterThanOrEqual(20);
  });

  it('all within about 800 km opens in the Close view', () => {
    expect(worldFit(kerala).mode).toBe('close');
    expect(worldFit(three).mode).toBe('close');
  });

  it('across continents opens in the World view, as before, with no lens', () => {
    const f = worldFit(continents, continents[0].id);
    expect(f.mode).toBe('world');
    expect(f.k).toBe(0);
  });

  it('one far-off dream doesn\'t shrink everyone else\'s world', () => {
    const s = spreadOf([...india, reykjavik]);
    expect(s.excluded).toEqual([reykjavik.id]);
    expect(worldFit([...india, reykjavik]).mode).toBe('region');
  });

  it('a far-off place stays in the spread when it is the next stop, or not a dream', () => {
    expect(worldFit([...india, reykjavik], reykjavik.id).mode).toBe('world');
    const been = { ...reykjavik, id: id++, state: 'one' as const };
    expect(worldFit([...india, been]).mode).toBe('world');
  });

  it('leaves out at most two far-off dreams', () => {
    const far = [P(64.15, -21.94, 'neither'), P(-41.29, 174.78, 'neither'), P(40.71, -74.0, 'neither')];
    const s = spreadOf([...india, ...far]);
    expect(s.excluded.length).toBeLessThanOrEqual(2);
  });

  it('the heart stays in the zoomed frame', () => {
    const f = worldFit(india, india[3].id);
    const s = screenOf(f.view, india[3]);
    expect(Math.hypot(s.x, s.y) * FRAME_390 * GLOBE_R).toBeLessThan(FRAME_390 / 2);
  });
});

describe('lens (v18 A2)', () => {
  it('picks the smallest strength that spaces markers, capped at 2', () => {
    expect(chooseK([{ x: 0, y: 0 }, { x: 100, y: 0 }])).toBe(0);
    expect(chooseK([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 150, y: 0 }])).toBeGreaterThan(0);
    expect(chooseK([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 150, y: 0 }])).toBe(2);
  });
  it('leaves the farthest place where it is and undoes exactly', () => {
    const lens = lensAt(1.5, 100), un = unlensAt(1.5, 100);
    expect(lens(100, 0)[0]).toBeCloseTo(100);
    const [x, y] = lens(20, 30);
    expect(Math.hypot(x, y)).toBeGreaterThan(Math.hypot(20, 30));
    const [a, b] = un(x, y);
    expect(a).toBeCloseTo(20); expect(b).toBeCloseTo(30);
  });
});

describe('labels (v18 A3)', () => {
  const measure = (t: string) => t.length * 6;
  const item = (i: number, x: number, y: number, extra: Partial<LabelItem> = {}): LabelItem => ({ id: i, x, y, r: 8, text: `Place ${i}`, dist: Math.hypot(x - 180, y - 180), ...extra });

  it('never more than 8, and never overlapping a marker or another label', () => {
    const items = Array.from({ length: 30 }, (_, i) => item(i, 30 + (i % 6) * 55, 30 + Math.floor(i / 6) * 60));
    const out = placeLabels(items, { w: 360, h: 360, measure });
    expect(out.length).toBeLessThanOrEqual(8);
    for (const a of out) {
      for (const b of out) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
      for (const m of items) {
        const nx = Math.max(a.x, Math.min(m.x, a.x + a.w)), ny = Math.max(a.y, Math.min(m.y, a.y + a.h));
        expect(Math.hypot(nx - m.x, ny - m.y)).toBeGreaterThanOrEqual(m.r);
      }
    }
  });

  it('names merged places, then places both named, then the farthest', () => {
    const items = [item(1, 180, 180), item(2, 60, 60), item(3, 300, 300, { both: true }), item(4, 100, 250, { merged: true })];
    const out = placeLabels(items, { w: 360, h: 360, measure, max: 2 });
    expect(out.map(l => l.id)).toEqual([4, 3]);
  });

  it('moves a label to the side with room, and leaves it out rather than shrinking it', () => {
    const right = placeLabels([item(1, 340, 100)], { w: 360, h: 360, measure });
    expect(right[0].x + right[0].w).toBeLessThan(340);
    const none = placeLabels([item(1, 180, 180, { text: 'x'.repeat(80) })], { w: 360, h: 360, measure });
    expect(none).toEqual([]);
  });

  it('keeps clear of the next stop\'s pill', () => {
    const out = placeLabels([item(1, 100, 100)], { w: 360, h: 360, measure, avoid: [{ x: 100, y: 80, w: 200, h: 40 }] });
    expect(out[0].x + out[0].w).toBeLessThanOrEqual(100);
  });
});
