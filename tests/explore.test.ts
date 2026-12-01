import { describe, expect, it } from 'vitest';
import { setFor, byId } from '../src/data/bank';
import { beenKey, exploreCount, exploreList, nextToExplore, placeStates, type StateArgs } from '../src/lib/explore';
import { buildWorld } from '../src/lib/shape/world';
import { placeLabel, posterSvg } from '../src/lib/shape/poster';
import type { City } from '../src/lib/places/index';
import type { Person } from '../src/state/people';

let nextId = 1;
const C = (name: string, lat: number, lon: number, cc: string): City =>
  ({ id: nextId++, name, lat, lon, cc, admin: '', pop: 1, country: cc, capital: false, tz: 'UTC', cont: '' });
const chennai = C('Chennai', 13.08, 80.27, 'IN'), vienna = C('Vienna', 48.21, 16.37, 'AT'), goa = C('Goa', 15.45, 73.8, 'IN');
const lisbon = C('Lisbon', 38.72, -9.14, 'PT'), rome = C('Rome', 41.9, 12.5, 'IT'), paris = C('Paris', 48.86, 2.35, 'FR');
const kyoto = C('Kyoto', 35.01, 135.77, 'JP'), reykjavik = C('Reykjavik', 64.15, -21.94, 'IS'), kochi = C('Kochi', 9.93, 76.27, 'IN');
const bali = C('Bali', -8.41, 115.19, 'ID'), hanoi = C('Hanoi', 21.03, 105.85, 'VN'), lima = C('Lima', -12.05, -77.04, 'PE');
const jaipur = C('Jaipur', 26.91, 75.79, 'IN'), mumbai = C('Mumbai', 19.08, 72.88, 'IN');
const seville = C('Seville', 37.39, -5.99, 'ES'), versailles = C('Versailles', 48.80, 2.13, 'FR'); // Versailles: 17 km from Paris

function person(name: string, role: 0 | 1, tier: 0 | 2, answers: (City | undefined)[], together: City[] = []): Person {
  const ids = setFor(tier), byQ: Record<number, City | undefined> = {};
  ids.forEach((id, i) => { byQ[id] = answers[i]; });
  const visited = ids.filter(id => byId.get(id)!.kind !== 'dream' && byId.get(id)!.kind !== 'guess').map(id => byQ[id]).filter((c): c is City => !!c);
  const dreams = ids.filter(id => byId.get(id)!.kind === 'dream').map(id => byQ[id]).filter((c): c is City => !!c);
  return { name, role, answers: byQ, together, lived: [], ordered: visited, places: { name, visited, dreams } };
}

// "1–3 years": Act 1 = 4 past places, Act 2 = 4 shared, Act 3 = dream, dream, show, dream
const q = setFor(2);
// Ravi's Act 2 "Where you saw me happiest" is Seville, which only Ravi named; Ravi dreams of Lisbon, where Ravi grew
// up a little (Act 1); Tara dreams of Versailles, 17 km from Paris, where they've been together
const ravi = person('Ravi', 0, 2, [chennai, vienna, goa, lisbon, rome, seville, rome, rome, kyoto, reykjavik, chennai, lisbon]);
const tara = person('Tara', 1, 2, [kochi, bali, hanoi, paris, rome, rome, paris, rome, kyoto, lima, hanoi, versailles]);
const been = {
  [beenKey(q[0], 0)]: false, // Chennai: not yet
  [beenKey(q[1], 0)]: true, // Vienna: we've been together
  [beenKey(q[2], 0)]: false, // Goa: not yet
  [beenKey(q[0], 1)]: false, // Kochi: not yet
  [beenKey(q[1], 1)]: false, // Bali: not yet
  [beenKey(q[2], 1)]: true, // Hanoi: we've been together
};
const args: StateArgs = { tier: 2, questions: q, a: ravi, b: tara, been, went: [] };
const stateOf = (name: string, a = args) => placeStates(a).find(m => m.members.some(p => p.name === name))?.state;

