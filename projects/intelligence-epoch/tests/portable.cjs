// Simulate a standalone reader that permits JavaScript but provides no
// origin, service, automatic storage or network. Only the UI moves the save.
const assert = require('node:assert/strict');
const { launch, context, errors, requests, payload } = require('./harness.cjs');
const tap = (p, id) =>
  p
    .locator('[data-do="' + id + '"]:visible')
    .last()
    .tap();

(async () => {
  const { deserialize } = await import('../src/storage.js');
  const browser = await launch();
  try {
    async function openBlank() {
      const c = await context(browser, [360, 740], true);
      const p = await c.newPage();
      p.setDefaultTimeout(4500);
      await c.setOffline(true);
      await p.setContent(payload.toString('utf8'), { waitUntil: 'domcontentloaded' });
      await p.locator('#task .task-title').waitFor({ state: 'visible' });
      assert.equal(await p.evaluate(() => location.origin), 'null');
      assert.match(await p.locator('#warning').innerText(), /导出/);
      return p;
    }
    async function exportText(p) {
      await tap(p, 'settings');
      await tap(p, 'export');
      return p.inputValue('#outText');
    }
    const first = await openBlank();
    await tap(first, 'speed');
    await tap(first, 'speed');
    await first.waitForTimeout(850);
    await tap(first, 'pause');
    const text = await exportText(first);
    const original = deserialize(text).game;
    assert.ok(original.paused && original.speed === 4 && original.time >= 2);
    await first.context().close();
    const second = await openBlank();
    await tap(second, 'settings');
    await tap(second, 'import');
    await second.fill('#loadText', text);
    await tap(second, 'importText');
    await tap(second, 'apply');
    assert.deepEqual(deserialize(await exportText(second)).game, original);
    await second.context().close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('PASS · text recovery offline in a new context without storage');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
