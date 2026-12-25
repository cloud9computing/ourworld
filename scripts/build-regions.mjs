// Builds data/regions.json: the states, provinces and regions people can answer with ("Meghalaya", "Tuscany").
// Source: Natural Earth 10m admin 1 (public domain). Download and unzip
//   https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip
// then: node scripts/build-regions.mjs <that folder> && npm run build:cities
// Row: [id, name, localName, countryCode, adminCode, lat, lon], best-known (most city people) first.
// adminCode is the GeoNames code of the cities inside it, so "Shillong is in Meghalaya" is a plain comparison.
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
import { geoArea, geoCentroid, geoContains, geoBounds, geoDistance } from 'd3-geo';
const require = createRequire(import.meta.url);
const shapefile = require('shapefile');
const cities = require('all-the-cities').filter(c => c.population >= 1000);

const dir = process.argv[2];
if (!dir) { console.error('usage: node scripts/build-regions.mjs <folder with ne_10m_admin_1_states_provinces.shp>'); process.exit(1); }
const { features } = await shapefile.read(`${dir}/ne_10m_admin_1_states_provinces.shp`, `${dir}/ne_10m_admin_1_states_provinces.dbf`, { encoding: 'utf-8' });

// Countries whose Natural Earth units are smaller than the regions people name: joined up by region.
const GROUPED = new Set(['IT', 'FR', 'ES', 'PT', 'SI', 'LV']);
// Tiny municipalities nobody would name as a region.
const DROPPED = new Set(['MT', 'MK', 'AZ', 'MD', 'XK', 'SC', 'SM', 'LI', 'AD', 'MC', 'SG', 'HK', 'MO', '-1', '-99', '']);
// In these, only the units of these types.
const ONLY = { PH: /^Province/, GB: /^$/, IE: /County/ };
const OVERSEAS = new Set(['Guyane française', 'Martinique', 'Guadeloupe', 'Réunion', 'Mayotte']);
const GROUP_NAMES = {
  Piemonte: 'Piedmont', Lombardia: 'Lombardy', Toscana: 'Tuscany', Sardegna: 'Sardinia', "Valle d'Aosta": 'Aosta Valley', 'Trentino-Alto Adige': 'South Tyrol and Trentino',
  "Provence-Alpes-Côte-d'Azur": "Provence-Alpes-Côte d'Azur", Bretagne: 'Brittany', Normandie: 'Normandy', Corse: 'Corsica', 'Bourgogne-Franche-Comté': 'Burgundy-Franche-Comté',
  'Foral de Navarra': 'Navarre', 'País Vasco': 'Basque Country', Aragón: 'Aragon', Cataluña: 'Catalonia', Andalucía: 'Andalusia', 'Castilla y León': 'Castile and León',
  'Castilla-La Mancha': 'Castilla-La Mancha', 'Canary Is.': 'Canary Islands', 'Islas Baleares': 'Balearic Islands', Valenciana: 'Valencian Community',
};
const DIRECTION = /^(north|south|east|west|central|centre|center|centro|norte|middle|upper|lower|northern|southern|eastern|western|capital|metropolitan|[- ])+$/i;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim();
const clean = s => s
  .replace(/^(Province|Department|State|Canton|Governorate|Region|District) of (the )?/i, '')
  .replace(/ (Autonomous Region|Uygur Autonomous Region|Province|Region|Governorate|District|Oblast|Prefecture|Department|Voivodeship|County|Municipality|Division|Parish|Emirate|Raion|Canton)$/i, '').trim();

const units = new Map();
for (const f of features) {
  // (the file pads its text with nulls)
  const p = Object.fromEntries(Object.entries(f.properties).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/\0/g, '').trim() : v])), cc = p.iso_a2;
  if (DROPPED.has(cc) || !f.geometry) continue;
  let key, name, alt;
  if (cc === 'GB') { key = name = p.geonunit; alt = ''; if (name === 'England' || !name) { key = name = 'England'; } }
  else if (GROUPED.has(cc)) {
    if (!p.region || OVERSEAS.has(p.region)) continue;
    key = p.region; name = GROUP_NAMES[p.region] ?? p.region; alt = p.region;
  } else {
    if (ONLY[cc] && !ONLY[cc].test(p.type_en ?? '')) continue;
    key = p.adm1_code; name = clean(p.name_en || p.name || ''); alt = clean(p.name || '');
  }
  if (cc === 'IE') {
    if (/Dublin|Fingal|Rathdown/.test(name)) continue;
    alt = name; name = key = `County ${name}`; // (Tipperary comes in two halves)
  }
  if (p.name_en === 'Washington, D.C.' || p.name === 'District of Columbia') continue;
  if (!name || (DIRECTION.test(name) && cc !== 'ZA')) continue;
  const u = units.get(`${cc}:${key}`) ?? { cc, name, alt, gn: 0, geoms: [], labels: [] };
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  // each part on its own, wound the way d3 expects
  for (const c of polys) {
    let g = { type: 'Polygon', coordinates: c };
    if (geoArea(g) > 2 * Math.PI) g = { type: 'Polygon', coordinates: c.map(r => [...r].reverse()) };
    u.geoms.push({ g, box: geoBounds(g), area: geoArea(g) });
  }
  u.labels.push([p.longitude, p.latitude]);
  if (!GROUPED.has(cc) && cc !== 'GB') u.gn = p.gn_id;
  units.set(`${cc}:${key}`, u);
}

