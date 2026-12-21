import { describe, expect, it } from 'vitest';
import { DRIFT, LOOP_S, POST_LAYOUT, motionAt, postScene, postView, type PostMarker } from '../src/lib/post/scene';

let id = 1;
const M = (name: string, lat: number, lon: number, state: PostMarker['state'] = 'one'): PostMarker => ({ id: id++, name, lat, lon, state });
const india = [M('Delhi', 28.61, 77.21, 'together'), M('Mumbai', 19.08, 72.88), M('Bengaluru', 12.97, 77.59, 'together'), M('Kolkata', 22.57, 88.36, 'neither'),
  M('Jaipur', 26.91, 75.79), M('Goa', 15.45, 73.8, 'together'), M('Chennai', 13.08, 80.27), M('Varanasi', 25.32, 83.01, 'neither'), M('Leh', 34.15, 77.58, 'neither'),
  M('Kochi', 9.93, 76.27), M('Hyderabad', 17.38, 78.48, 'together')];
const leh = india[8];
const g = POST_LAYOUT.story.globe;

describe('the video for a zoomed world (v18 A5)', () => {
  const view = postView(india, leh);
  const scene = (t: number) => postScene({ markers: india, view, globe: g, focusId: leh.id, label: 'Leh' }, t);

  it('is the Region view, with no full turn: a drift of at most 15° either side', () => {
    expect(view.mode).toBe('region');
    let most = 0;
    for (let t = 0; t <= LOOP_S; t += 0.1) most = Math.max(most, Math.abs(motionAt(t, view).spin));
    expect(most).toBeLessThanOrEqual(DRIFT + 1e-9);
    expect(most).toBeGreaterThan(3 * Math.PI / 180);
  });

  it('starts and ends on the landing frame, with the heart in view', () => {
    const a = scene(0), b = scene(LOOP_S - 1e-6);
    const ha = a.items.find(i => i.focus)!, hb = b.items.find(i => i.focus)!;
    expect(ha).toBeTruthy();
    expect(Math.hypot(ha.x - hb.x, ha.y - hb.y)).toBeLessThan(2);
    expect(a.heartShown).toBeGreaterThan(0.9);
  });

  it('keeps names on screen the whole loop, never more than 8, never overlapping', () => {
    for (let t = 0; t < LOOP_S; t += 0.5) {
      const n = scene(t).names;
      expect(n.length).toBeGreaterThan(0);
      expect(n.length).toBeLessThanOrEqual(8);
      for (const a of n) for (const b of n) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
    }
  });

  it('a world across continents still turns once, with no names', () => {
    const wide = [...india, M('Paris', 48.86, 2.35), M('New York', 40.71, -74.0), M('Sydney', -33.87, 151.21)];
    const v = postView(wide, leh);
    expect(v.mode).toBeUndefined();
    expect(postScene({ markers: wide, view: v, globe: g, focusId: leh.id }, 1).names).toEqual([]);
  });
});
