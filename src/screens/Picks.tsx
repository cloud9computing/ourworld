import { useEffect, useMemo, useRef, useState } from 'react';
import { copy } from '../data/copy';
import { sentence, type ExploreEntry } from '../lib/explore';
import type { City } from '../lib/places/index';
import { comparePicks, decideBetween, globeChoice, type Decision, type Pick } from '../lib/picks';
import { Globe, type GlobeHandle } from '../components/Globe';
import { PlaceCard, PromptCard, vibrate } from '../components/Cards';
import { ShareSheet } from '../components/ShareSheet';
import type { WorldModel } from '../lib/shape/world';
import type { MergedPlace } from '../lib/explore';

type Stage =
  | { kind: 'pick'; turn: 0 | 1 }
  | { kind: 'handover' }
  | { kind: 'ready' }
  | { kind: 'match'; decision: Decision }
  | { kind: 'two' }
  | { kind: 'spin' }
  | { kind: 'result'; decision: Decision };

/**
 * "Where to first?" (speclet v12, sections 5 and 6): two secret picks on one phone, the invited partner first,
 * then the reveal: a match, or two good ideas to choose between, or the globe decides (50/50).
 * `only`: one place left, so there's nothing to pick: straight to the result.
 */
/** What the result screens need to share the next stop, and the globe behind their card (v13). */
export type ShareKit = {
  /** The model for the shared image, turned to the next stop. */
  modelFor: (d: Decision) => WorldModel;
  names: [string, string]; states: MergedPlace[]; counts: { together: number; one: number; neither: number };
  update: boolean; onShared: () => void;
};

