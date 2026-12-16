// Renders public/og-image.jpg, the 1200 x 630 link preview image, with the app's own chart code
// and the sample couple. Run: npm run build:og (needs Playwright with Chromium installed).
// The image is committed, so the Cloudflare build doesn't need to run this.
import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { LOOK, markerSvg } from '../src/lib/shape/chart';
import { heartSvg } from '../src/lib/shape/heart';
import { landingView } from '../src/lib/shape/landing';
import { postScene, projector } from '../src/lib/post/scene';
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
import { copy } from '../src/data/copy';
import { SAMPLE_NEXT, SAMPLE_WORLD } from '../src/data/sample';

const W = 1200, H = 630;
const HOST = process.env.SITE_HOST || 'ourworld.cloud9trt.workers.dev';
const land: number[] = JSON.parse(readFileSync('data/land.json', 'utf8'));
const font = (p: string) => `data:font/woff2;base64,${readFileSync(p).toString('base64')}`;
const fontCss =
  `@font-face{font-family:'Instrument Serif';font-style:italic;src:url(${font('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')}) format('woff2')}` +
  `@font-face{font-family:'Space Mono';src:url(${font('node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2')}) format('woff2')}` +
  `@font-face{font-family:'Inter';src:url(${font('node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2')}) format('woff2')}` +
  `@font-face{font-family:'Inter';font-weight:600;src:url(${font('node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2')}) format('woff2')}`;

let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${fontCss}</style>`;
s += `<defs><radialGradient id="neb" cx="880" cy="315" r="620" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a0a2a" stop-opacity=".85"/><stop offset=".6" stop-color="#150818" stop-opacity=".5"/><stop offset="1" stop-color="${LOOK.bg}" stop-opacity="0"/></radialGradient></defs>`;
s += `<rect width="${W}" height="${H}" fill="${LOOK.bg}"/><rect width="${W}" height="${H}" fill="url(#neb)"/>`;
let seed = 3;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 90; i++) s += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(rnd() * 0.8 + 0.5).toFixed(1)}" fill="#fff" fill-opacity="${(rnd() * 0.35 + 0.1).toFixed(2)}"/>`;

// right: Our World as the app ends on it (and as the landing page's loop shows it): the sample couple's globe with
// ✦ ◉ ○ and the heart on our next stop, labelled "Our next stop". The same globe code as the shared video.
const g = { cx: 900, cy: 315, r: 250 };
const next = SAMPLE_WORLD.find(p => p.id === SAMPLE_NEXT)!;
const view = landingView(next, SAMPLE_WORLD.filter(p => p.id !== SAMPLE_NEXT));
const sc = postScene({ markers: SAMPLE_WORLD, view, globe: g, focusId: SAMPLE_NEXT }, 0);
s += `<defs><radialGradient id="disc" cx="${g.cx - g.r * 0.3}" cy="${g.cy - g.r * 0.3}" r="${g.r * 1.3}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#15111f"/><stop offset="1" stop-color="#09080f"/></radialGradient>`
  + `<radialGradient id="glow"><stop offset="0" stop-color="${LOOK.pink}" stop-opacity=".55"/><stop offset="1" stop-color="${LOOK.pink}" stop-opacity="0"/></radialGradient>`
  + `<radialGradient id="sglow"><stop offset="0" stop-color="${LOOK.pink}" stop-opacity=".45"/><stop offset="1" stop-color="${LOOK.pink}" stop-opacity="0"/></radialGradient>`
  + `<clipPath id="gc"><circle cx="${g.cx}" cy="${g.cy}" r="${g.r - 1}"/></clipPath></defs>`;
