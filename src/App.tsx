import { useCallback, useEffect, useMemo, useState } from 'react';
import { LISTS, byId, type Act, type Tier } from './data/bank';
import { loadIndex, type City, type CityIndex } from './lib/places/index';
import { loadLand } from './lib/assets';
import { loadLandMask, type LandMask } from './lib/landMask';
import { selectQuestions } from './lib/game/select';
import { answersLink, inviteLink, readLink, sharedLink, type Answer, type Invite as InviteData } from './lib/swap/codec';
import { exploreList, placeStates, stateCounts } from './lib/explore';
import { centreOf } from './lib/shape/fit';

import { World, postMarkers } from './screens/World';
import { pickNextStop } from './lib/nextStop';
import { Explore } from './screens/Explore';
import { buildWorld } from './lib/shape/world';
import { clearGame, countGamePlayed, gamesPlayed, loadGame, myAnswers, randomHex, saveGame, withPartner, withShared, type Game } from './state/game';
import { bothPeople, isJustMet, me, placeCount } from './state/people';
import { Landing } from './screens/Landing';
import { Setup } from './screens/Setup';
import { Invite } from './screens/Invite';
import { Join } from './screens/Join';
import { Question } from './screens/Question';
import { Chapter } from './screens/Chapter';
import { ListQuestion } from './screens/ListQuestion';
import { Review } from './screens/Review';
import { Sealed } from './screens/Sealed';
import { Scanner } from './components/Scanner';
import { Reveal } from './screens/Reveal';
import { BOT_HASHES, BOT_NAME, botAnswers } from './lib/bot';
import { videoKey, wantVideo } from './lib/post/jobs';
import type { PostOptions } from './lib/post/render';

type View =
  | { kind: 'home' } | { kind: 'setup' } | { kind: 'invite' } | { kind: 'join'; invite: InviteData } | { kind: 'scanInvite' }
  | { kind: 'q'; i: number } | { kind: 'chapter'; act: Act; i: number } | { kind: 'list'; which: 'together' | 'lived' }
  | { kind: 'review' } | { kind: 'sealed' } | { kind: 'scanAnswers' } | { kind: 'reveal' }
  | { kind: 'explore' } | { kind: 'scanShared' } | { kind: 'world' };

/** Where someone lands when they come back to a game in progress (F6: reopening resumes). */
function resume(g: Game): View {
  // a finished game opens on "This is Our World"
  if (g.revealDone) return { kind: 'world' };
  if (g.partner && g.revealStep !== undefined) return { kind: 'reveal' };
  if (g.sealedAt) return { kind: 'sealed' };
  if (g.role === 0 && !g.started) return { kind: 'invite' };
  const i = g.questions.findIndex(q => !g.answers[q]);
  if (i >= 0) return { kind: 'q', i };
  if (!g.listsDone?.together) return { kind: 'list', which: 'together' };
  // "Just met" skips "Every city we've lived in together" (question sets by tenure)
  if (!g.listsDone?.lived && !isJustMet(g)) return { kind: 'list', which: 'lived' };
  return { kind: 'review' };
}