export function Picks({ entries, order, land, bot, only, share, onDecided, onBack, onCancel }: {
  entries: ExploreEntry[];
  /** Who picks first and second. */
  order: [string, string];
  land: ArrayLike<number>;
  /** Single-player: the bot is this partner and picks by itself. */
  bot?: string;
  only?: City;
  share: ShareKit;
  onDecided: (d: Decision) => void;
  /** "Back to our world" from a result screen. */
  onBack: () => void; onCancel: () => void;
}) {
  const [sheet, setSheet] = useState<Decision | undefined>();
  // every result screen: share our next stop (the sheet, directly), or go back to our world
  const finish = (d: Decision) => (<>
    <button className="primary push" onClick={() => setSheet(d)}>{copy.shareNextStop}</button>
    <button className="link center" onClick={onBack}>{copy.backToWorld}</button>
    {sheet && <ShareSheet model={share.modelFor(sheet)} names={share.names} explore={entries} counts={share.counts} decision={sheet}
      land={land} update={share.update} onClose={() => setSheet(undefined)} onShared={share.onShared} />}
  </>);
  const open = useMemo(() => entries.filter(e => !e.went), [entries]);
  const [stage, setStage] = useState<Stage>(() => (only ? { kind: 'result', decision: { place: only, how: 'only' } } : { kind: 'pick', turn: 0 }));
  const [picks, setPicks] = useState<Pick[]>([]);
  useEffect(() => { window.scrollTo(0, 0); }, [stage.kind]);
  useEffect(() => { if (only) onDecided({ place: only, how: 'only' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // single-player: the bot locks in its pick by itself, then hands over
  useEffect(() => {
    if (stage.kind !== 'pick' || order[stage.turn] !== bot || !open.length) return;
    const e = open[Math.floor(Math.random() * open.length)];
    setPicks(p => [...p, { who: bot!, place: e.place }]);
    setStage(stage.turn === 0 ? { kind: 'handover' } : { kind: 'ready' });
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (d: Decision, next: Stage) => { onDecided(d); setStage(next); };

  if (stage.kind === 'pick') {
    if (order[stage.turn] === bot) return <main className="screen picks" />;
    return <PickScreen key={stage.turn} who={order[stage.turn]} other={order[1 - stage.turn]} entries={open} land={land}
      onCancel={stage.turn === 0 ? onCancel : undefined}
      onLock={place => {
        setPicks(p => [...p, { who: order[stage.turn], place }]);
        setStage(stage.turn === 0 ? { kind: 'handover' } : { kind: 'ready' });
      }} />;
  }

  if (stage.kind === 'handover') {
    return (<main className="screen picks handover">
      <div className="hand-body">
        <span className="tick" aria-hidden>✓</span>
        <h2 className="reveal-q">{copy.pickLocked(order[0])}</h2>
        <p className="sub center">{copy.passPhone(order[1])}</p>
      </div>
      <button className="primary" onClick={() => setStage({ kind: 'pick', turn: 1 })}>{copy.myTurn(order[1])}</button>
    </main>);
  }

  if (stage.kind === 'ready') {
    return (<main className="screen picks handover">
      <div className="hand-body"><h2 className="reveal-q">{copy.ready}</h2></div>
      <button className="primary" onClick={() => {
        const r = comparePicks(picks[0], picks[1]);
        if (r.kind === 'same') { vibrate(); decide(r.decision, { kind: 'match', decision: r.decision }); } else setStage({ kind: 'two' });
      }}>{copy.showPicks}</button>
    </main>);
  }

  if (stage.kind === 'match') {
    const place = stage.decision.place;
    return (<main className="screen picks">
      <p className="eyebrow center">{copy.pickEyebrow}</p>
      <ResultStage place={place} states={share.states} land={land} rings>
        <PlaceCard label={copy.bothPicked} city={place} land={land} cls="discover" />
      </ResultStage>
      <p className="hero-line center">{copy.weBothPicked(place.name)}</p>
      <p className="sub center">{copy.noWord}</p>
      <PromptCard ask="each other" text={copy.firstThing} />
      {finish(stage.decision)}
    </main>);
  }

  if (stage.kind === 'two') {
    const [p1, p2] = picks;
    const choose = (p: Pick) => decide(decideBetween(p1, p2, 'chosen', p), { kind: 'result', decision: decideBetween(p1, p2, 'chosen', p) });
    return (<main className="screen picks">
      <p className="eyebrow center">{copy.pickEyebrow}</p>
      <h2 className="reveal-q">{copy.twoGoodIdeas}</h2>
      <div className="cards two">
        {[p1, p2].map(p => (
          <div key={p.who} className="pick-col">
            <PlaceCard label={copy.pickLabel(p.who)} city={p.place} land={land} />
            <button className="link go-with" onClick={() => choose(p)}>{copy.goWithThis}</button>
          </div>
        ))}
      </div>
      <PromptCard ask="each other" text={copy.whyThatOne} />
      <p className="sub center dim">{copy.cantAgree}</p>
      <button className="primary push" onClick={() => setStage({ kind: 'spin' })}>{copy.letGlobeDecide}</button>
    </main>);
  }

  if (stage.kind === 'spin') {
    return <GlobeDecides picks={[picks[0], picks[1]]} land={land} onDone={d => onDecided(d)} finish={finish} />;
  }

  // the result: chosen by hand, or the one place left
  const d = stage.decision;
  return (<main className="screen picks">
    <p className="eyebrow center">{copy.pickEyebrow}</p>
    <ResultStage place={d.place} states={share.states} land={land}>
      <PlaceCard label={d.by ? copy.pickLabel(d.by) : copy.bothPicked} city={d.place} land={land} cls="glow" />
    </ResultStage>
    <p className="hero-line center">{copy.nextStopLine(d.place.name)}</p>
    <p className="sub center">{d.how === 'only' ? copy.oneLeft : copy.choseTheirPick(d.by!)}</p>
    {finish(d)}
  </main>);
}

/** One partner's secret pick: the small globe, the list, and "Lock in Kyoto". */
function PickScreen({ who, other, entries, land, onLock, onCancel }: {
  who: string; other: string; entries: ExploreEntry[]; land: ArrayLike<number>;
  onLock: (place: City) => void; onCancel?: () => void;
}) {
  const globe = useRef<GlobeHandle>(null);
  const [chosen, setChosen] = useState<number | undefined>();
  const pins = useMemo(() => entries.map(e => ({ id: e.place.id, lat: e.place.lat, lon: e.place.lon, name: e.place.name, big: e.bothDream, state: e.state })), [entries]);
  const choice = entries.find(e => e.place.id === chosen);
  const choose = (id: number) => { setChosen(id); globe.current?.flyTo(id); };
  return (<main className="screen picks pick">
    <div className="pick-top">
      <span className="pick-who">{copy.pickLabel(who)}</span>
      <span className="pick-away">{copy.lookAway(other)}</span>
    </div>
    <div className="pick-globe">
      <Globe ref={globe} land={land} pins={pins} selected={chosen} intro="still" onPick={choose} onTapEmpty={() => { /* keep the choice */ }}
        label={`A globe with the ${entries.length} places still waiting for us`} />
    </div>
    <h2 className="reveal-q">{copy.pickQuestion}</h2>
    <ul className="pick-list" role="radiogroup" aria-label={copy.pickQuestion}>
      {entries.map(e => (
        <li key={e.place.id}>
          <button role="radio" aria-checked={chosen === e.place.id} className={`pick-row ${chosen === e.place.id ? 'on' : ''}`} onClick={() => choose(e.place.id)}>
            <span className="radio" aria-hidden />
            <span className="pick-text">
              <span><span className="pick-place">{e.place.name}</span> <span className="pick-country">{e.place.country}</span></span>
              <span className="pick-origin">{sentence(e.origin)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
    <button className="primary" disabled={!choice} onClick={() => choice && onLock(choice.place)}>{copy.lockIn(choice?.place.name)}</button>
    {onCancel && <button className="link center dim" onClick={onCancel}>{copy.notNow}</button>}
  </main>);
}

/** The tie-break (v12 section 6): the globe shows only the two picks, spins and slows, and lands on one, 50/50. */
function GlobeDecides({ picks, land, onDone, finish }: { picks: [Pick, Pick]; land: ArrayLike<number>; onDone: (d: Decision) => void; finish: (d: Decision) => JSX.Element }) {
  const globe = useRef<GlobeHandle>(null);
  const [hl, setHl] = useState<number | undefined>(picks[0].place.id);
  const [result, setResult] = useState<Decision | undefined>();
  const pins = useMemo(() => picks.map(p => ({ id: p.place.id, lat: p.place.lat, lon: p.place.lon, name: p.place.name, big: true, state: 'neither' as const })), [picks]);
  useEffect(() => {
    const winner = globeChoice(picks[0], picks[1], Math.random());
    // the highlight moves between the two rings, slowing down as the globe does
    let i = 0, alive = true, delay = 90;
    const flick = () => {
      if (!alive) return;
      i++; setHl(picks[i % 2].place.id);
      delay *= 1.22;
      if (delay < 900) window.setTimeout(flick, delay);
    };
    window.setTimeout(flick, delay);
    globe.current?.spinTo(winner.place.id).then(() => {
      if (!alive) return;
      alive = false;
      setHl(winner.place.id);
      globe.current?.burst(winner.place.id);
      vibrate();
      const d = decideBetween(picks[0], picks[1], 'globe', winner);
      setResult(d); onDone(d);
    });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (<main className="screen picks decides">
    <p className="eyebrow center" style={{ visibility: result ? 'visible' : 'hidden' }}>{copy.globeHasSpoken}</p>
    <div className="pick-globe big">
      <Globe ref={globe} land={land} pins={pins} selected={hl} intro="still" onPick={() => { /* watching */ }} onTapEmpty={() => { /* watching */ }}
        label="The globe deciding between our two picks" />
    </div>
    {result && (<>
      <p className="hero-line center">{copy.nextStopLine(result.place.name)}</p>
      <p className="sub center">{copy.globePicked(result.by!, result.other!.name)}</p>
      {finish(result)}
    </>)}
  </main>);
}

/**
 * A result card with our world behind it (v13 section 3): the globe from "This is our world", faded, turns and zooms
 * in over about 1.5 s until the chosen place sits centred behind the card, its marker pulsing. Pink rings, when
 * asked for, stay inside this stage, behind the card, so they never cross any text.
 */
function ResultStage({ place, states, land, rings = false, children }: {
  place: City; states: MergedPlace[]; land: ArrayLike<number>; rings?: boolean; children: JSX.Element;
}) {
  const globe = useRef<GlobeHandle>(null);
  const pins = useMemo(() => states.map(m => ({ id: m.place.id, lat: m.place.lat, lon: m.place.lon, name: m.place.name, big: m.bothDream, state: m.state })), [states]);
  const target = useMemo(() => states.find(m => m.members.some(x => x.id === place.id))?.place.id ?? place.id, [states, place]);
  useEffect(() => { globe.current?.focus(target, 1500, 2.2); }, [target]);
  return (
    <div className="result-stage">
      <div className="result-globe" aria-hidden>
        <Globe ref={globe} land={land} pins={pins} selected={target} intro="still" onPick={() => { /* behind the card */ }} onTapEmpty={() => { /* behind the card */ }} label="" />
      </div>
      {rings && <><span className="ring r1" aria-hidden /><span className="ring r2" aria-hidden /></>}
      <div className="cards one result-card">{children}</div>
    </div>
  );
}
