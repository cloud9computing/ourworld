import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import { buildIndex } from '../src/lib/places/index';
import { botAnswers } from '../src/lib/bot';
import { setFor, byId, type Tier } from '../src/data/bank';
import { answersLink, readLink } from '../src/lib/swap/codec';
import { withPartner, type Game } from '../src/state/game';

const index = buildIndex(data as never);
const goa = index.search('Goa', 1)[0].id, vienna = index.search('Vienna', 1)[0].id, kyoto = index.search('Kyoto', 1)[0].id;

const game = (tier: Tier, gameId = '1a2b3c4d5e6f7a8b'): Game => {
  const questions = setFor(tier);
  const picks = [goa, vienna, kyoto];
  const answers = Object.fromEntries(questions.map((q, i) => [q, { status: 'answered' as const, place: picks[i % 3] }]));
  return { v: 3, gameId, role: 0, myName: 'Ravi', partnerName: 'Sam', tier, round: 1, questions, answers,
    together: [goa, vienna], lived: tier === 0 ? [] : [vienna], bot: true, started: true, sealedAt: 1, createdAt: 1 };
};

describe('single-player bot (#single)', () => {
  for (const tier of [0, 1, 2, 3, 4, 5] as Tier[]) {
    it(`answers every question for tier ${tier}, through the real answer code`, () => {
      const g = game(tier);
      const r = readLink(answersLink('https://x.example', botAnswers(index, g)));
      expect(r.kind).toBe('answers');
      if (r.kind !== 'answers') return;
      const next = withPartner(g, r.answers);
      expect(Object.values(next.partner!.answers).every(a => a.status === 'answered' && index.byId.has(a.place!))).toBe(true);
    });
  }
  it('plays the other role and is the same bot for the same game', () => {
    const g = game(3);
    expect(botAnswers(index, g).role).toBe(1);
    expect(botAnswers(index, g)).toEqual(botAnswers(index, g));
  });
  it('shares some places with you and brings some of its own', () => {
    const g = game(3);
    const places = botAnswers(index, g).answers.map(a => a.place);
    const mine = new Set([goa, vienna, kyoto]);
    expect(places.some(p => mine.has(p!))).toBe(true);
    expect(places.some(p => !mine.has(p!))).toBe(true);
  });
  it('gets "Just met" guesses right some of the time across games', () => {
    let right = 0, total = 0;
    for (let s = 1; s <= 40; s++) {
      const g = game(0, s.toString(16).padStart(8, '0') + '00000000');
      const a = botAnswers(index, g);
      g.questions.forEach((q, i) => {
        const bq = byId.get(q)!;
        if (bq.kind !== 'guess') return;
        total++; if (a.answers[i].place === g.answers[bq.guessOf!].place) right++;
      });
    }
    expect(total).toBeGreaterThan(0);
    expect(right / total).toBeGreaterThan(0.2);
    expect(right / total).toBeLessThan(0.8);
  });
});
