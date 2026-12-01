import { describe, expect, it } from 'vitest';
import { setFor, byId } from '../src/data/bank';
import { beenKey, exploreCount, exploreList, nextToExplore, placeStates, stateCounts, type StateArgs } from '../src/lib/explore';
import { buildWorld } from '../src/lib/shape/world';
import { posterSvg } from '../src/lib/shape/poster';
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

describe('shared image markers (v7, v13)', () => {
  const states = placeStates(args);
  const world = buildWorld(ravi.places, tara.places, { states, mentions: [...ravi.ordered, ...tara.ordered] });
  const list = exploreList(args);
  const svgOf = (format: 'story' | 'feed' = 'story', showPlace = true, w = world, st = states) =>
    posterSvg(w, { format, names: ['Ravi', 'Tara'], showNames: true, showPlace, counts: stateCounts(st), land: [], link: 'https://x.example/s' });
  const texts = (svg: string) => [...svg.matchAll(/>([^<]+)</g)].map(m => m[1].trim()).filter(Boolean);
  const count = (svg: string, re: RegExp) => (svg.match(re) ?? []).length;
  const globeOf = (svg: string) => svg.slice(svg.indexOf('id="poc"'), svg.indexOf('class="legend"'));

  it('the hero number equals the ◉ and ○ markers on the globe, and the legend counts add up', () => {
    const svg = svgOf();
    const rings = count(globeOf(svg), /class="explore-ring[^"]*"/g);
    expect(rings).toBe(exploreCount(list));
    expect(texts(svg)).toContain(String(rings));
    const c = stateCounts(states);
    expect(c.one + c.neither).toBe(rings);
    expect(count(globeOf(svg), /data-state="one"/g)).toBe(c.one);
    expect(count(globeOf(svg), /data-state="neither"/g)).toBe(c.neither);
  });

  it('has no small globes, no outline shape and no dashed lines', () => {
    const svg = svgOf();
    expect(svg).not.toMatch(/id="pac"|id="pbc"/);
    expect(svg).not.toMatch(/stroke-dasharray/);
    expect(count(globeOf(svg), /<path d="M[^"]*Z" fill=/g)).toBe(0);
  });

  it.each(['story', 'feed'] as const)('%s: the legend shows a count for each kind of place', format => {
    const svg = svgOf(format), c = stateCounts(states);
    const legend = svg.slice(svg.indexOf('class="legend"'));
    expect([...legend.matchAll(/class="legend-count"[^>]*>(\d+) </g)].map(m => Number(m[1]))).toEqual([c.together, c.one, c.neither]);
    expect(texts(svg)).toEqual(expect.arrayContaining(['BEEN TOGETHER', 'TO SHOW EACH OTHER', 'SOMEDAY']));
  });

  it('labels at most one place, a been-together star, and none with place names hidden', () => {
    expect(count(svgOf(), /class="place-label"/g)).toBeLessThanOrEqual(1);
    expect(world.featured?.state).toBe('together');
    expect(count(svgOf('story', false), /class="place-label"/g)).toBe(0);
  });

  it('zero rings: "Every place, explored together", no highlight line', () => {
    const doneStates = placeStates({ ...args, went: list.map(e => e.place.id) });
    const done = buildWorld(ravi.places, tara.places, { states: doneStates });
    const svg = svgOf('story', true, done, doneStates);
    expect(count(svg, /class="explore-ring/g)).toBe(0);
    expect(texts(svg)).toContain('EVERY PLACE, EXPLORED TOGETHER');
  });

  it('a Just met game: markers and counts line up', () => {
    const jm = setFor(0);
    const aanya = person('Aanya', 0, 0, [jaipur, mumbai, undefined, undefined, undefined, undefined, undefined, undefined, kyoto]);
    const kabir = person('Kabir', 1, 0, [mumbai, goa]);
    const a: StateArgs = { tier: 0, questions: jm, a: aanya, b: kabir, been: {}, went: [] };
    const st = placeStates(a), w = buildWorld(aanya.places, kabir.places, { states: st });
    const l = exploreList(a);
    const svg = svgOf('story', true, w, st);
    expect(count(globeOf(svg), /class="explore-ring[^"]*"/g)).toBe(exploreCount(l));
    expect(l.map(e => e.place.name)).toEqual(['Jaipur', 'Goa', 'Kyoto']);
  });
});
