import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { byId, promptFor } from '../data/bank';
import { distanceLine, spinPick, type ExploreEntry } from '../lib/explore';
import type { City } from '../lib/places/index';
import { nextStopSvg, NEXT_STOP, sentence } from '../lib/shape/nextStop';
import { loadFontCss, svgToPng } from '../lib/assets';
import { Globe, type GlobeHandle } from '../components/Globe';

const vibrate = () => { try { navigator.vibrate?.(30); } catch { /* not supported */ } };

/** The explore globe (speclet v6): only the places still to explore, a card for each, and Spin. */
export function ExploreGlobe({ entries, together, round, names, showNames, land, centre, onBack, onList, onSpun }: {
  entries: ExploreEntry[]; together: City[]; round: number; names: [string, string]; showNames: boolean;
  land: ArrayLike<number>; centre?: { lat: number; lon: number }; onBack: () => void;
  /** The same places as a list, with ticking off and syncing (v3 R4). */
  onList?: () => void;
  /** v10: the place a spin landed on, for the poster's "Next stop" line (this session only). */
  onSpun?: (place: string) => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  const [selected, setSelected] = useState<number | undefined>();
  const [luck, setLuck] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const swipe = useRef<number | null>(null);
  const pins = useMemo(() => entries.map(e => ({ id: e.place.id, lat: e.place.lat, lon: e.place.lon, name: e.place.name, big: e.bothDream, one: e.state === 'one' })), [entries]);
  const index = entries.findIndex(e => e.place.id === selected);
  const entry = index >= 0 ? entries[index] : undefined;

  const open = (id: number, fromSpin = false) => {
    setLuck(fromSpin);
    setSelected(id);
    if (!fromSpin) globe.current?.flyTo(id);
  };
  const close = () => { setSelected(undefined); setLuck(false); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const step = (by: number) => {
    if (index < 0) return;
    open(entries[(index + by + entries.length) % entries.length].place.id);
  };

  const spin = async () => {
    if (spinning || !entries.length) return;
    close();
    setSpinning(true);
    const pick = spinPick(entries, Math.random());
    await globe.current?.spinTo(pick.place.id);
    globe.current?.burst(pick.place.id);
    vibrate();
    onSpun?.(pick.place.name);
    setSpinning(false);
    open(pick.place.id, true);
  };

  const share = async () => {
    if (!entry) return;
    setBusy(true); setError('');
    try {
      const fontCss = await loadFontCss();
      const svg = nextStopSvg({ place: entry.place, origin: entry.origin, names, showNames, land, link: `${location.origin}/s`, fontCss });
      const png = await svgToPng(svg, NEXT_STOP.w, NEXT_STOP.h);
      const file = new File([png], `next-stop-${entry.place.name.toLowerCase().replace(/\W+/g, '-')}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: copy.brand });
      else {
        const url = URL.createObjectURL(png), el = document.createElement('a');
        el.href = url; el.download = file.name; document.body.appendChild(el); el.click(); el.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Something went wrong making the image.');
    } finally { setBusy(false); }
  };

  const prompt = entry ? promptLine(entry, round) : '';
  const dist = entry ? distanceLine(entry.place, together) : null;

  return (
    <main className="explore-globe">
      <header className="eg-head">
        <button className="link eg-back" onClick={onBack}>← {copy.ourWorldBack}</button>
        <div className="eg-count"><span className="eg-number">{entries.length}</span><span className="meta">{copy.toExplore}</span></div>
        {onList ? <button className="link eg-list" onClick={onList} aria-label={copy.yourPlacesToExplore}>List</button> : <span />}
      </header>
      <Globe ref={globe} land={land} pins={pins} centre={centre} selected={selected} onPick={id => open(id)} onTapEmpty={close}
        label={`A globe with ${entries.length} places still to explore`} />
      {entry && (
        <section className={`eg-card ${luck ? 'luck' : ''}`} aria-live="polite"
          onTouchStart={e => { swipe.current = e.touches[0].clientY; }}
          onTouchEnd={e => { if (swipe.current !== null && e.changedTouches[0].clientY - swipe.current > 60) close(); swipe.current = null; }}>
          <div className="eg-grab" aria-hidden />
          {luck && <p className="eyebrow pink">{copy.luckSays}</p>}
          <h2 className="eg-name">{entry.place.name}</h2>
          <p className="meta">{entry.place.country}</p>
          <p className="eg-origin">{sentence(entry.origin)}</p>
          <p className="prompt">{prompt}</p>
          {dist && <p className="hint">{copy.kmFrom(dist.km, dist.from.name)}</p>}
          {luck ? (
            // after a spin (v9): spin again, share the "Next stop" image, or go back to the poster
            <div className="eg-luck">
              <button className="secondary" onClick={spin} disabled={spinning}>{copy.spinAgain}</button>
              <button className="primary" onClick={share} disabled={busy}>{busy ? 'Making it…' : copy.shareNextStop}</button>
              <button className="link center" onClick={onBack}>{copy.backToOurWorld}</button>
            </div>
          ) : (
            // a ring tapped without spinning: only previous and next (swipe down or tap the globe to close)
            <div className="eg-steps">
              <button className="link" onClick={() => step(-1)} aria-label="Previous place">← Previous</button>
              <button className="link" onClick={() => step(1)} aria-label="Next place">Next →</button>
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </section>
      )}
      {/* Spin stays at the bottom, except after a spin, where the card has its own "Spin again" */}
      {!luck && (
        <footer className="eg-foot">
          <button className="primary" onClick={spin} disabled={spinning || !entries.length}>{copy.spinButton}</button>
        </footer>
      )}
    </main>
  );
}

/** The same prompt the reveal showed for the question that produced this place. */
export function promptLine(e: ExploreEntry, round: number): string {
  const q = e.questionId !== undefined ? byId.get(e.questionId) : undefined;
  if (q) return promptFor(q, round, e.ask);
  return `Ask ${e.ask}: ${copy.lovedPrompt.charAt(0).toLowerCase()}${copy.lovedPrompt.slice(1)}`;
}
