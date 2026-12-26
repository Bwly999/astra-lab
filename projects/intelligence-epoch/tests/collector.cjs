// Complete every collection in a regular browser tab using visible controls.
// A real-time, 30-second star flight comes first. Only the subsequent time
// spent away from the tab is simulated. No game state is written by the test.
// Pass the resulting collector.json to verify it on another browser engine.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { launch, context, reports, ORIGIN, KEY, errors, requests, name } = require('./harness.cjs');
const { fly } = require('./flight.cjs');

(async () => {
  const { deserialize } = await import('../src/storage.js');
  const { QUESTIONS } = await import('../src/questions.js');
  const { BADGES } = await import('../src/catalog.js');
  const browser = await launch();
  try {
    const imported = process.argv[2] && path.resolve(process.argv[2]);
    let c, p;
    const tap = async id => {
      await p
        .locator('[data-do="' + id + '"]:visible')
        .last()
        .tap({ timeout: 5000 });
    };
    const current = async () => deserialize(await p.evaluate(k => localStorage.getItem(k), KEY)).game;
    const proof = async name => p.screenshot({ path: path.join(reports, name + '.png'), animations: 'disabled' });
    const exportGame = async filename => {
      await tap('settings');
      await tap('export');
      const [d] = await Promise.all([p.waitForEvent('download'), tap('download')]);
      const dest = path.join(reports, filename);
      await d.saveAs(dest);
      const state = deserialize(fs.readFileSync(dest, 'utf8')).game;
      await tap('close');
      return state;
    };
    const away = async seconds => {
      // Simulate one hidden interval. The same foreground and storage
      // lifecycle listeners run as on waking up a suspended browser tab.
      if ((await current()).paused) await tap('pause');
      await p.evaluate(gap => {
        const now = Date.now;
        window.dispatchEvent(new Event('pagehide'));
        Date.now = () => now() + gap * 1000;
        window.dispatchEvent(new Event('pageshow'));
      }, seconds);
      assert.match(await p.locator('#dialogTitle').innerText(), /欢迎回来/);
      await tap('close');
      await tap('pause');
      const g = await current();
      console.log('Away', seconds, 's, reached chapter', g.era + 1, 'at', g.time, 's, deliveries', g.meta.jobs);
      assert.ok(g.paused);
      assert.equal(await p.locator('#warning').innerText(), '');
      return g;
    };
    const sequence = async (...ids) => {
      for (const id of ids) await tap(id);
    };
    const summary = g => ({
      stamps: g.meta.stamps.toString(2),
      badges: g.meta.badges.toString(2),
      endings: g.meta.endings,
      stories: g.meta.stories,
      solved: g.meta.solved,
      stars: g.meta.stars,
      speedAward: g.meta.trial,
      outputAward: g.meta.peak,
      deliveries: g.meta.jobs,
    });
    if (imported) {
      const input = fs.readFileSync(imported, 'utf8');
      const source = deserialize(input).game;
      assert.ok(source.paused);
      c = await context(browser, [390, 844], true);
      p = await c.newPage();
      await p.goto(ORIGIN);
      // Playwright's simulated offline mode on WPE WebKit also blocks
      // local File reads. The harness still intercepts all external traffic.
      if (name !== 'webkit') await c.setOffline(true);
      await sequence('settings', 'import');
      await p.locator('#file').setInputFiles(imported);
      try {
        await tap('apply');
      } catch (error) {
        await proof('transfer-error');
        console.error(
          'Transfer failed',
          await p.locator('#dialogTitle').innerText(),
          await p.locator('#sheet-msg').textContent(),
          errors
        );
        throw error;
      }
      assert.deepEqual(await current(), source);
      console.log('Imported a complete save through the file picker', summary(source));
      await c.setOffline(true);
      await sequence('speed', 'settings', 'import');
      assert.notEqual((await current()).speed, source.speed);
      await p.fill('#loadText', input);
      await sequence('importText', 'apply');
      assert.deepEqual(await current(), source);
      console.log('Offline text import matches the original game, field for field');
    } else {
      ({ p, c } = await fly(browser));
      await tap('pause');
      await exportGame('after-flight.json');
    }
    if ((await current()).meta.endings !== 7) {
      console.log('Collecting all 24 stamps, installing modules and playing five circuit puzzles.');
      for (let i = 0; i < 5; i++) await tap('scout');
      await sequence('tab:3', 'era:0');
      for (let j = 0; j < QUESTIONS.length; j++) {
        if (j) await tap('browse:' + j);
        await tap('quiz:' + QUESTIONS[j][2]);
      }
      await sequence('close', 'tab:2', 'switch:autoInstall', 'tab:0');
      for (let j = 0; j < 5; j++) {
        if (j) await away(210);
        await tap('circuit');
        for (let a = 0; a < 25 && !(await current()).usedBoard; a++) await tap('turn:-1');
        assert.equal((await current()).meta.solved, j + 1);
        await tap('close');
      }
      console.log('Matching both laboratory objectives.');
      await sequence('tab:4', 'future', 'branch:2', 'trial');
      for (const config of [
        [5, 5, 5, 3, 3, 3],
        [0, 1, 3, 3, 5, 5],
      ]) {
        await tap('trialReset');
        for (const j of config) await tap('adjust:' + j + ':1');
        await tap('recordTrial');
      }
      await tap('close');
      const ending = await away(8 * 3600);
      assert.equal(ending.meta.endings, 4);
      assert.ok(ending.orbit >= 5);
      await tap('tab:1');
      for (const j of [1, 2, 3, 0]) await tap('cfg:profile:' + j);
      await sequence(
        'links',
        'connect:17',
        'trigger:1',
        'slot:1',
        'connect:0',
        'trigger:5',
        'slot:2',
        'connect:16',
        'close'
      );
      const one = await current();
      assert.equal(one.owned, 255);
      console.log('First ending', summary(one));
      for (const branch of [0, 1]) {
        await sequence('tab:4', 'rewind', 'rewindNow', 'tab:4', 'legacy:0', 'future', 'branch:' + branch, 'close');
        const result = await away(28800);
        assert.ok(result.meta.endings & (1 << branch));
      }
    }
    const g = await current();
    const missing = BADGES.filter((_, j) => !(g.meta.badges & (1 << j))).map(([name]) => name);
    assert.deepEqual(missing, []);
    assert.equal(g.meta.stamps, 2 ** 24 - 1);
    assert.equal(g.meta.stories, 255);
    assert.equal(g.meta.endings, 7);
    assert.equal(g.meta.furthest, 23);
    assert.equal(g.meta.runs, 2);
    await sequence('tab:3', 'album');
    assert.equal(await p.locator('.album-frame:disabled').count(), 0);
    await proof('collector-album');
    await sequence('close', 'tab:4');
    for (let i = 0; i < 3; i++) await sequence('end:' + i, 'close');
    await proof('collector-endings');
    const roundTrip = await exportGame(imported ? 're-export.json' : 'collector.json');
    assert.deepEqual(g, roundTrip);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('PASS · Complete collection and transfer', summary(g));
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
