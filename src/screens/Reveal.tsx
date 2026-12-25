import { useEffect, useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { byId, JUST_MET, promptText, sharedText, type BankQuestion, type Tier } from '../data/bank';
import { cityInRegion, classify, compareLists } from '../lib/reveal/reveal';
import { connectingFact } from '../lib/reveal/facts';
import { alreadyShared, beenKey, exploreCount, exploreList } from '../lib/explore';
import type { City, CityIndex } from '../lib/places/index';
import { PlaceCard, PromptCard, vibrate } from '../components/Cards';
import type { Person } from '../state/people';

import { revealSteps, stepKey, type Step } from '../lib/reveal/steps';
import { allPlaces, cardChange, colouredCount, lastColouringStep, paintAt } from '../lib/colouring';
import { Stage, aimKey, type Aim, type Pulse } from '../components/Stage';
import type { LandMask } from '../lib/landMask';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;


export function Reveal({ a, b, tier, round, questions, index, land, mask, been, went, onBeen, onFinal, onExit, initialStep = 0, onStep,
  hearts = [], onHeart, onAllColoured }: {
  a: Person; b: Person; tier: Tier; round: number; questions: number[]; index: CityIndex; land: ArrayLike<number>;
  /** v18: finer land for a stage zoomed into a region. */
  mask?: LandMask;
  /** The card to start on (after a reload), and a callback to remember each new one. */
  initialStep?: number; onStep?: (step: number) => void;
  been: Record<string, boolean>; went: number[];
  /** "Been there together?" for an Act 1 place; undefined clears the answer (Back on step 2, v11). */
  onBeen: (key: string, together: boolean | undefined) => void;
  onFinal: () => void; onExit: () => void;
  /** v15: cards kept for the story pack (by step key), and a tap on a card's heart. */
  hearts?: string[]; onHeart?: (key: string) => void;
  /** v15: every place has its final colour (the background video can start). */
  onAllColoured?: () => void;
}) {
  const justMet = tier === JUST_MET;
  const qs = useMemo(() => questions.map(id => byId.get(id)).filter((q): q is BankQuestion => !!q), [questions]);
  const steps = useMemo<Step[]>(() => revealSteps(qs, a, b), [qs, a, b]);

  const [n, setN] = useState(() => Math.max(0, Math.min(initialStep, steps.length - 1)));
  const [opened] = useState(n);
  const [flipped, setFlipped] = useState(0);
  const [merged, setMerged] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const step = steps[n];
  useEffect(() => { window.scrollTo(0, 0); }, [n]);
  const still = useMemo(reduceMotion, []);

  // the two answers on the current card(s)
  const pairOf = (s: Step): [City | undefined, City | undefined] =>
    s.kind === 'pair' ? [a.answers[s.q.id], b.answers[s.q.id]]
      : s.kind === 'guess' ? [s.guesser.answers[s.q.id], s.owner.answers[s.q.guessOf!]] : [undefined, undefined];
  const [c1, c2] = pairOf(step);
  const isSame = (step.kind === 'pair' || step.kind === 'guess') && flipped >= 2 && classify(c1, c2, index.isSmall) === 'same';

  // a match: after both cards are up, they slide into one, with a pulse and a light vibration
  useEffect(() => {
    if (!isSame) return;
    const t = window.setTimeout(() => { setMerged(true); vibrate(); }, 700);
    return () => window.clearTimeout(t);
  }, [isSame]);

  const explore = useMemo(() => exploreList({ tier, questions, a, b, been, went }), [tier, questions, a, b, been, went]);

  // v15: colouring in our world. Every place starts grey; each card colours in what it shows
  const args = useMemo(() => ({ tier, questions, a, b, been, went }), [tier, questions, a, b, been, went]);
  const finals = useMemo(() => allPlaces(args), [args]);
  const paintBefore = useMemo(() => paintAt(args, steps, n - 1, finals), [args, steps, n, finals]);
  const paintAfter = useMemo(() => paintAt(args, steps, n, finals), [args, steps, n, finals]);
  const lastColouring = useMemo(() => lastColouringStep(args, steps, finals), [args, steps, finals]);
  /** The stage's pin for an answer: its own, or the nearby place it merged into. */
  const pinOf = (c?: City) => (c ? finals.find(f => f.place.id === c.id || f.members.some(m => m.id === c.id))?.place.id : undefined);

  // reset the cards in the same update that changes the question, so no answer ever shows face up early
  const go = (to: number) => { setFlipped(0); setMerged(false); setTour(0); setN(to); onStep?.(to); };
  const next = () => {
    if (n < steps.length - 1) { go(n + 1); return; }
    // v19 section 3: the cards fade down and the globe grows back to full size, then the ending
    if (still) { onFinal(); return; }
    setLeaving(true);
    window.setTimeout(onFinal, 550);
  };
  // v11: Back on the second step of an Act 1 card goes back to the decision, with the answer cleared
  const back = () => {
    if (step.kind === 'past' && flipped >= 1) {
      const key = beenKey(step.q.id, step.owner.role);
      const fixed = justMet || alreadyShared(step.owner.answers[step.q.id]!, step.other, qs);
      if (!fixed && been[key] !== undefined) { onBeen(key, undefined); return; }
    }
    if (n > 0) go(n - 1); else onExit();
  };

  // v19 section 2: "The places in between" visits each listed place in turn (at most 6), then fits them all
  const [tour, setTour] = useState(0);
  const listCities = useMemo<City[]>(() => {
    if (step.kind !== 'lists') return [];
    if (justMet) return [...a.together, ...b.together];
    const listA = [...a.together, ...a.lived], listB = [...b.together, ...b.lived];
    const inA = compareLists(listA, b.places.visited as City[]), inB = compareLists(listB, a.places.visited as City[]);
    return [...inA.both, ...inB.both, ...inA.onlyA, ...inB.onlyA];
  }, [step, justMet, a, b]);
  const tourPins = useMemo(() => [...new Set(listCities.map(pinOf).filter((x): x is number => x !== undefined))], [listCities]); // eslint-disable-line react-hooks/exhaustive-deps
  const TOUR_MAX = 6;
  useEffect(() => {
    if (step.kind !== 'lists' || !tourPins.length) return;
    if (still) { setTour(tourPins.length); return; }
    let i = 0;
    const t = window.setInterval(() => {
      i++;
      // past the first six, the rest colour in together as the globe pulls back to fit them all
      setTour(i >= TOUR_MAX || i >= tourPins.length ? tourPins.length : i);
      if (i >= Math.min(TOUR_MAX, tourPins.length)) window.clearInterval(t);
    }, 650);
    // the first place straight away
    setTour(0);
    return () => window.clearInterval(t);
  }, [n, tourPins.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const visited = new Set(tourPins.slice(0, step.kind === 'lists' ? tour + (tour < tourPins.length ? 1 : 0) : 0));

  let body: JSX.Element;
  let title: string;
  let ready = true;
  const card = (label: string, city: City | undefined, sub?: string, cls = '') =>
    <PlaceCard label={label} city={city} sub={sub} cls={cls} />;
  // where the stage looks on this beat: never at an answer before its card is turned over (v19 section 2)
  let aim: Aim = { kind: 'home' };
  let arc: [number, number] | undefined;

  if (step.kind === 'intro') {
    // v15 section 2: "Our world, so far": every place both of us named, as grey pins, before anything is revealed
    title = copy.soFarTitle;
    body = (<div className="so-far">
      <p className="so-far-count center">{finals.length}</p>
      <p className="sub center">{copy.soFarLine(finals.length)}</p>
      <button className="primary" onClick={() => go(1)}>{copy.startReveal}</button>
    </div>);
  } else if (step.kind === 'past') {
    // Act 1 (v11 section 2): one screen in two steps. The decision, then, in place, what it means.
    const { q, owner, other } = step;
    const place = owner.answers[q.id]!;
    const key = beenKey(q.id, owner.role);
    const shared = alreadyShared(place, other, qs);
    const choice = shared ? true : justMet ? false : been[key];
    ready = flipped >= 1 && choice !== undefined;
    if (flipped >= 1) { const id = pinOf(place); if (id !== undefined) aim = { kind: 'place', id }; }
    title = sharedText(q);
    body = (<>
      <div className="cards one">
        <Flip shown={flipped >= 1} prompt={copy.tapToSee(other.name, owner.name)} enabled={flipped === 0}
          onFlip={() => { setFlipped(1); if (justMet && !shared) vibrate(); }}>
          {card(copy.fromWorld(owner.name), place)}
        </Flip>
      </div>
      {flipped >= 1 && choice === undefined && (<div className="decide">
        <p className="ask center">{copy.haveYouBeen(other.name, place.name, owner.name)}</p>
        <div className="choice">
          <button className="outline" onClick={() => onBeen(key, true)}>{copy.beenTogether}</button>
          <button className="outline" onClick={() => { onBeen(key, false); vibrate(); }}>{copy.notYet}</button>
        </div>
      </div>)}
      {flipped >= 1 && choice !== undefined && (<div className="outcome">
        {choice
          ? <p className="line center">{copy.alreadyShare}</p>
          : <><p className="hero-line center">{copy.newTo(other.name)}</p><p className="sub center">{copy.addedToExplore}</p></>}
        <PromptCard ask={owner.name} text={promptText(q, round)} />
      </div>)}
    </>);
  } else if (step.kind === 'pair' || step.kind === 'guess') {
    const q = step.q;
    const guess = step.kind === 'guess';
    const first = guess ? step.guesser : a, second = guess ? step.owner : b;
    const m = classify(c1, c2, index.isSmall);
    const about = !guess && q.about && q.aboutLabel;
    ready = flipped >= 2;
    if (flipped === 1) { const id = pinOf(c1); if (id !== undefined) aim = { kind: 'place', id }; }
    if (flipped >= 2) {
      const p1 = pinOf(c1), p2 = pinOf(c2);
      if (p1 !== undefined && p2 !== undefined && p1 !== p2) { aim = { kind: 'fit', ids: [p1, p2] }; arc = [p1, p2]; }
      else if (p1 !== undefined || p2 !== undefined) aim = { kind: 'place', id: (p1 ?? p2)! };
    }
    // cards are labelled by who the answer is about on questions about each other (v11 section 3)
    const label1 = guess ? copy.guessOf(first.name) : about ? q.aboutLabel!(a.name, b.name) : copy.answerOf(a.name);
    const label2 = guess ? copy.answerOf(second.name) : about ? q.aboutLabel!(b.name, a.name) : copy.answerOf(b.name);
    const sub1 = about ? copy.answerOf(a.name) : undefined, sub2 = about ? copy.answerOf(b.name) : undefined;
    const mergedLabel = guess ? copy.guessOf(first.name) : about ? q.aboutLabel!(copy.bothOfYou, copy.bothOfYou.toLowerCase()) : copy.bothOfYou;
    title = sharedText(q);
    body = (<>
      {merged ? (
        <div className="cards one matched">{card(mergedLabel, c1, undefined, 'glow')}</div>
      ) : (
        <div className={`cards two ${isSame ? 'merging' : ''}`}>
          <Flip shown={flipped >= 1} prompt={copy.tapToSee(second.name, guess ? copy.guessOf(first.name) : first.name)} onFlip={() => setFlipped(1)} enabled={flipped === 0}>
            {card(label1, c1, sub1)}
          </Flip>
          <Flip shown={flipped >= 2} prompt={copy.tapToSee(first.name, second.name)} onFlip={() => setFlipped(2)} enabled={flipped === 1}>
            {card(label2, c2, sub2)}
          </Flip>
        </div>
      )}
      {flipped >= 2 && (guess
        ? <GuessOutcome q={q} guesser={first} same={m === 'same'} guessCity={c1} truth={c2} round={round} />
        : <PairOutcome q={q} m={m} a={a} b={b} ca={c1} cb={c2} index={index} round={round} />)}
    </>);
  } else if (step.kind === 'lists') {
    const lit = (c: City) => { const id = pinOf(c); return id !== undefined && visited.has(id); };
    aim = tour < Math.min(TOUR_MAX, tourPins.length) ? { kind: 'place', id: tourPins[tour] } : tourPins.length ? { kind: 'fit', ids: tourPins } : { kind: 'home' };
    if (justMet) {
      // "Just met": the list is "Any other places you love?", each person's own, so nothing is compared
      title = 'More places you love';
      body = (<ul className="kept">
        {[a, b].filter(p => p.together.length).map(p => <li key={p.name} className={p.together.some(lit) ? 'lit' : ''}>
          {copy.moreOfWorld(p.name, p.together.map(c => c.name).join(', '))}</li>)}
      </ul>);
    } else {
      const listA = [...a.together, ...a.lived], listB = [...b.together, ...b.lived];
      const inA = compareLists(listA, b.places.visited as City[]), inB = compareLists(listB, a.places.visited as City[]);
      const both = [...inA.both, ...inB.both].filter((c, i, all) => all.findIndex(x => x.id === c.id) === i);
      title = 'The places in between';
      body = (<>
        {both.length > 0 && <p className={`line center ${both.some(lit) ? 'lit' : ''}`}>{copy.bothListed(both.map(c => c.name).join(', '))}</p>}
        <ul className="kept">
          {inA.onlyA.map(c => <li key={`a${c.id}`} className={lit(c) ? 'lit' : ''}>{copy.onlyKept(a.name, c.name)}</li>)}
          {inB.onlyA.map(c => <li key={`b${c.id}`} className={lit(c) ? 'lit' : ''}>{copy.onlyKept(b.name, c.name)}</li>)}
        </ul>
        {inA.onlyA.length + inB.onlyA.length > 0 && <p className="sub center">{copy.onlyKeptSub}</p>}
      </>);
    }
  } else {
    aim = { kind: 'world' };
    title = copy.andMore;
    body = <More count={exploreCount(explore)} first={explore.filter(e => !e.went).slice(0, 3).map(e => `${e.place.name} · ${e.origin}`)} />;
  }
  if (leaving) aim = { kind: 'home' };

  // the stage shows this card's colours once the card has been shown in full; Back undoes them (they're worked out
  // from the card we're on). The places in between colour in as the globe reaches each one.
  const paint = useMemo(() => {
    const p = ready ? paintAfter : paintBefore;
    if (step.kind !== 'lists') return p;
    const out = new Map(p);
    for (const id of tourPins) if (!visited.has(id)) { const was = paintBefore.get(id); if (was) out.set(id, was); else out.delete(id); }
    return out;
  }, [ready, paintAfter, paintBefore, step, tourPins, visited.size]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = ready ? cardChange(paintBefore, paintAfter) : { chips: [], focus: undefined };
  const allColoured = n >= lastColouring && ready && (step.kind !== 'lists' || tour >= tourPins.length);
  useEffect(() => { if (allColoured) onAllColoured?.(); }, [allColoured]); // eslint-disable-line react-hooks/exhaustive-deps

  const pins = useMemo(() => finals.map(f => ({
    id: f.place.id, lat: f.place.lat, lon: f.place.lon, name: f.place.name, big: f.bothDream && paint.get(f.place.id) === 'neither',
    state: paint.get(f.place.id) ?? ('grey' as const),
  })), [finals, paint]);

  // the moment a card colours its place in: a ring on the pin (twice for a place new to one of us, the
  // "discovered" moment) and, for about two seconds, what changed beside it
  const discovered = step.kind === 'past' && ready && paintAfter.get(change.focus ?? -1) === 'one';
  const colourKey = ready && change.focus !== undefined && step.kind !== 'lists' && step.kind !== 'more' ? `${n}:${change.focus}` : '';
  const [tag, setTag] = useState<{ id: number; text: string; at: number } | undefined>();
  useEffect(() => {
    if (!colourKey || change.focus === undefined || !change.chips.length) { setTag(undefined); return; }
    const c = change.chips[0];
    setTag({ id: change.focus, text: c.text === 'new' ? copy.chipNew(c.state, c.n) : copy.chipNow(c.state), at: performance.now() });
  }, [colourKey]); // eslint-disable-line react-hooks/exhaustive-deps
  let pulse: Pulse | undefined;
  if (colourKey) pulse = { key: colourKey, ids: [change.focus!], twice: discovered };
  else if (step.kind === 'lists' && tour < tourPins.length) pulse = { key: `${n}:tour${tour}`, ids: [tourPins[tour]] };
  else if (step.kind === 'more') {
    // every place still to explore rings once, west to east, while the number counts up
    const rel = (lon: number) => ((lon - (finals[0]?.place.lon ?? 0) + 540) % 360);
    const ids = finals.filter(f => f.state !== 'together').sort((x, y) => rel(x.place.lon) - rel(y.place.lon)).map(f => f.place.id);
    pulse = { key: `${n}:more`, ids, gap: Math.min(120, 1000 / Math.max(1, ids.length)) };
  }

  const coloured = colouredCount(paint, finals);
  const focusName = aim.kind === 'place' ? finals.find(f => f.place.id === aim.id)?.place.name : undefined;
  const key = stepKey(step), heartable = step.kind === 'past' || step.kind === 'pair' || step.kind === 'guess' || step.kind === 'lists';
  return (
    <main className={`screen reveal ${step.kind === 'intro' ? 'opening' : ''} ${leaving ? 'leaving' : ''}`} data-focus={aim.kind === 'home' ? '' : aimKey(aim)}>
      <Stage land={land} mask={mask} pins={pins} aim={aim} arc={arc} tag={tag} pulse={pulse}
        big={step.kind === 'intro' || leaving} coloured={coloured} total={finals.length} dropIn={opened === 0}
        label={`${copy.ourWorld}${focusName ? `: ${focusName}` : ''}, ${copy.colouredIn(coloured, finals.length)}`}>
        {/* the question, over the top of the globe; it changes with the card */}
        <h2 className="reveal-q" key={n}>{title}</h2>
        {heartable && onHeart && (
          <button className={`heart ${hearts.includes(key) ? 'on' : ''}`} aria-pressed={hearts.includes(key)} aria-label={copy.heartCard} onClick={() => onHeart(key)}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.5 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" /></svg>
          </button>
        )}
      </Stage>
      {/* a fresh set of cards for every question: reusing them would turn the old cards back face down
          with the next answers already on their faces, showing them for a moment before anyone taps */}
      <div className="reveal-body" key={n}>
        {body}
      </div>
      {n > 0 && <div className="reveal-nav">
        <button className="link dim" onClick={back}>Back</button>
        {/* Next appears only once the screen needs nothing more (v11); the opening has its own button */}
        <button className="link strong" style={{ visibility: ready ? 'visible' : 'hidden' }} disabled={!ready} onClick={next}>{n === steps.length - 1 ? 'See Our World →' : 'Next →'}</button>
      </div>}
    </main>
  );
}

function PairOutcome({ q, m, a, b, ca, cb, index, round }: {
  q: BankQuestion; m: ReturnType<typeof classify>; a: Person; b: Person; ca?: City; cb?: City; index: CityIndex; round: number;
}) {
  const dream = q.kind === 'dream' || q.kind === 'show';
  if (m === 'same') {
    // the match celebration: the one hero on the screen
    return (<div className="outcome same">
      <p className="hero-line center">{dream ? copy.bothWant : copy.same}</p>
      <p className="sub center">{dream ? copy.sameDreamSub : copy.sameSub}</p>
      <PromptCard ask="each other" text={q.askEachOther ?? promptText(q, round)} />
    </div>);
  }
  if (q.about) {
    // questions about each other: the cards say it all; one shared prompt, no connecting fact (v11 section 3)
    return (<div className="outcome">
      <PromptCard ask="each other" text={q.askEachOther ?? promptText(q, round)} />
    </div>);
  }
  // a fact links the two places without naming them again: they're on the cards
  const inside = cityInRegion(ca, cb);
  const fact = ca && cb && !inside ? connectingFact(ca, cb, index, new Date(), [`${a.name}’s place`, `${b.name}’s`]) : '';
  let line: string;
  const who = m === 'onlyA' ? a.name : b.name;
  if (inside) line = copy.isIn(inside[0].name, inside[1].name);
  else if (dream) line = m === 'region' || m === 'different' ? copy.twoDreams : copy.onlyDream(who);
  else if (m === 'region') line = ca!.cc === cb!.cc ? copy.sameRegion(ca!.country) : copy.sameRegionNear;
  else if (m === 'different') line = copy.twoGood(q.noun);
  else line = copy.onlyOne(who);
  return (<div className={`outcome ${m}`}>
    <p className="line center">{line}</p>
    {fact && <p className="fact center">{fact}</p>}
    {/* both answered: one card for the two of you; one answer: ask whoever gave it */}
    {ca && cb ? <PromptCard ask="each other" text={promptText(q, round)} />
      : <PromptCard ask={ca ? a.name : b.name} text={promptText(q, round)} />}
  </div>);
}

function GuessOutcome({ q, guesser, same, guessCity, truth, round }: {
  q: BankQuestion; guesser: Person; same: boolean; guessCity?: City; truth?: City; round: number;
}) {
  const inside = cityInRegion(guessCity, truth); // close: the state, but not the city
  return (<div className={`outcome ${same ? 'same' : ''}`}>
    {same ? <p className="hero-line center">{copy.guessedRight(guesser.name)}</p> : <p className="line center">{inside ? copy.isIn(inside[0].name, inside[1].name) : copy.nowYouKnow}</p>}
    {guessCity && <PromptCard ask={guesser.name} text={promptText(q, round)} />}
  </div>);
}

/** "And there's more": counts up to the places to explore (the screen's one hero), and shows the first three. */
function More({ count, first }: { count: number; first: string[] }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!count) return;
    let i = 0;
    const t = window.setInterval(() => { i++; setShown(i); if (i >= count) window.clearInterval(t); }, Math.max(40, 900 / count));
    return () => window.clearInterval(t);
  }, [count]);
  return (<div className="more">
    {count > 0 ? (<>
      <p className="more-count center">{shown}</p>
      <p className="meta center">{copy.toExploreCount(count)}</p>
      <ul className="explore-preview">{first.map(f => <li key={f}>{f}</li>)}</ul>
    </>) : <p className="lede center">{copy.exploredAll}</p>}
  </div>);
}

function Flip({ shown, prompt, enabled, onFlip, children }: { shown: boolean; prompt: string; enabled: boolean; onFlip: () => void; children: JSX.Element }) {
  return (
    <button className={`flip ${shown ? 'shown' : ''}`} disabled={!enabled && !shown} onClick={() => enabled && onFlip()} aria-label={shown ? undefined : prompt}>
      <div className="flip-inner">
        <div className="face back"><span className="tap">{prompt}</span></div>
        <div className="face front">{children}</div>
      </div>
    </button>
  );
}
