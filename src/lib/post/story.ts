// Speclet v15 section 7: the story pack. Up to five 1080×1920 cards, each with its own switch: our world (the v14
// post), a match, a discovery, the happiest mirror and the next stop. Picking and laying out the cards is pure;
// drawing them is an SVG turned into a PNG.
import { copy } from '../../data/copy';
import { sharedText, type BankQuestion } from '../../data/bank';
import { classify } from '../reveal/reveal';
import { stepKey, type Step } from '../reveal/steps';
import { beenKey } from '../explore';
import { distanceKm } from '../shape/geo';
import { LOOK } from '../shape/chart';
import type { City } from '../places/index';
import type { Person } from '../../state/people';
import type { Decision } from '../picks';
import { esc } from './text';

export type StoryKind = 'world' | 'match' | 'discovery' | 'mirror' | 'next';
export type StoryPlace = { label: string; place: City };
/** A card's words: what it is, the question it came from, its one or two places, and a line under them. */
export type StoryContent = { eyebrow: string; title: string; places: StoryPlace[]; line?: string };
export type StoryCard = { kind: StoryKind; on: boolean; personal: boolean; key?: string; content?: StoryContent };

const isMirror = (q: BankQuestion) => !!q.about && !!q.aboutLabel;
const isDream = (q: BankQuestion) => q.kind === 'dream' || q.kind === 'show';

type Args = { steps: Step[]; a: Person; b: Person; been: Record<string, boolean>; hearts: string[]; decision?: Decision;
  justMet?: boolean; isSmall?: (cc: string) => boolean; decidedLine?: string };

/** The two answers a pair or guess card shows. */
const pairOf = (s: Step, a: Person, b: Person): [City | undefined, City | undefined] =>
  s.kind === 'pair' ? [a.answers[s.q.id], b.answers[s.q.id]] : s.kind === 'guess' ? [s.guesser.answers[s.q.id], s.owner.answers[s.q.guessOf!]] : [undefined, undefined];

/** A card that shows the same place from both of us. */
function matchOf(s: Step, o: Args): StoryContent | undefined {
  if (s.kind !== 'pair' && s.kind !== 'guess') return undefined;
  const [c1, c2] = pairOf(s, o.a, o.b);
  if (!c1 || !c2 || classify(c1, c2, o.isSmall) !== 'same') return undefined;
  if (s.kind === 'pair' && isMirror(s.q)) return undefined;
  const line = s.kind === 'guess' ? copy.guessedRight(s.guesser.name) : isDream(s.q) ? copy.bothWant : copy.same;
  return { eyebrow: copy.storyMatch, title: sharedText(s.q), places: [{ label: copy.bothOfYou, place: c1 }], line };
}

/** "Where we saw each other happiest": both answers, each labelled by who it's about. */
function mirrorOf(s: Step, o: Args): StoryContent | undefined {
  if (s.kind !== 'pair' || !isMirror(s.q)) return undefined;
  const ca = o.a.answers[s.q.id], cb = o.b.answers[s.q.id];
  if (!ca || !cb) return undefined;
  const label = s.q.aboutLabel!;
  return { eyebrow: copy.storyMirror, title: sharedText(s.q), places: [{ label: label(o.a.name, o.b.name), place: ca }, { label: label(o.b.name, o.a.name), place: cb }] };
}

/** An Act 1 place one of us hadn't been to: "New to Ram". */
function discoveryOf(s: Step, o: Args): StoryContent | undefined {
  if (s.kind !== 'past') return undefined;
  const place = s.owner.answers[s.q.id];
  if (!place) return undefined;
  const been = o.been[beenKey(s.q.id, s.owner.role)];
  if (!o.justMet && been !== false) return undefined;
  return { eyebrow: copy.storyDiscovery, title: sharedText(s.q), places: [{ label: copy.fromWorld(s.owner.name), place }], line: copy.newTo(s.other.name) };
}

/** Any card we kept with a heart, as a story card. */
function anyCardOf(s: Step, o: Args): StoryContent | undefined {
  const m = matchOf(s, o) ?? mirrorOf(s, o) ?? discoveryOf(s, o);
  if (m) return { ...m, eyebrow: copy.storyDiscovery };
  if (s.kind === 'past') {
    const place = s.owner.answers[s.q.id];
    return place ? { eyebrow: copy.storyDiscovery, title: sharedText(s.q), places: [{ label: copy.fromWorld(s.owner.name), place }], line: copy.alreadyShare } : undefined;
  }
  if (s.kind === 'pair' || s.kind === 'guess') {
    const [c1, c2] = pairOf(s, o.a, o.b);
    const l1 = s.kind === 'guess' ? copy.guessOf(s.guesser.name) : copy.answerOf(o.a.name);
    const l2 = s.kind === 'guess' ? copy.answerOf(s.owner.name) : copy.answerOf(o.b.name);
    const places = [c1 && { label: l1, place: c1 }, c2 && { label: l2, place: c2 }].filter((p): p is StoryPlace => !!p);
    return places.length ? { eyebrow: copy.storyDiscovery, title: sharedText(s.q), places } : undefined;
  }
  return undefined;
}

