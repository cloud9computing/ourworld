// Speclet v18 end-to-end: the fixed test worlds (scripts/explore-fixtures.ts → e2e-out-v/fixtures.json) on the
// ending and in explore mode. Needs `npx vite preview --port 4173`. Screenshots go to e2e-out-v/.
// ONLY=india,kerala picks worlds; PLAY=1 watches the choreography instead of skipping it.
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:4173/';
const OUT = 'e2e-out-v';
const fixtures = JSON.parse(fs.readFileSync(`${OUT}/fixtures.json`, 'utf8')).filter(f => !process.env.ONLY || process.env.ONLY.split(',').includes(f.name));
const expectMode = { india: 'region', kerala: 'close', reykjavik: 'region', continents: 'world', three: 'close', merged: 'close' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = m => { console.error('FAIL', m); process.exitCode = 1; };

(async () => {
  const browser = await chromium.launch();
  for (const f of fixtures) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    await page.evaluate(g => { localStorage.setItem('ourworld.game.v3', JSON.stringify(g)); localStorage.removeItem('ourworld.exploreHint.v1'); }, f.game);
    await page.goto(URL);
    await page.waitForSelector('.ending');
    const mode = await page.getAttribute('.ending', 'data-mode');
    console.log(f.name, 'mode', mode);
    if (mode !== expectMode[f.name]) fail(`${f.name}: mode ${mode}, expected ${expectMode[f.name]}`);
    if (process.env.PLAY) {
      let prev = 0;
      for (const t of [300, 1000, 1500, 2600, 6000]) { await sleep(t - prev); prev = t; await page.screenshot({ path: `${OUT}/${f.name}-play-${t}.png` }); }
    }
    // skip to the end
    await page.click('.ending', { position: { x: 195, y: 60 } }).catch(() => {});
    await page.waitForSelector('.ending.done');
    await sleep(1600);
    await page.screenshot({ path: `${OUT}/${f.name}-ending.png` });
    const labels = await page.getAttribute('.w-globe canvas', 'data-labels');
    const boxes = (labels || '').split(' ').filter(Boolean).map(s => s.split(':')[1].split(',').map(Number));
    console.log(f.name, 'labels', boxes.length, 'band', await page.getAttribute('.w-globe canvas', 'data-band'));
    if (boxes.length > 8) fail(`${f.name}: ${boxes.length} labels`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]) fail(`${f.name}: labels overlap`);
    }
    if (mode === 'world' && boxes.length) fail(`${f.name}: names in the World view`);

    // explore mode
    await page.click('.w-expand');
    await page.waitForSelector('.explore-mode');
    await sleep(900);
    const controls = await page.$$eval('.explore-mode button', bs => bs.map(b => b.className).filter(c => !c.includes('globe-pin')));
    console.log(f.name, 'controls', controls.join(' | '));
    if (await page.$('.explore-mode .share-btn')) fail('Share inside explore mode');
    if (!(await page.$('.xm-hint'))) fail('no first-visit hint');
    await page.screenshot({ path: `${OUT}/${f.name}-explore.png` });
    // Take us somewhere opens a card
    await page.click('.xm-take');
    await page.waitForSelector('.xm-card, .xm-list', { timeout: 4000 });
    await sleep(700);
    await page.screenshot({ path: `${OUT}/${f.name}-card.png` });
    const card = await page.$eval('.xm-sheet', el => el.innerText.replace(/\n+/g, ' / '));
    console.log(f.name, 'card:', card.slice(0, 220));
    // the next place, and the heart
    if (await page.$('.xm-card')) {
      await page.click('.xm-steps .link:last-child');
      await sleep(900);
      await page.click('.xm-card .heart');
      await sleep(200);
      if (!(await page.$('.xm-card .heart.on'))) fail('heart did not turn on');
    }
    // merged list
    if (f.name === 'merged') {
      await page.keyboard.press('Escape');
      const ids = await page.$$eval('.xm-globe .globe-pin', bs => bs.map(b => b.textContent));
      console.log('pins', ids.join(', '));
      await page.$$eval('.xm-globe .globe-pin', bs => bs.find(b => b.textContent === 'Madgaon').click());
      await page.waitForSelector('.xm-list');
      await sleep(600);
      await page.screenshot({ path: `${OUT}/${f.name}-list.png` });
      console.log('list:', (await page.$eval('.xm-list', el => el.innerText.replace(/\n+/g, ' / '))).slice(0, 240));
    }
    // back closes explore mode and the ending is as it was
    await page.goBack();
    await page.waitForSelector('.explore-mode', { state: 'detached' });
    if (!(await page.$('.ending.done'))) fail('ending not back as it was');
    const g = await page.evaluate(() => JSON.parse(localStorage.getItem('ourworld.game.v3')));
    console.log(f.name, 'opened', (g.opened || []).length, 'hearts', g.hearts);
    if (!(g.opened || []).length) fail('nothing saved as opened');
    // a second visit: no hint
    await page.click('.w-expand');
    await page.waitForSelector('.explore-mode');
    if (await page.$('.xm-hint')) fail('hint shown again');
    await page.keyboard.press('Escape');
    if (errors.length) fail(`${f.name}: ${errors.join('; ')}`);
    await ctx.close();
  }
  await browser.close();
})();
