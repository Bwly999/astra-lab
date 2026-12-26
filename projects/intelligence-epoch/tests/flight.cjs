// Drive an entire 30-second run from the visible canvas, using touch events.
// The controller looks for the nearest gold star. It never reads the flight
// object, changes scores, or moves the clock.
const assert = require('node:assert/strict');
const path = require('node:path');
const { launch, context, reports, ORIGIN, KEY, errors, requests } = require('./harness.cjs');
async function fly(br) {
  const c = await context(br, [390, 844], true);
  const p = await c.newPage();
  await p.goto(ORIGIN);
  await c.setOffline(true);
  const tap = async id =>
    p
      .locator('[data-do="' + id + '"]:visible')
      .last()
      .tap();
  await tap('tab:3');
  await tap('gallery');
  await tap('work:17');
  await tap('demo:2');
  const art = p.locator('#demo');
  await art.scrollIntoViewIfNeeded();
  const start = Date.now();
  let last = 0,
    touches = 0,
    record = 0;
  while (!record && Date.now() - start < 45000) {
    const star = await art.evaluate(el => {
      const { width: w, height: h } = el,
        ctx = el.getContext('2d');
      const data = ctx.getImageData(0, 0, w, h).data;
      for (let x = 65; x < 200; x++)
        for (let y = 33; y < 172; y++) {
          const i = (y * w + x) * 4;
          if (data[i] > 240 && data[i + 1] > 182 && data[i + 2] < 204) return y;
        }
      return 0;
    });
    if (star && Math.abs(star - last) > 8) {
      const r = await art.boundingBox();
      await p.touchscreen.tap(r.x + 0.2 * r.width, r.y + (star / 182) * r.height);
      last = star;
      touches++;
    }
    await p.waitForTimeout(110);
    if (Date.now() - start > 29200) {
      record = await p.evaluate(key => JSON.parse(localStorage.getItem(key)).game.meta.stars, KEY);
    }
  }
  await p.screenshot({ path: path.join(reports, 'flight-finished.png') });
  const meta = await p.evaluate(key => JSON.parse(localStorage.getItem(key)).game.meta, KEY);
  console.log({ capturedStars: record, touches, elapsed: (Date.now() - start) / 1000 });
  assert.ok(record >= 8);
  assert.ok(meta.badges & (1 << 6));
  assert.ok(touches >= 8);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  await tap('close');
  await tap('tab:4');
  assert.ok((await p.locator('#panel').innerText()).includes('再次起飞'));
  console.log('PASS · completed the flight by touch and saved the badge');
  return { c, p };
}
module.exports = { fly };
if (require.main === module)
  (async () => {
    const br = await launch();
    try {
      await fly(br);
    } finally {
      await br.close();
    }
  })().catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
