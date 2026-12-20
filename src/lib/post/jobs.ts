// Speclet v15 section 8, v16 section 7: the video is made in the background, on the phone, so it's ready by the time
// we share. One stage: it starts once every place has its final state, next stop included, and starts again only if
// what it shows changes. It waits at the gate while the phone is locked or the app is in the background.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { canMakeVideo, postVideo, TooSlow, type PostOptions } from './render';

export type Slot = 'ending';
type Job = { slot: Slot; key: string; o: PostOptions; progress: number; cancelled: boolean; failed?: boolean; started: number };

const RES_KEY = 'ourworld.videoRes';
/** A full encode must take no more than this at 1080×1920; slower phones make every video at 720×1280. */
export const BUDGET_MS = 4000;

const done = new Map<string, Blob>();
const jobs: Partial<Record<Slot, Job>> = {};
const listeners = new Set<() => void>();
let version = 0;
const notify = () => { version++; listeners.forEach(l => l()); };

/** Everything that changes what the video shows: a different key is a different video, so a stale one never matches. */
export function videoKey(o: PostOptions): string {
  return JSON.stringify([o.format, o.names, o.showNames, o.showPlace, o.counts, o.link,
    o.markers.map(m => `${m.id}${m.state[0]}`).join(','), o.explore.map(e => `${e.place.id}${e.went ? 'w' : ''}${e.bothDream ? 'b' : ''}`).join(','),
    o.next?.place.id, o.next?.state, o.next?.bothDream]);
}

function resolution(): number | undefined {
  try { const r = localStorage.getItem(RES_KEY); return r === '720' ? 720 : r === '1080' ? 1080 : undefined; } catch { return undefined; }
}
function setResolution(r: number) { try { localStorage.setItem(RES_KEY, String(r)); } catch { /* measured again next time */ } }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const hidden = () => typeof document !== 'undefined' && document.hidden;
/** Held while the phone is locked or the app is in the background. */
const blocked = () => hidden();

let supported: Promise<boolean> | undefined;
const canVideo = () => (supported ??= canMakeVideo());

/** A video that fails is made again from the start, up to this many more times, once the app is in front again. */
export const RETRIES = 2;

async function work(j: Job) {
  if (!(await canVideo())) { j.failed = true; notify(); return; }
  let res = resolution(), tries = 0;
  for (;;) {
    try {
      const blob = await postVideo(j.o, f => { j.progress = f; notify(); }, {
        scale: (res ?? 1080) / 1080,
        gate: async () => { while (blocked() && !j.cancelled) await sleep(150); },
        cancelled: () => j.cancelled,
        // the first full-size video on this phone is timed: too slow, and every video is made at 720×1280
        budgetMs: res === undefined ? BUDGET_MS : undefined,
      });
      if (res === undefined) setResolution(1080);
      if (j.cancelled) return;
      done.set(j.key, blob);
      // keep a handful: a few switches back and forth shouldn't make the phone start again
      while (done.size > 6) done.delete(done.keys().next().value!);
      if (jobs[j.slot] === j) delete jobs[j.slot];
      notify();
      return;
    } catch (e) {
      if (e instanceof TooSlow) { res = 720; setResolution(720); j.progress = 0; continue; }
      if (j.cancelled) return;
      // Chrome on Android takes the phone's video encoder back from a page in the background (opening another app's
      // share sheet is enough): start again from the first frame once we're in front, rather than give up on video
      if (tries++ < RETRIES) {
        j.progress = 0; notify();
        while (blocked() && !j.cancelled) await sleep(150);
        await sleep(300);
        continue;
      }
      j.failed = true; notify();
      return;
    }
  }
}

/** Ask for a video in a slot. Same video already made or on its way: nothing to do. Otherwise the slot's job (if any) is replaced. */
export function wantVideo(slot: Slot, o: PostOptions) {
  const key = videoKey(o);
  if (done.has(key)) return;
  const cur = jobs[slot];
  if (cur && cur.key === key && !cur.failed) return;
  if (Object.values(jobs).some(j => j && j.key === key && !j.failed && !j.cancelled)) return;
  if (cur) cur.cancelled = true;
  const j: Job = { slot, key, o, progress: 0, cancelled: false, started: Date.now() };
  jobs[slot] = j;
  notify();
  void work(j);
}

/** Stop a slot's job. */
export function dropVideo(slot: Slot) {
  const cur = jobs[slot];
  if (cur) { cur.cancelled = true; delete jobs[slot]; notify(); }
}

export type VideoStatus = { state: 'ready'; blob: Blob } | { state: 'making'; progress: number } | { state: 'failed' } | { state: 'none' };

export function videoStatus(key: string): VideoStatus {
  const blob = done.get(key);
  if (blob) return { state: 'ready', blob };
  const j = Object.values(jobs).find(x => x && x.key === key && !x.cancelled);
  return !j ? { state: 'none' } : j.failed ? { state: 'failed' } : { state: 'making', progress: j.progress };
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The video for these options, kept up to date (the app asks for it; this only watches). */
export function useVideo(o: PostOptions | undefined): VideoStatus & { supported?: boolean } {
  useSyncExternalStore(subscribe, () => version);
  const [ok, setOk] = useState<boolean | undefined>();
  useEffect(() => { canVideo().then(setOk); }, []);
  return { ...(o ? videoStatus(videoKey(o)) : { state: 'none' as const }), supported: ok };
}

// for tests and debugging
export const _jobs = { done, jobs, notify, reset: () => { done.clear(); for (const s of Object.keys(jobs) as Slot[]) dropVideo(s); } };
if (typeof window !== 'undefined') (window as unknown as { __videoJobs?: typeof _jobs }).__videoJobs = _jobs;
