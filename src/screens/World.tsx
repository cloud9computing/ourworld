import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { byId, promptFor } from '../data/bank';
import { distanceLine, sentence, stateCounts, type ExploreEntry, type MergedPlace } from '../lib/explore';
import type { City } from '../lib/places/index';
import type { WorldModel } from '../lib/shape/world';
import type { Decision } from '../lib/picks';
import { markerSvg } from '../lib/shape/chart';
import { Globe, type GlobeHandle } from '../components/Globe';
import { Chart } from '../components/Chart';
import { ShareSheet } from '../components/ShareSheet';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The opening (v12 section 3), in ms from the last reveal card. */
const T = { title: 800, merge: 2400, tour: 4000, settle: 7500, done: 9000 };
type Phase = 'dim' | 'title' | 'merge' | 'tour' | 'settle' | 'short' | 'done';

type State = 'together' | 'one' | 'neither';
const STATES: State[] = ['together', 'one', 'neither'];
const legendLabel = (st: State) => (st === 'together' ? copy.legendTogether : st === 'one' ? copy.legendOne : copy.legendNeither);
const markerIcon = (st: State) => `<svg viewBox="-10 -10 20 20" width="13" height="13">${markerSvg(st, { x: 0, y: 0 }, 1.9).replace(/fill="#0B0A12"/g, 'fill="none"')}</svg>`;

const shareIcon = <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/**
 * "This is our world" (speclet v12, section 4): what we have (every place on the globe, with its marker and card)
 * and what's next (the places still waiting, and "Where to first?"). Straight after the reveal it opens with the
 * merge, the tour and the count-up (section 3).
 */