export function App() {
  const [g, setG] = useState<Game | null>(() => loadGame());
  // a reload (or a phone dropping the tab) picks up the game where it was, rather than the landing page
  const [view, setView] = useState<View>(() => {
    const saved = loadGame();
    return saved && !location.hash ? resume(saved) : { kind: 'home' };
  });
  const [index, setIndex] = useState<CityIndex | null>(null);
  const [land, setLand] = useState<number[] | null>(null);
  const [notice, setNotice] = useState('');
  const [fromReview, setFromReview] = useState(false);
  const [newest, setNewest] = useState<number | undefined>();
  // #single (or #bot): one person plays, and a bot answers as the partner
  const [solo, setSolo] = useState(false);
  // v16: the ending plays once a session (for this game); after that it opens on its final state
  const [endingPlayed, setEndingPlayed] = useState('');
  // v19: straight from the reveal, every place is already coloured in, so the ending doesn't play the wave again
  const [fromReveal, setFromReveal] = useState('');

  useEffect(() => { loadIndex().then(setIndex).catch(() => setNotice('Couldn’t load the list of places. Check your connection and reload.')); }, []);
  useEffect(() => { loadLand().then(setLand).catch(() => { /* the map is decoration until the reveal */ }); }, []);
  // v18: the finer land for zoomed views, once the game is far enough along to need it
  const [mask, setMask] = useState<LandMask | undefined>();
  const wantMask = !!g?.partner;
  useEffect(() => { if (wantMask && !mask) loadLandMask().then(setMask).catch(() => { /* the coarse land still shows */ }); }, [wantMask, mask]);
  useEffect(() => { window.scrollTo(0, 0); }, [view.kind]);

  const update = useCallback((next: Game) => { saveGame(next); setG(next); }, []);

  const acceptAnswers = useCallback((cur: Game | null, text: string): string | null => {
    try {
      const r = readLink(text);
      if (r.kind === 'shared') {
        if (!cur) return 'Start or join a game first.';
        update(withShared(cur, r.shared));
        setView({ kind: 'explore' });
        return null;
      }
      if (r.kind !== 'answers') return 'That’s an invite code. Scan the code on your partner’s sealed screen.';
      if (!cur) return 'Start or join a game first.';
      const next = withPartner(cur, r.answers);
      update(next);
      setView({ kind: 'sealed' });
      return null;
    } catch (e) { return (e as Error).message; }
  }, [update]);

  const openInvite = useCallback((cur: Game | null, invite: InviteData): string | null => {
    if (cur && cur.gameId === invite.gameId) { setView(resume(cur)); return null; }
    if (cur && !cur.revealDone && !confirm('Join this new game? It replaces the game on this phone.')) return 'Kept your current game.';
    setView({ kind: 'join', invite });
    return null;
  }, []);

  // Links opened from the phone's own camera app: an invite (#j=) or a partner's answers (#a=).
  useEffect(() => {
    const h = location.hash;
    if (BOT_HASHES.includes(h.toLowerCase())) {
      history.replaceState(null, '', location.pathname);
      const cur = loadGame();
      if (cur && !cur.revealDone && !confirm('Start a single-player game? The game on this phone will be cleared.')) { if (cur) setView(resume(cur)); return; }
      setSolo(true); setView({ kind: 'setup' });
      return;
    }
    if (!h.startsWith('#j=') && !h.startsWith('#a=') && !h.startsWith('#r=')) return;
    const text = location.href;
    history.replaceState(null, '', location.pathname);
    const cur = loadGame();
    try {
      const r = readLink(text);
      if (r.kind === 'invite') { const err = openInvite(cur, r.invite); if (err) setNotice(err); }
      else { const err = acceptAnswers(cur, text); if (err) setNotice(err); }
    } catch (e) { setNotice((e as Error).message); }
  }, [openInvite, acceptAnswers]);

  const myPerson = useMemo(() => (index && g ? me(index, g) : null), [index, g]);
  const myModel = useMemo(() => buildWorld(myPerson?.places ?? { name: '', visited: [], dreams: [] }), [myPerson]);
  const people = useMemo(() => (index && g ? bothPeople(index, g) : null), [index, g]);
  const stateArgs = useMemo(() => (g && people ? { tier: g.tier, questions: g.questions, a: people[0], b: people[1], been: g.been ?? {}, went: g.went ?? [] } : null), [g, people]);
  const explore = useMemo(() => (stateArgs ? exploreList(stateArgs) : []), [stateArgs]);
  const states = useMemo(() => (stateArgs ? placeStates(stateArgs) : []), [stateArgs]);
  const centre = useMemo(() => centreOf(states.filter(s => s.state !== 'neither').map(s => s.members[0])), [states]);

  // v16 section 1: our next stop, picked by Our World once the swap is complete, and kept with the game. Both phones
  // pick from the same seed (the game id), so they pick the same place; it's picked again only if its state changes
  const next = useMemo(() => (g?.partner && stateArgs ? pickNextStop(explore, g.gameId, g.nextStop) : undefined), [g?.partner, g?.gameId, g?.nextStop, stateArgs, explore]);
  useEffect(() => {
    if (!g?.partner || !stateArgs) return;
    const want = next ? { id: next.place.id, state: next.state } : undefined;
    if (want?.id !== g.nextStop?.id || want?.state !== g.nextStop?.state) update({ ...g, nextStop: want });
  }, [next]); // eslint-disable-line react-hooks/exhaustive-deps

  // v16 section 7: the shared video is made in the background, in one stage, with our next stop
  const postOpts = useCallback((): PostOptions | null => (people && land && index ? {
    format: 'story', names: [people[0].name, people[1].name], showNames: true, showPlace: true, markers: postMarkers(states),
    counts: stateCounts(states), explore, next, isAmbiguous: index.isAmbiguous, land, link: `${location.origin}/s`,
  } : null), [people, land, index, states, explore, next]);
  // it starts once every place has its final state (still on the cards), and starts again only if what it shows changes
  const [colouredGame, setColouredGame] = useState('');
  const post = useMemo(() => (g && (g.revealDone || colouredGame === g.gameId) ? postOpts() : null), [g, colouredGame, postOpts]);
  const postKey = post ? videoKey(post) : '';
  useEffect(() => { if (post) wantVideo('ending', post); }, [postKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const notices = notice ? <p className="notice" role="status" onClick={() => setNotice('')}>{notice}</p> : null;

  const startNew = () => {
    if (g && !g.revealDone && !confirm('Start a new game? The game on this phone will be cleared.')) return;
    setView({ kind: 'setup' });
  };

  if (!g || view.kind === 'home' || view.kind === 'setup' || view.kind === 'join' || view.kind === 'scanInvite') {
    let page: JSX.Element;
    if (view.kind === 'setup') {
      page = <Setup solo={solo} botName={BOT_NAME} onBack={() => { setSolo(false); setView({ kind: 'home' }); }} onDone={(myName: string, partnerName: string, tier: Tier) => {
        const gameId = randomHex(8);
        const next: Game = { v: 3, gameId, role: 0, myName, partnerName, tier, round: gamesPlayed() + 1, questions: selectQuestions(gameId, tier), answers: {}, together: [], lived: [], createdAt: Date.now() };
        // single player: no invite to send, straight to the questions
        if (solo) { setSolo(false); update({ ...next, bot: true, started: true }); setView({ kind: 'q', i: 0 }); return; }
        update(next); setView({ kind: 'invite' });
      }} />;
    } else if (view.kind === 'join') {
      const inv = view.invite;
      page = <Join from={inv.from} suggested={inv.to} onJoin={name => {
        const next: Game = { v: 3, gameId: inv.gameId, role: 1, myName: name, partnerName: inv.from, tier: inv.tier, round: inv.round, questions: inv.questions.filter(q => byId.has(q)), answers: {}, together: [], lived: [], started: true, createdAt: Date.now() };
        update(next); setView({ kind: 'q', i: 0 });
      }} />;
    } else if (view.kind === 'scanInvite') {
      page = <Scanner title="Scan your partner’s invite" hint="Point your camera at the code on your partner’s phone."
        onClose={() => setView({ kind: 'home' })}
        onText={text => {
          try { const r = readLink(text); return r.kind === 'invite' ? openInvite(g, r.invite) : 'That code isn’t an invite. Ask your partner for the code on their invite screen.'; }
          catch (e) { return (e as Error).message; }
        }} />;
    } else {
      page = <Landing land={land} status={!g ? 'none' : g.revealDone ? 'finished' : 'playing'} share={!g && location.pathname.startsWith('/s')}
        onStart={startNew} onScanInvite={() => setView({ kind: 'scanInvite' })}
        onContinue={() => g && setView(resume(g))} onPoster={() => setView({ kind: 'world' })}
        onClear={() => { if (confirm('Clear this game from this phone?')) { clearGame(); setG(null); } }} />;
    }
    return <>{notices}{page}</>;
  }

  const qAt = (i: number) => byId.get(g.questions[i])!;
  // v15 section 4: a card kept for the story pack (the same heart on the reveal and in explore mode)
  const toggleHeart = (key: string) => update({ ...g, hearts: (g.hearts ?? []).includes(key) ? (g.hearts ?? []).filter(k => k !== key) : [...(g.hearts ?? []), key] });
  const goAfter = (i: number) => {
    if (fromReview) { setFromReview(false); setView({ kind: 'review' }); return; }
    if (i + 1 >= g.questions.length) { setView({ kind: 'list', which: 'together' }); return; }
    const nextAct = qAt(i + 1).act;
    setView(nextAct !== qAt(i).act ? { kind: 'chapter', act: nextAct, i: i + 1 } : { kind: 'q', i: i + 1 });
  };

  const chips: City[] = [];
  const uses = new Map<number, number>();
  for (const qid of g.questions) {
    const a = g.answers[qid];
    if (a?.status !== 'answered' || !a.place) continue;
    uses.set(a.place, (uses.get(a.place) ?? 0) + 1);
    const c = index?.byId.get(a.place);
    if (c && !chips.some(x => x.id === c.id)) chips.push(c);
  }

  let page: JSX.Element | null = null;
  switch (view.kind) {
    case 'invite':
      page = <Invite partner={g.partnerName} onBack={() => setView({ kind: 'home' })}
        link={inviteLink(location.origin, { gameId: g.gameId, tier: g.tier, round: g.round, from: g.myName, to: g.partnerName, questions: g.questions, indexVersion: index?.version ?? '00000000' })}
        onStart={() => { update({ ...g, started: true }); setView({ kind: 'q', i: 0 }); }} />;
      break;
    case 'q': {
      const q = qAt(view.i);
      page = <Question key={q.id} q={q} partner={g.partnerName} index={index} current={g.answers[q.id]}
        chips={q.act === 3 ? [] : chips} uses={uses} placesSoFar={placeCount(g)} model={myModel} land={land} newest={newest}
        onBack={view.i > 0 ? () => setView({ kind: 'q', i: view.i - 1 }) : undefined}
        onAnswer={(a: Answer) => {
          if (g.sealedAt) return;
          update({ ...g, answers: { ...g.answers, [q.id]: a } });
          if (a.place) setNewest(a.place);
          goAfter(view.i);
        }} />;
      break;
    }
    case 'chapter':
      page = <Chapter act={view.act} tier={g.tier} model={myModel} land={land} onContinue={() => setView({ kind: 'q', i: view.i })} />;
      break;
    case 'list': {
      const which = view.which;
      const jm = isJustMet(g);
      // "Just met": the first list becomes "Any other places you love?", and the second is skipped
      const list = jm && which === 'together' ? LISTS.loved : LISTS[which];
      page = <ListQuestion key={which} title={list.text} hint={list.hint} step={which === 'together' && !jm ? 'One more' : 'Last one'}
        index={index} initial={g[which]} placesSoFar={placeCount(g)}
        onBack={() => setView(which === 'lived' ? { kind: 'list', which: 'together' } : { kind: 'q', i: g.questions.length - 1 })}
        onDone={ids => {
          if (g.sealedAt) return;
          update({ ...g, [which]: ids, listsDone: { ...g.listsDone, [which]: true } });
          if (fromReview || which === 'lived' || jm) { setFromReview(false); setView({ kind: 'review' }); } else setView({ kind: 'list', which: 'lived' });
        }} />;
      break;
    }
    case 'review':
      page = <Review g={g} index={index} onEdit={i => { setFromReview(true); setView({ kind: 'q', i }); }}
        onEditList={which => { setFromReview(true); setView({ kind: 'list', which }); }}
        onSeal={() => {
          const sealed = { ...g, sealedAt: Date.now() };
          // single player: the bot "scans" straight away, through the same answer code a real partner's phone sends
          if (g.bot && index) {
            const r = readLink(answersLink(location.origin, botAnswers(index, sealed)));
            if (r.kind === 'answers') { update(withPartner(sealed, r.answers)); setView({ kind: 'sealed' }); return; }
          }
          update(sealed); setView({ kind: 'sealed' });
        }} />;
      break;
    case 'sealed':
      if (!g.sealedAt) { page = null; break; }
      page = <Sealed me={g.myName} partner={g.partnerName} link={answersLink(location.origin, myAnswers(g))} model={myModel} land={land}
        hasPartner={!!g.partner} bot={!!g.bot} onScan={() => setView({ kind: 'scanAnswers' })} onReveal={() => setView({ kind: 'reveal' })} />;
      break;
    case 'scanAnswers':
      page = <Scanner title={`Scan ${g.partnerName}’s code`} hint={`Point your camera at the code on ${g.partnerName}’s sealed screen.`}
        onClose={() => setView({ kind: 'sealed' })} onText={text => acceptAnswers(g, text)} />;
      break;
    case 'reveal':
    case 'world':
    case 'explore': {
      if (!people || !land || !index) { page = <main className="screen"><p className="hint">Getting our worlds ready…</p></main>; break; }
      const names: [string, string] = [people[0].name, people[1].name];
      if (view.kind === 'reveal') page = <Reveal a={people[0]} b={people[1]} tier={g.tier} round={g.round} questions={g.questions} index={index} land={land} mask={mask}
        initialStep={g.revealStep ?? 0} onStep={step => update({ ...g, revealStep: step })}
        hearts={g.hearts ?? []} onHeart={toggleHeart}
        onAllColoured={() => setColouredGame(g.gameId)}
        been={g.been ?? {}} went={g.went ?? []} onBeen={(key, together) => { const been = { ...g.been }; if (together === undefined) delete been[key]; else been[key] = together; update({ ...g, been }); }}
        onExit={() => setView({ kind: 'sealed' })} onFinal={() => { if (!g.revealDone && !g.bot) countGamePlayed(); update({ ...g, revealDone: true }); setFromReveal(g.gameId); setView({ kind: 'world' }); }} />;
      else if (view.kind === 'world') page = <World names={names} states={states} next={next}
        round={g.round} land={land} mask={mask} centre={centre}
        opened={g.opened ?? []} hearts={g.hearts ?? []} onHeart={toggleHeart}
        onOpen={id => { if (!(g.opened ?? []).includes(id)) update({ ...g, opened: [...(g.opened ?? []), id] }); }}
        play={endingPlayed !== g.gameId} skipWave={fromReveal === g.gameId} onPlayed={() => setEndingPlayed(g.gameId)}
        post={post ?? undefined} isAmbiguous={index.isAmbiguous}
        onList={() => setView({ kind: 'explore' })} onPlayAgain={startNew} />;
      else page = <Explore list={explore} partner={g.partnerName} nextId={next?.place.id}
        shareLink={sharedLink(location.origin, { gameId: g.gameId, been: g.been ?? {}, went: g.went ?? [] })}
        onWent={(id, went) => update({ ...g, went: went ? [...new Set([...(g.went ?? []), id])] : (g.went ?? []).filter(x => x !== id) })}
        onScan={() => setView({ kind: 'scanShared' })} onBack={() => setView({ kind: 'world' })} />;
      break;
    }
    case 'scanShared':
      page = <Scanner title={`Scan ${g.partnerName}’s places to explore`} hint={`On ${g.partnerName}’s phone, open “Our places to explore” and show the code.`}
        onClose={() => setView({ kind: 'explore' })} onText={text => acceptAnswers(g, text)} />;
      break;
  }
  return <>{notices}{page}</>;
}

