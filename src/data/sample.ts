// A made-up couple's places, used for the landing loop and the link preview image. Not anyone's data.
import type { Place } from '../lib/shape/polygon';

const P = (id: number, name: string, lat: number, lon: number, cc: string): Place => ({ id, name, lat, lon, cc, admin: '' });

export const SAMPLE_A: Place[] = [P(1, 'Goa', 15.5, 73.83, 'IN'), P(2, 'Vienna', 48.21, 16.37, 'AT'), P(3, 'Seville', 37.39, -5.99, 'ES'), P(4, 'Portland', 45.52, -122.68, 'US'), P(5, 'Langkawi', 6.35, 99.8, 'MY')];
export const SAMPLE_B: Place[] = [P(1, 'Goa', 15.5, 73.83, 'IN'), P(6, 'Wayanad', 11.69, 76.08, 'IN'), P(7, 'Barcelona', 41.39, 2.17, 'ES'), P(8, 'Yellowstone', 44.46, -110.83, 'US'), P(9, 'Colombo', 6.93, 79.85, 'LK')];

/**
 * The landing page's loop: a made-up couple's world, as the ending shows it. `a` and `b` mark who has been (the two
 * secret worlds before the swap); `state` is the marker once they're put together. Santorini is the next stop.
 */
export type SamplePin = { id: number; name: string; lat: number; lon: number; state: 'together' | 'one' | 'neither'; a?: true; b?: true };
export const SAMPLE_WORLD: SamplePin[] = [
  { id: 101, name: 'Lisbon', lat: 38.72, lon: -9.14, state: 'together', a: true, b: true },
  { id: 102, name: 'Paris', lat: 48.86, lon: 2.35, state: 'together', a: true, b: true },
  { id: 103, name: 'Berlin', lat: 52.52, lon: 13.4, state: 'together', a: true, b: true },
  { id: 104, name: 'Cairo', lat: 30.04, lon: 31.24, state: 'together', a: true, b: true },
  { id: 105, name: 'Goa', lat: 15.5, lon: 73.83, state: 'together', a: true, b: true },
  { id: 106, name: 'Nairobi', lat: -1.29, lon: 36.82, state: 'one', a: true },
  { id: 107, name: 'Zanzibar', lat: -6.16, lon: 39.19, state: 'one', a: true },
  { id: 108, name: 'Dubai', lat: 25.2, lon: 55.27, state: 'one', b: true },
  { id: 109, name: 'Edinburgh', lat: 55.95, lon: -3.19, state: 'one', b: true },
  { id: 110, name: 'Marrakesh', lat: 31.63, lon: -7.99, state: 'neither' },
  { id: 111, name: 'Reykjavik', lat: 64.15, lon: -21.94, state: 'neither' },
  { id: 112, name: 'Cape Town', lat: -33.92, lon: 18.42, state: 'neither' },
  { id: 113, name: 'Santorini', lat: 36.39, lon: 25.46, state: 'neither' },
];
export const SAMPLE_NEXT = 113;