describe('place states (v7 section 1)', () => {
  it('an Act 2 place named by only one partner is been together', () => expect(stateOf('Seville')).toBe('together'));
  it('a place marked "We\'ve been together" is been together', () => { expect(stateOf('Vienna')).toBe('together'); expect(stateOf('Hanoi')).toBe('together'); });
  it('a place from one partner\'s past marked "Not yet" is one of you', () => { expect(stateOf('Chennai')).toBe('one'); expect(stateOf('Bali')).toBe('one'); });
  it('a dream one partner has been to is one of you', () => expect(stateOf('Lisbon')).toBe('one'));
  it('a dream neither has been to is neither yet', () => { expect(stateOf('Kyoto')).toBe('neither'); expect(stateOf('Lima')).toBe('neither'); });
  it('two places within 50 km in different states merge to the more explored one', () => {
    const merged = placeStates(args).find(m => m.members.some(p => p.name === 'Versailles'))!;
    expect(merged.members.map(p => p.name).sort()).toEqual(['Paris', 'Versailles']);
    expect(merged.state).toBe('together');
  });
  it('gives every place exactly one state', () => {
    const all = placeStates(args);
    const names = all.flatMap(m => m.members.map(p => p.name));
    expect(new Set(names).size).toBe(names.length);
    for (const m of all) expect(['together', 'one', 'neither']).toContain(m.state);
  });
  it('a place ticked off as "We went" becomes been together', () => expect(stateOf('Kyoto', { ...args, went: [kyoto.id] })).toBe('together'));
});

describe('places to explore (the ◉ and ○ places)', () => {
  const list = exploreList(args);

  it('orders shared dreams first, then places from one partner\'s world, then other dreams', () => {
    expect(list.map(e => e.place.name)).toEqual(['Kyoto', 'Chennai', 'Kochi', 'Bali', 'Goa', 'Lisbon', 'Reykjavik', 'Lima']);
    expect(list.map(e => e.state)).toEqual(['neither', 'one', 'one', 'one', 'one', 'one', 'neither', 'neither']);
  });

  it('equals the ◉ and ○ places exactly', () => {
    const rings = placeStates(args).filter(m => m.state !== 'together');
    expect(rings.length).toBe(exploreCount(list));
  });

  it('words each origin type', () => {
    const by = (n: string) => list.find(e => e.place.name === n)!;
    expect(by('Kyoto').origin).toBe('we both dream of it'); // v12: the couple's voice
    expect(by('Kyoto').posterOrigin).toBe('where we both want to go');
    expect(by('Chennai').origin).toBe('where Ravi was happiest as a kid');
    expect(by('Goa').origin).toBe('the food Ravi would go back for');
    expect(by('Reykjavik').origin).toBe('on Ravi’s secret wishlist');
  });

  it('updates the count when a place is ticked off as "We went"', () => {
    const ticked = exploreList({ ...args, went: [bali.id, kyoto.id] });
    expect(exploreCount(ticked)).toBe(6);
    expect(ticked.filter(e => e.went).map(e => e.place.name)).toEqual(['Kyoto', 'Bali']); // still listed, so it can be undone
    expect(nextToExplore(ticked)!.place.name).toBe('Chennai');
  });

  it('Just met: every place from one partner\'s world that the other didn\'t also name', () => {
    const jm = setFor(0);
    const aanya = person('Aanya', 0, 0, [jaipur, mumbai]);
    const kabir = person('Kabir', 1, 0, [mumbai, goa]);
    const a: StateArgs = { tier: 0, questions: jm, a: aanya, b: kabir, been: {}, went: [] };
    expect(exploreList(a).map(e => [e.place.name, e.state])).toEqual([['Jaipur', 'one'], ['Goa', 'one']]);
    expect(stateOf('Mumbai', a)).toBe('together'); // both named it
  });
});

