import { useEffect, useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { postImage, type PostOptions } from '../lib/post/render';
import { storySvg, STORY, type StoryCard } from '../lib/post/story';
import { loadFontCss, svgToPng } from '../lib/assets';
import { useVideo, videoKey } from '../lib/post/jobs';
import { download } from './PostPreview';

/** Shares files (or saves them where the phone can't share). True once shared; false if cancelled or it failed. */
async function shareFiles(files: File[], onError: (m: string) => void): Promise<boolean> {
  try {
    if (navigator.canShare?.({ files })) await navigator.share({ files, title: copy.brand });
    else files.forEach(download);
    return true;
  } catch (e) {
    const name = (e as Error).name;
    if (name !== 'AbortError') onError((e as Error).message || 'Something went wrong sharing.');
    return false;
  }
}

/**
 * Sharing our world: the video, made in the background, so a tap shares it at once. Until the video is ready the
 * still image stands in (it's made as soon as the screen opens). One tap, one file: no sheet.
 */
export function useWorldShare(o: PostOptions | undefined, onShared?: () => void) {
  const video = useVideo(o);
  const key = o ? videoKey(o) : '';
  const [image, setImage] = useState<{ key: string; file: File } | null>(null);
  const [error, setError] = useState('');
  const [shared, setShared] = useState(false);
  useEffect(() => {
    if (!o) return;
    let live = true;
    postImage(o).then(b => { if (live) setImage({ key, file: new File([b], 'our-world.png', { type: 'image/png' }) }); }).catch(() => undefined);
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const videoFile = useMemo(() => (video.state === 'ready' ? new File([video.blob], 'our-world.mp4', { type: 'video/mp4' }) : null), [video]);
  const file = videoFile ?? (image?.key === key ? image.file : null);
  // a short "Shared." that fades on its own
  useEffect(() => { if (!shared) return; const t = window.setTimeout(() => setShared(false), 2500); return () => window.clearTimeout(t); }, [shared]);
  const share = async () => {
    if (!file) return;
    setError('');
    if (await shareFiles([file], setError)) { setShared(true); onShared?.(); }
  };
  return { file, kind: videoFile ? 'video' as const : 'image' as const, videoComing: !videoFile && video.supported && video.state === 'making', share, error, shared };
}

/** The share button and its one line underneath: getting ready, the image for now, shared, or what went wrong. */
export function ShareButton({ s, label }: { s: ReturnType<typeof useWorldShare>; label: string }) {
  return (<>
    <button className="primary" disabled={!s.file} onClick={() => void s.share()}>{s.file ? label : copy.gettingReady}</button>
    {s.error ? <p className="error center">{s.error}</p>
      : s.shared ? <p className="hint center share-note" role="status">{copy.sharedNote}</p>
        : s.videoComing ? <p className="hint center share-note">{copy.videoComing}</p> : null}
  </>);
}

/** "Share more": the pictures beside our world's video (a match, our happiest), previewed, shared together. */
export function ShareMore({ cards, names, onClose, onShared }: {
  cards: StoryCard[]; names: [string, string]; onClose: () => void; onShared?: () => void;
}) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(cards.map(c => [c.kind, true])));
  const [made, setMade] = useState<Record<string, { file: File; url: string }>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    (async () => {
      const css = await loadFontCss().catch(() => undefined);
      for (const c of cards) {
        const blob = await svgToPng(storySvg(c.content, { names, link: `${location.origin}/s`, fontCss: css }), STORY.w, STORY.h);
        if (!live) return;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        setMade(m => ({ ...m, [c.kind]: { file: new File([blob], `our-${c.kind}.png`, { type: 'image/png' }), url } }));
      }
    })().catch(e => setError((e as Error).message));
    return () => { live = false; urls.forEach(u => URL.revokeObjectURL(u)); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = cards.filter(c => on[c.kind]);
  const files = picked.map(c => made[c.kind]?.file).filter((f): f is File => !!f);
  const ready = picked.length > 0 && files.length === picked.length;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet more-sheet" role="dialog" aria-label={copy.shareMore} onClick={e => e.stopPropagation()}>
        <div className="eg-grab" aria-hidden />
        <div className="pack-top"><button className="link back" onClick={onClose}>← {copy.ourWorldBack}</button></div>
        <h2 className="sheet-title">{copy.shareMore}</h2>
        <div className="more-cards">
          {cards.map(c => (
            <label key={c.kind} className={`more-card ${on[c.kind] ? 'on' : ''}`} data-kind={c.kind}>
              <span className="more-thumb">{made[c.kind] ? <img src={made[c.kind].url} alt={c.content.title} /> : <span className="pack-wait" />}</span>
              <span className="more-label">
                <input type="checkbox" checked={!!on[c.kind]} onChange={e => setOn(o => ({ ...o, [c.kind]: e.target.checked }))} />
                {c.kind === 'match' ? copy.storyMatch : copy.storyMirror}
              </span>
              <span className="pack-sub">{c.content.places.map(p => p.place.name).join(' · ')}</span>
            </label>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={!ready} onClick={async () => { if (await shareFiles(files, setError)) { onShared?.(); onClose(); } }}>
          {!ready ? (picked.length ? copy.gettingReady : copy.pickAPicture) : files.length === 1 ? copy.sharePicture : copy.sharePictures(files.length)}
        </button>
        <button className="secondary" disabled={!ready} onClick={() => { files.forEach(download); onShared?.(); }}>{copy.save}</button>
      </section>
    </div>
  );
}
