import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import type { City } from '../lib/places/index';
import type { ExploreEntry } from '../lib/explore';
import type { Decision } from '../lib/picks';
import type { Counts } from '../lib/post/content';
import { POST_SIZE, type PostFormat, type PostMarker } from '../lib/post/scene';
import { canMakeVideo, drawPost, postAssets, postImage, postVideo, type PostAssets, type PostOptions } from '../lib/post/render';

type Kind = 'video' | 'image';

/**
 * The share sheet (v13 section 5, v14 section 6): Video or Image (Video by default where the phone can make it),
 * Story or Post with a preview of each (the video preview plays the loop, muted), the name switches, Share now and
 * Save. `update`: shared already this session and the post has changed since: the title says "Share the update".
 */
export function ShareSheet({ names, explore, markers, counts, decision, land, isAmbiguous, update, onClose, onShared }: {
  names: [string, string]; explore: ExploreEntry[]; markers: PostMarker[]; counts: Counts; decision?: Decision;
  land: ArrayLike<number>; isAmbiguous: (c: City) => boolean; update?: boolean; onClose: () => void; onShared?: () => void;
}) {
  const [video, setVideo] = useState<boolean | undefined>();
  const [kind, setKind] = useState<Kind>('image');
  const [format, setFormat] = useState<PostFormat>('story');
  const [showNames, setShowNames] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [busy, setBusy] = useState<number | false>(false);
  const [error, setError] = useState('');
  // Video is the default where the phone can make it; otherwise only Image, with no message
  useEffect(() => { canMakeVideo().then(ok => { setVideo(ok); if (ok) setKind('video'); }); }, []);

  const options = (f: PostFormat): PostOptions => ({
    format: f, names, showNames, showPlace, markers, counts, explore, decision, isAmbiguous, land, link: `${location.origin}/s`,
  });
  const title = update ? copy.shareUpdate : decision ? copy.shareNextStop : copy.shareOurWorld;

  const make = async (): Promise<File> => {
    const base = `our-world-${format}`;
    if (kind === 'video') {
      setBusy(0);
      const blob = await postVideo(options(format), f => setBusy(f));
      return new File([blob], `${base}.mp4`, { type: 'video/mp4' });
    }
    setBusy(0);
    return new File([await postImage(options(format))], `${base}.png`, { type: 'image/png' });
  };
  const run = async (share: boolean) => {
    setError('');
    try {
      const file = await make();
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.brand });
      else download(file);
      onShared?.();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong making the post.');
    } finally { setBusy(false); }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="eg-grab" aria-hidden />
        <h2 className="sheet-title">{title}</h2>
        {video && (
          <div className="seg kinds" role="radiogroup" aria-label="Video or image">
            {(['video', 'image'] as Kind[]).map(k => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'video' ? copy.video : copy.image}</button>
            ))}
          </div>
        )}
        <div className="formats">
          {(['story', 'feed'] as PostFormat[]).map(f => (
            <button key={f} className={`format ${format === f ? 'on' : ''}`} aria-pressed={format === f} onClick={() => setFormat(f)}>
              <PostPreview options={options(f)} play={kind === 'video' && format === f} />
              <span>{f === 'story' ? 'Story' : 'Post'}</span>
              <span className="meta">{f === 'story' ? '1080 × 1920' : '1080 × 1350'}</span>
            </button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={showNames} onChange={e => setShowNames(e.target.checked)} /> Show our names</label>
        <label className="check"><input type="checkbox" checked={showPlace} onChange={e => setShowPlace(e.target.checked)} /> Show place names</label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy !== false} onClick={() => run(true)}>
          {busy !== false ? (kind === 'video' ? `${copy.makingVideo} ${Math.round(busy * 100)}%` : 'Making it…') : copy.shareNow}
        </button>
        <button className="secondary" disabled={busy !== false} onClick={() => run(false)}>{copy.save}</button>
      </section>
    </div>
  );
}

/** A small live preview of the post: the first frame, or the loop playing (muted, like the video). */
function PostPreview({ options, play }: { options: PostOptions; play: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<PostAssets | null>(null);
  const key = useMemo(() => JSON.stringify([options.format, options.showNames, options.showPlace, options.decision?.place.id, options.decision?.how, options.counts]), [options]);
  // previews update straight away when a switch changes
  useEffect(() => { let live = true; postAssets(options).then(a => { if (live) setAssets(a); }); return () => { live = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = canvas.current;
    if (!c || !assets) return;
    const { w, h } = POST_SIZE[options.format], scale = c.width / w;
    const ctx = c.getContext('2d')!;
    const draw = (t: number) => { ctx.setTransform(scale, 0, 0, scale, 0, 0); drawPost(ctx, assets, t); };
    if (!play) { draw(0); return; }
    let raf = 0, last = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      // about 20 frames a second is plenty for a thumbnail
      if (now - last > 48) { last = now; draw(((now - t0) / 1000) % 8); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    void h;
    return () => cancelAnimationFrame(raf);
  }, [assets, play]); // eslint-disable-line react-hooks/exhaustive-deps
  const { w, h } = POST_SIZE[options.format];
  return <canvas ref={canvas} className="post-preview" width={240} height={Math.round((240 * h) / w)} data-format={options.format} />;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const el = document.createElement('a');
  el.href = url; el.download = file.name;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
