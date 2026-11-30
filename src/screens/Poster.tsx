import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { buildWorld } from '../lib/shape/world';
import { FORMATS, cardBox, posterSvg, type PosterFormat } from '../lib/shape/poster';
import { loadFontCss, svgToPng } from '../lib/assets';
import { mentions, type Person } from '../state/people';
import { exploreCount, highlightLines, type ExploreEntry, type MergedPlace } from '../lib/explore';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The build sequence (speclet v9, section 1), in ms from the last reveal card. */
const BUILD_MS = 7600, COUNT_AT = 5800, COUNT_MS = 800, SHORT_MS = 1200;

/**
 * The payoff (speclet v9): straight after the last reveal card the poster builds itself ("This is our world",
 * the two small globes, the large one drawing its outline, names, the number counting up, then the rest).
 * A tap skips to the end. Then two buttons: Share (a sheet with Story/Post) and "Where to first? →".
 */
export function Poster({ a, b, land, continentOf, explore, states, build = false, nextStop, onBuilt, onGlobe, onPlayAgain, onClear, onBack }: {
  a: Person; b: Person; land: ArrayLike<number>; continentOf: (cc: string) => string; explore: ExploreEntry[];
  /** Every place with its state (v7): the markers and the one shape per globe. */
  states: MergedPlace[];
  /** Play the build sequence (only straight after the reveal; never on reopening or coming back from the globe). */
  build?: boolean;
  /** The place the last spin landed on, this session only (v10): the highlight becomes "Next stop: …". */
  nextStop?: string;
  onBuilt?: () => void;
  /** Opens the explore globe; its share image follows the hide-names choice. */
  onGlobe: (showNames: boolean) => void;
  onPlayAgain: () => void; onClear: () => void; onBack: () => void;
}) {
  const [phase, setPhase] = useState<'build' | 'short' | 'done'>(() => (build ? (reduceMotion() ? 'short' : 'build') : 'done'));
  const [sheet, setSheet] = useState(false);
  const [format, setFormat] = useState<PosterFormat>('story');
  const [showNames, setShowNames] = useState(true);
  const [showPlace, setShowPlace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const art = useRef<HTMLDivElement>(null);
  const model = useMemo(() => buildWorld(a.places, b.places, { continentOf, mentions: mentions(a, b), states }), [a, b, continentOf, states]);
  // the poster's link opens the share landing page
  const link = `${location.origin}/s`;
  const names: [string, string] = [a.name, b.name];
  const count = exploreCount(explore);
  const ex = useMemo(() => ({ count }), [count]);
  const highlight = useMemo(() => highlightLines(explore, { showPlace, nextStop }), [explore, showPlace, nextStop]);
  // what gets shared: the couple's voice, with the footer and link
  const opts = (f: PosterFormat) => ({ format: f, names, showNames, showPlace, explore: ex, highlight, land, link });
  const building = phase === 'build';
  // what the couple sees: the app's voice, cropped to the safe area, with the number card and its pill
  const preview = useMemo(() => posterSvg(model, { ...opts('story'), variant: 'screen', build: building }), [model, showNames, showPlace, ex, highlight, land, link, building]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(() => { setPhase('done'); onBuilt?.(); }, [onBuilt]);
  useEffect(() => {
    if (phase === 'done') return;
    const timers = [window.setTimeout(finish, phase === 'build' ? BUILD_MS : SHORT_MS)];
    let raf = 0;
    if (phase === 'build') {
      // the hero number counts up from 0
      timers.push(window.setTimeout(() => {
        const el = art.current?.querySelector<SVGTextElement>('.hero-num');
        const n = Number(el?.dataset.n ?? 0), t0 = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / COUNT_MS);
          if (el) el.textContent = String(Math.round(n * (1 - Math.pow(1 - t, 3))));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        if (el) { el.textContent = '0'; raf = requestAnimationFrame(tick); }
      }, COUNT_AT));
    }
    return () => { timers.forEach(window.clearTimeout); cancelAnimationFrame(raf); };
  }, [phase, finish]);

  const run = async (share: boolean) => {
    setBusy(true); setError('');
    try {
      const fontCss = await loadFontCss();
      const { w, h } = FORMATS[format];
      const png = await svgToPng(posterSvg(model, { ...opts(format), fontCss }), w, h);
      const name = `our-world-${format}.png`;
      const file = new File([png], name, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.brand });
      else download(png, name);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong making the poster.');
    } finally { setBusy(false); }
  };

  return (
    <main className={`screen poster ${phase === 'done' ? '' : `building ${phase}`}`}
      onClick={phase === 'done' ? undefined : finish}>
      {phase !== 'done' && <div className="pb-title" aria-live="polite"><h2 className="display">{copy.thisIsOurWorld}</h2></div>}
      <div className="topbar"><button className="link" onClick={onBack}>← Back</button><span /></div>
      <div className="poster-preview story in-app" ref={art}>
        <div role="img" aria-label={copy.altText(model.counts.places, count)}
          dangerouslySetInnerHTML={{ __html: preview.replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto" ') }} />
        {count > 0 && phase === 'done' && (() => {
          const box = cardBox();
          // v10: the whole number card, pill included, opens the explore globe
          return <button className="hero-tap" aria-label={`${count} ${copy.toExplore}. ${copy.whereFirst}`} onClick={() => onGlobe(showNames)}
            style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />;
        })()}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="poster-actions">
        <button className="primary" onClick={() => setSheet(true)}>{copy.share}</button>
      </div>
      <div className="row foot-links">
        <button className="link" onClick={onPlayAgain}>{copy.playAgain}</button>
        <button className="link" onClick={() => { if (confirm('Clear this game from this phone? Save your poster first.')) onClear(); }}>Clear this game</button>
      </div>
      {sheet && (
        <ShareSheet model={model} format={format} onFormat={setFormat} options={opts}
          showNames={showNames} onShowNames={setShowNames} showPlace={showPlace} onShowPlace={setShowPlace}
          busy={busy} onShare={() => run(true)} onSave={() => run(false)} onClose={() => setSheet(false)} />
      )}
    </main>
  );
}

/** Share (v9): Story (selected) or Post with a thumbnail of each, the name toggles, Share now and Save image. */
function ShareSheet({ model, format, onFormat, options, showNames, onShowNames, showPlace, onShowPlace, busy, onShare, onSave, onClose }: {
  model: ReturnType<typeof buildWorld>; format: PosterFormat; onFormat: (f: PosterFormat) => void;
  options: (f: PosterFormat) => Parameters<typeof posterSvg>[1];
  showNames: boolean; onShowNames: (v: boolean) => void; showPlace: boolean; onShowPlace: (v: boolean) => void;
  busy: boolean; onShare: () => void; onSave: () => void; onClose: () => void;
}) {
  const thumbs = useMemo(() => (['story', 'feed'] as PosterFormat[]).map(f =>
    [f, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(posterSvg(model, options(f)))}`] as const),
  [model, showNames, showPlace]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-label="Share your poster" onClick={e => e.stopPropagation()}>
        <div className="eg-grab" aria-hidden />
        <div className="formats">
          {thumbs.map(([f, src]) => (
            <button key={f} className={`format ${format === f ? 'on' : ''}`} aria-pressed={format === f} onClick={() => onFormat(f)}>
              <img src={src} alt="" />
              <span>{f === 'story' ? 'Story' : 'Post'}</span>
              <span className="meta">{f === 'story' ? '1080 × 1920' : '1080 × 1350'}</span>
            </button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={showNames} onChange={e => onShowNames(e.target.checked)} /> Show our names</label>
        <label className="check"><input type="checkbox" checked={showPlace} onChange={e => onShowPlace(e.target.checked)} /> Show place names</label>
        <button className="primary" disabled={busy} onClick={onShare}>{busy ? 'Making it…' : copy.shareNow}</button>
        <button className="secondary" disabled={busy} onClick={onSave}>{copy.saveImage}</button>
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
