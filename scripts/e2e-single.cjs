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
  if (process.env.DEBUG) page.on('console', m => console.log('page:', m.text()));
  // NOVIDEO=1: a phone that can't make video (no encoder): the sheet should offer only Image, with no error
  if (process.env.NOVIDEO) await page.addInitScript(() => { delete window.VideoEncoder; });
  // SHARE=1: a share sheet that, like a phone's, only opens straight after a tap (the "user gesture" rule)
  if (process.env.SHARE) await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async data => {
      if (!navigator.userActivation.isActive) throw new DOMException('Must be handling a user gesture to perform a share request.', 'NotAllowedError');
      window.__shared = [...(window.__shared || []), data.files[0].name];
    };
  });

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
    // v12 reduced motion: a one-second fade straight to the settled "This is our world"
    await page.locator('main.world.ph-short').waitFor({ timeout: 5000 });
    const t0 = Date.now();
    await page.locator('main.world.ph-done').waitFor({ timeout: 3000 });
    console.log(`reduced motion: short version, settled after ${Date.now() - t0} ms`);
  } else {
    // v12: a tap during the opening skips straight to the settled screen
    await page.locator('main.world.ph-dim, main.world.ph-title').first().waitFor({ timeout: 5000 });
    await page.waitForTimeout(1200);
    await page.mouse.click(195, 400);
    await page.locator('main.world.ph-done').waitFor({ timeout: 1500 });
    console.log('tap skipped the opening');
  }
  await page.waitForTimeout(900); // the globe fades in
  await page.screenshot({ path: path.join(OUT, 'single-03-world.png') });
  const played = await page.evaluate(() => localStorage.getItem('ourworld.played'));
  if (played) throw new Error('a single-player game counted as a played game');
  console.log('markers on the globe:', await page.locator('.globe-pin').count());
  // the bot is the invited partner, so it picks first, by itself
  const where = page.getByRole('button', { name: 'Where to first?' });
  if (await where.count()) {
    await where.click();
    await page.getByText('Sam’s pick is locked').waitFor();
    await page.getByRole('button', { name: 'I’m Ravi, my turn' }).click();
    await page.locator('.pick-row').first().click();
    await page.getByRole('button', { name: /^Lock in / }).click();
    await page.getByRole('button', { name: 'Show our picks' }).click();
    await page.locator('.hero-line, .reveal-q').first().waitFor();
    if (await page.getByText('Two good ideas').count()) {
      await page.getByRole('button', { name: 'Go with this one' }).first().click();
      console.log('picks differed; chose:', await page.locator('.hero-line').textContent(), '|', await page.locator('.sub').first().textContent());
    } else console.log('picks matched:', await page.locator('.hero-line').textContent());
    // v13: share our next stop straight from the result: the image leads with it
    await page.getByRole('button', { name: 'Share our next stop' }).click();
    await page.locator('.sheet .post-preview').first().waitFor();
    if (process.env.NOVIDEO) {
      await page.waitForTimeout(500);
      if (await page.getByRole('radio', { name: 'Video' }).count()) throw new Error('no encoder: Video should not be offered');
      if (await page.locator('.sheet .error').count()) throw new Error('no encoder: no error message');
      console.log('no encoder: only Image, no error');
    }
    if (process.env.SHARE) {
      // Video: making it outlasts the tap, so the button then offers to share it, and the next tap shares
      await page.getByRole('button', { name: 'Share now' }).click();
      // either the tap was still fresh when the video was ready (shared straight away), or the button offers to share it
      await page.waitForFunction(() => (window.__shared || []).length === 1 || [...document.querySelectorAll('.sheet button')].some(b => b.textContent === 'Our video is ready · Share'), null, { timeout: 120000 });
      if (await page.locator('.sheet .error').count()) throw new Error(await page.locator('.sheet .error').textContent());
      if (!(await page.evaluate(() => (window.__shared || []).length))) {
        await page.getByRole('button', { name: 'Our video is ready · Share' }).click();
        console.log('video: made, then shared on the next tap');
      } else console.log('video: shared on the first tap');
      await page.waitForFunction(() => (window.__shared || []).length === 1);
      if (await page.getByRole('button', { name: 'Our video is ready · Share' }).count()) throw new Error('after sharing, the button should read "Share now" again');
      // Image: quick enough to share on the first tap
      await page.getByRole('radio', { name: 'Image' }).click();
      await page.getByRole('button', { name: 'Share now' }).click();
      await page.waitForFunction(() => (window.__shared || []).length === 2, null, { timeout: 10000 });
      console.log('image shared on the first tap:', await page.evaluate(() => window.__shared));
    }
    // v14: save the still image (quick), and check it was made
    if (await page.getByRole('radio', { name: 'Image' }).count()) await page.getByRole('radio', { name: 'Image' }).click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save', exact: true }).click()]);
    console.log('shared post saved:', dl.suggestedFilename());
    await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
    await page.getByRole('button', { name: 'Back to our world' }).click();
    await page.locator('.w-next').waitFor();
  }
  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
