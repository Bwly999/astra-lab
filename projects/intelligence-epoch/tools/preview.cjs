// Reproduce the illustrations used by the README from the shipped game.
// Freeze only the presentation clock. The future fixture comes from a full
// deterministic production run with the game's own chapter transitions.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { launch, context, ORIGIN, KEY, errors, requests, payload } = require('../tests/harness.cjs');

(async () => {
  const { atEra } = await import('../tests/examples.mjs');
  const { serialize } = await import('../src/storage.js');
  const root = path.join(__dirname, '..');
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  const browser = await launch();
  const date = new Date('2026-12-21T12:00:00Z');
  async function boot(size, density, era) {
    const ctx = await context(browser, size, era !== undefined, density);
    const p = await ctx.newPage();
    p.setDefaultTimeout(10000);
    // Establish a fresh storage origin, then align the simulated scheduler
    // to a frame boundary before the game starts drawing the room.
    await p.route(ORIGIN, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await p.goto(ORIGIN);
    await ctx.setOffline(true);
    await p.clock.install({ time: date });
    await p.clock.pauseAt(new Date(date.getTime() + 1000));
    const offset = await p.evaluate(() => performance.now() % 16);
    await p.clock.runFor(16 - offset);
    if (era !== undefined) {
      await p.evaluate(
        ([key, save]) => localStorage.setItem(key, save),
        [KEY, serialize(atEra(era), date.getTime() + 1000)]
      );
    }
    await p.setContent(payload.toString('utf8'));
    await p.clock.runFor(5300);
    assert.match(await p.locator('#chapter').innerText(), era === undefined ? /符号黎明/ : /潮汐工场/);
    return p;
  }
  async function snap(p, file) {
    await p.screenshot({ path: path.join(root, file), animations: 'disabled' });
    console.log('Captured', file);
  }
  try {
    const desktop = await boot([1366, 820], 2);
    await snap(desktop, 'preview.png');
    const p = await boot([390, 844], 1, 19);
    const tap = async id => {
      await p
        .locator('[data-do="' + id + '"]:visible')
        .last()
        .tap();
      await p.clock.runFor(240);
    };
    await snap(p, 'docs/coast.png');
    await tap('tab:3');
    await tap('gallery');
    await snap(p, 'docs/gallery.png');
    await tap('trial');
    for (const j of [5, 5, 5, 3, 3, 3]) await tap('adjust:' + j + ':1');
    await snap(p, 'docs/trial.png');
    await tap('traceChart');
    await snap(p, 'docs/trace.png');
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
