// The bundled place index, searched on the phone: cities (GeoNames, over 15,000 people plus capitals) and, since
// v20, states and regions (Natural Earth), because people dream of Meghalaya without knowing a city in it.
import type { Place } from '../shape/polygon';
import { distanceKm } from '../shape/geo';
// Imported as a URL so the build gives the file a content-hashed name: a new version of the
// data always has a new address, and a browser can never pair new code with an old cached copy.
import citiesUrl from '../../../data/cities.json?url';

type Row = [number, string, string, string, string, number, number, number, 0 | 1 | 2, number];
export type CityData = { v: string; tz: string[]; cont: Record<string, string>; small: string[]; rows: Row[] };

export type City = Place & { pop: number; country: string; capital: boolean; tz: string; cont: string; };

export type CityIndex = {
  version: string;
  byId: Map<number, City>;
  /** Cities and regions, best match first. `citiesFirst`: for questions that ask for a city. */
  search: (q: string, limit?: number, citiesFirst?: boolean) => City[];
  parseList: (text: string) => { matched: City[]; unmatched: string[] };
  /** Countries small enough that any two of their cities share "a corner". */
  isSmall: (cc: string) => boolean;
  /** Biggest-first nearest city of at least `minPop` within `maxKm`. */
  nearest: (lat: number, lon: number, minPop: number, maxKm: number) => City | undefined;
  continentOf: (cc: string) => string;
  /**
   * v14: a name that needs its country to be clear: another city over 100,000 people has it, or it's also a country,
   * state or region ("Victoria", "Georgia", "Granada").
   */
  isAmbiguous: (c: City) => boolean;
};

/** States, provinces and regions whose names are also places people name (v14: these get their country). */
const REGION_NAMES = new Set([
  // US states
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida', 'georgia', 'hawaii', 'idaho',
  'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan', 'minnesota',
  'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire', 'new jersey', 'new mexico', 'new york', 'north carolina',
  'north dakota', 'ohio', 'oklahoma', 'oregon', 'pennsylvania', 'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas',
  'utah', 'vermont', 'virginia', 'washington', 'west virginia', 'wisconsin', 'wyoming',
  // Canada, Australia
  'alberta', 'british columbia', 'manitoba', 'ontario', 'quebec', 'saskatchewan', 'nova scotia', 'new brunswick',
  'victoria', 'queensland', 'tasmania', 'new south wales', 'western australia', 'south australia',
  // a few more that are also cities elsewhere
  'cordoba', 'santa cruz', 'granada', 'valencia', 'leon', 'limburg', 'punjab', 'lagos',
]);

const regionNames = (() => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; }
})();
export function countryName(cc: string): string {
  // without diacritics, like place names (v11): "Türkiye" → "Turkiye", "Côte d’Ivoire" → "Cote d’Ivoire"
  try { return plainName(regionNames?.of(cc) ?? cc); } catch { return cc; }
}

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Short forms, and places that aren't in the index mapped to the nearest one that is. Keys are what people type; values
 * are the index name (normalised) and country. Old and other names live with the data: scripts/place-names.mjs.
 */
const ALIASES: Record<string, [string, string]> = {
  maui: ['lahaina', 'US'], 'cote d azur': ['french riviera', 'FR'], washington: ['washington d c', 'US'], marrakech: ['marrakesh', 'MA'],
  madras: ['chennai', 'IN'], nyc: ['new york city', 'US'], 'new york': ['new york city', 'US'], la: ['los angeles', 'US'], sf: ['san francisco', 'US'],
};

/**
 * A place name as people write it in English, without diacritics (v11): "Kodaikānāl" → "Kodaikanal",
 * "Reykjavík" → "Reykjavik", "São Paulo" → "Sao Paulo", "Malmö" → "Malmo", "Łódź" → "Lodz".
 */
export function plainName(name: string): string {
  const special: Record<string, string> = { ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', ß: 'ss', æ: 'ae', Æ: 'Ae', œ: 'oe', Œ: 'Oe', đ: 'd', Đ: 'D', ı: 'i', ð: 'd', þ: 'th', Þ: 'Th', ŀ: 'l' };
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øØłŁßæÆœŒđĐıðþÞŀ]/g, ch => special[ch] ?? ch).normalize('NFC');
}

