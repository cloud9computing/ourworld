import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { postImage, type PostOptions } from '../lib/post/render';
import { useVideo, videoKey } from '../lib/post/jobs';
import { shareCaption } from '../lib/post/content';

/** How long a tap waits for the video before the still image is shared instead (v16 section 7). */
export const WAIT_MS = 10_000;

export function download(file: File) {
  const url = URL.createObjectURL(file);
  const el = document.createElement('a');
  el.href = url; el.download = file.name;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Shares a file (or saves it where the phone can't share). True once shared; false if cancelled or it failed. */
async function shareFile(file: File, text: string, onError: (m: string) => void, quiet = false): Promise<boolean> {
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text });
    else download(file);
    return true;
  } catch (e) {
    const name = (e as Error).name;
    if (name !== 'AbortError' && !quiet) onError((e as Error).message || 'Something went wrong sharing.');
    return false;
  }
}

/**
 * Share Our World (v16 section 7): the video, made in the background, shared at once when it's ready. Not ready
 * yet: the button fills from left to right as it's wrapped up, then reads "Share Our World" again, and a second tap
 * opens the share sheet (a phone only opens it straight after a tap). After 10 seconds the still image is shared
 * instead, without a word. No video on this phone: the still image. Never a word about the video anywhere.
 */
/** v17 section 5: the link goes on the clipboard in the same tap, before the share sheet; silently skipped where it can't. */
export function copyLink(url: string): Promise<boolean> {
  try {
    const p = navigator.clipboard?.writeText(url);
    return p ? p.then(() => true, () => false) : Promise.resolve(false);
  } catch { return Promise.resolve(false); }
}

export function useWorldShare(o: PostOptions | undefined, onShared?: () => void) {
  const video = useVideo(o);
  const key = o ? videoKey(o) : '';
  const [image, setImage] = useState<{ key: string; file: File } | null>(null);
  const [error, setError] = useState('');
  // waiting: tapped before the video was ready (when); fallback: waited too long, the image goes instead
  const [waiting, setWaiting] = useState<number | null>(null);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    if (!o) return;
    let live = true;
    postImage(o).then(b => { if (live) setImage({ key, file: new File([b], 'our-world.png', { type: 'image/png' }) }); }).catch(() => undefined);
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // what's shown changed: start again
  useEffect(() => { setWaiting(null); setFallback(false); }, [key]);
  const videoFile = useMemo(() => (video.state === 'ready' ? new File([video.blob], 'our-world.mp4', { type: 'video/mp4' }) : null), [video]);
  const imageFile = image?.key === key ? image.file : null;
  // no video on this phone (or it failed): the image is the post
  const noVideo = video.supported === false || video.state === 'failed';
  const file = videoFile ?? (noVideo || fallback ? imageFile : null);
  const caption = o ? shareCaption(o, o.link) : '';
  const latest = useRef({ imageFile, onShared, caption });
  latest.current = { imageFile, onShared, caption };

  // ten seconds after the tap and still no video: share the image instead (quietly back to the button if the phone
  // won't open the share sheet without a fresh tap)
  useEffect(() => {
    if (waiting === null || videoFile) return;
    const t = window.setTimeout(async () => {
      setWaiting(null); setFallback(true);
      const f = latest.current.imageFile;
      if (f && await shareFile(f, latest.current.caption, () => undefined, true)) latest.current.onShared?.();
    }, Math.max(0, waiting + WAIT_MS - Date.now()));
    return () => window.clearTimeout(t);
  }, [waiting, videoFile]);
  // the video's done while we wait: back to "Share Our World", for the second tap
  useEffect(() => { if (videoFile) setWaiting(null); }, [videoFile]);

  const share = async () => {
    setError('');
    if (o) void copyLink(o.link);
    if (!file) { if (waiting === null) setWaiting(Date.now()); return; }
    if (await shareFile(file, caption, setError)) onShared?.();
  };
  const progress = waiting !== null && video.state === 'making' ? video.progress : waiting !== null ? 0 : undefined;
  return { link: o?.link, file, kind: videoFile ? 'video' as const : 'image' as const, wrapping: waiting !== null, progress, share, error };
}

/** The Share Our World button: a progress bar while the video is wrapped up (no other words about it). */
export function ShareButton({ s, label, className = '' }: { s: ReturnType<typeof useWorldShare>; label: string; className?: string }) {
  return (<>
    <button className={`primary share-btn ${s.wrapping ? 'wrapping' : ''} ${className}`} aria-busy={s.wrapping}
      style={s.wrapping ? { ['--p' as string]: `${Math.round((s.progress ?? 0) * 100)}%` } : undefined}
      onClick={() => void s.share()} data-kind={s.file ? s.kind : 'none'}>
      <span>{s.wrapping ? copy.wrappingUp : label}</span>
    </button>
    {s.error && <p className="error center">{s.error}</p>}
  </>);
}

/** The secondary "Copy link" button: reads "Copied" for a moment once the link is on the clipboard. */
export function CopyLinkButton({ link }: { link?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = window.setTimeout(() => setDone(false), 1800); return () => window.clearTimeout(t); }, [done]);
  if (!link) return null;
  return (
    <button className="secondary copy-link" onClick={() => void copyLink(link).then(ok => { if (ok) setDone(true); })} aria-live="polite">
      {done ? copy.copied : copy.copyLink}
    </button>
  );
}
