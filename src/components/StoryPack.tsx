import { useEffect, useMemo, useState } from 'react';
import { copy } from '../data/copy';
import type { City } from '../lib/places/index';
import type { ExploreEntry } from '../lib/explore';
import type { Decision } from '../lib/picks';
import type { Counts } from '../lib/post/content';
import type { PostMarker } from '../lib/post/scene';
import { postImage, type PostOptions } from '../lib/post/render';
import { storySvg, STORY, type StoryCard, type StoryKind } from '../lib/post/story';
import { loadFontCss, svgToPng } from '../lib/assets';
import { useVideo } from '../lib/post/jobs';
import { PostPreview, download } from './PostPreview';

const LABEL: Record<StoryKind, string> = {
  world: copy.storyWorld, match: copy.storyMatch, discovery: copy.storyDiscovery, mirror: copy.storyMirror, next: copy.storyNext,
};

/**
 * The story pack (v15 section 7): up to five 1080×1920 cards, each with its own switch, a preview, and its own
 * Share and Save. "Share all" shares the cards that are on, in order. Every file is made as the pack opens, so a
 * tap shares straight away; the video comes from the background job, and until it's ready the image stands in.
 */
export function StoryPack({ names, explore, markers, counts, decision, land, isAmbiguous, cards, update, onClose, onShared }: {
  names: [string, string]; explore: ExploreEntry[]; markers: PostMarker[]; counts: Counts; decision?: Decision;
  land: ArrayLike<number>; isAmbiguous: (c: City) => boolean; cards: StoryCard[]; update?: boolean;
  onClose: () => void; onShared?: () => void;
}) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(cards.map(c => [c.kind, c.on])));
  const [showNames, setShowNames] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [kind, setKind] = useState<'video' | 'image'>('image');
  const [chosen, setChosen] = useState(false);
  const [error, setError] = useState('');
  const [files, setFiles] = useState<Partial<Record<StoryKind, { key: string; file: File; url: string }>>>({});

  const options: PostOptions = useMemo(() => ({
    format: 'story', names, showNames, showPlace, markers, counts, explore, decision, isAmbiguous, land, link: `${location.origin}/s`,
  }), [names, showNames, showPlace, markers, counts, explore, decision, isAmbiguous, land]);
  const video = useVideo(options);
  // the video becomes ready while we're looking: the choice switches to Video (and the preview plays), without sharing
  useEffect(() => { if (video.state === 'ready' && !chosen) setKind('video'); }, [video.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const videoFile = useMemo(() => (video.state === 'ready' ? new File([video.blob], 'our-world.mp4', { type: 'video/mp4' }) : null), [video]);

  // every card's image, made as soon as the pack opens (and again when a switch changes what it shows)
  const keyOf = (k: StoryKind) => JSON.stringify([k, showNames, showPlace, k === 'world' ? options.decision?.place.id : cards.find(c => c.kind === k)?.content]);
  useEffect(() => {
    let live = true;
    (async () => {
      const css = await loadFontCss().catch(() => undefined);
      for (const c of cards) {
        const key = keyOf(c.kind);
        if (files[c.kind]?.key === key) continue;
        const blob = c.kind === 'world' ? await postImage(options)
          : await svgToPng(storySvg(c.content!, { names: showNames ? names : undefined, link: `${location.origin}/s`, fontCss: css, showPlace }), STORY.w, STORY.h);
        if (!live) return;
        const file = new File([blob], `our-${c.kind}.png`, { type: 'image/png' });
        setFiles(f => ({ ...f, [c.kind]: { key, file, url: URL.createObjectURL(blob) } }));
      }
    })().catch(e => setError((e as Error).message));
    return () => { live = false; };
  }, [showNames, showPlace, options]); // eslint-disable-line react-hooks/exhaustive-deps

  const fileFor = (k: StoryKind): File | undefined => (k === 'world' && kind === 'video' && videoFile ? videoFile : files[k]?.key === keyOf(k) ? files[k]!.file : undefined);
  const picked = cards.filter(c => on[c.kind]);
  const pickedFiles = picked.map(c => fileFor(c.kind)).filter((f): f is File => !!f);
  const allReady = picked.length > 0 && pickedFiles.length === picked.length;

  const share = async (fs: File[]): Promise<boolean> => {
    setError('');
    try {
      if (navigator.canShare?.({ files: fs })) await navigator.share({ files: fs, title: copy.brand });
      else fs.forEach(download);
      onShared?.();
      return true;
    } catch (e) {
      const name = (e as Error).name;
      if (name !== 'AbortError') setError((e as Error).message || 'Something went wrong sharing.');
      return false;
    }
  };
  // Share all: apps like WhatsApp on Android turn down a video and pictures shared together ("Can't share empty
  // message"), so the video goes first on its own, and the pictures follow on the next tap (each share needs a tap)
  const videos = pickedFiles.filter(f => f.type.startsWith('video/')), pictures = pickedFiles.filter(f => !f.type.startsWith('video/'));
  const setKey = pickedFiles.map(f => `${f.name}:${f.size}`).join('|');
  const [then, setThen] = useState<string | null>(null);
  const second = then === setKey && videos.length > 0 && pictures.length > 0;
  const shareAll = async () => {
    if (second) { if (await share(pictures)) setThen(null); return; }
    if (videos.length && pictures.length) { if (await share(videos)) setThen(setKey); return; }
    await share(pickedFiles);
  };

  const videoLabel = video.state === 'ready' ? copy.video : copy.videoGettingReady;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet pack" role="dialog" aria-label={copy.storyPack} onClick={e => e.stopPropagation()}>
        <div className="eg-grab" aria-hidden />
        <div className="pack-top">
          <button className="link back" onClick={onClose}>← {copy.ourWorldBack}</button>
        </div>
        <h2 className="sheet-title">{update ? copy.shareUpdate : copy.storyPack}</h2>
        <ul className="pack-cards">
          {cards.map((c, i) => (
            <li key={c.kind} className={`pack-card ${on[c.kind] ? 'on' : ''}`} data-kind={c.kind}>
              <div className="pack-thumb">
                {c.kind === 'world'
                  ? <PostPreview options={options} play={kind === 'video' && video.state === 'ready'} />
                  : files[c.kind] ? <img src={files[c.kind]!.url} alt={c.content?.title ?? ''} /> : <span className="pack-wait" />}
              </div>
              <div className="pack-info">
                <span className="pack-label"><span className="meta">{i + 1}</span> {LABEL[c.kind]}{c.personal && <span className="pack-personal">{copy.personal}</span>}</span>
                {c.content && <span className="pack-sub">{showPlace ? c.content.places.map(p => p.place.name).join(' · ') : c.content.title}</span>}
                {c.kind === 'world' && video.supported && (
                  <div className="seg kinds" role="radiogroup" aria-label="Video or image">
                    <button role="radio" aria-checked={kind === 'video'} className={kind === 'video' ? 'on' : ''} disabled={video.state !== 'ready'}
                      onClick={() => { setChosen(true); setKind('video'); }}>{videoLabel}</button>
                    <button role="radio" aria-checked={kind === 'image'} className={kind === 'image' ? 'on' : ''} onClick={() => { setChosen(true); setKind('image'); }}>{copy.image}</button>
                  </div>
                )}
                <div className="pack-actions">
                  <button className="link" disabled={!fileFor(c.kind)} onClick={() => { const f = fileFor(c.kind); if (f) void share([f]); }}>Share</button>
                  <button className="link" disabled={!fileFor(c.kind)} onClick={() => { const f = fileFor(c.kind); if (f) { download(f); onShared?.(); } }}>{copy.save}</button>
                </div>
              </div>
              <label className="switch" aria-label={`${LABEL[c.kind]}: include in Share all`}>
                <input type="checkbox" checked={!!on[c.kind]} onChange={e => setOn(o => ({ ...o, [c.kind]: e.target.checked }))} />
                <span aria-hidden />
              </label>
            </li>
          ))}
        </ul>
        <label className="check"><input type="checkbox" checked={showNames} onChange={e => setShowNames(e.target.checked)} /> Show our names</label>
        <label className="check"><input type="checkbox" checked={showPlace} onChange={e => setShowPlace(e.target.checked)} /> Show place names</label>
        {second && <p className="hint center">{copy.videoShared}</p>}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={!allReady} onClick={() => void shareAll()}>
          {!allReady ? (picked.length ? 'Getting them ready…' : copy.shareAll)
            : second ? copy.shareCardsNext(pictures.length)
              : videos.length && pictures.length ? copy.shareVideoFirst : `${copy.shareAll} · ${picked.length}`}
        </button>
      </section>
    </div>
  );
}
