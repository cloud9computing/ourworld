import { useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { FORMATS, posterSvg, type PosterFormat } from '../lib/shape/poster';
import type { WorldModel } from '../lib/shape/world';
import { loadFontCss, svgToPng } from '../lib/assets';
import { highlightLine, type ExploreEntry } from '../lib/explore';
import type { Decision } from '../lib/picks';

/**
 * Share the poster (v9 sheet, v12 section 8): Story (selected) or Post with a thumbnail of each, the name toggles,
 * Share now and Save image. The image is the poster as it stands: with "Next stop" once there's a decision.
 */
export function ShareSheet({ model, names, explore, count, decision, land, onClose, onShared }: {
  model: WorldModel; names: [string, string]; explore: ExploreEntry[]; count: number; decision?: Decision;
  land: ArrayLike<number>; onClose: () => void; onShared?: () => void;
}) {
  const [format, setFormat] = useState<PosterFormat>('story');
  const [showNames, setShowNames] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = `${location.origin}/s`;
  const options = (f: PosterFormat) => ({
    format: f, names, showNames, showPlace, explore: { count }, land, link,
    highlight: highlightLine(explore, { showPlace, decision }),
  });
  const thumbs = useMemo(() => (['story', 'feed'] as PosterFormat[]).map(f =>
    [f, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(posterSvg(model, options(f)))}`] as const),
  [model, showNames, showPlace, decision, count]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (share: boolean) => {
    setBusy(true); setError('');
    try {
      const fontCss = await loadFontCss();
      const { w, h } = FORMATS[format];
      const png = await svgToPng(posterSvg(model, { ...options(format), fontCss }), w, h);
      const name = `our-world-${format}.png`;
      const file = new File([png], name, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.brand });
      else download(png, name);
      onShared?.();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong making the poster.');
    } finally { setBusy(false); }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-label="Share our poster" onClick={e => e.stopPropagation()}>
        <div className="eg-grab" aria-hidden />
        <div className="formats">
          {thumbs.map(([f, src]) => (
            <button key={f} className={`format ${format === f ? 'on' : ''}`} aria-pressed={format === f} onClick={() => setFormat(f)}>
              <img src={src} alt="" />
              <span>{f === 'story' ? 'Story' : 'Post'}</span>
              <span className="meta">{f === 'story' ? '1080 × 1920' : '1080 × 1350'}</span>
            </button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={showNames} onChange={e => setShowNames(e.target.checked)} /> Show our names</label>
        <label className="check"><input type="checkbox" checked={showPlace} onChange={e => setShowPlace(e.target.checked)} /> Show place names</label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy} onClick={() => run(true)}>{busy ? 'Making it…' : copy.shareNow}</button>
        <button className="secondary" disabled={busy} onClick={() => run(false)}>{copy.saveImage}</button>
      </section>
    </div>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a');
  el.href = url; el.download = name;
  document.body.appendChild(el); el.click(); el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