/** Is this city in that state? Both carry GeoNames' code for it. */
export const isInside = (c: Place, r: Place) => !c.region && !!r.region && !!r.admin && c.cc === r.cc && c.admin === r.admin;

/** Roughly how a name sounds, so spellings of the same name meet: doubled letters, a silent h, w or v, ee or i. */
export const soundOf = (name: string) => name.replace(/ph/g, 'f').replace(/h/g, '').replace(/w/g, 'v').replace(/ee|iy|y/g, 'i').replace(/oo|ou/g, 'u')
  .replace(/ck|c|q/g, 'k').replace(/z/g, 's').replace(/ /g, '').replace(/(.)\1+/g, '$1');

export function buildIndex(data: CityData): CityIndex {
  const { v: version, rows } = data;
  const small = new Set(data.small ?? []);
  const cities: City[] = rows.map(r => ({
    id: r[0], name: plainName(r[1]), cc: r[3], admin: r[4], lat: r[5], lon: r[6], pop: r[7], capital: r[8] === 1, region: r[8] === 2, country: countryName(r[3]),
    tz: data.tz?.[r[9]] ?? 'UTC', cont: data.cont?.[r[3]] ?? '',
  }));
  const byId = new Map(cities.map(c => [c.id, c]));
  const names = cities.map(c => norm(c.name));
  const alts = rows.map(r => norm(r[2]));
  // each other name in full ("Trichy|Trichinopoly"), and how every name sounds
  const others = rows.map(r => (r[2] ? r[2].split('|').map(norm) : []));
  const sounds = cities.map((_, i) => [names[i], ...others[i]].map(soundOf));
  const countries = new Map<string, string>();
  for (const c of cities) if (!countries.has(c.cc)) countries.set(c.cc, norm(c.country));
  const capitalOf = new Map<string, City>();
  for (const c of cities) if (c.capital && !capitalOf.has(c.cc)) capitalOf.set(c.cc, c);
  for (const c of cities) if (!capitalOf.has(c.cc)) capitalOf.set(c.cc, c); // biggest city as fallback
  const topOf = new Map<string, City[]>();
  for (const c of cities) { const l = topOf.get(c.cc) ?? []; if (l.length < 3) { l.push(c); topOf.set(c.cc, l); } }

  // states and regions, best known first; what people type is either name in full ("Bavaria", "Bayern") or its start
  const regions = cities.map((c, i) => ({ c, name: names[i], alt: alts[i] })).filter(r => r.c.region);
  /** The best-known cities in a state, for anyone who wants to be more exact. */
  const citiesIn = (r: City, n: number) => (r.admin ? cities.filter(c => isInside(c, r)).slice(0, n) : []);

  function search(qRaw: string, limit = 8, citiesFirst = false): City[] {
    const found = find(qRaw, limit);
    return citiesFirst ? [...found.filter(c => !c.region), ...found.filter(c => c.region)] : found;
  }

  function find(qRaw: string, limit: number): City[] {
    const q = norm(qRaw);
    if (q.length < 2) return [];
    const out: City[] = [];
    const seen = new Set<number>();
    const add = (c?: City) => {
      if (!c || seen.has(c.id) || out.length >= limit) return;
      seen.add(c.id);
      // the index has a few places twice, under an old and a new name: shown once
      if (!out.some(o => o.name === c.name && o.cc === c.cc && !!o.region === !!c.region && distanceKm(o, c) < 25)) out.push(c);
    };
    for (const [key, [target, cc]] of Object.entries(ALIASES)) {
      if (key === q || (q.length >= 3 && key.startsWith(q))) add(cities.find((c, i) => names[i] === target && c.cc === cc));
    }
    // a state typed in full comes first, with its best-known cities under it
    const exact = regions.filter(r => r.name === q || r.alt === q).slice(0, 2);
    exact.forEach(r => add(r.c));
    // the name in full, today's or another one ("Palghat", "Trichy"), biggest city first
    for (let i = 0; i < cities.length && out.length < limit; i++) if (names[i] === q || others[i].includes(q)) add(cities[i]);
    exact.forEach(r => citiesIn(r.c, 3).forEach(add));
    // a country typed alone suggests its capital and best-known cities
    for (const [cc, cname] of countries) if (cname === q || (q.length >= 4 && cname.startsWith(q))) { add(capitalOf.get(cc)); topOf.get(cc)?.forEach(add); }
    // the start of a name: the biggest city, then up to two states ("Megha", "Kashmir" for Jammu and Kashmir), then more cities
    if (q.length >= 3) {
      add(cities[names.findIndex((n, i) => !cities[i].region && n.startsWith(q))]);
      const starts = regions.filter(r => r.name.startsWith(q) || r.alt.startsWith(q));
      [...starts, ...regions.filter(r => r.name.includes(' ' + q))].filter((r, i, l) => l.indexOf(r) === i).slice(0, 2).forEach(r => add(r.c));
      // and up to two cities by the start of another name ("Calcu", "Palgh")
      cities.filter((_, i) => others[i].some(n => n.startsWith(q))).slice(0, 2).forEach(add);
    }
    for (let i = 0; i < cities.length && out.length < limit; i++) if (names[i].startsWith(q)) add(cities[i]);
    for (let i = 0; i < cities.length && out.length < limit; i++) if (names[i].includes(' ' + q) || alts[i].split(' ').some(w => w.startsWith(q))) add(cities[i]);
    if (out.length < 3 && q.length >= 4) {
      // spelt the way it sounds: "Trissur", "Kozhikkod", "Kanniyakumari"
      const s = soundOf(q);
      if (s.length >= 3) for (let i = 0; i < cities.length && out.length < limit; i++) if (sounds[i].some(n => n.startsWith(s))) add(cities[i]);
      for (let i = 0; i < cities.length && out.length < limit; i++) if (within1(names[i].slice(0, q.length), q)) add(cities[i]);
    }
    return out;
  }

  function parseList(text: string) {
    const parts = text.split(/[,;\n\r]+|\s+and\s+|\s*&\s*/i).map(s => s.trim()).filter(Boolean);
    const matched: City[] = [], unmatched: string[] = [];
    for (const p of parts) {
      const hit = search(p, 1)[0];
      if (hit) { if (!matched.some(m => m.id === hit.id)) matched.push(hit); } else unmatched.push(p);
    }
    return { matched, unmatched };
  }

  function nearest(lat: number, lon: number, minPop: number, maxKm: number) {
    let best: City | undefined, bestD = maxKm;
    for (const c of cities) {
      if (c.pop < minPop) break; // rows are sorted by population
      const d = distanceKm(c, { lat, lon });
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // states that share a name (Punjab in India and in Pakistan) need their country too
  const regionCount = new Map<string, number>();
  for (const r of regions) regionCount.set(r.name, (regionCount.get(r.name) ?? 0) + 1);
  // how many cities of 100,000 people or more share each name
  const bigNames = new Map<string, number>();
  cities.forEach((c, i) => { if (c.pop >= 100_000) bigNames.set(names[i], (bigNames.get(names[i]) ?? 0) + 1); });
  const countryNames = new Set(countries.values());
  const isAmbiguous = (c: City) => {
    const n = norm(c.name);
    const others = (bigNames.get(n) ?? 0) - (c.pop >= 100_000 ? 1 : 0);
    if (c.region) return others > 0 || countryNames.has(n) || (regionCount.get(n) ?? 0) > 1;
    return others > 0 || countryNames.has(n) || REGION_NAMES.has(n);
  };

  return { version, byId, search, parseList, isSmall: cc => small.has(cc), nearest, continentOf: cc => data.cont?.[cc] ?? '', isAmbiguous };
}

/** True when a and b (same length) differ by at most one substitution. */
function within1(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 1) return false;
  return true;
}

let loading: Promise<CityIndex> | null = null;
export function loadIndex(): Promise<CityIndex> {
  loading ??= fetch(citiesUrl)
    .then(r => { if (!r.ok) throw new Error('Could not load the city list'); return r.json(); })
    .then((j: CityData) => buildIndex(j));
  return loading;
}
