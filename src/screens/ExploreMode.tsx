// Speclet v18 Part B: explore mode. A full-screen globe the couple can spin, zoom and tap; each place opens a card
// with the question that brought it up and a question they haven't asked yet. Only three controls float over it:
// ×, Take us somewhere and i.
import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { Globe, type GlobeHandle, type GlobePin } from '../components/Globe';
import { PromptCard } from '../components/Cards';
import type { City } from '../lib/places/index';
import type { LandMask } from '../lib/landMask';
import type { Story } from '../lib/stories';
import type { FitMode } from '../lib/shape/worldFit';
import { markerSvg } from '../lib/shape/chart';
import { HeartIcon } from './World';

const D = Math.PI / 180;
const HINT_KEY = 'ourworld.exploreHint.v1';
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
type View = { lat: number; lon: number; zoom: number };
type Card = { city: number } | { list: number } | null;

const seenHint = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch { return true; } };
const markHint = () => { try { localStorage.setItem(HINT_KEY, '1'); } catch { /* private mode: shown again next time */ } };
const markerIcon = (st: 'together' | 'one' | 'neither') =>
  `<svg viewBox="-10 -10 20 20" width="16" height="16">${markerSvg(st, { x: 0, y: 0 }, 1.9).replace(/fill="#0B0A12"/g, 'fill="none"')}</svg>`;

