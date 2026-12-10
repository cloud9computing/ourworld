import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { byId, promptFor } from '../data/bank';
import { distanceLine, sentence, stateCounts, type ExploreEntry, type MergedPlace } from '../lib/explore';
import type { City } from '../lib/places/index';
import type { Decision } from '../lib/picks';
import { markerSvg } from '../lib/shape/chart';
import { Globe, type GlobeHandle } from '../components/Globe';
import { StoryPack } from '../components/StoryPack';
import { spinOrigin, spinPick } from '../lib/spin';
import type { StoryCard } from '../lib/post/story';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long the tray's mini globe takes to grow into this globe (v15 section 5). */
const GROW_MS = 1100;
const SPIN_MS = 2500;

type State = 'together' | 'one' | 'neither';
const STATES: State[] = ['together', 'one', 'neither'];
const legendLabel = (st: State) => (st === 'together' ? copy.legendTogether : st === 'one' ? copy.legendOne : copy.legendNeither);
const markerIcon = (st: State) => `<svg viewBox="-10 -10 20 20" width="13" height="13">${markerSvg(st, { x: 0, y: 0 }, 1.9).replace(/fill="#0B0A12"/g, 'fill="none"')}</svg>`;

const shareIcon = <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Spin the globe (v15 section 6): where it landed, the places turned down this session, and every landing so far. */
type Spin = { spinning: boolean; landed?: ExploreEntry; turned: number[]; history: ExploreEntry[]; three: boolean; none: boolean };

/** How the next stop was decided, as the line under it. */
export const decidedLine = (d: Decision) =>
  d.how === 'spin' ? copy.decidedSpin : d.how === 'same' ? copy.decidedSame : d.how === 'globe' ? copy.decidedGlobe : d.how === 'only' ? copy.oneLeft : copy.decidedChosen;

/**
 * "This is our world" (v12 section 4, v15 section 5): the title and share icon, the fully coloured globe, the legend
 * with counts, then what's next: the places still to explore together, Spin the globe, or pick in secret. Straight
 * after the reveal, the tray's mini globe grows into this one.
 */
