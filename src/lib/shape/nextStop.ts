// The "Next stop" share image (speclet v6, section 4): 1080 x 1350, the globe centred on the place with its ring,
// "Next stop: Kyoto", where it came from, the couple's names (unless hidden), and the link. Never the prompt.
import { LOOK } from './chart';
import { esc } from './poster';
import { copy } from '../../data/copy';

const D = Math.PI / 180;
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

export type NextStopOptions = {
  place: { name: string; lat: number; lon: number };
  origin: string;
  names: [string, string];
  showNames: boolean;
  land: ArrayLike<number>;
  link: string;
  fontCss?: string;
};

export const NEXT_STOP = { w: 1080, h: 1350 };

/** Capitalise the first letter: "you both dream of it" → "You both dream of it". */
export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function nextStopSvg(o: NextStopOptions): string {
  const { w: W, h: H } = NEXT_STOP;
  const cx = W / 2, cy = 560, R = 400;
  // an orthographic globe centred on the place (tilted a little towards the equator so the land reads well)
  const lat0 = Math.max(-60, Math.min(60, o.place.lat)) * D, lon0 = o.place.lon * D;
  const sl = Math.sin(lat0), cl = Math.cos(lat0);
  const proj = (lat: number, lon: number): [number, number, number] => {
    const p = lat * D, dl = lon * D - lon0;
    const depth = sl * Math.sin(p) + cl * Math.cos(p) * Math.cos(dl);
    return [cx + R * Math.cos(p) * Math.sin(dl), cy - R * (cl * Math.sin(p) - sl * Math.cos(p) * Math.cos(dl)), depth];
  };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  if (o.fontCss) s += `<style>${o.fontCss}</style>`;
  s += `<defs><radialGradient id="neb" cx="${cx}" cy="${cy}" r="${H * 0.6}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".8"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="disc" cx="${cx - R * 0.3}" cy="${cy - R * 0.3}" r="${R * 1.3}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#15111f"/><stop offset="1" stop-color="#09080f"/></radialGradient>`;
  s += `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 110; i++) s += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(rnd() * 0.8 + 0.5).toFixed(1)}" fill="#fff" fill-opacity="${(rnd() * 0.35 + 0.1).toFixed(2)}"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#disc)" stroke="${LOOK.cream}" stroke-opacity=".2" stroke-width="1.5"/>`;
  // land on the near side, in four brightness bands
  const bands = ['', '', '', ''];
  for (let i = 0; i < o.land.length; i += 2) {
    const [x, y, d] = proj(o.land[i + 1], o.land[i]);
    if (d <= 0.02) continue;
    bands[Math.min(3, Math.floor(d * 4))] += `M${f1(x)} ${f1(y)}h0`;
  }
  bands.forEach((path, i) => { if (path) s += `<path d="${path}" stroke="${LOOK.cream}" stroke-opacity="${(0.07 + i * 0.07).toFixed(2)}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`; });
  // the place: a glowing pink ring at the centre
  const [px, py] = proj(o.place.lat, o.place.lon);
  s += `<circle cx="${f1(px)}" cy="${f1(py)}" r="34" fill="${LOOK.pink}" fill-opacity=".35" filter="url(#glow)"/>`;
  s += `<circle class="next-ring" cx="${f1(px)}" cy="${f1(py)}" r="20" fill="none" stroke="${LOOK.pink}" stroke-width="4"/>`;
  // text
  const serif = (y: number, t: string, size: number, fill: string = LOOK.cream) =>
    `<text x="${cx}" y="${y}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${fill}">${t}</text>`;
  const fit = (t: string, size: number) => { while (size > 40 && t.length * size * 0.42 > W - 140) size -= 4; return size; };
  if (o.showNames) {
    const [a, b] = o.names;
    s += serif(118, `${esc(a)} <tspan fill="${LOOK.pink}">&amp;</tspan> ${esc(b)}`, fit(`${a} & ${b}`, 64));
  }
  const title = `${copy.nextStop} ${o.place.name}`;
  s += serif(1066, `${esc(copy.nextStop)} <tspan fill="${LOOK.pink}">${esc(o.place.name)}</tspan>`, fit(title, 92));
  s += `<text x="${cx}" y="1124" text-anchor="middle" font-family="Inter, sans-serif" font-size="30" fill="${LOOK.cream}" fill-opacity=".85">${esc(sentence(o.origin))}</text>`;
  // footer, as on the poster
  const host = o.link.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const ctaSize = 40, ctaW = copy.posterCta.length * ctaSize * 0.42, pillW = Math.max(200, host.length * 13 + 48);
  const x0 = (W - (ctaW + 28 + pillW)) / 2, y = 1262;
  s += `<text x="${(x0 + ctaW / 2).toFixed(0)}" y="${y}" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="${ctaSize}" fill="${LOOK.cream}">${esc(copy.posterCta)}</text>`;
  const pxl = x0 + ctaW + 28;
  s += `<rect x="${pxl.toFixed(0)}" y="${y - 34}" width="${pillW.toFixed(0)}" height="48" rx="24" fill="none" stroke="${LOOK.pink}" stroke-width="2"/>`;
  s += `<text x="${(pxl + pillW / 2).toFixed(0)}" y="${y - 3}" text-anchor="middle" font-family="Space Mono, monospace" font-size="20" letter-spacing="2" fill="${LOOK.pink}">${esc(host)}</text>`;
  return s + `</svg>`;
}