s += `<circle cx="${g.cx}" cy="${g.cy}" r="${g.r}" fill="url(#disc)" stroke="rgba(244,240,232,.22)" stroke-width="1.5"/>`;
// land: faded dots, brighter towards the middle
const D = Math.PI / 180, proj = projector(view, sc.spin, g), dot = Math.max(2, (g.r * view.zoom) / 165);
const bands = ['', '', '', ''];
for (let i = 0; i < land.length; i += 2) {
  const lon = land[i] * D, lat = land[i + 1] * D;
  const [x, y, d] = proj(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));
  if (d <= 0.02) continue;
  bands[d >= 0.75 ? 3 : (d * 4) | 0] += `M${(x - dot / 2).toFixed(1)} ${(y - dot / 2).toFixed(1)}h${dot.toFixed(1)}v${dot.toFixed(1)}h-${dot.toFixed(1)}z`;
}
s += `<g clip-path="url(#gc)">` + bands.map((d, b) => `<path d="${d}" fill="${LOOK.cream}" fill-opacity="${[0.16, 0.24, 0.32, 0.4][b]}"/>`).join('');
// markers, the heart last, on top
for (const m of sc.items) if (!m.focus) {
  // ✦ about 24 px across, rings about 18 px: as in the app, a little larger for a small preview
  if (m.state === 'together') s += `<circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="20" fill="url(#sglow)"/>`;
  s += markerSvg(m.state, { x: m.x, y: m.y }, m.state === 'together' ? 2.9 : 2.5);
}
const h = sc.items.find(m => m.focus);
if (h) {
  s += `<circle cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="44" fill="url(#glow)"/>`;
  for (const rr of [24, 34]) s += `<circle cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}" r="${rr}" fill="none" stroke="${LOOK.pink}" stroke-opacity=".45" stroke-width="1.5"/>`;
  s += heartSvg(h.x, h.y, 15);
}
s += `</g>`;
if (h) {
  // the label: a pill beside the heart, on the first side clear of every other marker (right, left, below, above)
  const text = copy.ourNextStop, size = 20, w = text.length * size * 0.56 + 36, lh = 40;
  const spots = [[h.x + 40, h.y - lh / 2], [h.x - 40 - w, h.y - lh / 2], [h.x - w / 2, h.y + 40], [h.x - w / 2, h.y - 40 - lh]];
  const clear = ([x0, y0]: number[]) => sc.items.every(m => m.focus || m.x < x0 - 14 || m.x > x0 + w + 14 || m.y < y0 - 14 || m.y > y0 + lh + 14)
    && Math.hypot(Math.max(Math.abs(x0 - g.cx), Math.abs(x0 + w - g.cx)), Math.max(Math.abs(y0 - g.cy), Math.abs(y0 + lh - g.cy))) < g.r - 6;
  const [x0, y0] = spots.find(clear) ?? spots[0];
  s += `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${lh}" rx="${lh / 2}" fill="rgba(11,10,18,.92)" stroke="${LOOK.pink}" stroke-opacity=".75" stroke-width="1.5"/>`;
  s += `<text x="${(x0 + w / 2).toFixed(1)}" y="${(y0 + lh / 2 + 7).toFixed(1)}" text-anchor="middle" font-family="Inter, sans-serif" font-weight="600" font-size="${size}" fill="${LOOK.cream}">${esc(text)}</text>`;
}

// left: the brand, its tagline, what it is, the link
const mono = (x: number, y: number, t: string, size: number, extra = '') =>
  `<text x="${x}" y="${y}" font-family="Space Mono, monospace" font-size="${size}" letter-spacing="${(size * 0.28).toFixed(1)}" fill="${LOOK.cream}" ${extra}>${esc(t.toUpperCase())}</text>`;
const serif = (x: number, y: number, t: string, size: number, extra = '') =>
  `<text x="${x}" y="${y}" font-family="Instrument Serif, serif" font-style="italic" font-size="${size}" fill="${LOOK.cream}" ${extra}>${esc(t)}</text>`;
s += mono(72, 156, copy.landingEyebrow, 18, 'fill-opacity=".7"');
// "Our World" as the wordmark, "is bigger than we think" under it, smaller (as on the landing page)
s += serif(64, 278, copy.landingBrand, 112);
s += serif(70, 340, copy.landingTagline, 44, 'fill-opacity=".8"');
s += `<text x="72" y="418" font-family="Inter, sans-serif" font-size="24" fill="${LOOK.cream}" fill-opacity=".8">${esc(copy.shareLine)}</text>`;
const pillW = HOST.length * 11.6 + 44;
s += `<rect x="70" y="456" width="${pillW.toFixed(0)}" height="46" rx="23" fill="none" stroke="${LOOK.pink}" stroke-width="2"/>`;
s += `<text x="${(70 + pillW / 2).toFixed(0)}" y="486" text-anchor="middle" font-family="Space Mono, monospace" font-size="18" letter-spacing="1.5" fill="${LOOK.pink}">${esc(HOST)}</text>`;
s += `</svg>`;

writeFileSync('public/og-image.svg.tmp', s);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:${LOOK.bg}">${s}</body></html>`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
// JPEG keeps it well under the ~300 KB some apps (WhatsApp) accept for previews
writeFileSync('public/og-image.jpg', await page.screenshot({ type: 'jpeg', quality: 88 }));
await browser.close();
(await import('fs')).unlinkSync('public/og-image.svg.tmp');
console.log('wrote public/og-image.jpg');