const inBox = ([[w, s], [e, n]], [x, y]) => y >= s && y <= n && (w <= e ? x >= w && x <= e : x >= w || x <= e);
const byCc = new Map();
for (const c of cities) { if (!byCc.has(c.country)) byCc.set(c.country, []); byCc.get(c.country).push(c); }
const cityIds = new Set(require('all-the-cities').map(c => c.cityId));
const hash = s => { let h = 0x811c9dc5; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };

const rows = [], ids = new Set(), skipped = [];
for (const [key, u] of units) {
  const inside = (byCc.get(u.cc) ?? []).filter(c => u.geoms.some(({ g, box }) => inBox(box, c.loc.coordinates) && geoContains(g, c.loc.coordinates)));
  const pop = inside.reduce((s, c) => s + c.population, 0);
  if (!pop) continue; // reefs, bases, ice
  // the pin: Natural Earth's label point nearest the middle of its biggest part, so it's always on land
  const main = u.geoms.reduce((a, b) => (b.area > a.area ? b : a));
  const mid = geoCentroid(main.g);
  const at = u.labels.length === 1 && geoDistance(u.labels[0], mid) < 0.05 ? u.labels[0]
    : geoContains(main.g, mid) && u.geoms.length < 200 && u.labels.length === 1 ? mid : u.labels.reduce((a, b) => {
      const m = geoCentroid({ type: 'MultiPolygon', coordinates: u.geoms.map(x => x.g.coordinates) });
      return geoDistance(b, m) < geoDistance(a, m) ? b : a;
    });
  // a state named after a city in it ("Kyoto", "Oaxaca") is that city, to anyone answering
  const n = plain(u.name);
  const RENAMED = { 'US:New York': 'New York State', 'US:Washington': 'Washington State', 'CA:Quebec': 'Quebec Province' };
  const renamed = RENAMED[`${u.cc}:${u.name}`];
  // (or just outside its simplified outline, on a coast or a river)
  const near = (byCc.get(u.cc) ?? []).filter(c => geoDistance(c.loc.coordinates, at) < 0.03);
  const twin = !renamed && [...inside, ...near].find(c => c.population >= 15000 && [n, plain(u.alt)].includes(plain(c.name)));
  if (twin) { skipped.push(`${u.cc} ${u.name}`); continue; }
  // GeoNames' code for it: the one most people inside have, if they mostly live inside it
  const codes = new Map();
  for (const c of inside) codes.set(c.adminCode, (codes.get(c.adminCode) ?? 0) + 1);
  const [code, count] = [...codes].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const all = (byCc.get(u.cc) ?? []).filter(c => c.adminCode === code).length;
  const adminCode = code && count >= 0.6 * inside.length && count >= 0.6 * all ? code : '';
  // GeoNames ids where there is a good one; otherwise 4,100,000,000 up, from the name. Never changed once shipped.
  let id = u.gn > 0 && !cityIds.has(u.gn) && !ids.has(u.gn) ? u.gn : 4100000000 + (hash(key) % 100000000);
  if (ids.has(id)) throw new Error(`two regions with id ${id}`);
  ids.add(id);
  const name = renamed ?? u.name;
  rows.push({ pop, row: [id, name, renamed || plain(u.alt) === plain(name) ? '' : u.alt, u.cc, adminCode, +at[1].toFixed(2), +at[0].toFixed(2)] });
}
rows.sort((a, b) => b.pop - a.pop || a.row[0] - b.row[0]);
writeFileSync('data/regions.json', '[\n' + rows.map(r => JSON.stringify(r.row)).join(',\n') + '\n]\n');
console.log(`wrote ${rows.length} regions (${rows.filter(r => r.row[4]).length} with a GeoNames code), left out ${skipped.length} named after a city in them`);
