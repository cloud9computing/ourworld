// Speclet v17 section 1: the globe settles with the heart fully in view.
import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import { buildIndex } from '../src/lib/places/index';
import { heartInView, landingView, screenOf, upperTwoThirds } from '../src/lib/shape/landing';

const index = buildIndex(data as never);
const c = (n: string) => { const x = index.search(n, 1)[0]; if (!x) throw new Error(n); return { lat: x.lat, lon: x.lon }; };
const india = ['Delhi', 'Mumbai', 'Goa', 'Jaipur', 'Chennai', 'Bengaluru', 'Kolkata'].map(c);

describe('the landing view (v17 section 1)', () => {
  it('a distant next stop (Auckland, with places in India): the heart well inside the edge, in the upper two-thirds, and the places shown', () => {
    const heart = c('Auckland'), v = landingView(heart, india), s = screenOf(v, heart);
    expect(heartInView(s)).toBe(true);
    expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(0.75);
    expect(upperTwoThirds(s)).toBe(true);
    expect(india.filter(p => screenOf(v, p).d > 0.1).length).toBeGreaterThanOrEqual(5);
  });
  it('Auckland with places round the Pacific (the case from a phone): the heart in the upper two-thirds, not on the lower edge', () => {
    const pacific = ['Tokyo', 'Seoul', 'Kyoto', 'Hong Kong', 'Manila', 'Sydney', 'Vancouver', 'San Francisco', 'Los Angeles', 'Bali'].map(c);
    const heart = c('Auckland'), v = landingView(heart, pacific), s = screenOf(v, heart);
    expect(heartInView(s)).toBe(true);
    expect(upperTwoThirds(s)).toBe(true);
    expect(pacific.filter(p => screenOf(v, p).d > 0.05).length).toBeGreaterThanOrEqual(5);
  });
  for (const n of ['Delhi', 'Reykjavik', 'Kyoto', 'Cape Town']) {
    it(`${n}: the heart in view`, () => {
      const heart = c(n), s = screenOf(landingView(heart, india), heart);
      expect(heartInView(s)).toBe(true);
    });
  }
});
