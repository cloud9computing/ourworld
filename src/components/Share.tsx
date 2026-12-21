import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { postImage, type PostOptions } from '../lib/post/render';
import { useVideo, videoKey } from '../lib/post/jobs';
import { shareCaption } from '../lib/post/content';

/**
 * Tapped before the video was ready: as long as the video keeps moving, the button keeps filling. Only when it hasn't
 * moved for this long (or it failed) does the still image take its place, for the next tap: a phone only opens the
 * share sheet straight after a tap, so nothing is ever shared without one.
 */
export const STALL_MS = 20_000;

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
 * Share Our World: the video, made in the background, shared at once when it's ready. Not ready yet: the button fills
 * from left to right as it's wrapped up, then reads "Share Our World" again, and a second tap opens the share sheet
 * (a phone only opens it straight after a tap). The video failed, or stopped moving for 20 seconds: the still image
 * goes instead, on the next tap. No video on this phone: the still image. Never a word about the video anywhere.
 * Nothing goes on the clipboard: on Android that brings up the system's own "copied" bubble with a share button of
 * its own, which shares only the link (and takes us into the background, where the video stops).
 */
export function useWorldShare(o: PostOptions | undefined, onShared?: () => void) {
  const video = useVideo(o);
  const key = o ? videoKey(o) : '';
  const [image, setImage] = useState<{ key: string; file: File } | null>(null);
  const [error, setError] = useState('');
  // waiting: tapped before the video was ready; stalled: the video stopped moving, the image goes instead
  const [waiting, setWaiting] = useState(false);
  const [stalled, setStalled] = useState(false);
  // when the button last became ready for a second tap (for its heartbeat)
  const [ready, setReady] = useState(0);
  const tappedAt = useRef(0);
  // does the browser still let us open the share sheet for the tap that started the wait?
  const tapStillCounts = () => {
    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    return ua ? ua.isActive : Date.now() - tappedAt.current < 1000;
  };
  useEffect(() => {
    if (!o) return;
    let live = true;
    postImage(o).then(b => { if (live) setImage({ key, file: new File([b], 'our-world.png', { type: 'image/png' }) }); }).catch(() => undefined);
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // what's shown changed: start again
  useEffect(() => { setWaiting(false); setStalled(false); }, [key]);
  const videoFile = useMemo(() => (video.state === 'ready' ? new File([video.blob], 'our-world.mp4', { type: 'video/mp4' }) : null), [video]);
  const imageFile = image?.key === key ? image.file : null;
  // no video on this phone (or it failed, after trying again): the image is the post
  const noVideo = video.supported === false || video.state === 'failed';
  const file = videoFile ?? (noVideo || stalled ? imageFile : null);
  const caption = o ? shareCaption(o, o.link) : '';

  // while we wait: any movement in the video restarts the clock; 20 seconds without any, and the image takes over
  const progress = video.state === 'making' ? video.progress : undefined;
  useEffect(() => {
    if (!waiting || videoFile || noVideo) return;
    const t = window.setTimeout(() => { setStalled(true); setWaiting(false); setReady(Date.now()); }, STALL_MS);
    return () => window.clearTimeout(t);
  }, [waiting, progress, videoFile, noVideo]);
  // the video's done (or it can't be) while we wait. If the browser still counts the tap (Chrome: about 5 seconds;
  // Safari: hardly at all), the share sheet opens by itself. If not, the button reads "Share Our World" again and
  // gives one heartbeat (and a short buzz), so the second tap is plain to see.
  const latest = useRef({ caption, onShared });
  latest.current = { caption, onShared };
  useEffect(() => {
    if (!(videoFile || noVideo)) return;
    if (!waiting) return;
    setWaiting(false);
    const f = videoFile ?? imageFile;
    if (f && tapStillCounts()) {
      void shareFile(f, latest.current.caption, () => undefined, true).then(ok => { if (ok) latest.current.onShared?.(); else nudge(); });
    } else nudge();
    function nudge() { setReady(Date.now()); try { navigator.vibrate?.(30); } catch { /* no buzz here */ } }
  }, [videoFile, noVideo]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    setError('');
    if (!file) { setWaiting(true); tappedAt.current = Date.now(); return; }
    if (await shareFile(file, caption, setError)) onShared?.();
  };
  return { file, kind: videoFile ? 'video' as const : 'image' as const, ready, wrapping: waiting, progress: waiting ? progress ?? 0 : undefined, share, error };
}

/** The Share Our World button: a progress bar while the video is wrapped up (no other words about it). */
export function ShareButton({ s, label, className = '' }: { s: ReturnType<typeof useWorldShare>; label: string; className?: string }) {
  // one heartbeat when it's ready for the second tap (keyed, so it plays again each time)
  const beat = s.ready && Date.now() - s.ready < 1500 ? ' ready-beat' : '';
  return (<>
    <button key={s.ready} className={`primary share-btn ${s.wrapping ? 'wrapping' : ''}${beat} ${className}`} aria-busy={s.wrapping}
      style={s.wrapping ? { ['--p' as string]: `${Math.round((s.progress ?? 0) * 100)}%` } : undefined}
      onClick={() => void s.share()} data-kind={s.file ? s.kind : 'none'}>
      <span>{s.wrapping ? copy.wrappingUp : label}</span>
    </button>
    {s.error && <p className="error center">{s.error}</p>}
  </>);
}