export function ExploreMode({ land, mask, pins, fit, start, heart, stories, nextCity, opened, hearts, isAmbiguous, initialPin, onOpen, onHeart, onClose }: {
  land: ArrayLike<number>; mask?: LandMask;
  /** The ending's markers (with ×N counts and both-named flags). */
  pins: GlobePin[];
  fit: { mode: FitMode; k: number };
  /** The ending's view as it was: explore mode opens on it. */
  start: View;
  heart?: { id: number; label: string };
  stories: Story[];
  /** Our next stop's place: its card says so. */
  nextCity?: number;
  opened: number[]; hearts: string[];
  isAmbiguous: (c: City) => boolean;
  /** A marker tapped on the ending: its card opens straight away. */
  initialPin?: number;
  onOpen: (cityId: number) => void; onHeart: (key: string) => void; onClose: () => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  const [card, setCard] = useState<Card>(null);
  const [legend, setLegend] = useState(false);
  const [hint, setHint] = useState(() => !seenHint());
  const [still, setStill] = useState(false);
  const [busy, setBusy] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const openedSet = useMemo(() => new Set(opened), [opened]);
  // the opening view: the ending's, the whole globe about 1.3 times the screen's width in the World view
  const open = useMemo<View>(() => ({ ...start, zoom: start.zoom * (fit.mode === 'world' ? 1.55 : 1.09) }), [start, fit.mode]);
  const glinting = useMemo(() => pins.map(p => ({ ...p, glint: stories.some(s => s.pinId === p.id && !openedSet.has(s.city.id)) })), [pins, stories, openedSet]);
  // west to east across the frame
  const order = useMemo(() => {
    const rel = (lon: number) => { let r = lon * D - open.lon; r = ((r + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return r; };
    return [...stories].sort((a, b) => rel(a.city.lon) - rel(b.city.lon));
  }, [stories, open.lon]);
  const unopened = order.filter(s => !openedSet.has(s.city.id));
  const heartPin = heart ? { ...heart, at: performance.now() - 2000 } : undefined;

  useEffect(() => {
    globe.current?.face(open);
    if (hint) { markHint(); const t = window.setTimeout(() => setHint(false), 6000); return () => window.clearTimeout(t); }
    return undefined;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showStory = (s: Story, fly = true) => {
    setCard({ city: s.city.id });
    setHint(false);
    if (fly) void globe.current?.bring(s.pinId, 700);
    if (!openedSet.has(s.city.id)) onOpen(s.city.id);
  };
  const pick = (pinId: number) => {
    const here = order.filter(s => s.pinId === pinId);
    setHint(false);
    if (here.length > 1) { setCard({ list: pinId }); void globe.current?.bring(pinId, 700); }
    else if (here.length === 1) showStory(here[0]);
  };
  useEffect(() => { if (initialPin !== undefined) window.setTimeout(() => pick(initialPin), 450); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const takeUs = async () => {
    if (!unopened.length || busy) return;
    const fav = unopened.filter(s => s.state !== 'together');
    const from = fav.length ? fav : unopened;
    const s = from[Math.floor(Math.random() * from.length)];
    setCard(null); setBusy(true); setHint(false);
    // about 1.2 seconds: a turn of the planet from afar, a drift across the region close in
    await globe.current?.bring(s.pinId, reduceMotion() ? 1 : 1200, fit.mode === 'world' ? 1 : 0);
    setBusy(false);
    showStory(s, false);
  };

  const story = card && 'city' in card ? order.find(s => s.city.id === card.city) : undefined;
  const at = story ? order.indexOf(story) : -1;
  const step = (by: number) => { if (at >= 0) showStory(order[(at + by + order.length) % order.length]); };
  const listed = card && 'list' in card ? order.filter(s => s.pinId === card.list) : [];
  const sel = story?.pinId ?? (card && 'list' in card ? card.list : undefined);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (card || legend) { setCard(null); setLegend(false); } else onClose(); }
      else if (story && e.key === 'ArrowRight') step(1);
      else if (story && e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const swipeStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const swipeEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x, dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (dy > 60 && Math.abs(dy) > Math.abs(dx)) setCard(null);
    else if (story && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };
  const nameOf = (c: City) => c.name + (isAmbiguous(c) ? `, ${c.country}` : '');
  const dots = order.length <= 9 ? order.map((_, i) => i) : [-2, -1, 0, 1, 2].map(d => (at + d + order.length) % order.length);

  return (
    <div className="explore-mode" role="dialog" aria-label={copy.exploreOpen}>
      <div className="xm-globe">
        <Globe ref={globe} land={land} mask={mask} pins={glinting} intro="still" fit={{ ...fit, zoom: open.zoom }} labels={8}
          zoomRange={[open.zoom * 0.6, open.zoom * 4]} noDrag={still} onSlow={() => setStill(true)}
          heart={heartPin} selected={sel} onPick={pick} onTapEmpty={() => setCard(null)}
          label={`Our World, to explore: ${stories.length} places`} />
      </div>

      <button className="xm-close round" aria-label={copy.exploreClose} onClick={onClose}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {unopened.length > 0 && (
        <button className="xm-take" onClick={takeUs} disabled={busy}>
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" /></svg>
          {copy.takeUsSomewhere}
        </button>
      )}
      {!card && (
        <button className="xm-info round" aria-label={copy.exploreLegend} aria-expanded={legend} onClick={() => setLegend(l => !l)}>i</button>
      )}
      {hint && !card && <p className="xm-hint" role="status">{copy.exploreHint}</p>}

      {legend && (
        <div className="xm-legend-veil" onClick={() => setLegend(false)}>
          <ul className="xm-legend" aria-label={copy.exploreLegend}>
            <li><HeartIcon size={16} /> {copy.ourNextStop}</li>
            {(['together', 'one', 'neither'] as const).map(st => (
              <li key={st}><span dangerouslySetInnerHTML={{ __html: markerIcon(st) }} aria-hidden />
                {st === 'together' ? copy.legendTogether : st === 'one' ? copy.legendOne : copy.legendNeither}</li>
            ))}
          </ul>
        </div>
      )}

      {listed.length > 1 && (
        <section className="xm-sheet xm-list" aria-live="polite" onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
          <div className="eg-grab" aria-hidden />
          <h2 className="xm-list-title">{copy.placesHere(pins.find(p => p.id === listed[0].pinId)?.name ?? listed[0].city.name, listed.length)}</h2>
          <ul>
            {listed.map(s => (
              <li key={s.city.id}><button onClick={() => showStory(s, false)}>
                <span className="xm-q">{s.question}</span>
                <span className="xm-list-place">{nameOf(s.city)}{!openedSet.has(s.city.id) && <i className="xm-new" aria-label="not opened yet" />}</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}

      {story && (
        <section className="xm-sheet xm-card" key={story.city.id} aria-live="polite" onTouchStart={swipeStart} onTouchEnd={swipeEnd}>
          <div className="eg-grab" aria-hidden />
          <button className={`heart ${hearts.includes(story.heartKey) ? 'on' : ''}`} aria-pressed={hearts.includes(story.heartKey)} aria-label={copy.heartStory} onClick={() => onHeart(story.heartKey)}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.5 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" /></svg>
          </button>
          {story.city.id === nextCity && <p className="xm-next"><HeartIcon size={16} /> {copy.ourNextStop}</p>}
          <p className="xm-q">{story.question}</p>
          <h2 className="xm-place">{story.city.name}{isAmbiguous(story.city) && <span className="xm-country">, {story.city.country}</span>}</h2>
          <p className="xm-origin">{story.origin}</p>
          {story.also && <p className="xm-also">{copy.alsoFrom(story.also)}</p>}
          <PromptCard lead={copy.unasked} ask={story.ask} text={story.prompt} />
          {order.length > 1 && (
            <nav className="xm-steps" aria-label="Places">
              <button className="link" onClick={() => step(-1)}>← {order[(at - 1 + order.length) % order.length].city.name}</button>
              <span className="xm-dots" aria-hidden>{dots.map(i => <i key={i} className={i === at ? 'on' : ''} />)}</span>
              <button className="link" onClick={() => step(1)}>{order[(at + 1) % order.length].city.name} →</button>
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
