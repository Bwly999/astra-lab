/* Run npm run browser. Set BROWSER=firefox or webkit and optionally BROWSER_EXECUTABLE.
   The only routed document is the exact built file in memory. No server or live API is used. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  launch,
  context: makeContext,
  reports,
  ORIGIN,
  KEY,
  errors,
  requests,
  payload,
  name,
} = require('./harness.cjs');
const shot = async (p, fn) => p.screenshot({ path: path.join(reports, fn + '.png'), animations: 'disabled' });
const data = p => p.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const action = (p, id) => p.locator('[data-do="' + id + '"]:visible').last();
const go = (p, id) => action(p, id).click({ timeout: 3500 });
const tap = (p, id) => action(p, id).tap({ timeout: 3500 });
const expectVisible = async (p, selector) =>
  p.locator(selector).first().waitFor({ state: 'visible', timeout: 3500 });
const read = p => p.locator('#modal').innerText();
const close = p => go(p, 'close');
const wait = p => p.waitForTimeout(120);

(async () => {
  const { createGame, step } = await import('../src/engine.js');
  const { serialize, deserialize, SAVE_KEYS } = await import('../src/storage.js');
  const { QUESTIONS } = await import('../src/questions.js');
  const browser = await launch();
  const context = (...args) => makeContext(browser, ...args);
  try {
    async function start(c, store = {}, deny = false) {
      const p = await c.newPage();
      p.setDefaultTimeout(4000);
      if (Object.keys(store).length || deny) {
        await p.addInitScript(
          ({ store, deny }) => {
            if (deny)
              Object.defineProperty(window, 'localStorage', {
                get() {
                  throw new DOMException('Denied', 'SecurityError');
                },
              });
            else if (!sessionStorage.getItem('installed')) {
              for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v);
              sessionStorage.setItem('installed', '1');
            }
          },
          { store, deny }
        );
      }
      await p.goto(ORIGIN);
      await expectVisible(p, '#task .task-title');
      return p;
    }
    async function responsive(p, tag) {
      const overflow = await p.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll(
          '.res-body,.cost,.task-title,.ch-title,.item-h,.device-line,.conditions,.focus,.resource,.task,.process,.lane,.triggers,.listrow,.timeline-row,.modal,.picks,.tagged,.journal,.nav,.condition,.note,.stat,.glassbtn,.chapter'
        )) {
          if (el.clientWidth && el.scrollWidth > el.clientWidth + 4)
            bad.push([el.className, el.scrollWidth - el.clientWidth, el.innerText]);
          if (el.matches('.cost') && el.offsetHeight > 50)
            bad.push(['price wraps', el.offsetHeight, el.innerText]);
        }
        for (const el of document.querySelectorAll('[class]'))
          if (/[<>"]/.test(el.getAttribute('class'))) bad.push(['markup in class', el.getAttribute('class')]);
        return { body: document.documentElement.scrollWidth - innerWidth, bad };
      });
      assert.ok(overflow.body <= 1, tag + ' body exceeds viewport');
      assert.deepEqual(overflow.bad, [], tag + ' inner overflow ' + JSON.stringify(overflow.bad));
      assert.doesNotMatch(await p.locator('body').innerText(), /NaN|Infinity|undefined|\[object Object\]/);
    }
    async function stageState(i) {
      const g = createGame(57813);
      while (g.era < i && g.time < 28000) step(g);
      assert.equal(g.era, i);
      return g;
    }
    console.log('1. First run, purchases, tabs, choices, pause, sound');
    const c = await context();
    const p = await start(c);
    await p.waitForTimeout(1100);
    await shot(p, 'workshop');
    await go(p, 'focus');
    assert.ok((await data(p)).game.focus > 0);
    await go(p, 'buy:2');
    assert.equal((await data(p)).game.levels[2], 2);
    await go(p, 'pause');
    const pauseAt = (await data(p)).game.time;
    await p.waitForTimeout(650);
    await go(p, 'sound');
    assert.equal((await data(p)).game.time, pauseAt);
    await go(p, 'sound');
    await go(p, 'tab:1');
    await go(p, 'cfg:voltage:0');
    await go(p, 'cfg:policy:1');
    await go(p, 'chain');
    assert.match(await read(p), /算力/);
    await close(p);
    await go(p, 'tab:2');
    await go(p, 'switch:autoStudy');
    await go(p, 'switch:autoInstall');
    assert.equal((await data(p)).game.autoInstall, true);
    await go(p, 'switch:autoInstall');
    await p.selectOption('#priority', '4');
    assert.equal((await data(p)).game.priority, 4);
    assert.equal((await data(p)).game.autoStudy, false);
    await go(p, 'switch:autoStudy');
    await go(p, 'tab:3');
    await go(p, 'album');
    assert.equal(await p.locator('.album-frame:disabled').count(), 23);
    const [post] = await Promise.all([p.waitForEvent('download'), go(p, 'postcard')]);
    assert.equal(post.suggestedFilename(), 'Intelligence-Epoch-01.png');
    const photoPath = path.join(reports, 'postcard.png');
    await post.saveAs(photoPath);
    const bytes = fs.readFileSync(photoPath);
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
    assert.equal(bytes.readUInt32BE(16), 1536);
    assert.equal(bytes.readUInt32BE(20), 1200);
    await close(p);
    await go(p, 'gallery');
    await wait(p);
    await shot(p, 'gallery');
    for (const [id, ext] of [
      [11, '.csv'],
      [14, '.pptx'],
      [16, '.csv'],
      [17, '.obj'],
    ]) {
      await go(p, 'work:' + id);
      await responsive(p, 'export ' + id);
      const [gift] = await Promise.all([p.waitForEvent('download'), go(p, 'souvenir:' + id)]);
      assert.ok(gift.suggestedFilename().endsWith(ext));
      const target = path.join(reports, gift.suggestedFilename());
      await gift.saveAs(target);
      assert.ok(fs.statSync(target).size > 100);
      await go(p, 'back');
    }
    await close(p);
    await go(p, 'era:17');
    assert.match(await read(p), /受邀/);
    await go(p, 'demo:1');
    await wait(p);
    await shot(p, 'voyager');
    await go(p, 'demo:2');
    await p.keyboard.down('ArrowUp');
    await wait(p);
    await p.keyboard.up('ArrowUp');
    await shot(p, 'flight');
    await go(p, 'quiz:0');
    assert.match(await read(p), /再看看/);
    await go(p, 'quiz:2');
    assert.equal((await data(p)).game.meta.stamps, 1 << 17);
    await close(p);
    await go(p, 'tab:4');
    await go(p, 'future');
    await go(p, 'branch:0');
    await go(p, 'trial');
    assert.match(await read(p), /十倍|对照|2026 基线/);
    for (const j of [5, 5, 5, 3, 3, 3]) await go(p, 'adjust:' + j + ':1');
    await go(p, 'recordTrial');
    assert.ok((await data(p)).game.meta.trial >= 400);
    await shot(p, 'trial');
    await go(p, 'traceChart');
    await p.locator('#trace-slider').focus();
    await p.keyboard.press('Home');
    assert.match(await p.locator('#sample-time').innerText(), /^0 \/ 360/);
    await p.keyboard.press('ArrowRight');
    assert.match(await p.locator('#sample-time').innerText(), /^6 \/ 360/);
    await p.keyboard.press('End');
    for (const n of [0, 1, 2, 3, 4, 5]) {
      await go(p, 'metric:' + n);
      await responsive(p, 'plot ' + n);
      assert.equal(await p.locator('svg.trial-chart polyline').count(), 4);
    }
    await go(p, 'back');
    assert.equal((await data(p)).game.meta.trial, 440);
    await go(p, 'trace:0');
    await go(p, 'trialReset');
    for (const j of [0, 1, 3, 3, 5, 5]) await go(p, 'adjust:' + j + ':1');
    await go(p, 'recordTrial');
    const best = (await data(p)).game.meta;
    assert.equal(best.peak, 684);
    assert.equal(best.trial, 440);
    assert.equal((best.badges >> 14) & 3, 3);
    await go(p, 'recall:0');
    assert.match(await read(p), /4\.40× · 521 分/);
    await go(p, 'recall:1');
    assert.match(await read(p), /4\.36× · 684 分/);
    await go(p, 'back');
    await close(p);
    assert.equal((await data(p)).game.branch, 0);
    await go(p, 'tab:0');
    await go(p, 'expand');
    assert.ok(await p.locator('body.zoom').count());
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('body.zoom').count(), 0);
    for (const x of [
      'unit:0',
      'unit:1',
      'unit:2',
      'unit:3',
      'machine:2',
      'energy',
      'reliable',
      'study',
      'help',
      'credits',
      'log',
    ]) {
      await go(p, x);
      await responsive(p, x);
      await close(p);
    }
    await go(p, 'circuit');
    await go(p, 'turn:0');
    await go(p, 'resetBoard');
    for (let j = 0; j < 10 && !(await data(p)).game.usedBoard; j++) await go(p, 'turn:-1');
    assert.equal((await data(p)).game.usedBoard, true);
    await close(p);
    await go(p, 'tab:2');
    await go(p, 'module:0');
    assert.equal((await data(p)).game.owned, 1);
    await go(p, 'tab:0');

    console.log('2. Download, upload, snapshots, reset, malformed input and recovery');
    await go(p, 'settings');
    await go(p, 'snapshot');
    await go(p, 'export');
    const [download] = await Promise.all([p.waitForEvent('download'), go(p, 'download')]);
    const exportPath = path.join(reports, 'test-save.json');
    await download.saveAs(exportPath);
    const original = fs.readFileSync(exportPath, 'utf8');
    const backup = deserialize(original);
    assert.equal(backup.game.levels[2], 2);
    assert.ok(backup.game.paused);
    await close(p);
    await go(p, 'speed');
    assert.equal((await data(p)).game.speed, 2);
    await go(p, 'settings');
    await go(p, 'restore:2');
    await go(p, 'apply');
    assert.equal((await data(p)).game.speed, 1);
    await go(p, 'settings');
    await go(p, 'reset');
    await go(p, 'erase');
    assert.match(await p.locator('#sheet-msg').innerText(), /重置/);
    await p.fill('#resetWord', '重置');
    await go(p, 'erase');
    assert.equal((await data(p)).game.levels[2], 1);
    assert.equal(await p.evaluate(k => localStorage.getItem(k), SAVE_KEYS[2]), null);
    await go(p, 'settings');
    await go(p, 'import');
    await p.fill('#loadText', '{"format":"not-a-save"}');
    await go(p, 'importText');
    assert.match(await p.locator('#sheet-msg').innerText(), /未改动/);
    await p.locator('#file').setInputFiles(exportPath);
    await expectVisible(p, '[data-do=apply]');
    await go(p, 'apply');
    assert.deepEqual((await data(p)).game, backup.game);
    await p.reload();
    await expectVisible(p, '#task .task-title');
    assert.equal((await data(p)).game.time, pauseAt);
    await go(p, 'pause');
    await go(p, 'speed');
    await go(p, 'speed');
    await go(p, 'speed');
    await p.waitForTimeout(950);
    await go(p, 'pause');
    assert.ok((await data(p)).game.time >= pauseAt + 4.5);
    await c.close();

    console.log('3. Phone touch, navigation, dated milestones and interactive outputs');
    const phone = await context([390, 844], true);
    const pp = await start(phone);
    await tap(pp, 'focus');
    await tap(pp, 'buy:0');
    await tap(pp, 'pause');
    await shot(pp, 'phone');
    assert.equal((await data(pp)).game.levels[0], 2);
    await tap(pp, 'tab:1');
    await tap(pp, 'cfg:policy:2');
    assert.equal((await data(pp)).game.policy, 2);
    await tap(pp, 'tab:3');
    await tap(pp, 'gallery');
    await shot(pp, 'gallery-mobile');
    await tap(pp, 'work:16');
    await tap(pp, 'demo:2');
    await responsive(pp, 'science card');
    await shot(pp, 'science-mobile');
    await close(pp);
    await tap(pp, 'era:8');
    assert.match(await read(pp), /babbage/);
    for (let i = 0; i < 4; i++) await tap(pp, 'demo:' + i);
    await close(pp);
    await tap(pp, 'era:17');
    await tap(pp, 'demo:2');
    const canvasBox = await pp.locator('#demo').boundingBox();
    await pp.touchscreen.tap(canvasBox.x + 45, canvasBox.y + 82);
    await shot(pp, 'phone-flight');
    await close(pp);
    await tap(pp, 'tab:2');
    await tap(pp, 'switch:autoBuild');
    assert.equal((await data(pp)).game.autoBuild, false);
    await tap(pp, 'tab:4');
    await tap(pp, 'future');
    await tap(pp, 'trial');
    await tap(pp, 'adjust:5:1');
    await tap(pp, 'trace:0');
    await tap(pp, 'trace:3');
    await shot(pp, 'trial-mobile');
    await pp.setViewportSize({ width: 320, height: 678 });
    await responsive(pp, 'trial small');
    await tap(pp, 'traceChart');
    const slider = await pp.locator('#trace-slider').boundingBox();
    await pp.touchscreen.tap(slider.x + slider.width * 0.6, slider.y + slider.height / 2);
    assert.ok(Number(await pp.inputValue('#trace-slider')) < 58);
    await tap(pp, 'metric:4');
    await responsive(pp, 'plot mobile');
    await shot(pp, 'plot-mobile');
    await close(pp);
    await tap(pp, 'tab:0');
    for (const w of [
      320, 360, 375, 390, 414, 430, 540, 680, 768, 900, 901, 960, 1024, 1140, 1142, 1280, 1440, 1680,
    ]) {
      await pp.setViewportSize({ width: w, height: 850 });
      await responsive(pp, 'viewport ' + w);
    }
    await phone.close();

    console.log('4. Offline cap, clock reversal, storage isolation, previous copy');
    for (const kind of ['gap', 'clock', 'fallback', 'blocked', 'unavailable']) {
      const test = await context();
      const g = createGame(9561),
        now = Date.now();
      const store =
        kind === 'fallback'
          ? { [KEY]: 'invalid', [SAVE_KEYS[1]]: serialize(g, now - 300000) }
          : kind === 'blocked'
            ? { [KEY]: 'invalid' }
            : { [KEY]: serialize(g, now + (kind === 'clock' ? 7200000 : -86400000)) };
      const page = await start(test, store, kind === 'unavailable');
      if (kind === 'unavailable' || kind === 'blocked') {
        assert.ok(await page.locator('#warning').isVisible());
        if (kind === 'blocked')
          assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY), 'invalid');
        await go(page, 'settings');
        await go(page, 'export');
        assert.ok(deserialize(await page.inputValue('#outText')));
      } else {
        const current = (await data(page)).game;
        if (kind === 'gap') {
          assert.equal(current.time, 28800);
          assert.ok(current.won);
          assert.match(await read(page), /8 小时/);
          await shot(page, 'offline');
          await go(page, 'album:0');
          assert.equal(await page.locator('.album-frame:disabled').count(), 0);
          await go(page, 'photo:18');
          assert.equal(await page.locator('#modal .between [data-do="photo:19"]').count(), 1);
          await wait(page);
          const [gift] = await Promise.all([page.waitForEvent('download'), go(page, 'postcard')]);
          await gift.saveAs(path.join(reports, 'postcard-19.png'));
          await page.setViewportSize({ width: 320, height: 680 });
          await responsive(page, 'album small');
          await shot(page, 'album-mobile');
          await go(page, 'photo:23');
          await close(page);
          await go(page, 'tab:4');
          await go(page, 'rewind');
          await go(page, 'rewindNow');
          assert.equal((await data(page)).game.meta.runs, 1);
          await go(page, 'tab:3');
          await go(page, 'album');
          assert.equal(await page.locator('.album-frame:disabled').count(), 0);
          await close(page);
          await go(page, 'tab:4');
          await go(page, 'legacy:0');
          assert.equal((await data(page)).game.meta.legacy[0], 1);
        } else if (kind === 'clock') {
          assert.equal(current.time, 0);
          assert.match(await read(page), /回退/);
          assert.ok((await data(page)).at > Date.now() + 6000000);
          await close(page);
          await go(page, 'settings');
          await go(page, 'calibrate');
          await go(page, 'setTime');
          assert.ok((await data(page)).at <= Date.now() + 2000);
          assert.equal(await page.isVisible('#warning'), false);
          await close(page);
          await page.reload();
          await expectVisible(page, '#task .task-title');
          assert.ok((await data(page)).game.time < 15);
        } else assert.ok(current.era >= 3);
      }
      await test.close();
    }
    const shared = await context();
    const one = await start(shared);
    await go(one, 'pause');
    const two = await start(shared);
    await go(two, 'speed');
    await expectVisible(one, '#warning:not([hidden])');
    await go(one, 'settings');
    await go(one, 'takeover');
    await go(one, 'force');
    assert.equal((await data(one)).game.speed, 1);
    await shared.close();

    console.log('5. All 24 eras, wire controls, long values, screenshot review');
    const full = await context([1440, 900]);
    const timeline = await start(full);
    await go(timeline, 'pause');
    await go(timeline, 'tab:3');
    await go(timeline, 'era:0');
    for (let i = 0; i < 24; i++) {
      if (i) await go(timeline, 'browse:' + i);
      await expectVisible(timeline, '#demo');
      await go(timeline, 'demo:1');
      await responsive(timeline, 'card ' + i);
      await timeline
        .locator('#demo')
        .screenshot({ path: path.join(reports, 'demo-' + String(i).padStart(2, '0') + '.png') });
      await go(timeline, 'quiz:' + QUESTIONS[i][2]);
    }
    assert.equal((await data(timeline)).game.meta.stamps, 2 ** 24 - 1);
    await full.close();
    for (const i of [5, 8, 13, 17, 18, 20, 21, 23]) {
      const fctx = await context([1366, 840]);
      const g = await stageState(i);
      g.paused = true;
      g.cash = Math.min(g.cash + 1e11, 1e14);
      const page = await start(fctx, { [KEY]: serialize(g) });
      await shot(page, 'era-' + i);
      for (const w of [320, 390, 430, 970, 1142, 1366]) {
        await page.setViewportSize({ width: w, height: 900 });
        await responsive(page, 'era ' + i + ' @' + w);
      }
      await go(page, 'tab:1');
      if (i >= 11) {
        await go(page, 'rd');
        await go(page, 'cfg:allocation:2');
        await close(page);
      }
      await go(page, 'cfg:context:1');
      if (i >= 8) for (const n of [1, 2, 3, 0]) await go(page, 'cfg:profile:' + n);
      if (i >= 13) await go(page, 'cfg:depth:1');
      await go(page, 'tab:0');
      await go(page, 'pause');
      await page.waitForTimeout(750);
      assert.ok((await data(page)).game.context);
      await fctx.close();
    }
    console.log('6. Conditional switches, commissioned products and linked production');
    for (const mobile of [false, true]) {
      const size = mobile ? [390, 850] : [1390, 850];
      const pc = await context(size, mobile),
        g = await stageState(18);
      const page = await start(pc, { [KEY]: serialize(g) });
      const click = id => (mobile ? tap(page, id) : go(page, id));
      await click('tab:1');
      await responsive(page, 'live network');
      if (!mobile) await shot(page, 'network');
      await click('chain');
      await click('machine:3');
      await click('back');
      assert.match(await read(page), /对外服务/);
      await click('links');
      await click('connect:17');
      await click('trigger:1');
      await click('slot:1');
      await click('connect:0');
      await click('trigger:5');
      await click('slot:2');
      await click('connect:16');
      assert.deepEqual((await data(page)).game.links, [17, 0, 16]);
      assert.deepEqual((await data(page)).game.triggers, [1, 5, 0]);
      await page.locator('#modal').evaluate(el => (el.scrollTop = 0));
      await shot(page, mobile ? 'phone-links' : 'links');
      for (const w of mobile ? [320, 390, 440] : [967, 1400]) {
        await page.setViewportSize({ width: w, height: size[1] });
        await responsive(page, 'links width ' + w);
      }
      const chips = (await data(page)).game.chips;
      await click('connect:-1');
      await click('connect:16');
      assert.equal((await data(page)).game.chips, chips);
      await close(page);
      await click('rd');
      await click('cfg:direction:1');
      assert.equal((await data(page)).game.direction, 1);
      await click('cfg:direction:3');
      await close(page);
      await click('tab:0');
      await click('focus');
      await click('pause');
      // WebKit and Firefox reject HTTP navigations in offline mode before
      // route interception. Establish a blank same-origin document, then
      // inject only the standalone HTML bytes with networking disabled.
      let reader = page;
      if (name !== 'chromium') {
        reader = await pc.newPage();
        await reader.route(ORIGIN, r =>
          r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Offline fixture</title>' })
        );
        await reader.goto(ORIGIN);
        await page.close();
      }
      await pc.setOffline(true);
      if (name === 'chromium') await reader.reload();
      else await reader.setContent(payload.toString('utf8'));
      await expectVisible(reader, '#task .task-title');
      assert.deepEqual((await data(reader)).game.links, [17, 0, 16]);
      await go(reader, 'tab:1');
      assert.match(await reader.locator('#panel').innerText(), /成果回用/);
      await pc.close();
    }
    console.log('7. Visibility checkpoints are idempotent, even on repeated lifecycle events');
    const vis = await context(),
      v = await start(vis);
    await go(v, 'speed');
    await go(v, 'speed');
    await go(v, 'speed');
    await v.evaluate(() => {
      const now = Date.now;
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pagehide'));
      Date.now = () => now() + 305000;
      window.dispatchEvent(new Event('pageshow'));
      window.dispatchEvent(new Event('pageshow'));
    });
    await expectVisible(v, '#dialog[open]');
    const visible = (await data(v)).game;
    assert.ok(visible.time >= 305 && visible.time < 320);
    assert.equal(visible.speed, 8);
    assert.match(await read(v), /5分05秒/);
    await vis.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('PASS · no page errors or secondary network requests');
  } finally {
    await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