describe('poster (speclet v7)', () => {
  const states = placeStates(args);
  const world = buildWorld(ravi.places, tara.places, { states, mentions: [...ravi.ordered, ...tara.ordered] });
  const list = exploreList(args);
  const ex = (count = exploreCount(list)) => ({ count, next: list[0] && { name: list[0].place.name, origin: list[0].posterOrigin } });
  const svgOf = (format: 'story' | 'feed' = 'story', showPlace = true, explore: { count: number; next?: { name: string; origin: string } } = ex(), w = world) =>
    posterSvg(w, { format, names: ['Ravi', 'Tara'], showNames: true, showPlace, explore, land: [], link: 'https://x.example/s' });
  const texts = (svg: string) => [...svg.matchAll(/>([^<]+)</g)].map(m => m[1].trim()).filter(Boolean);
  const count = (svg: string, re: RegExp) => (svg.match(re) ?? []).length;
  const largeGlobe = (svg: string) => svg.slice(svg.indexOf('id="poc"'), svg.indexOf('class="legend"'));

  it('the hero number equals the ◉ and ○ markers on the large globe', () => {
    const svg = svgOf();
    const rings = count(largeGlobe(svg), /class="explore-ring[^"]*"/g);
    expect(rings).toBe(exploreCount(list));
    expect(texts(svg)).toContain(String(rings));
    expect(count(largeGlobe(svg), /data-state="one"/g)).toBe(list.filter(e => e.state === 'one').length);
    expect(count(largeGlobe(svg), /data-state="neither"/g)).toBe(list.filter(e => e.state === 'neither').length);
  });

  it('draws one shape per globe and no dashed or dotted lines anywhere', () => {
    const svg = svgOf();
    expect(svg).not.toMatch(/stroke-dasharray/);
    expect(svg).not.toMatch(/class="ghost"/);
    // each globe: one filled outline (plus the large globe's blurred glow copy of the same path)
    for (const id of ['pa', 'pb']) {
      const part = svg.slice(svg.indexOf(`id="${id}c"`), svg.indexOf('</g>', svg.indexOf(`id="${id}c"`) + 200));
      expect(count(part, /<path d="M[^"]*Z" fill=/g)).toBe(1); // the drawn outline (the clipping copy in <defs> has no fill)
    }
  });

  it('includes dreams in each partner\'s shape, and the large shape contains every place on both small globes', () => {
    const ids = (who: 'a' | 'b') => world.dots.filter(d => d.who === who || d.who === 'both').flatMap(d => d.members.map(m => m.id));
    expect(ids('a')).toContain(kyoto.id); // Ravi's dream is in Ravi's world
    const all = new Set(world.dots.flatMap(d => d.members.map(m => m.id)));
    for (const id of [...ids('a'), ...ids('b')]) expect(all.has(id)).toBe(true);
  });

  it('shows the same marker for a place on every globe', () => {
    const svg = svgOf();
    const states = (part: string) => [...part.matchAll(/data-state="(\w+)"/g)].map(m => m[1]).sort();
    const partA = svg.slice(svg.indexOf('id="pac"'), svg.indexOf('id="pbc"'));
    const expectA = world.dots.filter(d => (d.who === 'a' || d.who === 'both') && d.state !== 'together').map(d => d.state!).sort();
    expect(states(partA)).toEqual(expectA);
  });

  it.each(['story', 'feed'] as const)('%s: the legend is part of the image', format => {
    const t = texts(svgOf(format));
    // the legend: been together, to show each other, someday ("Neither yet" is gone)
    expect(t).toEqual(expect.arrayContaining(['BEEN TOGETHER', 'TO SHOW EACH OTHER', 'SOMEDAY']));
    expect(t).not.toContain('NEITHER YET');
  });

  it('labels at most one place, a been-together star, clear of every marker', () => {
    const svg = svgOf();
    expect(count(svg, /class="place-label"/g)).toBeLessThanOrEqual(1);
    expect(world.featured?.state).toBe('together');
    const label = placeLabel(world, { cy: 905, r: 350 }, 1080);
    if (label) {
      const [, x, y] = label.match(/x="(-?\d+)" y="(-?\d+)"/)!.map(Number);
      const text = label.match(/>([^<]+)</)![1], w = text.length * 20 * 0.74;
      const k = 350 / world.view.reach;
      for (const d of world.dots) {
        const p = world.project(d), px = 540 + (p.x - world.view.ox) * k, py = 905 + (p.y - world.view.oy) * k;
        expect(px > x - 4 && px < x + w + 4 && py > y - 20 && py < y + 6, d.name).toBe(false);
      }
    }
    expect(count(svgOf('story', false), /class="place-label"/g)).toBe(0); // hidden place names
  });

  it('zero rings: "Every place, explored together", no next line', () => {
    const allWent = exploreList({ ...args, went: list.map(e => e.place.id) });
    const doneStates = placeStates({ ...args, went: list.map(e => e.place.id) });
    const done = buildWorld(ravi.places, tara.places, { states: doneStates });
    const svg = svgOf('story', true, { count: exploreCount(allWent) }, done);
    expect(count(svg, /class="explore-ring/g)).toBe(0);
    expect(texts(svg)).toContain('EVERY PLACE, EXPLORED TOGETHER');
    expect(texts(svg).join(' ')).not.toMatch(/Next:/);
  });

  it('a Just met game: markers and count line up', () => {
    const jm = setFor(0);
    const aanya = person('Aanya', 0, 0, [jaipur, mumbai, undefined, undefined, undefined, undefined, undefined, undefined, kyoto]);
    const kabir = person('Kabir', 1, 0, [mumbai, goa]);
    const a: StateArgs = { tier: 0, questions: jm, a: aanya, b: kabir, been: {}, went: [] };
    const w = buildWorld(aanya.places, kabir.places, { states: placeStates(a) });
    const l = exploreList(a);
    const svg = svgOf('story', true, { count: exploreCount(l), next: { name: l[0].place.name, origin: l[0].posterOrigin } }, w);
    expect(count(largeGlobe(svg), /class="explore-ring[^"]*"/g)).toBe(exploreCount(l));
    expect(l.map(e => e.place.name)).toEqual(['Jaipur', 'Goa', 'Kyoto']);
  });
});
