// Builds data/land-mask.bin (speclet v18, A2): a 0.1° land mask of the whole planet (Natural Earth 10m via
// world-atlas, public domain), for the finer land dots and the coastline of the Region and Close views.
// Rows run north to south (row 0 at 90°N), columns west to east (column 0 at 180°W); a cell is land when its middle is.
// Stored as run lengths per row, alternating sea and land and starting with sea, as little-endian uint16s, after a
// small header: "LM01", width, height (uint16s).
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
import { geoArea, geoEquirectangular, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const topo = require('world-atlas/land-10m.json');
const land = feature(topo, topo.objects.land);

const W = 3600, H = 1800;
const projection = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.05);
// a few tiny islands are wound the wrong way round, which on a sphere means "everything but this island": left out
const polys = land.features.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
  .map(coordinates => ({ type: 'Polygon', coordinates })).filter(g => geoArea(g) < 2 * Math.PI);
const d = geoPath(projection)({ type: 'MultiPolygon', coordinates: polys.map(g => g.coordinates) });

const browser = await chromium.launch();
const page = await browser.newPage();
const rows = await page.evaluate(({ d, W, H }) => {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(d));
  const px = ctx.getImageData(0, 0, W, H).data, out = [];
  for (let y = 0; y < H; y++) {
    const runs = [];
    let cur = 0, n = 0;
    for (let x = 0; x < W; x++) {
      const v = px[(y * W + x) * 4] >= 128 ? 1 : 0;
      if (v === cur) n++; else { runs.push(n); cur = v; n = 1; }
    }
    runs.push(n);
    out.push(runs);
  }
  return out;
}, { d, W, H });
await browser.close();

const all = rows.flatMap(r => [r.length, ...r]);
const buf = Buffer.alloc(8 + all.length * 2);
buf.write('LM01', 0, 'ascii'); buf.writeUInt16LE(W, 4); buf.writeUInt16LE(H, 6);
all.forEach((v, i) => buf.writeUInt16LE(v, 8 + i * 2));
writeFileSync('data/land-mask.bin', buf);
let landCells = 0;
for (const r of rows) for (let i = 1; i < r.length; i += 2) landCells += r[i];
console.log(`wrote ${buf.length} bytes, ${(100 * landCells / (W * H)).toFixed(1)}% land`);
