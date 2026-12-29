// End-to-end smoke test for PRD v2: two browser contexts play a whole date against a running build.
// Usage: npm run build && npx vite preview --port 4173 &  node scripts/e2e-smoke.cjs [outDir]
// Swaps: Ravi's phone uses the in-app scanner's "paste a link" fallback (no camera in headless Chromium);
// Tara's phone opens Ravi's answer link the way the phone's camera app would.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const BASE = process.env.BASE_URL || 'http://localhost:4173';
const TIER = process.env.TIER || '3–7 years'; // e.g. TIER='Just met'
const OUT = process.argv[2] || 'e2e-out';
fs.mkdirSync(OUT, { recursive: true });
const shot = (page, name, full = false) => page.screenshot({ path: path.join(OUT, name), fullPage: full });

// 12 answers each (null = skip). Position 4 is in Act 2 for both: same place (Goa) to see the "same" reveal.
// Position 10 (v20): a state for Ravi and a city in it for Tara.
const RAVI = ['Thiruvananthapuram', 'Jammu and Kashmir', 'Ho Chi Minh City', 'Lisbon', 'Goa', 'Seville', 'Paris', 'Rome', null, 'Reykjavik', 'Meghalaya', 'Cape Town'];
const TARA = ['Cochin', 'Melbourne', 'Barcelona', 'Wayanad', 'Goa', 'Vienna', 'Langkawi', 'Bali', 'Istanbul', 'Reykjavik', 'Shillong', 'Lima'];

async function newPhone(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR || 1) });
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.error('page error:', e); process.exitCode = 1; });
  page.on('dialog', d => d.accept());
  return page;
}

// Longer first names than ours, so the cards' labels wrap: a player's answers once vanished under them (v21).
const [A, B] = (process.env.NAMES || 'Alexander,Vasundhara').split(',');

/** Everything on every card shows in full: nothing squashed, trimmed or outside the card. */
async function cardsFit(page, where) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('.reveal .card')].flatMap(card => {
    const c = { h: card.clientHeight, sh: card.scrollHeight };
    return [...card.children].filter(e => e.clientHeight < e.scrollHeight * 0.85 || e.scrollWidth > e.clientWidth + 1 || c.sh > c.h + 1)
      .map(e => `${e.className.trim()} "${e.textContent}" ${e.clientHeight} of ${e.scrollHeight} px`);
  }));
  if (bad.length) throw new Error(`cut off on a card ${where}: ${bad.join('; ')}`);
}

let stateSeen = false;
async function answerAll(page, cities, shots) {
  for (let i = 0; i < cities.length; i++) {
    // chapter cards between acts
    const chapter = page.getByText('Tap to continue');
    await page.locator('h2.question, .chapter').first().waitFor();
    if (await chapter.isVisible().catch(() => false)) {
      if (shots && !fs.existsSync(path.join(OUT, '06-chapter.png'))) await shot(page, '06-chapter.png');
      await chapter.click();
    }
    const city = cities[i];
    if (!city) { await page.getByRole('button', { name: 'Skip this one' }).click(); continue; }
    await page.getByLabel('Search for a place').fill(city);
    try { await page.locator('.results button').first().waitFor({ timeout: 8000 }); }
    catch (e) { await shot(page, `fail-${i}.png`); throw new Error(`no results for ${city} at question ${i + 1}`); }
    if (shots && i === 4) await shot(page, '05-question.png');
    await page.locator('.results button').first().click();
    await page.waitForTimeout(800); // auto-advance after a short pause
  }
}

