import { useEffect, useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { byId, JUST_MET, promptText, sharedText, type BankQuestion, type Tier } from '../data/bank';
import { classify, compareLists } from '../lib/reveal/reveal';
import { connectingFact } from '../lib/reveal/facts';
import { alreadyShared, beenKey, exploreCount, exploreList, stateLookup } from '../lib/explore';
import type { City, CityIndex } from '../lib/places/index';
import { buildWorld } from '../lib/shape/world';
import { cardCropSvg } from '../lib/shape/chart';
import { Chart } from '../components/Chart';
import type { Person } from '../state/people';

type Step =
  | { kind: 'intro' }
  | { kind: 'past'; q: BankQuestion; owner: Person; other: Person }
  | { kind: 'pair'; q: BankQuestion }
  | { kind: 'guess'; q: BankQuestion; guesser: Person; owner: Person }
  | { kind: 'lists' }
  | { kind: 'more' };

const IN_WORLD = new Set(['past', 'us', 'mine', 'show', 'backTo']);
const vibrate = () => { try { navigator.vibrate?.(30); } catch { /* not supported */ } };

export function Reveal({ a, b, tier, round, questions, index, land, been, went, onBeen, onFinal, onExit, initialStep = 0, onStep }: {
  a: Person; b: Person; tier: Tier; round: number; questions: number[]; index: CityIndex; land: ArrayLike<number>;
  /** The card to start on (after a reload), and a callback to remember each new one. */
  initialStep?: number; onStep?: (step: number) => void;
  been: Record<string, boolean>; went: number[];
  /** "Been there together?" for an Act 1 place; undefined clears the answer (Back on step 2, v11). */
  onBeen: (key: string, together: boolean | undefined) => void;
  onFinal: () => void; onExit: () => void;
}) {
  const justMet = tier === JUST_MET;
  const qs = useMemo(() => questions.map(id => byId.get(id)).filter((q): q is BankQuestion => !!q), [questions]);
  const steps = useMemo<Step[]>(() => {
    const out: Step[] = [{ kind: 'intro' }];
    for (const q of qs) {
      const ca = a.answers[q.id], cb = b.answers[q.id];
      if (q.kind === 'past' && !(ca && cb && classify(ca, cb) === 'same')) {
        // Act 1: each partner's place on its own, so the other can say whether they've been there together
        if (ca) out.push({ kind: 'past', q, owner: a, other: b });
        if (cb) out.push({ kind: 'past', q, owner: b, other: a });
      } else if (q.kind === 'guess' && q.guessOf) {
        for (const [guesser, owner] of [[a, b], [b, a]] as [Person, Person][]) {
          if (guesser.answers[q.id] || owner.answers[q.guessOf]) out.push({ kind: 'guess', q, guesser, owner });
        }
      } else if (ca || cb) out.push({ kind: 'pair', q });
    }
    if (a.together.length + a.lived.length + b.together.length + b.lived.length > 0) out.push({ kind: 'lists' });
    out.push({ kind: 'more' });
    return out;
  }, [qs, a, b]);

  const [n, setN] = useState(() => Math.max(0, Math.min(initialStep, steps.length - 1)));
  const [flipped, setFlipped] = useState(0);
  const [merged, setMerged] = useState(false);
  const step = steps[n];
  useEffect(() => { window.scrollTo(0, 0); }, [n]);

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
  // each card's marker shows the place's state (v11 section 6)
  const stateOf = useMemo(() => stateLookup({ tier, questions, a, b, been, went }), [tier, questions, a, b, been, went]);

  // the shape so far: every place revealed up to this moment
  const preview = useMemo(() => {
    const seenA: City[] = [], seenB: City[] = [];
    const add = (p: Person, c?: City) => { if (c) (p === a ? seenA : seenB).push(c); };
    steps.forEach((s, i) => {
      if (i > n) return;
      const now = i === n;
      if (s.kind === 'past' && (!now || flipped >= 1)) add(s.owner, s.owner.answers[s.q.id]);
      if (s.kind === 'pair' && IN_WORLD.has(s.q.kind)) {
        if (!now || flipped >= 1) add(a, a.answers[s.q.id]);
        if (!now || flipped >= 2) add(b, b.answers[s.q.id]);
      }
      if (s.kind === 'lists') { seenA.push(...a.together, ...a.lived); seenB.push(...b.together, ...b.lived); }
    });
    return buildWorld({ name: a.name, visited: seenA, dreams: [] }, { name: b.name, visited: seenB, dreams: [] });
  }, [steps, n, flipped, a, b]);

  // reset the cards in the same update that changes the question, so no answer ever shows face up early
  const go = (to: number) => { setFlipped(0); setMerged(false); setN(to); onStep?.(to); };
  const next = () => (n < steps.length - 1 ? go(n + 1) : onFinal());
  // v11: Back on the second step of an Act 1 card goes back to the decision, with the answer cleared
  const back = () => {
    if (step.kind === 'past' && flipped >= 1) {
      const key = beenKey(step.q.id, step.owner.role);
      const fixed = justMet || alreadyShared(step.owner.answers[step.q.id]!, step.other, qs);
      if (!fixed && been[key] !== undefined) { onBeen(key, undefined); return; }
    }
    if (n > 0) go(n - 1); else onExit();
  };

  let body: JSX.Element;
  let ready = true;
  const card = (label: string, city: City | undefined, sub?: string, cls = '') =>
    <Card label={label} city={city} sub={sub} land={land} state={city ? stateOf(city) : undefined} cls={cls} />;

  if (step.kind === 'intro') {
    body = (<div className="reveal-intro">
      <p className="eyebrow center">The reveal</p>
      <h2 className="display center">{a.name} <span className="amp">&amp;</span> {b.name}</h2>
      <p className="lede center">{copy.revealReady}</p>
    </div>);
  } else if (step.kind === 'past') {
    // Act 1 (v11 section 2): one screen in two steps. The decision, then, in place, what it means.
    const { q, owner, other } = step;
    const place = owner.answers[q.id]!;
    const key = beenKey(q.id, owner.role);
    const shared = alreadyShared(place, other, qs);
    const choice = shared ? true : justMet ? false : been[key];
    const discovered = flipped >= 1 && choice === false;
    ready = flipped >= 1 && choice !== undefined;
    body = (<>
      <h2 className="reveal-q">{sharedText(q)}</h2>
      <div className={`cards one ${discovered ? 'discovered' : ''}`}>
        {discovered && <><span className="ring r1" aria-hidden /><span className="ring r2" aria-hidden /></>}
        <Flip shown={flipped >= 1} prompt={copy.tapToSee(other.name, owner.name)} enabled={flipped === 0}
          onFlip={() => { setFlipped(1); if (justMet && !shared) vibrate(); }}>
          {card(copy.fromWorld(owner.name), place, undefined, discovered ? 'discover' : '')}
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
    // cards are labelled by who the answer is about on questions about each other (v11 section 3)
    const label1 = guess ? copy.guessOf(first.name) : about ? q.aboutLabel!(a.name, b.name) : copy.answerOf(a.name);
    const label2 = guess ? copy.answerOf(second.name) : about ? q.aboutLabel!(b.name, a.name) : copy.answerOf(b.name);
    const sub1 = about ? copy.answerOf(a.name) : undefined, sub2 = about ? copy.answerOf(b.name) : undefined;
    const mergedLabel = guess ? copy.guessOf(first.name) : about ? q.aboutLabel!(copy.bothOfYou, copy.bothOfYou.toLowerCase()) : copy.bothOfYou;
    body = (<>
      <h2 className="reveal-q">{sharedText(q)}</h2>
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
        ? <GuessOutcome q={q} guesser={first} same={m === 'same'} guessCity={c1} round={round} />
        : <PairOutcome q={q} m={m} a={a} b={b} ca={c1} cb={c2} index={index} round={round} />)}
    </>);
  } else if (step.kind === 'lists' && justMet) {
    // "Just met": the list is "Any other places you love?", each person's own, so nothing is compared
    body = (<>
      <h2 className="reveal-q">More places you love</h2>
      <ul className="kept">
        {[a, b].filter(p => p.together.length).map(p => <li key={p.name}>{copy.moreOfWorld(p.name, p.together.map(c => c.name).join(', '))}</li>)}
      </ul>
    </>);
  } else if (step.kind === 'lists') {
    const listA = [...a.together, ...a.lived], listB = [...b.together, ...b.lived];
    const inA = compareLists(listA, b.places.visited as City[]), inB = compareLists(listB, a.places.visited as City[]);
    const both = [...inA.both, ...inB.both].filter((c, i, all) => all.findIndex(x => x.id === c.id) === i);
    body = (<>
      <h2 className="reveal-q">The places in between</h2>
      {both.length > 0 && <p className="line center">{copy.bothListed(both.map(c => c.name).join(', '))}</p>}
      <ul className="kept">
        {inA.onlyA.map(c => <li key={`a${c.id}`}>{copy.onlyKept(a.name, c.name)}</li>)}
        {inB.onlyA.map(c => <li key={`b${c.id}`}>{copy.onlyKept(b.name, c.name)}</li>)}
      </ul>
      {inA.onlyA.length + inB.onlyA.length > 0 && <p className="sub center">{copy.onlyKeptSub}</p>}
    </>);
  } else {
    body = <More count={exploreCount(explore)} first={explore.filter(e => !e.went).slice(0, 3).map(e => `${e.place.name} · ${e.origin}`)} />;
  }

  const places = preview.counts.places;
  return (
    <main className="screen reveal">
      {/* a fresh set of cards for every question: reusing them would turn the old cards back face down
          with the next answers already on their faces, showing them for a moment before anyone taps */}
      <div className="reveal-body" key={n}>{body}</div>
      <div className="reveal-nav">
        <button className="link dim" onClick={back}>Back</button>
        {/* Next appears only once the screen needs nothing more (v11) */}
        <button className="link strong" style={{ visibility: ready ? 'visible' : 'hidden' }} disabled={!ready} onClick={next}>{n === 0 ? 'Begin →' : n === steps.length - 1 ? 'See your world →' : 'Next →'}</button>
      </div>
      <div className="reveal-foot" aria-live="polite">
        {places < 3
          ? <p className="foot-label center">{copy.worldForming}</p>
          : <><p className="foot-label center">{copy.worldPlaces(places)}</p>
            <Chart className="foot-chart" model={preview} land={land} mode="ours" dreams={false} label={copy.worldPlaces(places)} /></>}
      </div>
    </main>
  );
}

