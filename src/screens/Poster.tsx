import { useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { buildWorld } from '../lib/shape/world';
import { FORMATS, heroBox, posterSvg, type PosterFormat } from '../lib/shape/poster';
import { loadFontCss, svgToPng } from '../lib/assets';
import { mentions, type Person } from '../state/people';
import { exploreCount, nextToExplore, type ExploreEntry, type MergedPlace } from '../lib/explore';

export function Poster({ a, b, land, continentOf, explore, states, onExplore, onGlobe, onPlayAgain, onClear, onBack }: {
  a: Person; b: Person; land: ArrayLike<number>; continentOf: (cc: string) => string; explore: ExploreEntry[];
  /** Every place with its state (v7): the markers and the one shape per globe. */
  states: MergedPlace[];
  onExplore: () => void;
  /** The hero number opens the explore globe (v6); the globe's share image follows the hide-names choice. */
  onGlobe: (showNames: boolean) => void;
  onPlayAgain: () => void; onClear: () => void; onBack: () => void;
}) {
  const [format, setFormat] = useState<PosterFormat>('story');
  const [showNames, setShowNames] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const model = useMemo(() => buildWorld(a.places, b.places, { continentOf, mentions: mentions(a, b), states }), [a, b, continentOf, states]);
  // the poster's link opens the share landing page
  const link = `${location.origin}/s`;
  const names: [string, string] = [a.name, b.name];
  const count = exploreCount(explore), next = nextToExplore(explore);
  const ex = useMemo(() => ({ count, next: next && { name: next.place.name, origin: next.posterOrigin } }), [count, next]);
  const preview = useMemo(() => posterSvg(model, { format, names, showNames, showPlace, explore: ex, land, link, hint: true }), [model, format, showNames, showPlace, ex, land, link]); // eslint-disable-line react-hooks/exhaustive-deps

  const makePng = async () => {
    const fontCss = await loadFontCss();
    const { w, h } = FORMATS[format];
    return svgToPng(posterSvg(model, { format, names, showNames, showPlace, explore: ex, land, link, fontCss }), w, h);
  };
  const run = async (share: boolean) => {
    setBusy(true); setError('');
    try {
      const png = await makePng();
      const name = `our-world-${format}.png`;
      const file = new File([png], name, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.brand });
      else download(png, name);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong making the poster.');
    } finally { setBusy(false); }
  };

  return (
    <main className="screen poster">
      <div className="topbar"><button className="link" onClick={onBack}>← Back</button><span className="eyebrow pink">Your poster</span></div>
      <div className={`poster-preview ${format}`}>
        <div role="img" aria-label={copy.altText(model.counts.places, count)}
          dangerouslySetInnerHTML={{ __html: preview.replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto" ') }} />
        {count > 0 && (() => {
          const box = heroBox(format);
          return <button className="hero-tap" aria-label={`${count} ${copy.toExplore}. ${copy.tapToExplore}`} onClick={() => onGlobe(showNames)}
            style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />;
        })()}
      </div>
      <div className="toggles">
        <div className="seg">
          <button className={format === 'story' ? 'on' : ''} onClick={() => setFormat('story')}>Story</button>
          <button className={format === 'feed' ? 'on' : ''} onClick={() => setFormat('feed')}>Post</button>
        </div>
        <label className="check"><input type="checkbox" checked={showNames} onChange={e => setShowNames(e.target.checked)} /> Show our names</label>
        <label className="check"><input type="checkbox" checked={showPlace} onChange={e => setShowPlace(e.target.checked)} /> Show place names</label>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="secondary" onClick={onExplore}>{copy.yourPlacesToExplore} ({count})</button>
      <button className="primary" disabled={busy} onClick={() => run(true)}>{busy ? 'Making it…' : 'Share'}</button>
      <button className="secondary" disabled={busy} onClick={() => run(false)}>Save image</button>
      <div className="row">
        <button className="link" onClick={onPlayAgain}>Play again</button>
        <button className="link" onClick={() => { if (confirm('Clear this game from this phone? Save your poster first.')) onClear(); }}>Clear this game</button>
      </div>
    </main>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a');
  el.href = url; el.download = name;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
