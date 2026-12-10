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
      // like WhatsApp on Android: a video and pictures in one share is turned down
      const kinds = new Set(data.files.map(f => f.type.split('/')[0]));
      if (kinds.size > 1) throw new Error('Can’t share empty message');
      window.__shared = [...(window.__shared || []), data.files.map(f => f.name).join('+')];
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
  // v15 section 2: "Our world, so far": every place as a grey pin, the count, then Start the reveal
  await page.getByRole('heading', { name: 'Our world, so far' }).waitFor();
  await page.waitForTimeout(1400); // the pins drop in
  const soFar = await page.locator('.so-far-count').textContent();
  console.log('our world, so far:', soFar, '|', await page.locator('.so-far .sub').textContent());
  await page.screenshot({ path: path.join(OUT, 'single-02b-so-far.png') });
  await page.getByRole('button', { name: 'Start the reveal' }).click();
  let hearted = 0;
  for (let q = 1; q < 40; q++) {
    await page.waitForTimeout(300);
    const flips = page.locator('button.flip:not(:disabled):not(.shown)');
    while (await flips.count()) { await flips.first().click(); await page.waitForTimeout(700); }
    const notYet = page.getByRole('button', { name: 'Not yet' });
    if (await notYet.isVisible().catch(() => false)) await (q % 3 ? notYet : page.getByRole('button', { name: 'Yes, together' })).click();
    await page.waitForTimeout(900);
    // v15 section 4: keep the third card for our story
    if (q === 3 && await page.locator('button.heart').count()) { await page.locator('button.heart').click(); hearted++; }
    const lines = (await page.locator('.reveal-q, .card .who, .card .city, .outcome p, .prompt-card').allTextContents()).filter(Boolean);
    const tray = await page.locator('.tray').count() ? `${(await page.locator('.tray-chips').textContent()) || '—'} · ${await page.locator('.tray-count').textContent()}` : '';
    console.log(`reveal ${q}:`, [...new Set(lines)].join(' | '), tray ? `\n   tray: ${tray}` : '');
    if (q === 2) await page.screenshot({ path: path.join(OUT, 'single-02c-tray.png') });
    const next = page.getByRole('button', { name: 'Next →' });
    if (await next.isVisible()) { await next.click(); continue; }
    // the last card: every place coloured in
    const count = await page.locator('.tray-count').textContent();
    if (!new RegExp(`^${soFar} of ${soFar} `).test(count)) throw new Error(`the bar should reach N of N on the last card: ${count}`);
    await page.getByRole('button', { name: 'See our world →' }).click();
    break;
  }
  if (!hearted) throw new Error('no heart on the reveal cards');
  if (!process.env.NOVIDEO) {
    const jobs = await page.evaluate(() => ({ jobs: Object.keys(window.__videoJobs.jobs), done: window.__videoJobs.done.size }));
    if (!jobs.jobs.includes('stage1') && !jobs.done) throw new Error('stage 1 video should start before the last card');
    console.log('background video by the end of the cards:', JSON.stringify(jobs));
  }
  // v15 section 5: the mini globe grows into the full one (no growing with reduced motion)
  if (process.env.REDUCED) { if (await page.locator('main.world.grow').count()) throw new Error('reduced motion: no grow'); }
  else await page.locator('main.world.grow').waitFor({ timeout: 3000 });
  await page.locator('main.world:not(.grow)').waitFor({ timeout: 4000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'single-03-world.png') });
  const played = await page.evaluate(() => localStorage.getItem('ourworld.played'));
  if (played) throw new Error('a single-player game counted as a played game');
  console.log('markers on the globe:', await page.locator('.globe-pin').count());
  console.log('ending card:', (await page.locator('.w-card').textContent()).replace(/\s+/g, ' '));

  // v15 section 6: Spin the globe, Spin again twice, then pick from the last three
  if (await page.getByRole('button', { name: 'Spin the globe' }).count()) {
    await page.getByRole('button', { name: 'Spin the globe' }).click();
    const landed = [];
    for (let i = 0; i < 3; i++) {
      // where the globe lands is our next stop: one line, Share our story, and a small Spin again; nothing opens by itself
      await page.locator('.w-card.decided .w-next').waitFor({ timeout: 6000 });
      landed.push((await page.locator('.w-next').textContent()).replace('Next stop: ', ''));
      console.log(`spin ${i + 1}:`, (await page.locator('.w-card').innerText()).replace(/\n+/g, ' | '));
      if (await page.locator('.sheet.pack').count()) throw new Error('the story pack opened by itself');
      if (await page.getByRole('button', { name: /Hell yes|Not now/ }).count()) throw new Error('Hell yes / Not now should be gone');
      if (i === 0) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, 'single-03b-spin.png') }); }
      if (i < 2) await page.getByRole('button', { name: 'Spin again' }).click();
    }
    if (new Set(landed).size !== landed.length) throw new Error(`a turned-down place came up again: ${landed}`);
    await page.getByRole('button', { name: 'Can’t decide? Pick from the last three.' }).click();
    const three = await page.locator('.three-card .three-name').allTextContents();
    console.log('the last three:', three.join(', '));
    await page.screenshot({ path: path.join(OUT, 'single-03c-three.png') });
    await page.locator('.three-card').nth(1).click();
    await page.getByText(`Next stop: ${three[1]}`).waitFor();
    if (await page.locator('.sheet.pack').count()) throw new Error('choosing from the last three opened the pack');
    // an explicit share; and the pack has a way back to our world
    await page.getByRole('button', { name: 'Share our story' }).click();
    await page.locator('.sheet.pack').waitFor();
    await page.getByRole('button', { name: '← Our world' }).click();
    await page.locator('.sheet.pack').waitFor({ state: 'detached' });
    console.log('story pack: ← Our world goes back');
    await page.getByRole('button', { name: 'Share our story' }).click();
    await page.locator('.sheet.pack').waitFor();
    await page.locator('.pack-card[data-kind="next"] .pack-thumb img').waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    const kinds = await page.locator('.pack-card').evaluateAll(els => els.map(e => `${e.dataset.kind}${e.classList.contains('on') ? '' : ' (off)'}`));
    console.log('story pack:', kinds.join(', '));
    if (!kinds.includes('next')) throw new Error('the next-stop card is missing after a decision');
    const kindLabels = await page.locator('.pack-card .seg.kinds button').allTextContents();
    console.log('video option:', kindLabels.join(' / ') || '(image only)');
    if (process.env.NOVIDEO && kindLabels.length) throw new Error('no encoder: Video should not be offered');
    await page.screenshot({ path: path.join(OUT, 'single-04-pack.png') });
    if (process.env.SHARE) {
      await page.getByRole('button', { name: /^Share all/ }).waitFor();
      await page.waitForFunction(() => !document.querySelector('.sheet .primary').disabled, null, { timeout: 20000 });
      const label = await page.locator('.sheet .primary').textContent();
      await page.locator('.sheet .primary').click();
      await page.waitForFunction(() => (window.__shared || []).length === 1, null, { timeout: 5000 });
      if (await page.locator('.sheet .error').count()) throw new Error(await page.locator('.sheet .error').textContent());
      const first = await page.evaluate(() => window.__shared[0]);
      if (/\.mp4/.test(first)) {
        // the video went on its own; the pictures follow on the next tap
        if (/\.png/.test(first)) throw new Error(`video and pictures shared together: ${first}`);
        await page.getByRole('button', { name: /^Now share the / }).click();
        await page.waitForFunction(() => (window.__shared || []).length === 2, null, { timeout: 5000 });
      }
      console.log(`share all ("${label}"):`, await page.evaluate(() => window.__shared));
    }
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.pack-card[data-kind="next"] .pack-actions button', { hasText: 'Save' }).click()]);
    console.log('next stop saved:', dl.suggestedFilename());
    await dl.saveAs(path.join(OUT, 'single-story-next.png'));
    for (const kind of ['match', 'mirror']) {
      // a card with nothing to show is left out of the pack (no mirror question for "Just met")
      if (!(await page.locator(`.pack-card[data-kind="${kind}"]`).count())) { console.log(`no ${kind} card: left out`); continue; }
      const [d2] = await Promise.all([page.waitForEvent('download'), page.locator(`.pack-card[data-kind="${kind}"] .pack-actions button`, { hasText: 'Save' }).click()]);
      await d2.saveAs(path.join(OUT, `single-story-${kind}.png`));
    }
    if (!process.env.NOVIDEO && process.env.VIDEO) {
      // the video becomes ready while we look: the option switches to Video, without sharing by itself
      const before = await page.evaluate(() => (window.__shared || []).length);
      await page.getByRole('radio', { name: 'Video', exact: true }).waitFor({ timeout: 180000 });
      if (await page.evaluate(() => (window.__shared || []).length) !== before) throw new Error('the video shared by itself');
      console.log('video ready in the pack:', await page.getByRole('radio', { name: 'Video', exact: true }).getAttribute('aria-checked'));
    }
    await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
    console.log('after the decision:', (await page.locator('.w-card').textContent()).replace(/\s+/g, ' '));
    await page.screenshot({ path: path.join(OUT, 'single-05-decided.png') });

    // the secret picks still work from here
    await page.getByRole('button', { name: 'Pick in secret' }).click();
    await page.getByText('Sam’s pick is locked').waitFor();
    await page.getByRole('button', { name: 'I’m Ravi, my turn' }).click();
    await page.locator('.pick-row').first().click();
    await page.getByRole('button', { name: /^Lock in / }).click();
    await page.getByRole('button', { name: 'Show our picks' }).click();
    await page.locator('.hero-line, .reveal-q').first().waitFor();
    if (await page.getByText('Two good ideas').count()) await page.getByRole('button', { name: 'Go with this one' }).first().click();
    await page.getByRole('button', { name: 'Share our story' }).click();
    await page.locator('.sheet.pack .pack-card[data-kind="next"]').waitFor();
    console.log('secret pick, story pack:', (await page.locator('.pack-card[data-kind="next"] .pack-sub').textContent()));
    await page.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
    await page.locator('.w-next').waitFor();
  }
  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
