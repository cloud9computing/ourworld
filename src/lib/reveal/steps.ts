// The reveal's cards, in order (shared by the reveal screen, the colouring-in tray and the story pack).
import { type BankQuestion } from '../../data/bank';
import { classify } from './reveal';
import type { Person } from '../../state/people';

export type Step =
  | { kind: 'intro' }
  | { kind: 'past'; q: BankQuestion; owner: Person; other: Person }
  | { kind: 'pair'; q: BankQuestion }
  | { kind: 'guess'; q: BankQuestion; guesser: Person; owner: Person }
  | { kind: 'lists' }
  | { kind: 'more' };

export function revealSteps(qs: BankQuestion[], a: Person, b: Person): Step[] {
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
}

/** A stable key for a card (for hearts): its kind, question and whose answer. */
export const stepKey = (s: Step): string =>
  s.kind === 'past' ? `past:${s.q.id}:${s.owner.role}` : s.kind === 'pair' ? `pair:${s.q.id}` : s.kind === 'guess' ? `guess:${s.q.id}:${s.guesser.role}` : s.kind;
