import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { byId, promptFor } from '../data/bank';
import { stateCounts, type ExploreEntry, type MergedPlace } from '../lib/explore';
import type { City } from '../lib/places/index';
import { markerSvg } from '../lib/shape/chart';
import { heartSvg } from '../lib/shape/heart';
import { Globe, WAVE_MS, type GlobeHandle } from '../components/Globe';
import { ShareButton, useWorldShare } from '../components/Share';
import type { PostOptions } from '../lib/post/render';
import { stopOrigin } from '../lib/nextStop';
import { distanceKm } from '../lib/shape/geo';
import { placeName } from '../lib/post/content';
import { worldFit } from '../lib/shape/worldFit';
import type { LandMask } from '../lib/landMask';
import { placeStories } from '../lib/stories';
import { ExploreMode } from './ExploreMode';

const D = Math.PI / 180;
/** v18 A4: in the Region and Close views the globe dives into Our World first, and everything after waits this long. */
export const DIVE_MS = 1000;

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The ending's timeline (v16 section 3), in ms: the title fades in; the pins light up west to east and the legend
 * fades in; the hero counts up; the globe spins about a turn and a half while picking our next stop; it lands, the
 * heart beats once and the place appears; then Share Our World and the footer.
 */
export const ENDING = { pins: 500, hero: 2500, pick: 3500, land: 7000, done: 7500 } as const;
/** Phases: 0 title, 1 pins and legend, 2 hero, 3 picking, 4 landed, 5 done (the final state). */
type Phase = 0 | 1 | 2 | 3 | 4 | 5;
const FINAL: Phase = 5;

type State = 'together' | 'one' | 'neither';
const STATES: State[] = ['together', 'one', 'neither'];
const legendLabel = (st: State) => (st === 'together' ? copy.legendTogether : st === 'one' ? copy.legendOne : copy.legendNeither);
const markerIcon = (st: State) => `<svg viewBox="-10 -10 20 20" width="13" height="13">${markerSvg(st, { x: 0, y: 0 }, 1.9).replace(/fill="#0B0A12"/g, 'fill="none"')}</svg>`;

/** The small heart with its sparkle, before "OUR NEXT STOP" (the same heart as on the globe). */
export const HeartIcon = ({ size = 18 }: { size?: number }) => (
  <svg className="heart-icon" viewBox="-11 -11 22 22" width={size} height={size} aria-hidden dangerouslySetInnerHTML={{ __html: heartSvg(0, 0.6, 5.4) }} />
);

/** A number counting up from 0 over about a second, once `run` turns true (straight to it when not animated). */
function useCountUp(target: number, run: boolean, animate: boolean): number {
  const [n, setN] = useState(animate ? 0 : target);
  useEffect(() => {
    if (!animate) { setN(target); return; }
    if (!run) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 1000);
      setN(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, animate, target]);
  return n;
}

/**
 * "This is Our World" (v16): an ending that plays by itself and needs no decisions. Everything centred: the title
 * and byline, the globe with our next stop as a heart, the legend, how many places are still to explore together,
 * then our next stop (picked by Our World), Share Our World and the footer. A tap skips to the end. It plays once
 * a session; after that (coming back from Our list) it opens on the final state.
 */
