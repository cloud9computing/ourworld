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
const MINE = process.env.MINE ? process.env.MINE.split(',') : ['Chennai', 'Kyoto', 'Vienna', 'Lisbon', 'Goa', 'Seville', 'Paris', 'Rome', 'Istanbul', 'Reykjavik', 'Hanoi', 'Cape Town'];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: Number(process.env.VW || 390), height: Number(process.env.VH || 844) }, deviceScaleFactor: Number(process.env.DPR || 1),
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
      window.__files = data.files;
      window.__text = data.text;
    };
    // v17 section 5: the link goes on the clipboard in the same tap, before the share sheet
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__clip = [...(window.__clip || []), t]; } } });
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
    await page.getByLabel('Search for a place').fill(city);
    await page.locator('.results button').first().waitFor();
    await page.locator('.results button').first().click();
    await page.waitForTimeout(800);
  }
  while (!(await page.getByRole('button', { name: 'Seal my answers' }).isVisible().catch(() => false))) {
    // a chapter card can come between the questions
    const chapter = page.getByText('Tap to continue');
    if (await chapter.isVisible().catch(() => false)) { await chapter.click(); await page.waitForTimeout(500); continue; }
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.waitForTimeout(300);
  }
  // hold to seal: a quick tap doesn't seal, it asks you to keep holding
  const seal = page.getByRole('button', { name: 'Seal my answers' });
  await seal.click();
  await page.waitForTimeout(150);
  if (await seal.textContent() !== 'Keep holding…') throw new Error(`a quick tap should say Keep holding…: ${await seal.textContent()}`);
  if (await page.getByRole('button', { name: 'Start the reveal' }).isVisible().catch(() => false)) throw new Error('a quick tap sealed');
  if (process.env.SHOTS) { await seal.scrollIntoViewIfNeeded(); await page.mouse.move(195, (await seal.boundingBox()).y + 20); await page.mouse.down(); await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'single-01b-holding.png') }); await page.waitForTimeout(600); await page.mouse.up(); await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, 'single-01c-sealing.png') }); }
  else await seal.click({ delay: 1100 });
  // the bot answers at once
  await page.getByRole('button', { name: 'Start the reveal' }).waitFor({ timeout: 5000 });
  console.log('sealed:', await page.locator('.sealed .hint').textContent());
  await page.screenshot({ path: path.join(OUT, 'single-02-sealed.png') });

  await page.getByRole('button', { name: 'Start the reveal' }).click();
  // v15 section 2: "Our World, so far": every place as a grey pin, the count, then Start the reveal
  await page.getByRole('heading', { name: 'Our World, so far' }).waitFor();
  await page.waitForTimeout(1400); // the pins drop in
  const soFar = await page.locator('.so-far-count').textContent();
  console.log('our world, so far:', soFar, '|', await page.locator('.so-far .sub').textContent());
  await page.screenshot({ path: path.join(OUT, 'single-02b-so-far.png') });
  await page.getByRole('button', { name: 'Start the reveal' }).click();
  let hearted = 0;
  for (let q = 1; q < 40; q++) {
    await page.waitForTimeout(300);
    const flips = page.locator('button.flip:not(:disabled):not(.shown)');
    // v19: the globe never looks at an answer before its card is turned over
    if (await flips.count() && await page.locator('.stage').getAttribute('data-aim') !== 'home') throw new Error(`the globe is looking at ${await page.locator('.stage').getAttribute('data-aim')} before a flip`);
    while (await flips.count()) { await flips.first().click(); await page.waitForTimeout(700); }
    const notYet = page.getByRole('button', { name: 'Not yet' });
    if (await notYet.isVisible().catch(() => false)) await (q % 3 ? notYet : page.getByRole('button', { name: 'Yes, together' })).click();
    await page.waitForTimeout(900);
    // v15 section 4: keep the third card for our story
    if (q === 3 && await page.locator('button.heart').count()) { await page.locator('button.heart').click(); hearted++; }
    const lines = (await page.locator('.reveal-q, .card .who, .card .city, .outcome p, .prompt-card').allTextContents()).filter(Boolean);
    const tray = await page.locator('.stage-count').count() ? `${await page.locator('.stage').getAttribute('data-aim')} · ${await page.locator('.stage-count').textContent()}` : '';
    console.log(`reveal ${q}:`, [...new Set(lines)].join(' | '), tray ? `\n   tray: ${tray}` : '');
    if (q === 2) await page.screenshot({ path: path.join(OUT, 'single-02c-tray.png') });
    const next = page.getByRole('button', { name: 'Next →' });
    if (await next.isVisible()) { await next.click(); continue; }
    // the last card: every place coloured in
    const count = await page.locator('.stage-count').textContent();
    if (!new RegExp(`^${soFar} of ${soFar} `).test(count)) throw new Error(`the bar should reach N of N on the last card: ${count}`);
    await page.getByRole('button', { name: 'See Our World →' }).click();
    break;
  }
  if (!hearted) throw new Error('no heart on the reveal cards');
  if (!process.env.NOVIDEO) {
    const jobs = await page.evaluate(() => ({ jobs: Object.keys(window.__videoJobs.jobs), done: window.__videoJobs.done.size }));
    if (!jobs.jobs.includes('ending') && !jobs.done) throw new Error('the video should start before the last card');
    console.log('background video by the end of the cards:', JSON.stringify(jobs));
  }
  // v16: the ending plays by itself: title, pins in a wave, the hero, the globe picks our next stop, then Share
  const phase = () => page.locator('main.ending').getAttribute('data-phase');
  await page.locator('main.ending').waitFor();
  const ok = async (sel, want) => { const v = await page.locator(sel).first().evaluate(e => getComputedStyle(e).visibility); if ((v === 'visible') !== want) throw new Error(`${sel} visible=${v} at phase ${await phase()}`); };
  if (process.env.REDUCED) {
    if (await phase() !== '5') throw new Error('reduced motion: straight to the final state');
  } else {
    if (Number(await phase()) > 1) throw new Error(`the ending should start at the beginning, at phase ${await phase()}`);
    await ok('.w-actions', false);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(OUT, 'single-03a-wave.png') });
    await page.locator('main.ending[data-phase="3"]').waitFor({ timeout: 5000 });
    await ok('.w-actions', false);
    console.log('picking:', await page.locator('.w-picking').textContent());
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, 'single-03b-picking.png') });
    await page.locator('main.ending[data-phase="4"]').waitFor({ timeout: 6000 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, 'single-03c-landed.png') });
    await page.locator('main.ending[data-phase="5"]').waitFor({ timeout: 3000 });
  }
  await ok('.w-actions', true);
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'single-03-world.png') });
  const played = await page.evaluate(() => localStorage.getItem('ourworld.played'));
  if (played) throw new Error('a single-player game counted as a played game');
  console.log('markers on the globe:', await page.locator('.globe-pin').count());
  const ending = (await page.locator('main.ending').innerText()).replace(/\n+/g, ' | ');
  console.log('ending:', ending);
  if (/Spin|Pick in secret|Hell yes|Share more|Share our next stop|video/i.test(ending)) throw new Error('decisions or video words left on the ending');
  if (await page.locator('.w-share').count()) throw new Error('the top-right share icon should be gone');
  const hasNext = await page.locator('.w-next-stop').count();
  if (hasNext) {
    // nothing under Share Our World: the next stop ends above it, without scrolling
    const [o, b] = await Promise.all(['.w-next-origin', '.w-actions .share-btn'].map(q => page.locator(q).boundingBox()));
    console.log(`next stop ends at ${Math.round(o.y + o.height)}, Share Our World starts at ${Math.round(b.y)} (viewport ${await page.evaluate(() => innerHeight)})`);
    if (o.y + o.height > b.y - 4 && Number(process.env.VH || 844) >= 640) throw new Error('the next stop is under Share Our World');
  }
  if (hasNext) {
    const name = await page.locator('.w-next-name').textContent();
    console.log('our next stop:', name, '|', await page.locator('.w-next-origin').textContent(), '| label at', await page.locator('canvas.globe').getAttribute('data-label'));
    if (!await page.locator('canvas.globe').getAttribute('data-heart')) throw new Error('the heart should be on the globe');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ourworld.game.v3')).nextStop);
    if (!stored) throw new Error('the next stop should be kept with the game');
  } else console.log('zero state:', await page.locator('.w-hero').textContent());

  // Share Our World: the video when it's ready; before that, the button fills as it wraps up, then a second tap
  const shareBtn = page.locator('.w-actions .share-btn');
  const label = () => shareBtn.textContent();
  const tap = async () => {
    if (process.env.SHARE) await shareBtn.click();
    else {
      const dl = page.waitForEvent('download', { timeout: 2000 }).catch(() => null);
      await shareBtn.click();
      const d = await dl;
      if (d) await page.evaluate(n => { window.__shared = [...(window.__shared || []), n]; }, d.suggestedFilename());
    }
  };
  const before = await page.evaluate(() => (window.__shared || []).length);
  await tap();
  await page.waitForTimeout(400);
  if (await page.evaluate(() => (window.__shared || []).length) === before) {
    console.log('first tap:', await label(), await shareBtn.getAttribute('style'));
    if (await label() !== 'Wrapping up Our World…') throw new Error(`waiting for the video should read "Wrapping up Our World…": ${await label()}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, 'single-04a-wrapping.png') });
    await page.waitForFunction(() => document.querySelector('.w-actions .share-btn').textContent === 'Share Our World', null, { timeout: 180000 });
    console.log('ready for the second tap:', await shareBtn.getAttribute('data-kind'));
    if (await page.evaluate(() => (window.__shared || []).length) === before) await tap();
  }
  await page.waitForFunction(n => (window.__shared || []).length > n, before, { timeout: 5000 });
  console.log('shared:', await page.evaluate(() => window.__shared));
  if (process.env.SHARE) {
    const saved = await page.evaluate(async () => { const f = window.__files[0]; const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return { name: f.name, data: btoa(s) }; });
    fs.writeFileSync(path.join(OUT, `shared-${saved.name}`), Buffer.from(saved.data, 'base64'));
    const { text, clip } = await page.evaluate(() => ({ text: window.__text, clip: window.__clip }));
    console.log('caption:', JSON.stringify(text), 'clipboard:', clip);
    if (!/^This is our world 💖 (Next stop: .+, .+\.\n)?Make yours: https?:\/\/\S+\/s$/.test(text)) throw new Error('the caption goes with the video');
    // nothing on the clipboard: on Android that brings up the system's own "copied" bubble, with its own share button
    if (clip?.length) throw new Error('sharing should not copy anything');
    if (/Ravi|Sam|game=|#/.test(text.split('Make yours: ')[1])) throw new Error('no names or identifiers in the link');
    if (await page.getByRole('button', { name: 'Copy link' }).count()) throw new Error('no Copy link button');
  }
  if (/video|ready|image/i.test(await page.locator('main.ending').innerText())) throw new Error('no words about the video');
  await page.screenshot({ path: path.join(OUT, 'single-04-shared.png') });

  // WRAP=1: the video not ready yet when we tap (held back here): the button fills as it wraps up. Ready within the
  // browser's few seconds after the tap: the share sheet opens by itself. Later: "Share Our World" again, with a
  // heartbeat, and a second tap shares it. Only when the video stops moving for 20 seconds does the still image take
  // its place, for the next tap (nothing is shared without a tap)
  if (process.env.WRAP && !process.env.NOVIDEO) {
    const hold = () => page.evaluate(() => {
      const j = window.__videoJobs, key = [...j.done.keys()].pop();
      window.__held = { key, blob: j.done.get(key) };
      j.done.delete(key);
      j.jobs.ending = { slot: 'ending', key, o: null, progress: 0.4, cancelled: false, started: Date.now() };
      j.notify();
    });
    const release = () => page.evaluate(() => { const j = window.__videoJobs; delete j.jobs.ending; j.done.set(window.__held.key, window.__held.blob); j.notify(); });
    // page.evaluate counts as a tap in Chromium (it would renew the browser's few seconds), so a release that has to
    // happen without one is scheduled in the page, from a timer
    const releaseIn = ms => page.evaluate(ms => setTimeout(() => { const j = window.__videoJobs; delete j.jobs.ending; j.done.set(window.__held.key, window.__held.blob); j.notify(); }, ms), ms);
    const n0 = await page.evaluate(() => window.__shared.length);
    await hold();
    await shareBtn.click();
    await page.waitForTimeout(300);
    console.log('wrapping:', await label(), '|', await shareBtn.getAttribute('style'));
    if (await label() !== 'Wrapping up Our World…' || !/--p: 40%/.test(await shareBtn.getAttribute('style'))) throw new Error('the button should fill as a progress bar');
    await page.screenshot({ path: path.join(OUT, 'single-04a-wrapping.png') });
    // ready 1.5 s after the tap: the share sheet opens by itself
    await page.waitForTimeout(1500);
    await release();
    await page.waitForFunction(n => window.__shared.length > n, n0, { timeout: 3000 });
    console.log('opened by itself:', await page.evaluate(() => window.__shared.at(-1)));
    if (await page.evaluate(() => window.__shared.at(-1)) !== 'our-world.mp4') throw new Error('the video should be shared');
    // ready 7 s after the tap (too late for the browser): the button comes back with a heartbeat; the second tap shares
    const n2 = await page.evaluate(() => window.__shared.length);
    await hold();
    await shareBtn.click();
    await releaseIn(7000);
    await page.waitForTimeout(7300);
    await page.waitForFunction(() => document.querySelector('.w-actions .share-btn').textContent === 'Share Our World');
    const beat = await page.evaluate(() => document.querySelector('.w-actions .share-btn').classList.contains('ready-beat'));
    if (await page.evaluate(() => window.__shared.length) !== n2) throw new Error('too late: the share sheet should wait for the second tap');
    if (!beat) throw new Error('the button should give a heartbeat when it is ready');
    await shareBtn.click();
    await page.waitForFunction(n => window.__shared.length > n, n2);
    console.log('second tap shared:', await page.evaluate(() => window.__shared.at(-1)));
    // still moving after 12 seconds: still waiting for the video (a slow phone isn't switched to the image)
    await hold();
    await shareBtn.click();
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(2000); await page.evaluate(p => { const j = window.__videoJobs; j.jobs.ending.progress = p; j.notify(); }, 0.45 + i * 0.05); }
    if (await label() !== 'Wrapping up Our World…') throw new Error('a video that is still moving should be waited for');
    const n1 = await page.evaluate(() => window.__shared.length);
    // then it stops moving: 20 seconds later the button is back, and the next tap shares the still image
    await page.waitForTimeout(21000);
    console.log('stalled:', await label(), await shareBtn.getAttribute('data-kind'));
    if (await label() !== 'Share Our World' || await shareBtn.getAttribute('data-kind') !== 'image') throw new Error('a stalled video gives way to the image');
    if (await page.evaluate(() => window.__shared.length) !== n1) throw new Error('nothing is shared without a tap');
    await shareBtn.click();
    await page.waitForFunction(n => window.__shared.length > n, n1);
    if (await page.evaluate(() => window.__shared.at(-1)) !== 'our-world.png') throw new Error('after a stall the image should go instead');
    if (/video|ready/i.test(await page.locator('main.ending').innerText())) throw new Error('no words about the video');
    await release();
    console.log('fallback shared:', await page.evaluate(() => window.__shared));
  }

  // Our list and back: the final state, straight away
  await page.getByRole('button', { name: 'Our list' }).click();
  await page.getByRole('button', { name: /Back|←/ }).first().click();
  await page.locator('main.ending').waitFor();
  if (await phase() !== '5') throw new Error('back from Our list: the final state');
  // a new session plays it again; a tap skips to the end
  await page.reload();
  await page.locator('main.ending').waitFor();
  if (!process.env.REDUCED) {
    await page.waitForTimeout(900);
    if (await phase() === '5') throw new Error('a new session plays the ending again');
    await page.mouse.click(195, 300);
    await page.waitForTimeout(100);
    if (await phase() !== '5') throw new Error('a tap skips to the end');
    if (hasNext && !await page.locator('canvas.globe').getAttribute('data-heart')) throw new Error('skipped: the heart should be there');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, 'single-05-skipped.png') });
    console.log('skipped to the end');
  }
  // the zero state: every place on our list ticked off as "We went"
  await page.getByRole('button', { name: 'Our list' }).click();
  for (let i = 0; i < 60; i++) {
    const open = page.locator('.explore-list .chip:not(.on)');
    if (!await open.count()) break;
    await open.first().click();
  }
  await page.getByRole('button', { name: '← Back' }).click();
  await page.locator('main.ending[data-phase="5"]').waitFor();
  const hero = await page.locator('.w-hero').textContent();
  console.log('zero state:', hero, '| next stop block:', await page.locator('.w-next-stop').count(), '|', await shareBtn.textContent());
  if (hero !== 'Every place on our list, explored together' || await page.locator('.w-next-stop').count()) throw new Error('zero state');
  if (await page.evaluate(() => JSON.parse(localStorage.getItem('ourworld.game.v3')).nextStop)) throw new Error('zero state: no next stop kept');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'single-06-zero.png') });
  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
