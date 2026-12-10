// Speclet v15 section 8: the video is made in the background, on the phone, so it's ready by the time we share.
// Stage 1: our world before a decision (starts once every place has its final colour). Stage 2: our next stop (starts
// when the globe lands or the secret picks are revealed; Spin again replaces it). One job works at a time; the others
// wait at the gate, as does every job while the phone is locked or the app is in the background.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { canMakeVideo, postVideo, TooSlow, type PostOptions } from './render';

export type Slot = 'stage1' | 'stage2' | 'sheet';
const PRIORITY: Record<Slot, number> = { sheet: 3, stage2: 2, stage1: 1 };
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
    o.decision?.place.id, o.decision?.how, o.decision?.by, o.decision?.other?.id]);
}

function resolution(): number | undefined {
  try { const r = localStorage.getItem(RES_KEY); return r === '720' ? 720 : r === '1080' ? 1080 : undefined; } catch { return undefined; }
}
function setResolution(r: number) { try { localStorage.setItem(RES_KEY, String(r)); } catch { /* measured again next time */ } }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const hidden = () => typeof document !== 'undefined' && document.hidden;
/** Held while the phone is locked or the app is in the background, or while a more important job is working. */
const blocked = (j: Job) => hidden() || Object.values(jobs).some(o => o && o !== j && !o.cancelled && !o.failed && PRIORITY[o.slot] > PRIORITY[j.slot]);

let supported: Promise<boolean> | undefined;
const canVideo = () => (supported ??= canMakeVideo());

async function work(j: Job) {
  if (!(await canVideo())) { j.failed = true; notify(); return; }
  let res = resolution();
  for (;;) {
    try {
      const blob = await postVideo(j.o, f => { j.progress = f; notify(); }, {
        scale: (res ?? 1080) / 1080,
        gate: async () => { while (blocked(j) && !j.cancelled) await sleep(150); },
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
      if (!j.cancelled) { j.failed = true; notify(); }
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

/** Stop a slot's job (Spin again cancels the next-stop video). */
export function dropVideo(slot: Slot) {
  const cur = jobs[slot];
  if (cur) { cur.cancelled = true; delete jobs[slot]; notify(); }
}

export type VideoStatus = { state: 'ready'; blob: Blob } | { state: 'making'; progress: number } | { state: 'none' };

export function videoStatus(key: string): VideoStatus {
  const blob = done.get(key);
  if (blob) return { state: 'ready', blob };
  const j = Object.values(jobs).find(x => x && x.key === key && !x.cancelled && !x.failed);
  return j ? { state: 'making', progress: j.progress } : { state: 'none' };
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The video for these options, kept up to date; asks for it (in the 'sheet' slot) when nothing is making it. */
export function useVideo(o: PostOptions | undefined, ask = true): VideoStatus & { supported?: boolean } {
  useSyncExternalStore(subscribe, () => version);
  const [ok, setOk] = useState<boolean | undefined>();
  useEffect(() => { canVideo().then(setOk); }, []);
  const key = o ? videoKey(o) : '';
  useEffect(() => {
    if (!o || !ok || !ask) return;
    if (videoStatus(key).state === 'none') wantVideo('sheet', o);
  }, [key, ok, ask]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...(o ? videoStatus(key) : { state: 'none' as const }), supported: ok };
}

// for tests and debugging
export const _jobs = { done, jobs, reset: () => { done.clear(); for (const s of Object.keys(jobs) as Slot[]) dropVideo(s); } };
if (typeof window !== 'undefined') (window as unknown as { __videoJobs?: typeof _jobs }).__videoJobs = _jobs;
