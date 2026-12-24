import { describe, expect, it } from 'vitest';
import { aimKey, stageView, PLACE_ZOOM } from '../src/lib/shape/stageView';

const D = Math.PI / 180;
const fit = { mode: 'world' as const, view: { lat: 30 * D, lon: 20 * D, zoom: 1.1 }, centre: { lat: 30, lon: 20 } };
const pins = [
  { id: 1, lat: 13.08, lon: 80.27 }, // Chennai
  { id: 2, lat: 35.01, lon: 135.77 }, // Kyoto
  { id: 3, lat: 21.03, lon: 105.85 }, // Hanoi
  { id: 4, lat: -13.53, lon: -71.97 }, // Cusco, nearly opposite Hanoi
];

describe('the reveal stage view (v19)', () => {
  it('rests on the couple\'s world, and pulls out to the whole planet for "And there\'s more"', () => {
    expect(stageView({ kind: 'home' }, pins, fit)).toEqual(fit.view);
    expect(stageView({ kind: 'world' }, pins, fit).zoom).toBe(1);
  });

  it('faces one place a little closer in, with the place just below the middle', () => {
    const v = stageView({ kind: 'place', id: 1 }, pins, fit);
    expect(v.zoom).toBeCloseTo(fit.view.zoom * PLACE_ZOOM.world);
    expect(v.lon).toBeCloseTo(80.27 * D);
    expect(v.lat).toBeGreaterThan(13.08 * D);
    expect(v.lat - 13.08 * D).toBeLessThan(5 * D);
  });

  it('faces two places from between them, zoomed out further the further apart they are', () => {
    const near = stageView({ kind: 'fit', ids: [2, 3] }, pins, fit);
    const far = stageView({ kind: 'fit', ids: [3, 4] }, pins, fit);
    expect(near.lon / D).toBeGreaterThan(105);
    expect(near.lon / D).toBeLessThan(136);
    expect(far.zoom).toBeLessThan(near.zoom);
    expect(far.zoom).toBeGreaterThanOrEqual(0.55);
    expect(near.zoom).toBeLessThanOrEqual(fit.view.zoom * PLACE_ZOOM.world);
  });

  it('looks home for a place it doesn\'t have, and names each aim', () => {
    expect(stageView({ kind: 'place', id: 99 }, pins, fit)).toEqual(fit.view);
    expect([aimKey({ kind: 'home' }), aimKey({ kind: 'place', id: 3 }), aimKey({ kind: 'fit', ids: [3, 4] })]).toEqual(['home', 'p3', 'f3,4']);
  });
});
