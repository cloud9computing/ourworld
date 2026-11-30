// Single-player mode (#single, or #bot): a pretend partner answers so one person can try the whole flow.
// Its answers are picked so every reveal moment comes up: places you share, a dream you both have, guesses
// that land and miss ("Just met"), places only one of you knows and a few far-south ones. Seeded by the game
// id, so the same game always gets the same bot.
import { LIST_MAX, byId } from '../data/bank';
import type { CityIndex } from './places/index';
import type { Answer, Answers } from './swap/codec';
import type { Game } from '../state/game';

export const BOT_HASHES = ['#single', '#bot'];
export const BOT_NAME = 'Sam';

/** Places the bot draws from: spread over every continent, with some far south. */
const POOL = ['Lisbon', 'Kyoto', 'Cape Town', 'Buenos Aires', 'Ushuaia', 'Reykjavik', 'Hanoi', 'Marrakesh', 'Mexico City',
  'Istanbul', 'Sydney', 'Vancouver', 'Nairobi', 'Lima', 'Edinburgh', 'Seoul', 'Prague', 'Hobart', 'Cusco', 'Zanzibar'];

function rng(seed: string) {
  let s = parseInt(seed.slice(0, 8), 16) || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function botAnswers(index: CityIndex, g: Game): Answers {
  const r = rng(g.gameId);
  const pool = POOL.map(n => index.search(n, 1)[0]?.id).filter((x): x is number => !!x);
  // shuffle once, then hand out in order so the bot rarely repeats itself
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const mine = (q: number) => { const a = g.answers[q]; return a?.status === 'answered' ? a.place : undefined; };
  // its own places skip any you named, so overlaps only come from the echoes below
  const yoursAll = new Set([...g.questions.map(mine), ...g.together, ...g.lived]);
  const own = pool.filter(id => !yoursAll.has(id));
  let next = 0;
  const fresh = () => (own.length ? own : pool)[next++ % (own.length || pool.length)];
  /** Your answer with probability p (when you gave one and the budget allows), otherwise one of the bot's own places. */
  const budget: Record<string, number> = { memory: 1, dream: 1, us: Infinity };
  const echo = (q: number, p: number, kind: string) => {
    const m = mine(q);
    if (m && budget[kind] > 0 && r() < p) { budget[kind]--; return m; }
    return fresh();
  };

  const answers: Answer[] = g.questions.map(id => {
    const q = byId.get(id);
    if (!q) return { status: 'skipped' };
    switch (q.kind) {
      case 'us': case 'backTo': return { status: 'answered', place: echo(id, 0.6, 'us') };     // you mostly remember the same places
      case 'dream': return { status: 'answered', place: echo(id, 0.5, 'dream') };    // one dream you share, at most
      case 'guess': {
        // a guess about you: right about half the time, using your own answer to the question it guesses
        const t = q.guessOf !== undefined ? mine(q.guessOf) : undefined;
        return { status: 'answered', place: t && r() < 0.5 ? t : fresh() };
      }
      default: return { status: 'answered', place: echo(id, 0.3, 'memory') };          // past, mine, show: one overlap at most
    }
  });
  const yours = (list: number[]) => list.filter(() => r() < 0.6);
  const together = [...new Set([...yours(g.together), fresh()])].slice(0, LIST_MAX);
  const lived = g.lived.length ? [...new Set([...yours(g.lived), g.lived[0]])].slice(0, LIST_MAX) : [];
  return { gameId: g.gameId, role: g.role === 0 ? 1 : 0, answers, together, lived };
}
