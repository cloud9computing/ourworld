// Speclet v18 A5: the shared video for a fixed test world (e2e-out-v/fixtures.json). Saves the MP4 and a few frames.
// WORLD=india node scripts/e2e-video.cjs (needs `npx vite preview --port 4173`, and ffmpeg for the frames)
const { chromium } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const OUT = 'e2e-out-v', NAME = process.env.WORLD || 'india';
const f = JSON.parse(fs.readFileSync(`${OUT}/fixtures.json`, 'utf8')).find(x => x.name === NAME);
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async data => { window.__files = data.files; };
  });
  await page.goto('http://localhost:4173/');
  await page.evaluate(g => localStorage.setItem('ourworld.game.v3', JSON.stringify(g)), f.game);
  await page.goto('http://localhost:4173/');
  await page.waitForSelector('.ending.done', { timeout: 20000 });
  const btn = page.locator('.share-btn');
  await page.waitForFunction(() => document.querySelector('.share-btn')?.getAttribute('data-kind') === 'video', null, { timeout: 120000 }).catch(() => {});
  await btn.click();
  await page.waitForFunction(() => window.__files, null, { timeout: 60000 });
  const saved = await page.evaluate(async () => { const f = window.__files[0]; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return { name: f.name, data: btoa(s) }; });
  const file = `${OUT}/${NAME}-${saved.name}`;
  fs.writeFileSync(file, Buffer.from(saved.data, 'base64'));
  console.log('saved', file);
  if (file.endsWith('.mp4')) for (const t of [0, 2, 4, 6]) execSync(`ffmpeg -loglevel error -y -ss ${t} -i ${file} -frames:v 1 -vf scale=540:-1 ${OUT}/${NAME}-video-${t}s.png`);
  await browser.close();
})();