export function World({ names, states, explore, together, round, land, centre, opening, decision, update, isAmbiguous, pack, packOpen,
  onOpened, onSecret, onOnlyOne, onLanded, onSpinAgain, onDecide, onPickAgain, onList, onPlayAgain, onShared }: {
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
  /** The story pack's cards (v15 section 7), and whether it opens straight away (after a secret pick). */
  pack: (d?: Decision) => StoryCard[]; packOpen?: boolean;
  onOpened: () => void; onSecret: () => void; onOnlyOne: (place: City) => void;
  /** The globe landed (its video starts in the background), Spin again (that video stops), Hell yes. */
  onLanded: (d: Decision) => void; onSpinAgain: () => void; onDecide: (d: Decision) => void;
  onPickAgain: () => void; onList: () => void; onPlayAgain: () => void; onShared: () => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  // the legend: a count for each kind of place (◉ + ○ is the hero number), and each item filters the globe
  const counts = useMemo(() => stateCounts(states), [states]);
  const count = counts.one + counts.neither;
  const [only, setOnly] = useState<State | undefined>();
  const [growing, setGrowing] = useState(() => opening && !reduceMotion());
  const [selected, setSelected] = useState<number | undefined>();
  const [sheet, setSheet] = useState(!!packOpen);
  const [spin, setSpin] = useState<Spin | null>(null);
  const swipe = useRef<number | null>(null);
  const open = useMemo(() => explore.filter(e => !e.went), [explore]);

  // every place on the globe, with its state marker; places both dream of are a little larger
  const pins = useMemo(() => states.map(m => ({ id: m.place.id, lat: m.place.lat, lon: m.place.lon, name: m.place.name, big: m.bothDream, state: m.state })), [states]);

  // the opening: the mini globe grows into this one, then the rest fades in
  useEffect(() => {
    if (!opening) return;
    const t = window.setTimeout(() => { setGrowing(false); onOpened(); }, growing ? GROW_MS + 500 : 0);
    return () => window.clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the place card: any marker
  const index = states.findIndex(m => m.place.id === selected);
  const entry = !spin && index >= 0 ? states[index] : undefined;
  const pick = (id: number) => { setSelected(id); globe.current?.flyTo(id); };
  const step = (by: number) => { if (index >= 0) pick(states[(index + by + states.length) % states.length].place.id); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(undefined); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const dist = entry ? distanceLine(entry.place, together) : null;

  // Spin the globe: about 2.5 s, landing on a ◉ or ○ place (both dream of it: twice as likely), never one turned down
  const doSpin = async (turned: number[], history: ExploreEntry[]) => {
    const e = spinPick(open, turned, Math.random());
    setOnly(undefined); setSelected(undefined);
    if (!e) { setSpin({ spinning: false, turned, history, three: false, none: true }); return; }
    setSpin({ spinning: true, turned, history, three: false, none: false });
    await globe.current?.spinTo(e.place.id, SPIN_MS);
    globe.current?.burst(e.place.id);
    setSpin({ spinning: false, landed: e, turned, history: [...history, e], three: false, none: false });
    onLanded({ place: e.place, how: 'spin' });
  };
  const spinAgain = () => {
    if (!spin?.landed) return;
    onSpinAgain();
    void doSpin([...spin.turned, spin.landed.place.id], spin.history);
  };
  const hellYes = (e: ExploreEntry) => {
    const d: Decision = { place: e.place, how: 'spin' };
    onDecide(d);
    setSpin(null);
    setSelected(undefined);
    // the next stop glows on the globe
    globe.current?.flyTo(e.place.id);
    setSheet(true);
  };
  const lastThree = spin ? spin.history.slice(-3).reverse() : [];

  const last = count === 1 && !decision ? open[0] : undefined;
  return (
    <main className={`screen world ${growing ? 'grow' : ''}`}>
      <header className="w-head">
        <h1 className="w-title">{copy.thisIsOurWorld}</h1>
        <button className={`w-share ${update ? 'has-update' : ''}`} aria-label={update ? copy.shareUpdate : copy.storyPack} onClick={() => setSheet(true)}>
          {shareIcon}{update && <span className="dot" aria-hidden />}
        </button>
      </header>
      <div className="w-stage">
        <div className="w-globe">
          <Globe ref={globe} land={land} pins={pins} centre={centre} selected={selected ?? spin?.landed?.place.id ?? decision?.place.id} only={only} intro="still"
            onPick={id => { if (!spin?.spinning) { setSpin(null); pick(id); } }} onTapEmpty={() => { if (!spin) setSelected(undefined); }}
            label={`A globe with every place in our world: ${states.length} places`} />
        </div>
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

      {spin ? (
        <section className="w-card spin-card" aria-live="polite">
          {spin.spinning && <p className="meta center spin-wait">{copy.spinning}</p>}
          {spin.landed && !spin.three && (<>
            <h2 className="eg-name">{spin.landed.place.name}</h2>
            <p className="meta">{spin.landed.place.country}</p>
            <p className="eg-origin">{spinOrigin(spin.landed, copy.fromWorld, copy.weBothDreamOfIt)}</p>
            <p className="hint">{copy.oneOf(open.length)}</p>
            <p className="prompt">{promptLine(spin.landed, round)}</p>
            <button className="primary" onClick={() => hellYes(spin.landed!)}>{copy.hellYes}</button>
            <button className="secondary" onClick={spinAgain}>{copy.spinAgain}</button>
            {spin.history.length >= 3 && <button className="link center" onClick={() => setSpin({ ...spin, three: true })}>{copy.cantDecide}</button>}
          </>)}
          {spin.none && !spin.three && (<>
            <p className="line center">{copy.allTurnedDown}</p>
            <button className="primary" onClick={() => setSpin({ ...spin, three: true })}>{copy.lastThree}</button>
          </>)}
          {spin.three && (<>
            <p className="eyebrow center">{copy.lastThree}</p>
            <div className="three">
              {lastThree.map(e => (
                <button key={e.place.id} className="three-card" onClick={() => hellYes(e)}>
                  <span className="three-name">{e.place.name}</span>
                  <span className="meta">{e.place.country}</span>
                  <span className="three-origin">{spinOrigin(e, copy.fromWorld, copy.weBothDreamOfIt)}</span>
                </button>
              ))}
            </div>
          </>)}
          {!spin.spinning && <button className="link center dim" onClick={() => { setSpin(null); }}>{copy.notNow}</button>}
        </section>
      ) : decision ? (
        <section className="w-card" aria-live="polite">
          <p className="w-next">{copy.nextStopLine(decision.place.name)}</p>
          <p className="sub center">{decidedLine(decision)}</p>
          <button className="primary" onClick={() => setSheet(true)}>{copy.shareOurStory}</button>
          <button className="link center" onClick={onPickAgain}>{copy.pickAgain}</button>
        </section>
      ) : count > 0 ? (
        <section className="w-card" aria-live="polite">
          <span className="w-number">{count}</span>
          <span className="w-caption">{copy.toExploreCount(count)}</span>
          <button className="primary" onClick={() => void doSpin([], [])}>{copy.spinGlobe}</button>
          <button className="link center" onClick={() => (last ? onOnlyOne(last.place) : onSecret())}>{copy.pickInSecret}</button>
        </section>
      ) : (
        <section className="w-card" aria-live="polite">
          <p className="line center">{copy.exploredAllList}</p>
          <button className="primary" onClick={onPlayAgain}>{copy.playAgain}</button>
        </section>
      )}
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
      {sheet && <StoryPack names={names} explore={explore} markers={postMarkers(states)} counts={counts} decision={decision} land={land}
        isAmbiguous={isAmbiguous} cards={pack(decision)} update={update} onClose={() => setSheet(false)} onShared={onShared} />}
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
