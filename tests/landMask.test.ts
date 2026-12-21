import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { coastline, decodeMask, detailDots, isLand } from '../src/lib/landMask';

const buf = readFileSync('data/land-mask.bin');
const m = decodeMask(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

describe('land mask (v18 A2)', () => {
  it('knows land from sea', () => {
    for (const [lat, lon] of [[28.6, 77.2], [48.86, 2.35], [-33.9, 151.0], [40.7, -74.0], [64.15, -21.9], [10.0, 76.3]]) expect(isLand(m, lat, lon)).toBe(1);
    for (const [lat, lon] of [[15, 65], [0, -30], [-40, 170], [35, -40], [10, 75.5]]) expect(isLand(m, lat, lon)).toBe(0);
  });
  it('gives finer dots for a region and a coastline for a close view', () => {
    const region = detailDots(m, { lat: 22, lon: 79 }, 18, 0.33);
    expect(region.length / 2).toBeGreaterThan(5000);
    const close = detailDots(m, { lat: 10, lon: 76.4 }, 2.5, 0.1);
    expect(close.length / 2).toBeGreaterThan(500);
    expect(coastline(m, { lat: 10, lon: 76.4 }, 2.5).length / 4).toBeGreaterThan(30);
  });
});
