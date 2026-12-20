// The background video tries again when it fails (Chrome on Android takes the encoder back from a page in the
// background), and only gives up after a few tries.
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = { n: 0, failFirst: 0 };
vi.mock('../src/lib/post/render', () => ({
  TooSlow: class extends Error {},
  canMakeVideo: async () => true,
  postVideo: async (_o: unknown, onProgress?: (f: number) => void) => {
    calls.n++;
    onProgress?.(0.5);
    if (calls.n <= calls.failFirst) throw new DOMException('Codec reclaimed due to inactivity.', 'QuotaExceededError');
    return new Blob(['mp4'], { type: 'video/mp4' });
  },
}));

const { wantVideo, videoStatus, videoKey, _jobs, RETRIES } = await import('../src/lib/post/jobs');
const opts = (id: number) => ({ format: 'story', names: ['A', 'B'], showNames: true, showPlace: true, counts: { together: 1, one: 0, neither: 0 },
  link: 'x', markers: [{ id, lat: 0, lon: 0, state: 'together' }], explore: [] } as never);
const settle = async (key: string) => { for (let i = 0; i < 100 && videoStatus(key).state === 'making'; i++) await new Promise(r => setTimeout(r, 120)); };

describe('the background video', () => {
  afterEach(() => { _jobs.reset(); calls.n = 0; });
  it('tries again after a failure, and is ready in the end', async () => {
    calls.failFirst = 1;
    const o = opts(1); wantVideo('ending', o); await settle(videoKey(o));
    expect(videoStatus(videoKey(o)).state).toBe('ready');
    expect(calls.n).toBe(2);
  });
  it('gives up after a few failed tries', async () => {
    calls.failFirst = 99;
    const o = opts(2); wantVideo('ending', o); await settle(videoKey(o));
    expect(videoStatus(videoKey(o)).state).toBe('failed');
    expect(calls.n).toBe(1 + RETRIES);
  });
});
