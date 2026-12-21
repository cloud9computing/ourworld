// Speclet v18 B5: what each place's card says in explore mode. One story per place (a merged ×N marker has one per
// member), with the question that brought it up in the couple's voice, its origin line, the question the reveal
// didn't ask, and the reveal card its heart shares.
import { byId, originText, type BankQuestion } from '../data/bank';
import { copy } from '../data/copy';
import { moreExplored, sentence, weVoice, type MergedPlace, type PlaceState, type Source } from './explore';
import type { City } from './places/index';

export type Story = {
  city: City;
  /** The marker it sits under (a merged place's id). */
  pinId: number;
  state: PlaceState;
  /** "The childhood holiday we'd relive". */
  question: string;
  /** A second question that brought up the same place. */
  also?: string;
  /** "Been together", "Sam's to show Ram", "A dream we share", "On Sam's someday list". */
  origin: string;
  /** Who to ask ("Sam" or "each other") and the question the reveal didn't use. */
  ask: string;
  prompt: string;
  /** The reveal card this place came from (v15 section 4): the same heart. */
  heartKey: string;
};

/** A question in the couple's voice: "The childhood holiday you'd relive" → "The childhood holiday we'd relive". */
export function weQuestion(q: BankQuestion, owner: string, other: string): string {
  if (q.text.includes('{p}')) return sentence(weVoice(originText(q, owner, other)));
  return q.text
    .replace(/\byou’d\b/g, 'we’d').replace(/\byou’ve\b/g, 'we’ve').replace(/\byou were\b/g, 'we were')
    .replace(/\byour\b/g, 'our').replace(/\byou$/, 'us').replace(/\byou\b/g, 'we');
}

function questionOf(s: Source, names: [string, string]): string {
  const owner = s.role === 1 ? names[1] : names[0], other = s.role === 1 ? names[0] : names[1];
  if (s.list || s.questionId === undefined) return s.state === 'together' ? copy.placeWeveBeen : copy.placeLoves(owner);
  const q = byId.get(s.questionId);
  return q ? weQuestion(q, owner, other) : sentence(s.origin);
}

/** The reveal card a place came from: an Act 1 card per person, a shared card otherwise, the lists' card for lists. */
export function heartKeyOf(s: Source): string {
  if (s.list || s.questionId === undefined) return 'lists';
  const q = byId.get(s.questionId);
  return q?.kind === 'past' ? `past:${s.questionId}:${s.role ?? 0}` : `pair:${s.questionId}`;
}

/**
 * The prompt the reveal didn't use: Prompt 2 after a first game, Prompt 1 after a replay. Questions about each other
 * showed the shared "Ask each other" prompt, so here it's the personal one.
 */
export function unusedPrompt(s: Source, round: number, both: boolean): { ask: string; text: string } {
  const q = s.questionId !== undefined && !s.list ? byId.get(s.questionId) : undefined;
  const who = both || s.bothDream ? 'each other' : s.ask;
  if (!q) return { ask: s.ask, text: copy.lovedPrompt };
  const unused = q.prompts[Math.max(1, round) % 2];
  if (q.about && q.askEachOther) return { ask: s.ask === 'each other' ? 'each other' : s.ask, text: unused };
  if (q.askEachOther) return { ask: 'each other', text: q.askEachOther };
  return { ask: who, text: unused };
}

function originOf(state: PlaceState, srcs: Source[], names: [string, string]): string {
  if (state === 'together') return copy.legendTogether;
  if (state === 'one') {
    const s = srcs.find(x => x.state === 'one') ?? srcs[0];
    const who = s.been ?? s.ask, other = names.find(n => n !== who) ?? names[1];
    return copy.toShowOther(who, other);
  }
  if (srcs.some(s => s.bothDream)) return copy.dreamWeShare;
  return copy.onSomeday(srcs[0].ask);
}

/** Every place's story: one per member of every merged marker. */
export function placeStories(states: MergedPlace[], names: [string, string], round: number): Story[] {
  const out: Story[] = [];
  for (const m of states) {
    for (const city of m.members) {
      const srcs = m.all.filter(s => s.place.id === city.id).sort((a, b) => Number(!!a.list) - Number(!!b.list) || a.order - b.order);
      if (!srcs.length) continue;
      const state = srcs.map(s => s.state).reduce(moreExplored);
      const first = srcs[0];
      const second = srcs.find(s => s !== first && (s.questionId !== first.questionId || !!s.list !== !!first.list));
      const both = srcs.some(s => s.questionId === first.questionId && s.role !== first.role);
      const p = unusedPrompt(first, round, both);
      out.push({
        city, pinId: m.place.id, state,
        question: questionOf(first, names), also: second ? questionOf(second, names) : undefined,
        origin: originOf(state, srcs, names), ask: p.ask, prompt: p.text, heartKey: heartKeyOf(first),
      });
    }
  }
  return out;
}
