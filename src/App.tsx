import { useCallback, useEffect, useMemo, useState } from 'react';
import { LISTS, byId, type Act, type Tier } from './data/bank';
import { loadIndex, type City, type CityIndex } from './lib/places/index';
import { loadLand } from './lib/assets';
import { selectQuestions } from './lib/game/select';
import { answersLink, inviteLink, readLink, sharedLink, type Answer, type Invite as InviteData } from './lib/swap/codec';
import { exploreList, placeStates, stateCounts, togetherPlaces } from './lib/explore';
import { centreOf } from './lib/shape/fit';

import { World, decidedLine, postMarkers } from './screens/World';
import { Picks } from './screens/Picks';
import { pickOrder, type Decision } from './lib/picks';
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
import { revealSteps } from './lib/reveal/steps';
import { storyCards } from './lib/post/story';
import { dropVideo, videoKey, wantVideo } from './lib/post/jobs';
import type { PostOptions } from './lib/post/render';
import { JUST_MET, type BankQuestion } from './data/bank';

type View =
  | { kind: 'home' } | { kind: 'setup' } | { kind: 'invite' } | { kind: 'join'; invite: InviteData } | { kind: 'scanInvite' }
  | { kind: 'q'; i: number } | { kind: 'chapter'; act: Act; i: number } | { kind: 'list'; which: 'together' | 'lived' }
  | { kind: 'review' } | { kind: 'sealed' } | { kind: 'scanAnswers' } | { kind: 'reveal' }
  | { kind: 'explore' } | { kind: 'scanShared' } | { kind: 'world'; opening?: boolean; pack?: boolean } | { kind: 'picks'; only?: City };

/** Where someone lands when they come back to a game in progress (F6: reopening resumes). */
function resume(g: Game): View {
  // a finished game opens on "This is our world", before a decision (v12 section 10)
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
  // v10: where the last spin landed, this session only (never saved): the poster's highlight becomes "Next stop"
  // v12: the decision ("Next stop") and whether the poster was shared, for this game and this session only
  const [session, setSession] = useState<{ gameId: string; decision?: Decision; decidedAt?: number; sharedAt?: number }>({ gameId: '' });

  useEffect(() => { loadIndex().then(setIndex).catch(() => setNotice('Couldn’t load the city list. Check your connection and reload.')); }, []);
  useEffect(() => { loadLand().then(setLand).catch(() => { /* the map is decoration until the reveal */ }); }, []);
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

  // v15 section 8: the shared video is made in the background. What it shows, with or without a next stop (the
  // story pack's defaults: Story, names and place names shown)
  const postOpts = useCallback((decision?: Decision): PostOptions | null => (people && land && index ? {
    format: 'story', names: [people[0].name, people[1].name], showNames: true, showPlace: true, markers: postMarkers(states),
    counts: stateCounts(states), explore, decision, isAmbiguous: index.isAmbiguous, land, link: `${location.origin}/s`,
  } : null), [people, land, index, states, explore]);
  // stage 1 starts once every place has its final colour (still on the cards), and starts again if what it shows changes
  const [colouredGame, setColouredGame] = useState('');
  const stage1 = useMemo(() => (g && (g.revealDone || colouredGame === g.gameId) ? postOpts() : null), [g, colouredGame, postOpts]);
  const stage1Key = stage1 ? videoKey(stage1) : '';
  useEffect(() => { if (stage1) wantVideo('stage1', stage1); }, [stage1Key]); // eslint-disable-line react-hooks/exhaustive-deps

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
    case 'picks':
    case 'explore': {
      if (!people || !land || !index) { page = <main className="screen"><p className="hint">Getting our worlds ready…</p></main>; break; }
      const mine = session.gameId === g.gameId ? session : { gameId: g.gameId };
      const setMine = (next: Partial<typeof session>) => setSession({ ...mine, ...next, gameId: g.gameId });
      const decide = (d: Decision) => setMine({ decision: d, decidedAt: Date.now() });
      const names: [string, string] = [people[0].name, people[1].name];
      // shared already this session, then decided: the image has changed since (v13 section 5)
      const updated = !!(mine.sharedAt && mine.decidedAt && mine.sharedAt < mine.decidedAt);
      const onShared = () => setMine({ sharedAt: Date.now() });
      // the shared image's globe turns to the next stop once there's a decision
      const steps = () => revealSteps(g.questions.map(id => byId.get(id)).filter((q): q is BankQuestion => !!q), people[0], people[1]);
      const pack = (d?: Decision) => storyCards({ steps: steps(), a: people[0], b: people[1], been: g.been ?? {}, hearts: g.hearts ?? [], decision: d,
        justMet: g.tier === JUST_MET, isSmall: index.isSmall, decidedLine: d && decidedLine(d) });
      // a next stop: its video starts in the background straight away (Spin again stops it; Hell yes keeps it)
      const nextVideo = (d: Decision) => { const o = postOpts(d); if (o) wantVideo('stage2', o); };
      if (view.kind === 'reveal') page = <Reveal a={people[0]} b={people[1]} tier={g.tier} round={g.round} questions={g.questions} index={index} land={land}
        initialStep={g.revealStep ?? 0} onStep={step => update({ ...g, revealStep: step })}
        hearts={g.hearts ?? []} onHeart={key => update({ ...g, hearts: (g.hearts ?? []).includes(key) ? (g.hearts ?? []).filter(k => k !== key) : [...(g.hearts ?? []), key] })}
        onAllColoured={() => setColouredGame(g.gameId)}
        been={g.been ?? {}} went={g.went ?? []} onBeen={(key, together) => { const been = { ...g.been }; if (together === undefined) delete been[key]; else been[key] = together; update({ ...g, been }); }}
        onExit={() => setView({ kind: 'sealed' })} onFinal={() => { if (!g.revealDone && !g.bot) countGamePlayed(); update({ ...g, revealDone: true }); setView({ kind: 'world', opening: true }); }} />;
      else if (view.kind === 'world') page = <World key={view.pack ? 'pack' : 'world'} isAmbiguous={index.isAmbiguous} names={names} states={states} explore={explore}
        together={stateArgs ? togetherPlaces(stateArgs) : []} round={g.round} land={land} centre={centre}
        opening={!!view.opening} decision={mine.decision} update={updated} onOpened={() => setView({ kind: 'world' })}
        pack={pack} packOpen={view.pack}
        onLanded={nextVideo} onSpinAgain={() => dropVideo('stage2')} onDecide={d => { decide(d); nextVideo(d); }}
        onSecret={() => setView({ kind: 'picks' })} onOnlyOne={place => setView({ kind: 'picks', only: place })}
        onPickAgain={() => { setMine({ decision: undefined, decidedAt: undefined }); setView({ kind: 'picks' }); }}
        onList={() => setView({ kind: 'explore' })} onPlayAgain={startNew} onShared={onShared} />;
      else if (view.kind === 'picks') {
        const [first, second] = pickOrder([people[0], people[1]]);
        page = <Picks entries={explore} order={[first.name, second.name]} land={land} only={view.only}
          bot={g.bot ? g.partnerName : undefined}
          share={{ states, openPack: () => setView({ kind: 'world', pack: true }) }}
          onDecided={d => { decide(d); nextVideo(d); }} onBack={() => setView({ kind: 'world' })} onCancel={() => setView({ kind: 'world' })} />;
      }
      else page = <Explore list={explore} partner={g.partnerName}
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

