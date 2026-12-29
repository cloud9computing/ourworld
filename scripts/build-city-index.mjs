// Builds data/cities.json from GeoNames data (via the all-the-cities package, CC BY 4.0 GeoNames).
// and data/regions.json (Natural Earth states and provinces, public domain: scripts/build-regions.mjs).
// Row: [geonameId, name, altName, countryCode, adminCode, lat, lon, population, kind, timeZoneIndex]
// kind: 0 city, 1 capital, 2 state or region (its adminCode is that of the cities in it, or '')
// Also: tz (IANA time zone names), cont (country -> continent code), small (countries small enough
// that two cities in them count as "the same corner").
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
import { createHash } from 'crypto';
import { NAMES } from './place-names.mjs';
const require = createRequire(import.meta.url);
const cities = require('all-the-cities');
const tzLookup = require('@photostructure/tz-lookup');
const { countries } = require('countries-list');

// Small places people often name (islands, mountain towns), kept even under 15,000 people.
const EXTRA_IDS = new Set([252920, 256344, 6204696, 2657928, 3170051, 5892532, 2660253, 3183130, 257056, 3027301, 5849996,
  1270448, 1253392, 1265896, 1259148, 1228051, 1580541, 1713917, 1716834,
  // v20: Cherrapunji, Manali, Tawang, Ziro, Dharamsala, Mahabaleshwar, Matheran; Portofino, Goreme, Lauterbrunnen,
  // Pai, Sa Pa, Paro, Uyuni, San Pedro de Atacama, Giethoorn, Moab, Aspen, Whistler
  1274406, 1263967, 1254832, 1252668, 1272832, 1264491, 1263370, 3170092, 313947, 2659992,
  1151601, 1568043, 1252490, 3901903, 3871781, 2755517, 5543307, 5412230, 6180144]);
