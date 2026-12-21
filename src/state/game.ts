// One game, kept on this phone only (PRD v2 rules 1 and 4).
import { LIST_MAX, type Tier } from '../data/bank';
import type { Answer, Answers, Shared } from '../lib/swap/codec';

export type Game = {
  v: 3;
  gameId: string;
  /** 0 started the game, 1 joined by invite. */
  role: 0 | 1;
  myName: string;
  partnerName: string;
  tier: Tier;
  /** 1 on a couple's first game, 2 on a replay, ...: picks Prompt 1 or Prompt 2. */
  round: number;
  questions: number[];
  answers: Record<number, Answer>;
  together: number[];
  lived: number[];
  listsDone?: { together?: boolean; lived?: boolean };
  /** The starter tapped "Tara's in. Start". */
  started?: boolean;
  sealedAt?: number;
  partner?: { answers: Record<number, Answer>; together: number[]; lived: number[] };
  revealDone?: boolean;
  /** The reveal card they're on, so a reload carries on from there. */
  revealStep?: number;
  /** "Been there together?" for Act 1 places, keyed "<question id>:<role of the person who named it>". */
  been?: Record<string, boolean>;
  /** Places to explore ticked off as "We went". */
  went?: number[];
  /** Reveal cards kept with a heart for the story pack (v15 section 4), by step key. */
  hearts?: string[];
  /** v18 B3: places opened in explore mode (city ids): the rest still glint. */
  opened?: number[];
  /** Our next stop, picked by Our World once the swap is complete (v16 section 1); picked again only if its state changes. */
  nextStop?: { id: number; state: 'one' | 'neither' };
  /** Single-player mode (#single): a bot plays the partner. */
  bot?: boolean;
  createdAt: number;
};

const KEY = 'ourworld.game.v3';
const OLD_KEYS = ['ourworld.session.v1', 'ourworld.game.v2'];

export function randomHex(bytes: number): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

export function loadGame(): Game | null {
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k);
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as Game;
    return g.v === 3 ? g : null;
  } catch {
    return null;
  }
}

export function saveGame(g: Game): void {
  try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* private mode: keep going in memory */ }
}

export function clearGame(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** This phone's answers in game order, as the answer code carries them. */
export function myAnswers(g: Game): Answers {
  return {
    gameId: g.gameId, role: g.role,
    answers: g.questions.map(q => g.answers[q] ?? { status: 'skipped' }),
    together: g.together.slice(0, LIST_MAX), lived: g.lived.slice(0, LIST_MAX),
  };
}

/**
 * Store the partner's answers. Only allowed once this phone has sealed (rule 1),
 * and only for the same game and the other role.
 */
export function withPartner(g: Game, a: Answers): Game {
  if (!g.sealedAt) throw new Error('Seal your own answers first, then scan again. Nothing was saved.');
  if (a.gameId !== g.gameId) throw new Error('This code is from a different game.');
  if (a.role === g.role) throw new Error('That’s your own code. Scan the other phone.');
  if (a.answers.length !== g.questions.length) throw new Error('This code is from a different game.');
  const answers: Record<number, Answer> = {};
  g.questions.forEach((q, i) => { answers[q] = a.answers[i]; });
  return { ...g, partner: { answers, together: a.together, lived: a.lived } };
}

/** Take the reveal's choices and ticks from the other phone (same game only). Choices already made here win. */
export function withShared(g: Game, s: Shared): Game {
  if (s.gameId !== g.gameId) throw new Error('This code is from a different game.');
  return { ...g, been: { ...s.been, ...g.been }, went: [...new Set([...(g.went ?? []), ...s.went])] };
}

const PLAYED_KEY = 'ourworld.played';
/** How many games this phone has played to the end: the next game it starts is round played + 1. */
export function gamesPlayed(): number {
  try { return Number(localStorage.getItem(PLAYED_KEY)) || 0; } catch { return 0; }
}
export function countGamePlayed(): void {
  try { localStorage.setItem(PLAYED_KEY, String(gamesPlayed() + 1)); } catch { /* ignore */ }
}
