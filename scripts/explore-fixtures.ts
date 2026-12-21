// Fixed test worlds for speclet v18 (section C), as finished games ready to drop into localStorage:
// npx vite-node scripts/explore-fixtures.ts > e2e-out-v/fixtures.json
import { readFileSync } from 'fs';
import { setFor } from '../src/data/bank';

const rows: [number, string, string, string, string, number, number, number][] = JSON.parse(readFileSync('data/cities.json', 'utf8')).rows;
const find = (name: string, cc?: string) => {
  const r = rows.find(x => x[1] === name && (!cc || x[3] === cc));
  if (!r) throw new Error(`no city ${name}`);
  return r[0];
};
const q = setFor(2);
type Spec = { mine: string[]; theirs: string[]; together?: string[] };
const game = (name: string, s: Spec) => {
  const ids = (l: string[]) => l.map(n => { const [c, cc] = n.split('/'); return find(c, cc); });
  const a = ids(s.mine), b = ids(s.theirs);
  const ans = (l: number[]) => Object.fromEntries(q.map((id, i) => [id, l[i] !== undefined ? { status: 'answered', place: l[i] } : { status: 'skipped' }]));
  return {
    name, game: {
      v: 3, gameId: `fixture${name}`, role: 0, myName: 'Sam', partnerName: 'Ram', tier: 2, round: 1, questions: q,
      answers: ans(a), together: ids(s.together ?? []), lived: [], listsDone: { together: true, lived: true }, started: true, sealedAt: 1,
      partner: { answers: ans(b), together: [], lived: [] }, revealDone: true,
      been: { [`${q[0]}:0`]: false, [`${q[1]}:0`]: true, [`${q[0]}:1`]: false, [`${q[1]}:1`]: true }, createdAt: 1,
    },
  };
};
// Act 1 (4 past), Act 2 (4 shared), Act 3 (dream, dream, show, dream)
const out = [
  game('india', {
    mine: ['Chennai/IN', 'Jaipur/IN', 'Cochin/IN', 'Shimla/IN', 'Mumbai/IN', 'Udaipur/IN', 'Varanasi/IN', 'Hyderabad/IN', 'Leh/IN', 'Darjeeling/IN', 'Amritsar/IN', 'Puducherry/IN'],
    theirs: ['Kolkata/IN', 'Bengaluru/IN', 'Lucknow/IN', 'Dehra Dūn/IN', 'Mumbai/IN', 'Udaipur/IN', 'Agra/IN', 'Hyderabad/IN', 'Leh/IN', 'Gangtok/IN', 'Mysore/IN', 'Shillong/IN'],
  }),
  game('kerala', {
    mine: ['Cochin/IN', 'Thiruvananthapuram/IN', 'Kozhikode/IN', 'Munnar/IN', 'Alappuzha/IN', 'Kollam/IN', 'Thrissur/IN', 'Kottayam/IN', 'Varkala/IN', 'Kannur/IN', 'Kovalam/IN', 'Guruvāyūr/IN'],
    theirs: ['Thrissur/IN', 'Kollam/IN', 'Kottayam/IN', 'Kannur/IN', 'Alappuzha/IN', 'Cochin/IN', 'Kovalam/IN', 'Kottayam/IN', 'Varkala/IN', 'Munnar/IN', 'Malappuram/IN', 'Guruvāyūr/IN'],
  }),
  game('reykjavik', {
    mine: ['Chennai/IN', 'Jaipur/IN', 'Cochin/IN', 'Shimla/IN', 'Mumbai/IN', 'Udaipur/IN', 'Varanasi/IN', 'Hyderabad/IN', 'Reykjavík/IS', 'Darjeeling/IN', 'Amritsar/IN', 'Puducherry/IN'],
    theirs: ['Kolkata/IN', 'Bengaluru/IN', 'Lucknow/IN', 'Dehra Dūn/IN', 'Mumbai/IN', 'Udaipur/IN', 'Agra/IN', 'Hyderabad/IN', 'Leh/IN', 'Gangtok/IN', 'Mysore/IN', 'Shillong/IN'],
  }),
  game('continents', {
    mine: ['Chennai/IN', 'Kyoto/JP', 'Vienna/AT', 'Lisbon/PT', 'Goa/IN', 'Sevilla/ES', 'Paris/FR', 'Rome/IT', 'Istanbul/TR', 'Reykjavík/IS', 'Hanoi/VN', 'Cape Town/ZA'],
    theirs: ['Cochin/IN', 'Bali/ID', 'Hanoi/VN', 'Paris/FR', 'Rome/IT', 'Rome/IT', 'Paris/FR', 'Rome/IT', 'Kyoto/JP', 'Lima/PE', 'Hanoi/VN', 'New York City/US'],
  }),
  game('three', { mine: ['Paris/FR', 'London/GB'], theirs: ['Amsterdam/NL'] }),
  game('merged', {
    mine: ['Panaji/IN', 'Mumbai/IN', 'Pune/IN', 'Hampi/IN', 'Madgaon/IN'],
    theirs: ['Ponda/IN', 'Mumbai/IN', 'Bengaluru/IN', 'Mysore/IN', 'Cochin/IN'],
  }),
];
console.log(JSON.stringify(out));