export function World({ names, states, next, round, land, mask, centre, play, skipWave = false, post, isAmbiguous, opened, hearts,
  onPlayed, onList, onPlayAgain, onOpen, onHeart }: {
  names: [string, string]; states: MergedPlace[];
  /** Our next stop, picked by Our World once the swap was complete. None: every place explored (the zero state). */
  next?: ExploreEntry;
  together?: City[]; round: number; land: ArrayLike<number>; centre?: { lat: number; lon: number };
  /** v18: the finer land for zoomed views (loaded on demand). */
  mask?: LandMask;
  /** v18 B3, B5: places opened in explore mode, and the reveal's hearts (the story pack). */
  opened: number[]; hearts: string[];
  onOpen: (cityId: number) => void; onHeart: (key: string) => void;
  /** Play the ending (once a session). */
  play: boolean;
  /** v19: opened straight from the reveal: the places are already coloured in, so no colouring wave (and no dive). */
  skipWave?: boolean;
  /** What Our World's video shows: Share Our World shares it. */
  post?: PostOptions;
  isAmbiguous: (c: City) => boolean;
  onPlayed: () => void; onList: () => void; onPlayAgain: () => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  const counts = useMemo(() => stateCounts(states), [states]);
  const count = counts.one + counts.neither;
  const reduce = useMemo(reduceMotion, []);
  const animate = play && !reduce;
  const [phase, setPhase] = useState<Phase>(animate ? 0 : FINAL);
  // grey until the wave reaches them: the wave starts half a second in (in the future until then)
  // (the wave's start is set when the ending starts playing, after the dive in a zoomed view)
  const [wave, setWave] = useState<number | undefined>(() => (animate ? performance.now() + 1e9 : undefined));
  const [landedAt, setLandedAt] = useState(() => performance.now() - 1000);
  const [only, setOnly] = useState<State | undefined>();
  // v18 B1: explore mode, over the ending (which stays as it was underneath)
  const [exploring, setExploring] = useState<{ pin?: number } | null>(null);
  const share = useWorldShare(post);
  const timers = useRef<number[]>([]);
  const done = phase === FINAL;
  const shown = useCountUp(count, phase >= 2, animate);

  const pins = useMemo(() => states.map(m => ({
    id: m.place.id, lat: m.place.lat, lon: m.place.lon, name: m.place.name, big: m.bothDream, state: m.state,
    count: m.members.length, both: new Set(m.all.map(x => x.role)).size > 1,
  })), [states]);
  // the next stop's pin: its merged place (the entry's place, or the place it merged into)
  // the next stop's pin: its merged place (the entry's place, or the place it merged into, or else the nearest), so
  // it's always drawn as the heart (v17)
  const nextPin = useMemo(() => {
    if (!next || !states.length) return undefined;
    const hit = states.find(m => m.place.id === next.place.id || m.members.some(p => p.id === next.place.id));
    if (hit) return hit.place.id;
    return [...states].sort((a, b) => distanceKm(a.place, next.place) - distanceKm(b.place, next.place))[0].place.id;
  }, [states, next]);
  // v17: where the globe lands: the heart well in view, with as much of the rest of our world as fits beside it.
  // v18: a world all in one region lands on the zoomed view of it instead (A1)
  const fit = useMemo(() => worldFit(pins.map(p => ({ id: p.id, lat: p.lat, lon: p.lon, state: p.state })), nextPin), [pins, nextPin]);
  const zoomed = fit.mode !== 'world';
  const landing = nextPin !== undefined || zoomed ? fit.view : undefined;
  const dive = zoomed && animate && !skipWave ? DIVE_MS : 0;
  // straight from the reveal: the legend and count come in at once, and the picking starts about 1.6 s sooner
  const lead = skipWave ? -1600 : dive;
  const stories = useMemo(() => placeStories(states, names, round), [states, names, round]);

  const finish = () => {
    timers.current.forEach(t => window.clearTimeout(t)); timers.current = [];
    setWave(undefined);
    if (landing) globe.current?.face(landing);
    setPhase(FINAL);
    onPlayed();
  };

  // the ending plays by itself
  useEffect(() => {
    if (!animate) {
      if (landing) globe.current?.face(landing);
      if (play) onPlayed();
      return;
    }
    let live = true;
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(() => { if (live) f(); }, ms));
    if (skipWave) { setWave(undefined); globe.current?.face(fit.view); }
    else setWave(performance.now() + ENDING.pins + dive);
    if (dive) {
      // v18 A4: the whole planet with grey pins, then a dive into Our World (zooming and turning to the fitted view)
      globe.current?.face({ lat: fit.centre.lat * D, lon: fit.centre.lon * D, zoom: 1 });
      at(ENDING.pins, () => { void globe.current?.dive(fit.view, DIVE_MS); });
    }
    at(skipWave ? 200 : ENDING.pins + dive, () => setPhase(1));
    at(ENDING.hero + lead, () => setPhase(2));
    at(ENDING.pick + lead, () => {
      if (!landing) { setWave(undefined); setPhase(FINAL); onPlayed(); return; }
      setPhase(3);
      let landed = false;
      const onLanded = () => {
        if (!live || landed) return;
        landed = true;
        setPhase(p => (p === FINAL ? p : 4)); setLandedAt(performance.now());
        at(ENDING.done - ENDING.land, () => { setWave(undefined); setPhase(FINAL); onPlayed(); });
      };
      // the World view spins about a turn and a half; a zoomed view drifts across the region (about 20° either side)
      // and settles on the heart, as a full turn would leave the region
      const ms = ENDING.land - ENDING.pick;
      void (zoomed ? globe.current?.drift(landing, ms, Math.min(20 * D, (0.6 * fit.spreadKm) / 6371)) : globe.current?.land(landing, ms))?.then(onLanded);
      // should the landing not report back (a hidden tab, say), the ending carries on regardless
      at(ms + 600, () => { if (!landed) { globe.current?.face(landing); onLanded(); } });
    });
    return () => { live = false; timers.current.forEach(t => window.clearTimeout(t)); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // v18 B1: explore mode, once the ending has landed (or been skipped); back (Android's gesture, the browser's) closes it
  const openExplore = (pin?: number) => {
    if (!done || exploring) return;
    history.pushState({ ourworld: 'explore' }, '');
    setExploring({ pin });
  };
  const closeExplore = () => { if (history.state?.ourworld === 'explore') history.back(); else setExploring(null); };
  useEffect(() => {
    const onPop = () => setExploring(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!done && (e.key === 'Enter' || e.key === ' ')) finish(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const label = next ? next.place.name : '';
  const heart = next && nextPin !== undefined && phase >= 4 ? { id: nextPin, label, at: landedAt } : undefined;
  const origin = next ? stopOrigin(next, names, { dreamWeShare: copy.dreamWeShare, toShow: copy.toShowOther, someday: copy.onSomeday }) : '';
  const ambiguous = next && isAmbiguous(next.place);
  const show = (p: Phase) => (phase >= p ? 'on' : 'off');

  return (
    <main className={`screen world ending ${animate ? 'playing' : reduce && play ? 'fade' : ''} ${done ? 'done' : ''} ${exploring ? 'exploring' : ''}`} data-phase={phase} data-mode={fit.mode}
      onClickCapture={e => { if (!done) { e.stopPropagation(); e.preventDefault(); finish(); } }}>
      <header className="w-head">
        <h1 className="w-title">{copy.thisIsOurWorld}</h1>
        <p className="w-byline">{names[0]} <span className="amp">&amp;</span> {names[1]}</p>
      </header>
      <div className="w-stage">
        <div className="w-globe">
          <Globe ref={globe} land={land} mask={mask} pins={pins} centre={centre} only={done ? only : undefined} intro="still"
            wave={wave} heart={heart} locked={!done} noDrag fit={{ mode: fit.mode, k: fit.k, zoom: fit.view.zoom }} labels={zoomed ? 8 : 0} paused={!!exploring}
            onPick={id => openExplore(id)} onTapEmpty={() => openExplore()}
            label={`A globe with every place in Our World: ${states.length} places${next ? `. Our next stop: ${next.place.name}` : ''}`} />
          {done && (
            <button className="w-expand round" aria-label={copy.exploreOpen} onClick={() => openExplore()}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></svg>
            </button>
          )}
        </div>
      </div>
      <div className={`eg-legend w-legend fade-${show(1)}`} role="group" aria-label="Show only" style={{ ['--fade' as string]: `${WAVE_MS}ms` }}>
        {STATES.map((st, i) => (<span key={st} className="w-legend-item">
          {i > 0 && <span className="w-sep" aria-hidden>·</span>}
          <button className={`w-filter ${only === st ? 'on' : ''}`} aria-pressed={only === st} tabIndex={done ? 0 : -1}
            onClick={() => setOnly(o => (o === st ? undefined : st))}>
            <span dangerouslySetInnerHTML={{ __html: markerIcon(st) }} aria-hidden />
            <span className="w-count">{counts[st]}</span> {legendLabel(st)}
          </button>
        </span>))}
      </div>

      {count > 0 ? (
        <div className={`w-hero fade-${show(2)}`} aria-live="polite">
          <span className="w-number">{shown}</span>
          <span className="w-phrase">{count === 1 ? 'place' : 'places'} still to<br />explore together</span>
        </div>
      ) : (
        <p className={`w-hero w-all fade-${show(2)}`}>{copy.exploredAllList}</p>
      )}

      {next && (<>
        <hr className={`w-divider fade-${show(3)}`} />
        <section className={`w-next-stop fade-${show(3)}`} aria-live="polite">
          <p className="w-next-label"><HeartIcon /> {copy.ourNextStop}</p>
          <div className="w-next-swap">
            <p className={`w-picking ${phase === 3 ? 'in' : 'out'}`} aria-hidden={phase !== 3}>{copy.globePicking}</p>
            <div className={`w-next-place ${phase >= 4 ? 'in' : 'out'}`} aria-hidden={phase < 4}>
              <p className="w-next-name">{next.place.name}{ambiguous && <span className="w-next-country">, {next.place.country}</span>}</p>
              <p className="w-next-origin">{origin}</p>
            </div>
          </div>
        </section>
      </>)}

      <div className={`w-actions fade-${show(FINAL)}`} aria-hidden={!done}>
        <ShareButton s={share} label={copy.shareOurWorld} />
        <div className="row foot-links">
          <button className="link" onClick={onList}>{copy.ourList}</button>
          <span className="dim" aria-hidden>·</span>
          <button className="link" onClick={onPlayAgain}>{copy.playAgain}</button>
        </div>
      </div>

      {exploring && (
        <ExploreMode land={land} mask={mask} pins={pins} fit={{ mode: fit.mode, k: fit.k }} start={landing ?? fit.view}
          heart={next && nextPin !== undefined ? { id: nextPin, label } : undefined} stories={stories} nextCity={next?.place.id}
          opened={opened} hearts={hearts} isAmbiguous={isAmbiguous} initialPin={exploring.pin}
          onOpen={onOpen} onHeart={onHeart} onClose={closeExplore} />
      )}
    </main>
  );
}

/** Every place as a marker on the shared post's globe. */
export const postMarkers = (states: MergedPlace[]) => states.map(m => ({
  id: m.place.id, lat: m.place.lat, lon: m.place.lon, state: m.state,
  name: m.place.name, count: m.members.length, both: new Set(m.all.map(x => x.role)).size > 1,
}));

/** The next stop as the post names it (with its country when the name alone is ambiguous). */
export const nextStopName = (c: City, isAmbiguous: (c: City) => boolean) => placeName(c, isAmbiguous);

/** The same prompt the reveal showed for the question that produced this place. */
export function promptLine(e: { questionId?: number; ask: string }, round: number): string {
  const q = e.questionId !== undefined ? byId.get(e.questionId) : undefined;
  if (q) return promptFor(q, round, e.ask);
  return `Ask ${e.ask}: ${copy.lovedPrompt.charAt(0).toLowerCase()}${copy.lovedPrompt.slice(1)}`;
}