// Well-known places that GeoNames' city list doesn't have. Ids from 4,000,000,000 up are reserved for these:
// never reuse or renumber one (they travel in the answer codes).
const CURATED = [
  [4000000001, 'Wayanad', 'IN', 11.69, 76.08],
  [4000000002, 'Darjeeling', 'IN', 27.04, 88.26],
  [4000000003, 'Hallstatt', 'AT', 47.56, 13.65],
  [4000000004, 'Ella', 'LK', 6.87, 81.05],
  [4000000005, 'Uluwatu', 'ID', -8.83, 115.09],
  // regions and islands people name as one place
  [4000000006, 'Goa', 'IN', 15.45, 73.80],
  [4000000007, 'Bali', 'ID', -8.41, 115.19],
  [4000000008, 'Langkawi', 'MY', 6.35, 99.80],
  [4000000009, 'Santorini', 'GR', 36.39, 25.46],
  // v20: small places people dream of
  [4000000010, 'Mawlynnong', 'IN', 25.20, 91.92],
  [4000000011, 'Dawki', 'IN', 25.19, 92.02],
  [4000000012, 'Pelling', 'IN', 27.30, 88.24],
  [4000000013, 'Kaziranga', 'IN', 26.58, 93.17],
  [4000000014, 'Gulmarg', 'IN', 34.05, 74.38],
  [4000000015, 'Pahalgam', 'IN', 34.02, 75.32],
  [4000000016, 'Nainital', 'IN', 29.38, 79.46],
  [4000000017, 'Auli', 'IN', 30.53, 79.57],
  [4000000018, 'Kasol', 'IN', 32.01, 77.31],
  [4000000019, 'Kaza', 'IN', 32.23, 78.07],
  [4000000020, 'Coonoor', 'IN', 11.35, 76.80],
  [4000000021, 'Yercaud', 'IN', 11.78, 78.21],
  [4000000022, 'Araku Valley', 'IN', 18.33, 82.87],
  [4000000023, 'Khajuraho', 'IN', 24.85, 79.93],
  [4000000024, 'Cinque Terre', 'IT', 44.13, 9.72],
  [4000000025, 'Machu Picchu', 'PE', -13.16, -72.54],
  [4000000026, 'Mont-Saint-Michel', 'FR', 48.62, -1.50],
  [4000000027, 'Big Sur', 'US', 36.27, -121.81],
  [4000000028, 'El Chalten', 'AR', -49.33, -72.89],
  // v22: getaways and pilgrimages, from trying what a couple would type
  [4000000029, 'Thekkady', 'IN', 9.60, 77.17, '13'],
  [4000000030, 'Kumarakom', 'IN', 9.62, 76.43],
  [4000000031, 'Vagamon', 'IN', 9.69, 76.91],
  [4000000032, 'Sabarimala', 'IN', 9.43, 77.08, '13'],
  [4000000033, 'Athirappilly', 'IN', 10.29, 76.57],
  [4000000034, 'Bekal', 'IN', 12.39, 75.03],
  [4000000035, 'Mahabalipuram', 'IN', 12.62, 80.19],
  [4000000036, 'Velankanni', 'IN', 10.68, 79.84],
  [4000000037, 'Hogenakkal', 'IN', 12.12, 77.78],
  [4000000038, 'Yelagiri', 'IN', 12.58, 78.64],
  [4000000039, 'Chettinad', 'IN', 10.16, 78.78],
  [4000000040, 'Auroville', 'IN', 12.01, 79.81],
  [4000000041, 'Kabini', 'IN', 11.94, 76.35],
  [4000000042, 'Bandipur', 'IN', 11.67, 76.63, '19'],
  [4000000043, 'Jog Falls', 'IN', 14.23, 74.81],
  [4000000044, 'Shravanabelagola', 'IN', 12.86, 76.49],
  [4000000045, 'Gandikota', 'IN', 14.81, 78.29],
  [4000000046, 'Nagarjuna Sagar', 'IN', 16.57, 79.31],
  [4000000047, 'Anjuna', 'IN', 15.58, 73.74],
  [4000000048, 'Palolem', 'IN', 15.01, 74.02],
  [4000000049, 'Baga', 'IN', 15.56, 73.75],
  [4000000050, 'Khandala', 'IN', 18.76, 73.38],
  [4000000051, 'Panchgani', 'IN', 17.92, 73.80],
  [4000000052, 'Ganpatipule', 'IN', 17.15, 73.27],
  [4000000053, 'Tarkarli', 'IN', 16.03, 73.48],
  [4000000054, 'Ajanta Caves', 'IN', 20.55, 75.70],
  [4000000055, 'Ellora', 'IN', 20.03, 75.18],
  [4000000056, 'Kutch', 'IN', 23.60, 69.80],
  [4000000057, 'Rann of Kutch', 'IN', 23.95, 69.85],
  [4000000058, 'Saputara', 'IN', 20.58, 73.75, '09'],
  [4000000059, 'Gir', 'IN', 21.13, 70.80],
  [4000000060, 'Mount Abu', 'IN', 24.59, 72.71],
  [4000000061, 'Ranthambore', 'IN', 26.02, 76.50],
  [4000000062, 'Orchha', 'IN', 25.35, 78.64],
  [4000000063, 'Pachmarhi', 'IN', 22.47, 78.43],
  [4000000064, 'Kanha', 'IN', 22.33, 80.63],
  [4000000065, 'Mandu', 'IN', 22.34, 75.40],
  [4000000066, 'Omkareshwar', 'IN', 22.24, 76.15],
  [4000000067, 'Mukteshwar', 'IN', 29.47, 79.65],
  [4000000068, 'Lansdowne', 'IN', 29.84, 78.68],
  [4000000069, 'Kedarnath', 'IN', 30.73, 79.07],
  [4000000070, 'Badrinath', 'IN', 30.74, 79.49],
  [4000000071, 'Chopta', 'IN', 30.49, 79.17],
  [4000000072, 'Jim Corbett', 'IN', 29.53, 78.77],
  [4000000073, 'Kufri', 'IN', 31.10, 77.27],
  [4000000074, 'Dalhousie', 'IN', 32.54, 75.98],
  [4000000075, 'Khajjiar', 'IN', 32.55, 76.06],
  [4000000076, 'Bir', 'IN', 32.04, 76.72],
  [4000000077, 'Kasauli', 'IN', 30.90, 76.96],
  [4000000078, 'Sonamarg', 'IN', 34.30, 75.29],
  [4000000079, 'Nubra Valley', 'IN', 34.60, 77.60],
  [4000000080, 'Pangong Lake', 'IN', 33.75, 78.65],
  [4000000081, 'Kargil', 'IN', 34.56, 76.13],
  [4000000082, 'Kurseong', 'IN', 26.88, 88.28],
  [4000000083, 'Digha', 'IN', 21.63, 87.51],
  [4000000084, 'Mandarmani', 'IN', 21.66, 87.70],
  [4000000085, 'Sundarbans', 'IN', 21.95, 88.80],
  [4000000086, 'Shantiniketan', 'IN', 23.68, 87.68],
  [4000000087, 'Lachung', 'IN', 27.69, 88.74],
  [4000000088, 'Konark', 'IN', 19.89, 86.09],
  [4000000089, 'Chilika Lake', 'IN', 19.70, 85.32],
  [4000000090, 'Gopalpur', 'IN', 19.26, 84.90],
  [4000000091, 'Bodh Gaya', 'IN', 24.70, 84.99],
  [4000000092, 'Nalanda', 'IN', 25.14, 85.44],
  [4000000093, 'Majuli', 'IN', 26.95, 94.17],
  [4000000094, 'Loktak Lake', 'IN', 24.55, 93.80],
  [4000000095, 'Havelock Island', 'IN', 12.02, 92.99],
  [4000000096, 'Neil Island', 'IN', 11.83, 93.04],
  [4000000097, 'Agatti', 'IN', 10.85, 72.19],
  [4000000098, 'Phi Phi Islands', 'TH', 7.74, 98.77],
  [4000000099, 'Halong Bay', 'VN', 20.90, 107.15],
  [4000000100, 'Angkor Wat', 'KH', 13.41, 103.87],
  [4000000101, 'Grindelwald', 'CH', 46.62, 8.04],
  [4000000102, 'Grand Canyon', 'US', 36.06, -112.14],
  [4000000103, 'Bora Bora', 'PF', -16.50, -151.74],
  [4000000104, 'Petra', 'JO', 30.33, 35.44],
  [4000000105, 'Nusa Penida', 'ID', -8.73, 115.54],
  [4000000106, 'Lombok', 'ID', -8.57, 116.35],
  [4000000107, 'Boracay', 'PH', 11.97, 121.92],
  [4000000108, 'Hakone', 'JP', 35.23, 139.10],
  [4000000109, 'Mount Fuji', 'JP', 35.36, 138.73],
  [4000000110, 'McLeod Ganj', 'IN', 32.24, 76.32],
];
// v20: regions people name that aren't a state in data/regions.json. They have no GeoNames code, so nothing is
// "in" them. Same id range as above, from 4,000,001,000.
const REGIONS = [
  [4000001000, 'Patagonia', 'AR', -47.00, -71.00],
  [4000001001, 'Spiti Valley', 'IN', 32.20, 78.10],
  [4000001002, 'Swiss Alps', 'CH', 46.50, 8.00],
  [4000001003, 'Scottish Highlands', 'GB', 57.30, -4.80],
  [4000001004, 'French Riviera', 'FR', 43.60, 7.10],
  [4000001005, 'Provence', 'FR', 43.80, 5.40],
  [4000001006, 'Cappadocia', 'TR', 38.65, 34.80],
  [4000001007, 'Amalfi Coast', 'IT', 40.65, 14.55],
  [4000001008, 'Dolomites', 'IT', 46.45, 11.85],
  [4000001010, 'Lake District', 'GB', 54.50, -3.10],
  [4000001011, 'Cornwall', 'GB', 50.40, -4.90],
  [4000001012, 'Cotswolds', 'GB', 51.80, -1.90],
  [4000001013, 'Bavarian Alps', 'DE', 47.55, 11.20],
  [4000001014, 'Black Forest', 'DE', 48.20, 8.20],
  [4000001015, 'Lake Como', 'IT', 46.02, 9.26],
  [4000001016, 'Okinawa Islands', 'JP', 26.50, 127.95],
  [4000001017, 'Madeira', 'PT', 32.75, -17.00],
  [4000001018, 'Azores', 'PT', 37.78, -25.50],
  [4000001020, 'Burgundy', 'FR', 47.05, 4.60],
  [4000001021, 'Yosemite', 'US', 37.75, -119.59],
  [4000001022, 'Yellowstone', 'US', 44.60, -110.50],
  [4000001023, 'Serengeti', 'TZ', -2.33, 34.83],
  [4000001024, 'Masai Mara', 'KE', -1.50, 35.15],
];
const picked = cities
  .filter(c => c.population >= 15000 || c.featureCode === 'PPLC' || EXTRA_IDS.has(c.cityId))
  .sort((a, b) => b.population - a.population);