/** How far a place is from anywhere the other partner has been: the further, the bigger the surprise. */
function surprise(s: Step): number {
  if (s.kind !== 'past') return 0;
  const p = s.owner.answers[s.q.id]!;
  const theirs = s.other.places.visited as City[];
  return theirs.length ? Math.min(...theirs.map(q => distanceKm(p, q))) : 0;
}

/**
 * The pack, in order. A card we kept with a heart becomes the discovery; the match and the mirror are the first
 * that suit (hearted cards first, then reveal order); nothing suits: the card is left out. The discovery and the mirror are personal, so they start switched off.
 * The next stop only after a decision.
 */
export function storyCards(o: Args): StoryCard[] {
  const used = new Set<string>();
  const hearted = o.steps.filter(s => o.hearts.includes(stepKey(s)));
  const pick = (find: (s: Step, o: Args) => StoryContent | undefined, order: Step[]) => {
    for (const s of order) {
      const key = stepKey(s);
      if (used.has(key)) continue;
      const content = find(s, o);
      if (content) { used.add(key); return { key, content }; }
    }
    return undefined;
  };
  // the discovery: a card we kept with a heart (the first one), or else the most surprising "New to …"
  const kept = pick(anyCardOf, hearted);
  const match = pick(matchOf, [...hearted, ...o.steps]);
  const mirror = pick(mirrorOf, [...hearted, ...o.steps]);
  const surprising = o.steps.filter(s => discoveryOf(s, o)).sort((x, y) => surprise(y) - surprise(x));
  const discovery = kept ?? pick(discoveryOf, surprising);
  const cards: StoryCard[] = [{ kind: 'world', on: true, personal: false }];
  if (match) cards.push({ kind: 'match', on: true, personal: false, ...match });
  if (discovery) cards.push({ kind: 'discovery', on: false, personal: true, ...discovery });
  if (mirror) cards.push({ kind: 'mirror', on: false, personal: true, ...mirror });
  if (o.decision) {
    cards.push({ kind: 'next', on: true, personal: false, content: { eyebrow: copy.storyNext, title: copy.storyNextTitle, places: [{ label: copy.weSaidHellYes, place: o.decision.place }], line: o.decidedLine } });
  }
  return cards;
}

/** Breaks text into lines of at most `max` characters, at spaces. */
export function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

export const STORY = { w: 1080, h: 1920 };

/** A story card as an SVG at 1080×1920. */
export function storySvg(c: StoryContent, o: { names?: [string, string]; link: string; fontCss?: string; showPlace?: boolean }): string {
  const { w: W, h: H } = STORY;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="540" cy="980" r="1100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) s += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(rnd() * 0.8 + 0.5).toFixed(1)}" fill="#fff" fill-opacity="${(rnd() * 0.35 + 0.1).toFixed(2)}"/>`;
  const text = (y: number, t: string, size: number, font: string, fill: string, extra = '') =>
    `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(t)}</text>`;
  const serif = 'Instrument Serif, serif', sans = 'Inter, sans-serif', mono = 'Space Mono, monospace';
  s += text(330, c.eyebrow.toUpperCase(), 30, mono, LOOK.pink, 'letter-spacing="4" class="story-eyebrow"');
  wrap(c.title, 26).forEach((l, i) => { s += text(450 + i * 82, l, 72, serif, LOOK.cream, 'font-style="italic" class="story-title"'); });
  const showPlace = o.showPlace !== false;
  const ys = c.places.length === 1 ? [1040] : [860, 1200];
  if (c.places.length === 1) {
    // one place: its marker, glowing, as on our globe
    s += `<defs><radialGradient id="glow"><stop offset="0" stop-color="${LOOK.pink}" stop-opacity=".55"/><stop offset="1" stop-color="${LOOK.pink}" stop-opacity="0"/></radialGradient></defs>`;
    s += `<circle cx="${W / 2}" cy="780" r="90" fill="url(#glow)"/><circle cx="${W / 2}" cy="780" r="26" fill="none" stroke="${LOOK.pink}" stroke-width="6"/><circle cx="${W / 2}" cy="780" r="9" fill="#fff"/>`;
  }
  c.places.forEach((p, i) => {
    const y = ys[i];
    s += text(y - 120, p.label, 32, sans, LOOK.cream, 'fill-opacity=".7" class="story-label"');
    const name = showPlace ? p.place.name : '· · ·';
    let size = 120;
    while (size > 60 && name.length * size * 0.42 > W - 140) size -= 4;
    s += text(y + 10, name, size, serif, LOOK.cream, 'class="story-place"');
    if (showPlace) s += text(y + 70, p.place.country, 32, sans, LOOK.cream, 'fill-opacity=".6" class="story-country"');
  });
  if (c.line) wrap(c.line, 40).forEach((l, i) => { s += text(1460 + i * 60, l, 52, serif, LOOK.pink, 'font-style="italic" class="story-line"'); });
  if (o.names) {
    const [a, b] = o.names;
    s += `<text x="${W / 2}" y="1660" text-anchor="middle" font-family="${serif}" font-style="italic" font-size="48" fill="${LOOK.cream}" fill-opacity=".72">${esc(a)} <tspan fill="${LOOK.pink}" fill-opacity="1">&amp;</tspan> ${esc(b)}</text>`;
  }
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/s?$/, '').replace(/\/$/, '');
  s += text(1800, host, 24, mono, LOOK.pink, 'letter-spacing="1" class="story-link"');
  return s + '</svg>';
}