/** v11 section 4: "ASK RAM" / "Who was there with you?" — the label says who to ask, so the prompt has no prefix. */
function PromptCard({ ask, text }: { ask: string; text: string }) {
  return (<div className="prompt-card">
    <span className="prompt-label">{copy.askLabel(ask)}</span>
    <p className="prompt-text">{text}</p>
  </div>);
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
  const fact = ca && cb ? connectingFact(ca, cb, index, new Date(), [`${a.name}’s place`, `${b.name}’s`]) : '';
  let line: string;
  const who = m === 'onlyA' ? a.name : b.name;
  if (dream) line = m === 'region' || m === 'different' ? copy.twoDreams : copy.onlyDream(who);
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

function GuessOutcome({ q, guesser, same, guessCity, round }: {
  q: BankQuestion; guesser: Person; same: boolean; guessCity?: City; round: number;
}) {
  return (<div className={`outcome ${same ? 'same' : ''}`}>
    {same ? <p className="hero-line center">{copy.guessedRight(guesser.name)}</p> : <p className="line center">{copy.nowYouKnow}</p>}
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
    <h2 className="reveal-q">{copy.andMore}</h2>
    {count > 0 ? (<>
      <p className="more-count center">{shown}</p>
      <p className="meta center">{copy.toExplore}</p>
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

function Card({ label, city, sub, land, state, cls = '' }: {
  label: string; city?: City; sub?: string; land: ArrayLike<number>; state?: 'together' | 'one' | 'neither'; cls?: string;
}) {
  const crop = useMemo(() => (city ? cardCropSvg(city, land, state ?? 'one') : ''), [city, land, state]);
  return (
    <div className={`card ${cls}`}>
      <div className="crop" dangerouslySetInnerHTML={{ __html: crop }} />
      <span className="who">{label}</span>
      {city
        ? <><span className="city">{city.name}</span><span className="country">{city.country}{sub && <span className="whose"> · {sub}</span>}</span></>
        : <span className="country">Skipped</span>}
    </div>
  );
}
