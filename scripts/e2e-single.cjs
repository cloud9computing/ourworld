// End-to-end check of single-player mode (#single): one phone plays, a bot answers as the partner.
// Usage: npm run build && npx vite preview --port 4173 &  node scripts/e2e-single.cjs [outDir]
// TIER='Just met' to try the guesses.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://localhost:4173';
const TIER = process.env.TIER || '3–7 years';
const OUT = process.argv[2] || 'e2e-out';
fs.mkdirSync(OUT, { recursive: true });
const MINE = ['Chennai', 'Kyoto', 'Vienna', 'Lisbon', 'Goa', 'Seville', 'Paris', 'Rome', 'Istanbul', 'Reykjavik', 'Hanoi', 'Cape Town'];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR || 1),
    reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.error('page error:', e); process.exitCode = 1; });
  page.on('dialog', d => d.accept());

  await page.goto(`${BASE}/#single`);
  await page.getByText('Single player:').waitFor();
  if (await page.getByLabel('Your partner').inputValue() !== 'Sam') throw new Error('partner name not filled in');
  await page.getByLabel('Your name').fill('Ravi');
  await page.getByRole('button', { name: TIER, exact: true }).click();
  await page.getByLabel('We’re both 18 or over').check();
  await page.screenshot({ path: path.join(OUT, 'single-01-setup.png') });
  await page.getByRole('button', { name: 'Next' }).click();

  // straight to the questions: no invite
  for (const city of MINE) {
    await page.locator('h2.question, .chapter').first().waitFor();
    const chapter = page.getByText('Tap to continue');
    if (await chapter.isVisible().catch(() => false)) await chapter.click();
    await page.getByLabel('Search for a city').fill(city);
    await page.locator('.results button').first().waitFor();
    await page.locator('.results button').first().click();
    await page.waitForTimeout(800);
  }
  while (!(await page.getByRole('button', { name: 'Seal my answers' }).isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.waitForTimeout(300);
  }
  await page.getByRole('button', { name: 'Seal my answers' }).click();
  // the bot answers at once
  await page.getByRole('button', { name: 'Start the reveal' }).waitFor({ timeout: 5000 });
  console.log('sealed:', await page.locator('.sealed .hint').textContent());
  await page.screenshot({ path: path.join(OUT, 'single-02-sealed.png') });

  await page.getByRole('button', { name: 'Start the reveal' }).click();
  await page.getByRole('button', { name: 'Begin →' }).click();
  for (let q = 1; q < 40; q++) {
    await page.waitForTimeout(300);
    const flips = page.locator('button.flip:not(:disabled):not(.shown)');
    while (await flips.count()) { await flips.first().click(); await page.waitForTimeout(700); }
    const notYet = page.getByRole('button', { name: 'Not yet' });
    if (await notYet.isVisible().catch(() => false)) await (q % 3 ? notYet : page.getByRole('button', { name: 'Yes, together' })).click();
    await page.waitForTimeout(900);
    const lines = (await page.locator('.reveal-q, .card .who, .card .city, .outcome p, .prompt-card').allTextContents()).filter(Boolean);
    console.log(`reveal ${q}:`, [...new Set(lines)].join(' | '));
    const next = page.getByRole('button', { name: 'Next →' });
    if (await next.isVisible()) { await next.click(); continue; }
    await page.getByRole('button', { name: 'See your world →' }).click();
    break;
  }
  if (process.env.REDUCED) {
    // v9 reduced motion: "This is our world" for about a second, then the finished poster
    await page.locator('main.poster.building.short').waitFor({ timeout: 5000 });
    const t0 = Date.now();
    await page.locator('main.poster:not(.building)').waitFor({ timeout: 3000 });
    console.log(`reduced motion: short version, finished after ${Date.now() - t0} ms`);
  } else {
    // v9: a tap during the build skips straight to the finished poster
    await page.locator('main.poster.building').waitFor({ timeout: 5000 });
    await page.waitForTimeout(1200);
    await page.mouse.click(195, 400);
    await page.locator('main.poster:not(.building)').waitFor({ timeout: 1500 });
    console.log('tap skipped the build');
  }
  await page.locator('.poster-preview svg').waitFor();
  await page.screenshot({ path: path.join(OUT, 'single-03-poster.png'), fullPage: true });
  const played = await page.evaluate(() => localStorage.getItem('ourworld.played'));
  if (played) throw new Error('a single-player game counted as a played game');
  if (await page.getByRole('button', { name: 'Where to first? →' }).count()) {
    await page.getByRole('button', { name: 'Where to first? →' }).click();
    await page.locator('canvas.globe').waitFor();
    console.log('globe rings:', await page.locator('.globe-pin').count());
  }
  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
