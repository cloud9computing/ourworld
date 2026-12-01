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
const RAVI = ['Chennai', 'Kyoto', 'Vienna', 'Lisbon', 'Goa', 'Seville', 'Paris', 'Rome', null, 'Reykjavik', 'Hanoi', 'Cape Town'];
const TARA = ['Cochin', 'Melbourne', 'Barcelona', 'Wayanad', 'Goa', 'Vienna', 'Langkawi', 'Bali', 'Istanbul', 'Reykjavik', 'Sydney', 'Lima'];

async function newPhone(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR || 1) });
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.error('page error:', e); process.exitCode = 1; });
  page.on('dialog', d => d.accept());
  return page;
}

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
    if (!city) { await page.getByRole('button', { name: 'Skip, we’ll draw without it' }).click(); continue; }
    await page.getByLabel('Search for a city').fill(city);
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
  await ravi.locator('.loop svg').first().waitFor();
  await ravi.waitForTimeout(1500);
  await shot(ravi, '01-landing.png');
  // v5: the landing headline wraps to no more than two lines at 390 px
  const lines = await ravi.evaluate(() => { const h = document.querySelector('h1'); return Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)); });
  if (lines > 2) throw new Error(`landing headline wraps to ${lines} lines at 390 px`);
  console.log('landing headline lines at 390 px:', lines);
  await ravi.getByRole('button', { name: 'Find out together' }).click();
  await ravi.getByLabel('Your name').fill('Ravi');
  await ravi.getByLabel('Your partner').fill('Tara');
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

  await ravi.getByRole('button', { name: 'Tara’s in. Start' }).click();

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
    await p.getByRole('button', { name: 'Seal my answers' }).click();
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
  await ravi.getByRole('button', { name: 'Scan Tara’s code' }).click();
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
  await ravi.getByRole('button', { name: 'Begin →' }).click();
  // v11 footer: below 3 places, only "Your world is forming"
  const foot0 = await ravi.locator('.reveal-foot').innerText();
  if (!/our world is forming/i.test(foot0) || await ravi.locator('.reveal-foot .foot-chart').count()) throw new Error(`footer before 3 places: ${foot0}`);
  let q = 0, choice = 0;
  const peeks = [];
  for (;;) {
    await ravi.waitForTimeout(300);
    const flips = ravi.locator('button.flip:not(:disabled):not(.shown)');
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
    const onCards = await ravi.locator('.card .city').allTextContents();
    const elsewhere = (await ravi.locator('.reveal-q, .outcome p, .prompt-card').allTextContents()).join(' | ');
    for (const name of onCards) if (elsewhere.includes(name)) throw new Error(`"${name}" repeated outside its card: ${elsewhere}`);
    if (/[\u0300-\u036f]/.test(body.normalize('NFD'))) throw new Error(`diacritics on screen: ${body}`);
    console.log(`reveal ${q}:`, [...new Set(lines)].join(' | '));
    if (lines.some(l => /, happiest in/.test(l)) && !fs.existsSync(path.join(OUT, '09c-happiest.png'))) await shot(ravi, '09c-happiest.png');
    const same = await ravi.locator('.cards.one .card.glow').count();
    if (same && !fs.existsSync(path.join(OUT, '09-reveal-same.png'))) await shot(ravi, '09-reveal-same.png');
    if (await ravi.locator('.more').count()) { await ravi.waitForTimeout(1200); await shot(ravi, '09b-and-more.png'); }
    const nextQ = ravi.getByRole('button', { name: 'Next →' });
    if (q === 6) {
      // a reload in the middle of the reveal carries on from the same card
      const before = await ravi.locator('.reveal-body .reveal-q').first().textContent();
      await ravi.reload();
      await ravi.locator('.reveal-body').waitFor();
      const after = await ravi.locator('.reveal-body .reveal-q').first().textContent();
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
    // v11: by the end the footer counts the places, with the small preview; no gold anywhere
    console.log('footer at the end:', (await ravi.locator('.reveal-foot .foot-label').textContent()));
    const gold = await ravi.evaluate(() => [...document.querySelectorAll('*')].some(e => /255, 179, 107|255, 217, 179/.test(getComputedStyle(e).color + getComputedStyle(e).borderColor + getComputedStyle(e).backgroundColor)));
    if (gold) throw new Error('gold is still used');
    await ravi.getByRole('button', { name: 'See your world →' }).click();
    break;
  }
  if (peeks.length) throw new Error(`answers showed before a tap: ${peeks.join('; ')}`);
  console.log('no answer showed before its card was tapped');

  // v12: the opening plays by itself after the last card, then settles on "This is our world"
  if (await ravi.getByRole('button', { name: 'See your poster' }).count()) throw new Error('a "See your poster" button still exists');
  await ravi.locator('main.world.ph-dim').waitFor({ timeout: 5000 });
  let at = 0;
  for (const [ms, name] of [[1500, '10a-title.png'], [3300, '10b-merge.png'], [6000, '10c-tour.png']]) {
    await ravi.waitForTimeout(ms - at); at = ms; await shot(ravi, name);
  }
  await ravi.locator('main.world.ph-done').waitFor({ timeout: 6000 });
  await ravi.waitForTimeout(400);
  await shot(ravi, '11-world.png');
  const primaries = await ravi.locator('main.world .primary').allTextContents();
  if (primaries.join('|') !== 'Where to first?') throw new Error(`expected "Where to first?" as the only primary button, got ${primaries.join(' | ')}`);
  const markers = await ravi.locator('.globe-pin').evaluateAll(b => b.map(x => x.dataset.state));
  const waiting = markers.filter(s => s !== 'together').length;
  const shownCount = Number(await ravi.locator('.w-number').textContent());
  console.log(`this is our world: ${markers.length} markers (${markers.filter(s => s === 'together').length} ★, ${markers.filter(s => s === 'one').length} ◉, ${markers.filter(s => s === 'neither').length} ○), ${shownCount} waiting`);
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
  // any marker opens its card, ★ included
  await ravi.locator('.globe-pin[data-state="together"]').first().dispatchEvent('click');
  await ravi.locator('.w-place').waitFor();
  console.log('★ card:', (await ravi.locator('.w-place').innerText()).replace(/\n+/g, ' | '));
  await ravi.keyboard.press('Escape');

  // the share icon on the title row: the format sheet, Story selected; export both formats (before any decision)
  await ravi.getByRole('button', { name: 'Share our world' }).click();
  await ravi.getByRole('dialog', { name: 'Share our world' }).waitFor();
  if (await ravi.getByRole('button', { name: /^Story/ }).getAttribute('aria-pressed') !== 'true') throw new Error('Story is not selected by default');
  // v14: Video is the default where the phone can make it
  await ravi.getByRole('radio', { name: 'Video' }).waitFor();
  if (await ravi.getByRole('radio', { name: 'Video' }).getAttribute('aria-checked') !== 'true') throw new Error('Video should be the default');
  await ravi.waitForTimeout(1500);
  await shot(ravi, '11b-share-sheet.png');
  {
    const t0 = Date.now();
    const [dl] = await Promise.all([ravi.waitForEvent('download', { timeout: 120000 }), ravi.getByRole('button', { name: 'Save', exact: true }).click()]);
    const file = path.join(OUT, 'post-story.mp4');
    await dl.saveAs(file);
    const buf = fs.readFileSync(file), at = buf.indexOf('mvhd');
    const v = buf[at + 4], timescale = v === 1 ? buf.readUInt32BE(at + 24) : buf.readUInt32BE(at + 16), dur = v === 1 ? Number(buf.readBigUInt64BE(at + 28)) : buf.readUInt32BE(at + 20);
    const ok = buf.subarray(4, 8).toString() === 'ftyp' && buf.includes('avc1');
    console.log(`post-story.mp4: ${(buf.length / 1e6).toFixed(1)} MB, ${(dur / timescale).toFixed(2)} s, H.264 MP4: ${ok}, made in ${Date.now() - t0} ms`);
    if (!ok || Math.abs(dur / timescale - 8) > 0.1) throw new Error('expected an 8-second H.264 MP4');
  }
  // the still image, in both formats
  await ravi.getByRole('radio', { name: 'Image' }).click();
  for (const [label, file] of [['Story', 'poster-before.png'], ['Post', 'poster-feed.png']]) {
    await ravi.getByRole('button', { name: new RegExp(`^${label}`) }).click();
    const t0 = Date.now();
    const [dl] = await Promise.all([ravi.waitForEvent('download'), ravi.getByRole('button', { name: 'Save', exact: true }).click()]);
    await dl.saveAs(path.join(OUT, file));
    console.log(`${file} ready in ${Date.now() - t0} ms`);
  }
  await ravi.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });

  // the frame rate of the globe with every marker on it
  const fps = await ravi.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
  const cdp = await ravi.context().newCDPSession(ravi);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const slowFps = await ravi.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(Math.round(n / 3)); }; requestAnimationFrame(f); }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`globe frame rate: ${fps} fps, ${slowFps} fps with the CPU slowed 4x`);
  if (slowFps < 30) throw new Error('globe drops below 30 fps');

  // v12 secret picks: the invited partner (Tara) first
  const pickPlaces = async (rowIndex, who, other, file) => {
    await ravi.locator('.pick-top').waitFor();
    const top = (await ravi.locator('.pick-top').innerText()).replace(/\s+/g, ' ');
    if (!top.includes(`${who.toUpperCase()}’S PICK`) || !top.includes(`${other.toUpperCase()}, LOOK AWAY`)) throw new Error(`pick screen top: ${top}`);
    if (await ravi.locator('.pick-row[aria-checked="true"]').count()) throw new Error(`${who}'s screen shows a pick already`);
    if (!(await ravi.getByRole('button', { name: /^Lock in/ }).isDisabled())) throw new Error('Lock in should wait for a choice');
    const row = ravi.locator('.pick-row').nth(rowIndex);
    const place = (await row.locator('.pick-place').textContent()).trim();
    await row.click();
    const lock = ravi.getByRole('button', { name: `Lock in ${place}` });
    await lock.waitFor();
    if (file) { await ravi.waitForTimeout(800); await shot(ravi, file); }
    await lock.click();
    return place;
  };
  await ravi.getByRole('button', { name: 'Where to first?' }).click();
  const taraPick = await pickPlaces(0, 'Tara', 'Ravi', '12a-pick.png');
  await ravi.getByText('Tara’s pick is locked').waitFor();
  await shot(ravi, '12b-handover.png');
  await ravi.getByRole('button', { name: 'I’m Ravi, my turn' }).click();
  const raviPick = await pickPlaces(1, 'Ravi', 'Tara');
  await ravi.getByRole('button', { name: 'Show our picks' }).click();
  await ravi.getByText('Two good ideas').waitFor();
  await ravi.waitForTimeout(500);
  await shot(ravi, '12c-two-ideas.png');
  console.log(`picks: Tara ${taraPick}, Ravi ${raviPick}: two good ideas`);
  await ravi.getByRole('button', { name: 'Let the globe decide' }).click();
  await ravi.getByText('The globe has spoken').waitFor({ state: 'visible', timeout: 8000 });
  await ravi.locator('.hero-line').waitFor();
  const landed = await ravi.locator('.hero-line').textContent();
  console.log(`the globe decided: ${landed} | ${await ravi.locator('.sub').first().textContent()}`);
  await ravi.waitForTimeout(600);
  await shot(ravi, '12d-decided.png');
  // v13: no poster screen; "Share our next stop" opens the sheet directly. Shared before deciding: "Share the update"
  await ravi.getByRole('button', { name: 'Share our next stop' }).click();
  await ravi.getByRole('dialog', { name: 'Share the update' }).waitFor();
  await ravi.waitForTimeout(500);
  await shot(ravi, '13-share-update.png');
  await ravi.getByRole('radio', { name: 'Image' }).click();
  const [dlAfter] = await Promise.all([ravi.waitForEvent('download'), ravi.getByRole('button', { name: 'Save', exact: true }).click()]);
  await dlAfter.saveAs(path.join(OUT, 'poster-story.png'));
  // place names and our names off
  await ravi.getByLabel('Show place names').uncheck();
  await ravi.getByLabel('Show our names').uncheck();
  const [dlHidden] = await Promise.all([ravi.waitForEvent('download'), ravi.getByRole('button', { name: 'Save', exact: true }).click()]);
  await dlHidden.saveAs(path.join(OUT, 'poster-hidden.png'));
  console.log('saved with place names and our names off');
  await ravi.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });

  // back on "This is our world": the card shows the decision, the share icon a dot; "Pick again" restarts both picks
  await ravi.getByRole('button', { name: 'Back to our world' }).click();
  await ravi.locator('.w-next').waitFor();
  console.log('card after deciding:', (await ravi.locator('.w-card').innerText()).replace(/\n+/g, ' | '));
  if (await ravi.locator('.w-share .dot').count()) throw new Error('the update was shared already: no dot');
  await shot(ravi, '13b-world-decided.png');
  await ravi.getByRole('button', { name: 'Pick again' }).click();
  const again1 = await pickPlaces(0, 'Tara', 'Ravi');
  await ravi.getByRole('button', { name: 'I’m Ravi, my turn' }).click();
  await pickPlaces(0, 'Ravi', 'Tara');
  await ravi.getByRole('button', { name: 'Show our picks' }).click();
  await ravi.getByText(`We both picked ${again1}`).waitFor();
  await ravi.waitForTimeout(1800);
  await shot(ravi, '12e-match.png');
  const label = await ravi.locator('.result-card .who').textContent();
  const sub = await ravi.locator('.sub').first().textContent();
  if (label !== 'Our next stop' || sub !== 'Without a word to each other.') throw new Error(`match: ${label} / ${sub}`);
  // the rings stay behind the card: inside the stage, clear of the text around it
  const [stage, hero, eyebrow] = await Promise.all(['.result-stage', '.hero-line', '.picks > .eyebrow'].map(sel => ravi.locator(sel).first().boundingBox()));
  if (stage.y + stage.height > hero.y || eyebrow.y + eyebrow.height > stage.y) throw new Error('the rings stage overlaps text');
  console.log(`match: ${label.toUpperCase()} | We both picked ${again1} | ${sub}`);
  // a new decision since the last share: the share icon shows a dot, and the sheet offers the update
  await ravi.getByRole('button', { name: 'Back to our world' }).click();
  await ravi.locator('.w-share .dot').waitFor();
  console.log('new decision since the last share: dot on the share icon');
  await ravi.getByRole('button', { name: 'Share the update' }).click();
  await ravi.getByRole('dialog', { name: 'Share the update' }).waitFor();
  await ravi.getByRole('radio', { name: 'Image' }).click();
  const [dlMatch] = await Promise.all([ravi.waitForEvent('download'), ravi.getByRole('button', { name: 'Save', exact: true }).click()]);
  await dlMatch.saveAs(path.join(OUT, 'poster-match.png'));
  await ravi.locator('.sheet-backdrop').click({ position: { x: 10, y: 10 } });
  if (await ravi.getByText('Make our poster').count()) throw new Error('"Make our poster" is still on screen');

  // R4: places to explore, ticking one off (the list opens from "This is our world")
  await ravi.getByRole('button', { name: 'Our list' }).click();
  const before = await ravi.locator('.more-count').textContent();
  await ravi.locator('.explore-list .chip').first().click();
  const after = await ravi.locator('.more-count').textContent();
  console.log(`places to explore: ${before} -> ${after} after ticking one off`);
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
  await ravi.locator('main.world.ph-done').waitFor({ timeout: 10000 });
  if (await ravi.locator('.w-next').count()) throw new Error('"Next stop" should not survive reopening');
  console.log('reload after finishing: "This is our world", before a decision');

  await browser.close();
  console.log(process.exitCode ? 'FAILED' : 'OK');
})().catch(e => { console.error(e); process.exit(1); });
