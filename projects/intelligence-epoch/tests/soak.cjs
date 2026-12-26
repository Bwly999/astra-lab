// Real-time play-through. Only the speed button is used. No game internals,
// time APIs or RAF callbacks are replaced. Logs read the normal autosave.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { launch, context, reports, ORIGIN, KEY, errors, requests } = require('./harness.cjs');
const speed = Number(process.env.SPEED || 1);
const limit = Number(process.env.DURATION || (speed === 8 ? 1650 : 1200));
const phone = process.env.PHONE === '1';
assert.ok([1, 2, 4, 8].includes(speed) && limit > 0 && limit <= 18000);
(async () => {
  const { deserialize } = await import('../src/storage.js');
  const browser = await launch();
  try {
    const env = await context(browser, phone ? [390, 844] : [1366, 820], phone);
    const p = await env.newPage();
    await p.goto(ORIGIN);
    await p.locator('#task strong').waitFor({ state: 'visible' });
    await env.setOffline(true);
    for (let i = 1; i < speed; i *= 2) {
      if (phone) await p.tap('#speed');
      else await p.click('#speed');
    }
    await p.evaluate(() => {
      const stats = (window.sampleStats = { frames: 0, long: [], start: performance.now() });
      if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        const obs = new PerformanceObserver(list => {
          for (const e of list.getEntries()) stats.long.push(Math.round(e.duration));
        });
        obs.observe({ type: 'longtask', buffered: true });
      }
      function frame() {
        stats.frames++;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const start = Date.now(),
      records = [];
    let previous = -1,
      lastShot = -1;
    const method = phone ? 'touch' : 'desktop',
      id = method + '-' + speed + 'x';
    for (let n = 0; n <= Math.ceil(limit / 15); n++) {
      const due = Math.min(limit, n * 15);
      const wait = due * 1000 - (Date.now() - start);
      if (wait > 0) await p.waitForTimeout(wait);
      const state = await p.evaluate(key => {
        const g = window.sampleStats;
        return {
          raw: localStorage.getItem(key),
          clock: document.querySelector('#clock').innerText,
          warning: document.querySelector('#warning').innerText,
          title: document.querySelector('#chapter .ch-title').innerText,
          frames: g.frames,
          longTasks: g.long.length,
          longest: Math.max(0, ...g.long),
          heap: performance.memory?.usedJSHeapSize || null,
          seconds: (performance.now() - g.start) / 1000,
        };
      }, KEY);
      const game = deserialize(state.raw).game;
      delete state.raw;
      Object.assign(state, {
        era: game.era,
        completed: game.completed,
        autos: game.meta.autos,
        secondsSaved: game.time,
        ranks: game.ranks,
        won: game.won,
        victoryTime: game.meta.best,
        endings: game.meta.endings,
      });
      assert.ok(game.time >= previous);
      if (due >= 30)
        assert.ok(
          Math.abs(due * speed - game.time) < speed * 16,
          'simulation clock drift ' + due + '/' + game.time
        );
      previous = game.time;
      assert.equal(game.speed, speed);
      assert.equal(state.warning, '');
      assert.deepEqual(errors, []);
      assert.deepEqual(requests, []);
      if (game.era !== lastShot || game.won || due % 300 === 0) {
        console.log(due, JSON.stringify(state));
        lastShot = game.era;
        await p.screenshot({ path: path.join(reports, id + '-' + due + '.png') });
      }
      records.push(state);
      fs.writeFileSync(path.join(reports, id + '.json'), JSON.stringify(records, null, 2));
      if (game.won || due === limit) break;
    }
    const end = records.at(-1);
    if (speed === 8 && limit >= 1650) assert.ok(end.won);
    if (speed === 1 && limit >= 1200) assert.ok(end.era >= 8);
    console.log(
      'PASS',
      id,
      'in',
      end.seconds.toFixed(1),
      's. Page RAF/s',
      (end.frames / end.seconds).toFixed(1),
      'errors',
      errors.length
    );
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