const tzNames = [], tzIndex = new Map();
const tzOf = (lat, lon) => {
  let name;
  try { name = tzLookup(lat, lon); } catch { name = 'UTC'; }
  if (!tzIndex.has(name)) { tzIndex.set(name, tzNames.length); tzNames.push(name); }
  return tzIndex.get(name);
};

// a curated place's state: the code given (near a border), or that of the nearest city, so "Mawlynnong is in Meghalaya" works
const stateNear = (cc, lat, lon) => cities.filter(c => c.country === cc && c.adminCode)
  .map(c => [(c.loc.coordinates[1] - lat) ** 2 + ((c.loc.coordinates[0] - lon) * Math.cos(lat * Math.PI / 180)) ** 2, c.adminCode]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? '';
const curated = CURATED.map(([id, name, cc, lat, lon, code]) => ({ cityId: id, name, altName: '', country: cc, adminCode: code ?? stateNear(cc, lat, lon), population: 1, featureCode: 'PPL', loc: { coordinates: [lon, lat] } }));
const rows = [...picked, ...curated].map(c => {
  const lat = +c.loc.coordinates[1].toFixed(3), lon = +c.loc.coordinates[0].toFixed(3);
  return [c.cityId, c.name, c.altName || '', c.country, c.adminCode || '', lat, lon, c.population, c.featureCode === 'PPLC' ? 1 : 0, tzOf(lat, lon)];
});

// Regions come after every city (so "the first city that matches" is still a city), with 2 where a capital has 1.
// Goa, Bali and Langkawi were answers before there were regions: they keep their ids and become the region.
const states = JSON.parse(readFileSync(new URL('../data/regions.json', import.meta.url), 'utf8'));
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const taken = new Set(rows.map(r => r[0]));
const named = new Map(rows.slice(-curated.length).map(r => [`${r[3]}:${plain(r[1])}`, r]));
const cityCount = rows.length;
const seen = new Set();
for (const [id, name, alt, cc, code, lat, lon] of states) {
  const same = named.get(`${cc}:${plain(name)}`);
  if (same) { same[4] = code; same[8] = 2; continue; }
  // not the state of Mexico (people mean the country), a second state of one name, or one named after a small city in it
  if (plain(name) === plain(countries[cc]?.name ?? '') || seen.has(`${cc}:${plain(name)}`)) continue;
  if (rows.some(r => r[8] !== 2 && r[3] === cc && plain(r[1]) === plain(name) && Math.hypot(r[5] - lat, r[6] - lon) < 1.5)) continue;
  seen.add(`${cc}:${plain(name)}`);
  if (taken.has(id)) throw new Error(`id ${id} (${name}) is taken`);
  rows.push([id, name, alt, cc, code, lat, lon, 0, 2, tzOf(lat, lon)]);
}
for (const [id, name, cc, lat, lon] of REGIONS) rows.push([id, name, '', cc, '', lat, lon, 0, 2, tzOf(lat, lon)]);
if (new Set(rows.map(r => r[0])).size !== rows.length) throw new Error('two places share an id');

// Today's names (scripts/place-names.mjs); the biggest place of that name, and the name it had still finds it.
const ascii = s => s.replace(/[øØ]/g, 'o').replace(/[łŁ]/g, 'l').replace(/[đĐðÐ]/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const keyOf = (cc, name) => `${cc}:${ascii(name)}`.toLowerCase();
const cityAt = new Map();
for (const r of rows.slice(0, cityCount)) if (!cityAt.has(keyOf(r[3], r[1]))) cityAt.set(keyOf(r[3], r[1]), r);
const unknown = [];
for (const [key, [show, ...others]] of Object.entries(NAMES)) {
  const r = cityAt.get(key.toLowerCase());
  if (!r) { unknown.push(key); continue; }
  const old = r[1];
  r[1] = show;
  r[2] = [...new Set([ascii(old), ...others, ...(r[2] ? [r[2]] : [])])].filter(n => n.toLowerCase() !== show.toLowerCase()).join('|');
}
if (unknown.length) throw new Error(`place-names.mjs names places that aren't in the index: ${unknown.join(', ')}`);

const cont = {};
for (const cc of new Set(rows.map(r => r[3]))) cont[cc] = countries[cc]?.continent ?? '';

// A country is "small" when all its listed cities sit within 250 km of their middle.
const R = 6371, D = Math.PI / 180;
const dist = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * D / 2) ** 2 + Math.cos(a[0] * D) * Math.cos(b[0] * D) * Math.sin((b[1] - a[1]) * D / 2) ** 2));
const byCc = new Map();
for (const r of rows.slice(0, cityCount)) { if (!byCc.has(r[3])) byCc.set(r[3], []); byCc.get(r[3]).push([r[5], r[6]]); }
const small = [];
for (const [cc, pts] of byCc) {
  const mid = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  if (Math.max(...pts.map(p => dist(p, mid))) <= 250) small.push(cc);
}

const body = JSON.stringify({ tz: tzNames, cont, small: small.sort(), rows });
const v = createHash('sha256').update(body).digest('hex').slice(0, 8);
writeFileSync('data/cities.json', `{"v":"${v}",${body.slice(1)}`);
console.log(`wrote ${cityCount} cities, ${rows.length - cityCount} regions, ${tzNames.length} time zones, ${small.length} small countries, version ${v}`);