export function World({ model, names, states, explore, together, round, land, centre, opening, decision, update, isAmbiguous,
  onOpened, onWhereFirst, onOnlyOne, onPickAgain, onList, onPlayAgain, onShared }: {
  model: WorldModel;
  names: [string, string]; states: MergedPlace[]; explore: ExploreEntry[];
  /** Whether a place name needs its country on the shared post ("Victoria, Canada"). */
  isAmbiguous: (c: City) => boolean;
  together: City[]; round: number; land: ArrayLike<number>; centre?: { lat: number; lon: number };
  /** Play the opening (only straight after the reveal). */
  opening: boolean;
  /** Where to go first, once decided (this session only). */
  decision?: Decision;
  /** Shared already this session, and the image has changed since: a pink dot on the share icon (v13 section 5). */
  update?: boolean;
  onOpened: () => void; onWhereFirst: () => void; onOnlyOne: (place: City) => void;
  onPickAgain: () => void; onList: () => void; onPlayAgain: () => void; onShared: () => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  // the legend: a count for each kind of place (◉ + ○ is the hero number), and each item filters the globe
  const counts = useMemo(() => stateCounts(states), [states]);
  const count = counts.one + counts.neither;
  const [only, setOnly] = useState<State | undefined>();
  const [phase, setPhase] = useState<Phase>(() => (!opening ? 'done' : reduceMotion() ? 'short' : 'dim'));
  const [shown, setShown] = useState(() => (opening ? 0 : count));
  const [selected, setSelected] = useState<number | undefined>();
  const [sheet, setSheet] = useState(false);
  const swipe = useRef<number | null>(null);
  const open = explore.filter(e => !e.went);

  // every place on the globe, with its state marker; places both dream of are a little larger
  const pins = useMemo(() => states.map(m => ({ id: m.place.id, lat: m.place.lat, lon: m.place.lon, name: m.place.name, big: m.bothDream, state: m.state })), [states]);
  const waiting = useMemo(() => new Set(states.filter(m => m.state !== 'together').map(m => m.place.id)), [states]);

  const finished = useRef(false);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    globe.current?.settle();
    setShown(count);
    setPhase('done');
    onOpened();
  }, [count, onOpened]);

  // the opening timeline, started once; a tap anywhere skips to the settled screen
  useEffect(() => {
    if (phase === 'done') return;
    if (phase === 'short') {
      globe.current?.settle();
      const t = window.setTimeout(finish, 1000);
      return () => window.clearTimeout(t);
    }
    if (phase !== 'dim') return;
    const timers = [
      window.setTimeout(() => setPhase('title'), T.title),
      window.setTimeout(() => setPhase('merge'), T.merge),
      window.setTimeout(() => {
        setPhase('tour');
        // the tour: one slow turn; each marker lights up as it comes round, and ◉ and ○ count up
        globe.current?.tour(T.done - T.tour, id => { if (waiting.has(id)) setShown(n => n + 1); });
      }, T.tour),
      window.setTimeout(() => setPhase('settle'), T.settle),
      window.setTimeout(finish, T.done + 100),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the place card: any marker
  const index = states.findIndex(m => m.place.id === selected);
  const entry = index >= 0 ? states[index] : undefined;
  const pick = (id: number) => { setSelected(id); globe.current?.flyTo(id); };
  const step = (by: number) => { if (index >= 0) pick(states[(index + by + states.length) % states.length].place.id); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(undefined); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const dist = entry ? distanceLine(entry.place, together) : null;

  const opened = phase === 'done';
  const last = count === 1 && !decision ? open[0] : undefined;
  return (
    <main className={`screen world ph-${phase}`} onClick={opened ? undefined : finish}>
      {/* the opening's title: centred, then up to its place in the header */}
      {!opened && <div className="w-title-big" aria-hidden><span className="display">{copy.thisIsOurWorld}</span></div>}
      {/* part 1: what we have */}
      <header className="w-head">
        <h1 className="w-title">{copy.thisIsOurWorld}</h1>
        <button className={`w-share ${update ? 'has-update' : ''}`} aria-label={update ? copy.shareUpdate : copy.shareOurWorld} onClick={() => setSheet(true)}>
          {shareIcon}{update && <span className="dot" aria-hidden />}
        </button>
      </header>
      <div className="w-stage">
        <div className="w-globe">
          <Globe ref={globe} land={land} pins={pins} centre={centre} selected={selected} only={only} intro={opening && phase !== 'short' ? 'tour' : 'still'}
            onPick={id => { if (opened) pick(id); }} onTapEmpty={() => setSelected(undefined)}
            label={`A globe with every place in our world: ${states.length} places`} />
        </div>
        {/* the opening's merge: two small silver globes slide together into the large one */}
        {(phase === 'dim' || phase === 'title' || phase === 'merge') && (
          <div className="w-merge" aria-hidden>
            <Chart className="w-merge-a" model={model} land={land} mode="a" dreams={false} label="" />
            <Chart className="w-merge-b" model={model} land={land} mode="b" dreams={false} label="" />
          </div>
        )}
      </div>
      <div className="eg-legend w-legend" role="group" aria-label="Show only">
        {STATES.map(st => (
          <button key={st} className={`w-filter ${only === st ? 'on' : ''}`} aria-pressed={only === st}
            onClick={() => setOnly(o => (o === st ? undefined : st))}>
            <span dangerouslySetInnerHTML={{ __html: markerIcon(st) }} aria-hidden />
            <span className="w-count">{counts[st]}</span> {legendLabel(st)}
          </button>
        ))}
      </div>

      {/* part 2: what's next */}
      {count > 0 || decision ? (
        <section className="w-card" aria-live="polite">
          <span className="w-number">{opened ? count : shown}</span>
          <span className="w-caption">{copy.posterCaption}</span>
          {decision && <p className="w-next">{copy.nextStopLine(decision.place.name)}</p>}
          {decision ? (<>
            <button className="primary" onClick={() => setSheet(true)}>{copy.shareNextStop}</button>
            <button className="link center" onClick={onPickAgain}>{copy.pickAgain}</button>
          </>) : last ? (
            <button className="primary" onClick={() => onOnlyOne(last.place)}>{copy.thatsNextStop}</button>
          ) : (
            <button className="primary" onClick={onWhereFirst}>{copy.whereFirst}</button>
          )}
        </section>
      ) : (<>
        <p className="line center">{copy.exploredTogether}</p>
        <button className="primary" onClick={() => setSheet(true)}>{copy.shareOurWorld}</button>
      </>)}
      <div className="row foot-links">
        <button className="link" onClick={onList}>{copy.ourList}</button>
        <button className="link" onClick={onPlayAgain}>{copy.playAgain}</button>
      </div>

      {entry && (
        <section className="eg-card w-place" aria-live="polite"
          onTouchStart={e => { swipe.current = e.touches[0].clientY; }}
          onTouchEnd={e => { if (swipe.current !== null && e.changedTouches[0].clientY - swipe.current > 60) setSelected(undefined); swipe.current = null; }}>
          <div className="eg-grab" aria-hidden />
          <h2 className="eg-name">{entry.place.name}</h2>
          <p className="meta">{entry.place.country}</p>
          <p className="eg-origin">{sentence(entry.origin)}</p>
          <p className="prompt">{promptLine(entry, round)}</p>
          {dist && <p className="hint">{copy.kmFrom(dist.km, dist.from.name)}</p>}
          <div className="eg-steps">
            <button className="link" onClick={() => step(-1)} aria-label="Previous place">← Previous</button>
            <button className="link" onClick={() => step(1)} aria-label="Next place">Next →</button>
          </div>
        </section>
      )}
      {sheet && <ShareSheet names={names} explore={explore} markers={postMarkers(states)} counts={counts} decision={decision} land={land}
        isAmbiguous={isAmbiguous} update={update} onClose={() => setSheet(false)} onShared={onShared} />}
    </main>
  );
}

/** Every place as a marker on the shared post's globe. */
export const postMarkers = (states: MergedPlace[]) => states.map(m => ({ id: m.place.id, lat: m.place.lat, lon: m.place.lon, state: m.state }));

/** The same prompt the reveal showed for the question that produced this place. */
export function promptLine(e: { questionId?: number; ask: string }, round: number): string {
  const q = e.questionId !== undefined ? byId.get(e.questionId) : undefined;
  if (q) return promptFor(q, round, e.ask);
  return `Ask ${e.ask}: ${copy.lovedPrompt.charAt(0).toLowerCase()}${copy.lovedPrompt.slice(1)}`;
}