(async () => {
  const browser = await chromium.launch();
  const ravi = await newPhone(browser), tara = await newPhone(browser);

  // F1–F3: Ravi starts and shows the invite
  await ravi.goto(BASE);
  await ravi.locator('.loop canvas').first().waitFor();
  await ravi.waitForTimeout(1500);
  await shot(ravi, '01-landing.png');
  // v5: the landing headline wraps to no more than two lines at 390 px
  const lines = await ravi.evaluate(() => { const h = document.querySelector('h1'); return Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)); });
  if (lines > 2) throw new Error(`landing headline wraps to ${lines} lines at 390 px`);
  console.log('landing headline lines at 390 px:', lines);
  await ravi.getByRole('button', { name: 'Find out together' }).click();
  await ravi.getByLabel('Your name').fill(A);
  await ravi.getByLabel('Your partner').fill(B);
  await ravi.getByRole('button', { name: TIER, exact: true }).click();
  await ravi.getByLabel('We’re both 18 or over').check();
  await shot(ravi, '02-names.png');
  await ravi.getByRole('button', { name: 'Next' }).click();
  await ravi.locator('.qr svg').waitFor();
  await shot(ravi, '03-invite.png');
  const invite = await ravi.locator('.qr').getAttribute('data-link');
  console.log('invite link length', invite.length);

  // F4: Tara opens the invite (as the camera app would) and is in within three taps
  await tara.goto(invite);
  await tara.getByRole('button', { name: 'I’m in' }).waitFor();
  await shot(tara, '04-partner.png');
  await tara.getByRole('button', { name: 'I’m in' }).click();
  await tara.locator('h2.question').waitFor();

  await ravi.getByRole('button', { name: `${B}’s in. Start` }).click();

  // F5–F7: both answer
  await answerAll(ravi, RAVI, true);
  await answerAll(tara, TARA, false);

  // list questions: Ravi pastes a list and confirms with one tap; Tara skips ("Just met" has only one list)
  const lists = TIER === 'Just met' ? 1 : 2;
  await ravi.getByText('Paste a list instead').click();
  await ravi.getByLabel('Paste a list of places').fill('Prague, Vienna and Bruges');
  await ravi.getByRole('button', { name: 'Find these' }).click();
  await ravi.getByRole('button', { name: 'Add all' }).click();
  await ravi.getByRole('button', { name: 'Done' }).click();
  if (lists === 2) await ravi.getByRole('button', { name: 'Skip' }).click();
  for (let k = 0; k < lists; k++) await tara.getByRole('button', { name: 'Skip' }).click();

  // F8: seal
  for (const p of [ravi, tara]) {
    // the keyboard path: no hold, an in-app confirm card instead of a browser popup
    await p.getByRole('button', { name: 'Seal my answers' }).focus();
    await p.keyboard.press('Enter');
    await p.getByRole('dialog', { name: 'Seal my answers?' }).waitFor();
    await p.getByRole('button', { name: 'Seal', exact: true }).click();
    await p.locator('.qr svg').waitFor();
  }
  await ravi.waitForTimeout(400);
  await shot(ravi, '07-sealed.png');
  const raviCode = await ravi.locator('.qr').getAttribute('data-link');
  const taraCode = await tara.locator('.qr').getAttribute('data-link');
  console.log('answer link lengths', raviCode.length, taraCode.length);

  // a phone in another game rejects the code
  const stranger = await newPhone(browser);
  await stranger.goto(invite); await stranger.getByRole('button', { name: 'I’m in' }).click();
  await stranger.goto('about:blank'); await stranger.goto(taraCode);
  console.log('unsealed stranger:', await stranger.locator('.notice').textContent());

  // swap: Ravi scans in-app (paste fallback), Tara opens Ravi's link from the camera app
  await ravi.getByRole('button', { name: `Scan ${B}’s code` }).click();
  const pasteBtn = ravi.getByRole('button', { name: 'Paste a link instead' });
  await ravi.waitForTimeout(500);
  if (await pasteBtn.isVisible()) await pasteBtn.click();
  await ravi.getByLabel('Paste a link').fill(invite);
  await ravi.getByRole('button', { name: 'Use this link' }).click();
  console.log('scanning an invite into the answer scanner:', await ravi.locator('.error').last().textContent());
  await ravi.getByLabel('Paste a link').fill(taraCode);
  await ravi.getByRole('button', { name: 'Use this link' }).click();
  await ravi.getByRole('button', { name: 'Start the reveal' }).waitFor();
  await tara.goto('about:blank'); await tara.goto(raviCode);
  await tara.getByRole('button', { name: 'Start the reveal' }).waitFor();

  // F9–F12: the reveal on Ravi's phone
  await ravi.getByRole('button', { name: 'Start the reveal' }).click();
  // v15 section 2: "Our World, so far": every place as a grey pin, dropping in, and how many there are
  await ravi.getByRole('heading', { name: 'Our World, so far' }).waitFor();
  await ravi.waitForTimeout(400); await shot(ravi, '06c-so-far-drop.png');
  await ravi.waitForTimeout(1200); await shot(ravi, '06d-so-far.png');
  const soFar = Number(await ravi.locator('.so-far-count').textContent());
  const grey = Number(await ravi.locator('.stage').getAttribute('data-grey'));
  console.log(`our world, so far: ${soFar} places (${grey} grey pins) | ${await ravi.locator('.so-far .sub').textContent()}`);
  if (grey !== soFar) throw new Error(`the opening shows ${grey} grey pins for ${soFar} places`);
  await ravi.getByRole('button', { name: 'Start the reveal' }).click();
  // v19: the progress under the stage, before anything is shown
  const tray0 = await ravi.locator('.stage-count').textContent();
  if (tray0 !== `0 of ${soFar} places coloured in`) throw new Error(`progress before the first card: ${tray0}`);
  // v19 section 2: the stage never looks at an answer before its card is turned over
  const noPeek = async when => {
    const aim = await ravi.locator('.stage').getAttribute('data-aim');
    if (aim !== 'home') throw new Error(`the globe is looking at ${aim} ${when}`);
  };
  let q = 0, choice = 0, hearted = false;
  const peeks = [];
  for (;;) {
    await ravi.waitForTimeout(300);
    const flips = ravi.locator('button.flip:not(:disabled):not(.shown)');
    if (await flips.count()) await noPeek(`before the first card of step ${q + 1} is turned over`);
    while (await flips.count()) { await flips.first().click(); await ravi.waitForTimeout(700); }
    // Act 1 (v11): the decision, then the outcome in place; Next stays hidden until a button is tapped
    const notYet = ravi.getByRole('button', { name: 'Not yet' });
    if (await notYet.isVisible().catch(() => false)) {
      if (await ravi.getByRole('button', { name: /^Next/ }).isVisible()) throw new Error('Next shows before the decision');
      const [w1, w2] = await ravi.locator('.choice button').evaluateAll(bs => bs.map(b => `${b.className}|${Math.round(b.getBoundingClientRect().width)}`));
      if (w1 !== w2) throw new Error(`the two decision buttons differ: ${w1} vs ${w2}`);
      if (!fs.existsSync(path.join(OUT, '07b-decide.png'))) await shot(ravi, '07b-decide.png');
      if (choice++ % 3 === 2) await ravi.getByRole('button', { name: 'Yes, together' }).click();
      else { await notYet.click(); if (!fs.existsSync(path.join(OUT, '08-discovery.png'))) { await ravi.waitForTimeout(900); await shot(ravi, '08-discovery.png'); } }
      // Back clears the answer and returns to the decision, on the same screen
      if (choice === 2) {
        await ravi.getByRole('button', { name: 'Back' }).click();
        await notYet.waitFor({ timeout: 2000 });
        console.log('Back after the decision: answer cleared, decision shown again');
        await notYet.click();
      }
    }
    await ravi.waitForTimeout(900);
    q++;
    const lines = (await ravi.locator('.reveal-q, .card .who, .card .city, .outcome p, .prompt-card, .kept li, .more p, .more li').allTextContents()).filter(Boolean);
    // v11: no "Take your time", and no place name repeated outside its card on the screen (except the decision ask)
    const body = await ravi.locator('.reveal-body').innerText();
    if (/Take your time/.test(body)) throw new Error('"Take your time" is still shown');
    // the label on a card already says whose answer it is: no second line for it
    const countries = await ravi.locator('.card .country').allTextContents();
    if (countries.some(c => /answer/.test(c))) throw new Error(`a card says whose answer it is twice: ${countries.join(' | ')}`);
    const onCards = await ravi.locator('.card .city').allTextContents();
    const elsewhere = (await ravi.locator('.reveal-q, .outcome p, .prompt-card').allTextContents()).join(' | ');
    // (v20: a state and a city in it are the exception, since how they fit together is the point)
    const isIn = onCards.length === 2 && elsewhere.includes('Shillong is in Meghalaya');
    if (isIn) { stateSeen = true; await shot(ravi, '09d-state.png'); }
    else for (const name of onCards) if (elsewhere.includes(name)) throw new Error(`"${name}" repeated outside its card: ${elsewhere}`);
    if (/[\u0300-\u036f]/.test(body.normalize('NFD'))) throw new Error(`diacritics on screen: ${body}`);
    console.log(`reveal ${q}:`, [...new Set(lines)].join(' | '));
    if (lines.some(l => /, happiest in/.test(l)) && !fs.existsSync(path.join(OUT, '09c-happiest.png'))) await shot(ravi, '09c-happiest.png');
    await cardsFit(ravi, `at step ${q}`);
    if (await ravi.locator('.card').count()) {
      await ravi.setViewportSize({ width: 360, height: 740 });
      await ravi.waitForTimeout(150);
      await cardsFit(ravi, `at step ${q}, 360 px wide`);
      if (q === 8) await shot(ravi, '09f-long-360.png');
      await ravi.setViewportSize({ width: 390, height: 844 });
    }
    const same = await ravi.locator('.cards.one .card.glow').count();
    if (same && !fs.existsSync(path.join(OUT, '09-reveal-same.png'))) await shot(ravi, '09-reveal-same.png');
    if (await ravi.locator('.more').count()) { await ravi.waitForTimeout(1200); await shot(ravi, '09b-and-more.png'); }
    const nextQ = ravi.getByRole('button', { name: 'Next →' });
    console.log(`   stage: ${await ravi.locator('.stage').getAttribute('data-aim')} · ${await ravi.locator('.stage-count').textContent()}`);
    if (!hearted && await ravi.locator('.cards.two, .cards.one.matched').count()) {
      // v15 section 4: a heart keeps the card for our story
      hearted = true;
      await ravi.locator('button.heart').click();
      if (await ravi.locator('button.heart').getAttribute('aria-pressed') !== 'true') throw new Error('the heart did not turn on');
      await shot(ravi, '09d-tray.png');
      // Back undoes the tray: the colours go back to how they were before this card
      const withCard = await ravi.locator('.stage-count').textContent();
      await ravi.getByRole('button', { name: 'Back' }).click();
      await ravi.waitForTimeout(300);
      const complete = async () => {
        const fl = ravi.locator('button.flip:not(:disabled):not(.shown)');
        while (await fl.count()) { await fl.first().click(); await ravi.waitForTimeout(700); }
        await ravi.waitForTimeout(900);
      };
      await complete();
      const backTo = await ravi.locator('.stage-count').textContent();
      console.log(`Back undoes the tray: ${withCard} -> ${backTo}`);
      if (backTo === withCard) throw new Error('Back should undo the tray');
      await ravi.getByRole('button', { name: 'Next →' }).click();
      await complete();
      if (await ravi.locator('.stage-count').textContent() !== withCard) throw new Error('Next again should colour the card in again');
      if (await ravi.locator('button.heart').getAttribute('aria-pressed') !== 'true') throw new Error('the heart should stay on');
    }
    if (q === 4) {
      // v19: on short screens the stage shrinks, and the prompt stays fully on screen without scrolling
      for (const [vw, vh] of [[375, 667], [360, 640]]) {
        await ravi.setViewportSize({ width: vw, height: vh });
        await ravi.waitForTimeout(700);
        const prompt = await ravi.locator('.prompt-card').last().boundingBox();
        const stage = await ravi.locator('.stage').boundingBox();
        await shot(ravi, `09e-short-${vh}.png`);
        console.log(`short screen ${vw}x${vh}: stage ${Math.round(stage.height)} px, prompt ends at ${Math.round(prompt.y + prompt.height)}`);
        if (prompt.y + prompt.height > vh) throw new Error(`the prompt is below the fold at ${vw}x${vh}`);
      }
      await ravi.setViewportSize({ width: 390, height: 844 });
    }
    if (q === 6) {
      // a reload in the middle of the reveal carries on from the same card
      const before = await ravi.locator('.stage-top .reveal-q').first().textContent();
      await ravi.reload();
      await ravi.locator('.reveal-body').waitFor();
      const after = await ravi.locator('.stage-top .reveal-q').first().textContent();
      console.log(`reload mid-reveal: "${before}" -> "${after}"`);
      if (before !== after) throw new Error('a reload restarted the reveal');
      const flipsAgain = ravi.locator('button.flip:not(:disabled):not(.shown)');
      while (await flipsAgain.count()) { await flipsAgain.first().click(); await ravi.waitForTimeout(700); }
      const ny = ravi.getByRole('button', { name: 'Not yet' });
      if (await ny.isVisible().catch(() => false)) await ny.click();
      await ravi.waitForTimeout(900);
    }
    if (await nextQ.isVisible()) {
      if (await nextQ.isDisabled()) throw new Error(`reveal step ${q} can't move on`);
      await nextQ.click();
      // no answer may show, even for a moment, while the next question's cards come up:
      // every card must already be face down (no turn under way)
      const turning = await ravi.evaluate(() => [...document.querySelectorAll('.flip-inner')]
        .map(e => getComputedStyle(e).transform).filter(t => t !== 'none' && t !== 'matrix(1, 0, 0, 1, 0, 0)'));
      if (turning.length) peeks.push(`after step ${q}: ${turning.length} card(s) still turned`);
      continue;
    }
    // v15: by the last card every place is coloured in, and the video for our world is already being made
    const trayEnd = await ravi.locator('.stage-count').textContent();
    console.log('progress at the end:', trayEnd);
    if (trayEnd !== `${soFar} of ${soFar} places coloured in`) throw new Error(`the bar should reach N of N: ${trayEnd}`);
    const jobs = await ravi.evaluate(() => ({ making: Object.keys(window.__videoJobs.jobs), done: window.__videoJobs.done.size }));
    console.log('background video on the last card:', JSON.stringify(jobs));
    if (!jobs.making.includes('ending') && !jobs.done) throw new Error('the video should start once every place is coloured in');
    const gold = await ravi.evaluate(() => [...document.querySelectorAll('*')].some(e => /255, 179, 107|255, 217, 179/.test(getComputedStyle(e).color + getComputedStyle(e).borderColor + getComputedStyle(e).backgroundColor)));
    if (gold) throw new Error('gold is still used');
    await ravi.getByRole('button', { name: 'See Our World →' }).click();
    break;
  }
  if (peeks.length) throw new Error(`answers showed before a tap: ${peeks.join('; ')}`);
  console.log('no answer showed before its card was tapped');

  // v16: the ending plays by itself; no decisions. The share button only appears once the globe has landed
  await ravi.locator('main.ending').waitFor();
  const vis = sel => ravi.locator(sel).first().evaluate(e => getComputedStyle(e).visibility === 'visible');
  if (await vis('.w-actions')) throw new Error('Share Our World should wait for the globe to land');
  await ravi.locator('main.ending[data-phase="3"]').waitFor({ timeout: 5000 });
  await ravi.waitForTimeout(1200); await shot(ravi, '10a-picking.png');
  await ravi.locator('main.ending[data-phase="5"]').waitFor({ timeout: 6000 });
  if (!await vis('.w-actions')) throw new Error('Share Our World should show once the globe has landed');
  await ravi.waitForTimeout(500);
  await shot(ravi, '11-world.png');
  const primaries = await ravi.locator('main.world .primary').allTextContents();
  if (primaries.join('|') !== 'Share Our World') throw new Error(`expected "Share Our World" as the only primary button, got ${primaries.join(' | ')}`);
  const endText = (await ravi.locator('main.ending').innerText()).replace(/\n+/g, ' | ');
  if (/Spin|Pick in secret|Hell yes|Share more|Share our next stop/i.test(endText) || await ravi.locator('.w-share').count()) throw new Error('no decisions on the ending');
  const nextName = await ravi.locator('.w-next-name').textContent();
  console.log('our next stop:', nextName, '|', await ravi.locator('.w-next-origin').textContent());
  const stops = await Promise.all([ravi, tara].map(p => p.evaluate(() => JSON.parse(localStorage.getItem('ourworld.game.v3')).nextStop)));
  console.log('next stop kept on each phone:', JSON.stringify(stops), stops[0]?.id === stops[1]?.id ? '(the same place)' : '(different: the phones’ states differ)');
  const markers = await ravi.locator('.globe-pin').evaluateAll(b => b.map(x => x.dataset.state));
  const waiting = markers.filter(s => s !== 'together').length;
  const shownCount = Number(await ravi.locator('.w-hero .w-number').textContent());
  console.log(`this is our world: ${markers.length} markers (${markers.filter(s => s === 'together').length} ★, ${markers.filter(s => s === 'one').length} ◉, ${markers.filter(s => s === 'neither').length} ○), ${shownCount} still to explore together`);
  if (markers.length !== soFar) throw new Error(`the opening counted ${soFar} places, the end shows ${markers.length}`);
  if (waiting !== shownCount) throw new Error(`the card says ${shownCount}, the globe has ${waiting} ◉ and ○`);
  // v13: the legend counts each kind of place, ◉ + ○ is the hero number, and each item filters the globe
  const legendCounts = await ravi.locator('.w-filter .w-count').allTextContents();
  console.log('legend counts:', (await ravi.locator('.w-legend').innerText()).replace(/\s+/g, ' '));
  if (Number(legendCounts[1]) + Number(legendCounts[2]) !== shownCount) throw new Error(`◉ + ○ (${legendCounts}) should equal ${shownCount}`);
  const filters = ravi.locator('.w-filter');
  await filters.nth(1).click();
  if (await filters.nth(1).getAttribute('aria-pressed') !== 'true') throw new Error('filter did not turn on');
  await ravi.waitForTimeout(300); await shot(ravi, '11a-filter.png');
  await filters.nth(2).click();
  if (await filters.nth(1).getAttribute('aria-pressed') !== 'false' || await filters.nth(2).getAttribute('aria-pressed') !== 'true') throw new Error('filters should switch, one at a time');
  await filters.nth(2).click();
  if ((await filters.evaluateAll(b => b.filter(x => x.getAttribute('aria-pressed') === 'true').length)) !== 0) throw new Error('tapping again should clear the filter');
  console.log('legend filters: on, switch, off');
  // v18: any marker opens explore mode with its card, ★ included; back returns to the ending as it was
  await ravi.locator('.w-globe .globe-pin[data-state="together"]').first().dispatchEvent('click');
  await ravi.locator('.xm-card, .xm-list').first().waitFor();
  console.log('★ card:', (await ravi.locator('.xm-sheet').innerText()).replace(/\n+/g, ' | '));
  await ravi.goBack();
  await ravi.locator('.explore-mode').waitFor({ state: 'detached' });

  // sharing straight from "This is our world": the share icon shares our world's video (made in the background), no
  // sheet. Headless Chromium can't share, so the same tap saves the file
  {
    const t0 = Date.now();
    await ravi.waitForFunction(() => { const j = window.__videoJobs; return j && j.done.size > 0 && !Object.keys(j.jobs).length; }, null, { timeout: 120000 });
    console.log(`video ready ${Date.now() - t0} ms after reaching our world; resolution chosen: ${await ravi.evaluate(() => localStorage.getItem('ourworld.videoRes'))}`);
    const [dl] = await Promise.all([ravi.waitForEvent('download', { timeout: 10000 }), ravi.getByRole('button', { name: 'Share Our World' }).click()]);
    const file = path.join(OUT, 'post-story.mp4');
    await dl.saveAs(file);
    const buf = fs.readFileSync(file), at = buf.indexOf('mvhd');
    const v = buf[at + 4], timescale = v === 1 ? buf.readUInt32BE(at + 24) : buf.readUInt32BE(at + 16), dur = v === 1 ? Number(buf.readBigUInt64BE(at + 28)) : buf.readUInt32BE(at + 20);
    const ok = buf.subarray(4, 8).toString() === 'ftyp' && buf.includes('avc1');
    console.log(`shared ${dl.suggestedFilename()}: ${(buf.length / 1e6).toFixed(1)} MB, ${(dur / timescale).toFixed(2)} s, H.264 MP4: ${ok}`);
    if (!ok || Math.abs(dur / timescale - 8) > 0.1) throw new Error('expected an 8-second H.264 MP4');
    if (await ravi.locator('.sheet-backdrop').count()) throw new Error('sharing should not open a sheet');
    await shot(ravi, '11b-shared.png');
  }
  // the frame rate of the globe with every marker on it
  const fps = await ravi.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
  const cdp = await ravi.context().newCDPSession(ravi);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const slowFps = await ravi.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(Math.round(n / 3)); }; requestAnimationFrame(f); }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`globe frame rate: ${fps} fps, ${slowFps} fps with the CPU slowed 4x`);
  if (slowFps < 30) throw new Error('globe drops below 30 fps');

  // R4: places to explore, ticking one off (the list opens from "This is our world")
  await ravi.getByRole('button', { name: 'Our list' }).click();
  const before = await ravi.locator('.more-count').textContent();
  await ravi.locator('.explore-list .chip').first().click();
  const after = await ravi.locator('.more-count').textContent();
  console.log(`places to explore: ${before} -> ${after} after ticking one off`);
  // back to "This is Our World": the final state straight away (it plays once a session)
  await ravi.getByRole('button', { name: '← Back' }).click();
  await ravi.locator('main.ending[data-phase="5"]').waitFor({ timeout: 1000 });
  console.log('back from Our list: the final state, next stop', await ravi.locator('.w-next-name').textContent());
  await ravi.getByRole('button', { name: 'Our list' }).click();
  await ravi.getByRole('button', { name: /Show the code/ }).click();
  await ravi.locator('.qr svg').waitFor();
  await shot(ravi, '12-explore.png', true);
  const sharedCode = await ravi.locator('.qr').getAttribute('data-link');
  // Tara's phone takes the list from Ravi's
  await tara.goto('about:blank'); await tara.goto(sharedCode);
  await tara.locator('.explore-list').waitFor();
  console.log('Tara’s phone after the code:', await tara.locator('.more-count').textContent(), 'to explore');

  // the share landing a poster's link opens
  const viewer = await newPhone(browser);
  await viewer.goto(`${BASE}/s`);
  await viewer.getByRole('button', { name: 'Find out together' }).waitFor();
  console.log('share landing:', await viewer.locator('h1').textContent(), '|', await viewer.locator('.lede').textContent());
  await viewer.waitForTimeout(1500);
  await shot(viewer, '13-share-landing.png');

  // F17: the finished game is kept, and a reload goes straight back to the poster
  await ravi.goto(BASE);
  await ravi.locator('main.ending').waitFor({ timeout: 10000 });
  await ravi.locator('main.ending[data-phase="5"]').waitFor({ timeout: 10000 });
  const kept = await ravi.locator('.w-next-name').count() ? await ravi.locator('.w-next-name').textContent() : '(none)';
  console.log('reload after finishing: "This is Our World" plays again; next stop', kept);
  if (!stateSeen) throw new Error('never saw "Shillong is in Meghalaya"');
  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
