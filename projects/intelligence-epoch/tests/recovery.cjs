// Measure synchronous catch-up work and check repeated saturated saves.
// The test supplies time gaps only. Everything else runs inside index.html.
const assert = require('node:assert/strict');
const { launch, context, KEY, ORIGIN, errors, requests } = require('./harness.cjs');
(async () => {
  const { deserialize } = await import('../src/storage.js');
  const browser = await launch();
  try {
    const ctx = await context(browser, [390, 844], true),
      p = await ctx.newPage();
    await p.goto(ORIGIN);
    await ctx.setOffline(true);
    const durations = [];
    let last = null;
    for (let i = 0; i < 12; i++) {
      const { ms, raw } = await p.evaluate(key => {
        const now = Date.now;
        window.dispatchEvent(new Event('pagehide'));
        Date.now = () => now() + 8 * 3600 * 1000;
        const start = performance.now();
        window.dispatchEvent(new Event('pageshow'));
        return { ms: performance.now() - start, raw: localStorage.getItem(key) };
      }, KEY);
      const g = deserialize(raw).game;
      assert.ok(g.won && g.orbit > 40 && g.time >= (i + 1) * 28800);
      if (last) assert.ok(g.meta.jobs > last.meta.jobs);
      assert.ok(g.cash <= 1e14);
      last = g;
      durations.push(ms);
      assert.ok(await p.locator('#dialog[open]').isVisible());
      await p.locator('.modal-head [data-do="close"]').tap();
      assert.equal(await p.locator('#warning').innerText(), '');
    }
    assert.deepEqual(last.ranks, [40, 40, 40]);
    assert.equal(last.cash, 1e14);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log({
      hours: 96,
      totalOrders: last.meta.jobs,
      completed: last.completed,
      money: last.cash,
      firstMs: Math.round(durations[0]),
      maxMs: Math.round(Math.max(...durations)),
      meanMs: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
    });
    console.log('PASS · 12 simulated returns with 8 hours away per return.');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
