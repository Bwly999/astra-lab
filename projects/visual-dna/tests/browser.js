'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse } = require('@babel/parser');
const { launch, projectURL } = require('../scripts/browser');
const { localServer } = require('../scripts/serve');
const V = require('..');
require('../src/zip.js');
const work = path.resolve('.work/tests');
const compact = (s) => s.replace(/\s/gu, '');

async function download(page, ext) {
  await page.click('#export');
  const pending = page.waitForEvent('download');
  await page.click('[data-file="' + ext + '"]');
  const file = await pending;
  const name = 'visual-dna.' + ext;
  assert.equal(file.suggestedFilename(), name);
  await file.saveAs(path.join(work, name));
  const bytes = await fs.readFile(path.join(work, name));
  assert.ok(bytes.length > 100, 'empty download for ' + ext);
  return bytes;
}
async function access(page, label) {
  const violations = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return violations.map((v) => [v.id, v.nodes.slice(0, 4).map((n) => [n.target, n.failureSummary])]);
  });
  assert.deepEqual(violations, [], label + ': ' + JSON.stringify(violations));
}
async function content(page, brief) {
  const rows = await page
    .locator('#output text')
    .evaluateAll((nodes) => nodes.map((n) => [n.dataset.field, n.textContent]));
  for (const [key, value] of Object.entries(V.fields(brief))) {
    assert.equal(
      compact(
        rows
          .filter((r) => r[0] === key)
          .map((r) => r[1])
          .join('')
      ),
      compact(value),
      key
    );
  }
}
async function geometry(page) {
  const report = await page.evaluate(() => {
    const v = window.VisualDNA;
    const fixture = document.createElement('div');
    Object.assign(fixture.style, { visibility: 'hidden', position: 'fixed', left: 0, top: 0 });
    document.body.append(fixture);
    const faults = [];
    let runs = 0,
      frames = 0;
    for (const sample of v.samples)
      for (const brief of Object.values(v.briefs))
        for (const format of Object.keys(v.formats)) {
          const m = v.compose(sample.dna, brief, format);
          // Use the actual browser SVG renderer, including its fallback font metrics.
          fixture.innerHTML = v.toSVG(m);
          const texts = [...fixture.querySelectorAll('[data-field]')];
          if (texts.length !== m.lines.length) faults.push([sample.id, format, 'missing text element']);
          for (const [i, text] of texts.entries()) {
            const bounds = text.getBBox();
            const { x, y, width, height } = bounds;
            if (
              ![x, y, width, height].every(Number.isFinite) ||
              width <= 0 ||
              height <= 0 ||
              x < -1 ||
              y < -1 ||
              x + width > m.width + 1 ||
              y + height > m.height + 1
            ) {
              faults.push([sample.id, format, text.dataset.field, 'bounds', x, y, width, height]);
            }
            if (text.textContent !== m.lines[i].text) faults.push([sample.id, format, 'text mismatch']);
            for (const a of m.artwork) {
              const overlapX = Math.min(x + width, a.x + a.width) - Math.max(x, a.x);
              const overlapY = Math.min(y + height, a.y + a.height) - Math.max(y, a.y);
              if (overlapX > 1 && overlapY > 1)
                faults.push([sample.id, format, text.dataset.field, 'art overlap', overlapX, overlapY]);
            }
            runs++;
          }
          frames++;
        }
    fixture.remove();
    return { frames, runs, count: faults.length, faults: faults.slice(0, 10) };
  });
  console.log('Browser SVG bounds', report);
  assert.equal(report.count, 0);
}

async function desktop(page) {
  await page.goto(projectURL());
  await page.waitForSelector('#source img', { state: 'attached' });
  await page.addScriptTag({ url: projectURL('node_modules/axe-core/axe.min.js') });
  await page.evaluate(() => document.fonts.ready);
  await access(page, 'initial screen');
  assert.equal(await page.locator('.preset').count(), 12);
  assert.ok(await page.locator('.preset img').evaluateAll((images) => images.every((img) => img.naturalWidth > 0)));
  await content(page, V.briefs.exhibition);
  const initial = await page.locator('#output').innerHTML();
  for (const [i, sample] of V.samples.entries()) {
    await page.getByRole('button', { name: sample.name, exact: true }).click();
    await page.locator('#source img').waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-bind="art.motif"]').inputValue(), sample.dna.art.motif);
    await content(page, V.briefs.exhibition);
  }
  await page.click('.preset[data-index="0"]');
  assert.equal(await page.locator('#output').innerHTML(), initial);
  await page.click('[data-view=compare]');
  assert.ok((await page.isVisible('#source')) && (await page.isVisible('#output')));
  await page.click('#grid');
  assert.equal(await page.locator('.overlay').count(), 2);
  await page.keyboard.press('g');
  assert.equal(await page.locator('.overlay').count(), 0);
  await page.click('[data-view=design]');
  await page.click('#focus');
  assert.equal(await page.isVisible('#library'), false);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#library'), true);
  await page.click('#plus');
  assert.notEqual(await page.textContent('#fit'), 'Fit');
  await page.click('#fit');
  await page.selectOption('#brief', 'research');
  await content(page, V.briefs.research);
  await page.fill('#title', 'Far shore');
  assert.ok((await page.locator('#output').textContent()).includes('Far shore'));
  await page.click('#undo');
  await content(page, V.briefs.research);
  await page.click('#redo');
  assert.ok((await page.locator('#output').textContent()).includes('Far shore'));
  await page.click('#edit-content');
  await access(page, 'edit all fields');
  await page.fill('input[name="facts.1.value"]', 'Cycle <2> & 3');
  await page.click('#content-form [type=submit]');
  const changed = structuredClone(V.briefs.research);
  changed.title = 'Far shore';
  changed.facts[1].value = 'Cycle <2> & 3';
  await content(page, changed);
  await page.click('[data-choice="modular"]');
  assert.equal(await page.locator('#output [data-part=art]').count(), 4);
  await page.selectOption('[data-bind="type.family"]', 'mono');
  await page.locator('[data-bind="layout.margin"]').press('End');
  assert.equal(await page.locator('[data-bind="layout.margin"]').inputValue(), '12');
  await page.click('#reset');
  await content(page, changed);
  await page.fill('#title', '');
  assert.equal(await page.locator('#export').isDisabled(), true);
  await page.fill('#title', changed.title);
  await page.click('[data-tab=evidence]');
  await page.waitForSelector('#use-suggestion');
  await access(page, 'analysis');
  assert.match(await page.innerText('#evidence'), /Declared/);
  await page.click('#view-guides');
  assert.ok(await page.isVisible('#source .overlay'));
  await page.click('#grid');
  await page.click('#use-suggestion');
  await content(page, changed);
  await page.click('[data-tab=evidence]');
  await page.click('#fit-coverage');
  await page.waitForFunction(() => document.querySelector('#fit-result')?.textContent.includes('Target'));
  await page.click('[data-tab=adjust]');
  await page.click('#reset');
  await page.click('[data-tab=code]');
  await access(page, 'code');
  const before = JSON.parse(await page.inputValue('#editor'));
  await page.fill('#editor', '{"version":2}');
  await page.click('#apply');
  assert.match(await page.textContent('#code-status'), /Missing/);
  await page.click('[data-tab=adjust]');
  await page.click('[data-tab=code]');
  assert.equal(await page.inputValue('#editor'), '{"version":2}');
  await page.click('#discard');
  assert.deepEqual(JSON.parse(await page.inputValue('#editor')), before);
  const edit = structuredClone(before);
  edit.palette.ink = edit.palette.paper;
  edit.art.motif = 'lenses';
  await page.fill('#editor', JSON.stringify(edit));
  await page.click('#apply');
  assert.match(await page.innerText('#issue'), /contrast/);
  await page.click('#big-code');
  assert.ok(await page.isVisible('#code.maximized'));
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#code.maximized'), false);
  await page.selectOption('#language', 'jsx');
  const jsx = await page.inputValue('#editor');
  parse(jsx, { sourceType: 'module', plugins: ['jsx'] });
  await page.click('#copy');
  await page.waitForFunction(
    () =>
      /Copied/.test(document.querySelector('#toast').textContent) ||
      /selected/.test(document.querySelector('#code-status').textContent)
  );
  await page.selectOption('#language', 'json');
  await page.setInputFiles('#load-file', 'fixtures/signal.dna.json');
  await page.waitForFunction(() => JSON.parse(document.querySelector('#editor').value).art.motif === 'coil');
  await content(page, changed);
  await page.selectOption('#brief', 'exhibition');
  await page.click('[data-tab=adjust]');
  await page.click('.preset[data-index="0"]');
}

async function exportsAndInputs(page) {
  const files = {};
  for (const ext of ['svg', 'json', 'png', 'html', 'jsx', 'pptx']) files[ext] = await download(page, ext);
  assert.deepEqual(JSON.parse(files.json), V.samples[0].dna);
  const expected = V.compose(V.samples[0].dna, V.briefs.exhibition);
  assert.equal(files.svg.toString(), V.toSVG(expected));
  assert.equal(files.jsx.toString(), V.toJSX(expected));
  assert.equal(files.html.toString(), V.toHTML(expected));
  parse(files.jsx.toString(), { sourceType: 'module', plugins: ['jsx'] });
  assert.equal(files.png.readUInt32BE(16), 2400);
  assert.equal(files.png.readUInt32BE(20), 1500);
  assert.equal(files.pptx.readUInt32LE(), 0x04034b50);
  const preview = await page.context().newPage();
  await preview.setViewportSize({ width: 390, height: 844 });
  await preview.goto(pathToFileURL(path.join(work, 'visual-dna.html')).href);
  assert.equal(await preview.locator('article h1').textContent(), V.briefs.exhibition.title);
  assert.equal(await preview.locator('script').count(), 0);
  assert.equal(await preview.evaluate(() => document.documentElement.scrollWidth), 390);
  await preview.goto(pathToFileURL(path.join(work, 'visual-dna.svg')).href);
  assert.equal(await preview.locator('text').count(), expected.lines.length);
  await preview.close();

  async function upload(files, count) {
    await page.setInputFiles('#input-files', files);
    await page.waitForFunction(
      () =>
        document.querySelector('#dropzone span').textContent === 'Add references' &&
        !document.querySelector('#input-files').files.length
    );
    const actual = await page.locator('.ref-list img').count();
    assert.equal(actual, count, await page.innerText('#toast'));
  }
  await upload(['fixtures/grove.svg', 'fixtures/sol.svg', 'fixtures/bloom.svg'], 3);
  assert.match(await page.innerText('#evidence'), /Combined recipe/);
  assert.doesNotMatch(await page.innerText('#output'), /COLOUR ARCHIVE/);
  await page.click('[data-ref="2"]');
  assert.match(await page.innerText('#evidence'), /Local reference 3/);
  await page.click('#use-mix');
  await page.click('#clear-imports');
  assert.equal(await page.locator('.ref-list img').count(), 0);
  await upload(path.join(work, 'visual-dna.png'), 1);
  assert.match(await page.innerText('#evidence'), /No declared/);
  assert.doesNotMatch(await page.innerText('#evidence'), /Arial|Georgia/);
  await page.click('#clear-imports');
  await upload(path.join(work, 'visual-dna.pptx'), 1);
  assert.match(await page.innerText('#evidence'), /Simplified slide/);
  // The exported slide contains a real embedded background. The sampled
  // accent verifies that the measurements include its bitmap, not just text.
  const orangeShare = await page.locator('#source img').evaluate(async (img) => {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 125;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 200, 125);
    const colors = ctx.getImageData(100, 20, 90, 75).data;
    let orange = 0;
    for (let j = 0; j < colors.length; j += 4) {
      if (colors[j] > 198 && colors[j + 1] < 155 && colors[j + 2] < 140) orange++;
    }
    return (orange * 4) / colors.length;
  });
  assert.ok(orangeShare > 0.1, 'slide picture missing from analysis');
  assert.match(await page.innerText('#evidence'), /Arial/);
  await page.click('#clear-imports');
  const original = await page.locator('#output').innerHTML();
  await upload({ name: 'invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') }, 0);
  assert.match(await page.innerText('#toast'), /dimensions/);
  assert.equal(await page.locator('#output').innerHTML(), original);

  const results = await page.evaluate(async () => {
    const V = window.VisualDNA;
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">' +
      '<defs><linearGradient id="stripe"><stop offset="0" stop-color="#222"/><stop offset="1" stop-color="#eee"/></linearGradient></defs>' +
      '<rect width="1200" height="750" fill="white"/><g font-family="Georgia" transform="translate(120 0) scale(2)">' +
      '<text x="20" y="80" style="font-size:36pt;font-weight:bold;fill:#152935">Example</text></g>' +
      '<rect x="260" y="120" width="600" height="460" fill="url(#stripe)"/>' +
      '<image href="https://example.invalid/omitted"/><foreignObject/><script>external</script></svg>';
    const safe = V.sanitizeSVG(svg);
    const { report } = await V.readSVG(svg);
    const ratio = V.sanitizeSVG(V.toSVG(V.compose(V.samples[2].dna, V.briefs.research))).svg.includes(
      'preserveAspectRatio="none"'
    );
    let rejected = false;
    try {
      V.sanitizeSVG('<!DOCTYPE svg><svg viewBox="0 0 300 300"/>');
    } catch {
      rejected = true;
    }
    const formats = [];
    for (const type of ['image/jpeg', 'image/webp']) {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 140;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 240, 140);
      ctx.fillStyle = '#113355';
      ctx.fillRect(35, 15, 170, 110);
      const file = await new Promise((resolve) =>
        canvas.toBlob((blob) => resolve(new File([blob], 'test.' + type.split('/')[1], { type })), type, 0.98)
      );
      const [r] = await V.readReferences([file]);
      formats.push([r.report.measured.kind, r.report.measured.whitespace, r.report.measured.typography.runs]);
    }
    return {
      level: report.measured.typography.levels[0],
      svg: safe.svg,
      warnings: report.notes.length,
      ratio,
      rejected,
      formats,
    };
  });
  assert.equal(results.level.family, 'Georgia');
  assert.equal(results.level.px, 96);
  assert.equal(results.level.weight, 700);
  assert.equal(results.level.x, 13.33);
  assert.ok(results.rejected && results.ratio && results.warnings);
  assert.doesNotMatch(results.svg, /https:|foreignObject|<script|href=/);
  assert.match(results.svg, /url\(#stripe\)/);
  assert.deepEqual(
    results.formats.map((f) => f[0]),
    ['JPEG', 'WEBP']
  );
  for (const [, white, count] of results.formats) {
    assert.ok(white > 38 && white < 48);
    assert.equal(count, 0);
  }
  console.log('6 export downloads verified. SVG, PNG, JPEG, WebP, PPTX, JSON and batch import passed.');
}

async function mobileChecks(page) {
  await page.goto(projectURL());
  await page.addScriptTag({ url: projectURL('node_modules/axe-core/axe.min.js') });
  for (const [width, height] of [
    [320, 640],
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const narrow = width <= 960;
    for (const pane of narrow
      ? ['canvas', 'library', 'adjust', 'evidence', 'code', 'canvas']
      : ['adjust', 'code', 'evidence']) {
      await page.click('[data-' + (narrow ? 'panel' : 'tab') + '="' + pane + '"]');
      const issues = await page.evaluate(() => {
        const out = [];
        const ids = [
          'body',
          '.topbar',
          '.toolbar',
          '#inspector',
          '#library',
          '.copy-panel',
          '#viewport',
          '.mobile-bar',
        ];
        for (const id of ids) {
          const el = document.querySelector(id);
          if (!el.clientWidth) continue;
          if (el.scrollWidth > el.clientWidth + 1) out.push([id, el.clientWidth, el.scrollWidth]);
        }
        return out;
      });
      assert.deepEqual(issues, [], width + ' × ' + height + ' ' + pane + ': ' + JSON.stringify(issues));
      if (width === 390) await access(page, 'phone ' + pane);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-panel=library]');
  await page.click('.preset[data-index="7"]');
  await page.click('[data-panel=adjust]');
  assert.equal(await page.inputValue('[data-bind="art.motif"]'), 'rays');
  await page.selectOption('#format', 'mobile');
  await page.click('[data-panel=content]');
  await page.fill('#content-dialog textarea[name=title]', 'Pocket guide');
  await page.click('#content-dialog [type=submit]');
  assert.equal(await page.locator('#output > svg').getAttribute('width'), '390');
  const svg = await download(page, 'svg');
  assert.match(svg.toString(), /Pocket guide/);
  console.log('Eight viewport sizes and a mobile edit-to-export flow passed.');
}

function compressedPresentation() {
  // Synthesize a two-page archive with the second XML part compressed.
  // It is a parser fixture, independent of the full PowerPoint writer.
  const { deflateRawSync } = require('node:zlib');
  const slide = (family, fill) =>
    '<p:sld xmlns:p="urn:demo:p" xmlns:a="urn:demo:a"><p:cSld>' +
    '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="' +
    fill +
    '"/></a:solidFill></p:bgPr></p:bg>' +
    '<p:spTree><p:sp><p:spPr><a:xfrm><a:off x="457200" y="914400"/><a:ext cx="5486400" cy="1828800"/></a:xfrm></p:spPr>' +
    '<p:txBody><a:p><a:r><a:rPr sz="4500" b="1"><a:latin typeface="' +
    family +
    '"/></a:rPr><a:t>A field guide</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const parts = {
    'ppt/presentation.xml':
      '<presentation xmlns:r="urn:rels"><sldIdLst><sldId r:id="rId2"/><sldId r:id="rId1"/></sldIdLst><sldSz cx="9144000" cy="5715000"/></presentation>',
    'ppt/_rels/presentation.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/><Relationship Id="rId2" Target="slides/slide2.xml"/></Relationships>',
    'ppt/slides/slide1.xml': slide('Courier New', 'F4F4F4'),
    'ppt/slides/slide2.xml': slide('Georgia', 'F7EEDF'),
  };
  const archive = Buffer.from(V.zipStore(parts));
  const start = archive.readUInt32LE(archive.length - 6);
  const name = Object.keys(parts).at(-1),
    original = Buffer.from(parts[name]);
  const compressed = deflateRawSync(original);
  const offset = start - original.length - name.length - 30;
  const central = archive.length - 22 - name.length - 46;
  archive.writeUInt16LE(8, offset + 8);
  archive.writeUInt32LE(compressed.length, offset + 18);
  archive.writeUInt16LE(8, central + 10);
  archive.writeUInt32LE(compressed.length, central + 20);
  archive.writeUInt32LE(start - original.length + compressed.length, archive.length - 6);
  return Buffer.concat([archive.subarray(0, start - original.length), compressed, archive.subarray(start)]);
}

async function portableAndSlides(page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  const portablePath = path.join(work, 'standalone.html');
  await fs.writeFile(portablePath, require('../scripts/build').portable());
  await page.goto(pathToFileURL(portablePath).href);
  await page.waitForSelector('#output > svg');
  await page.waitForSelector('#source img', { state: 'attached' });
  await content(page, V.briefs.exhibition);
  await page.click('#toggle-ui');
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
  assert.equal(await page.innerText('[data-tab=evidence]'), '分析');
  await page.click('[data-tab=evidence]');
  assert.match(await page.innerText('#evidence'), /视觉权重/);
  await page.selectOption('#brief', 'bilingual');
  await content(page, V.briefs.bilingual);
  await page.click('#toggle-ui');
  assert.equal(await page.innerText('[data-tab=evidence]'), 'Analysis');
  await content(page, V.briefs.bilingual);
  await page.selectOption('#brief', 'exhibition');
  const fontOK = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('14px Inter');
  });
  assert.equal(fontOK, true);
  await page.setInputFiles('#input-files', {
    name: 'slides.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: compressedPresentation(),
  });
  await page.waitForSelector('#use-mix');
  assert.equal(await page.locator('[data-ref]').count(), 2);
  assert.match(await page.innerText('#evidence'), /Georgia/);
  assert.match(await page.innerText('#evidence'), /60 px/);
  await page.click('[data-ref="1"]');
  assert.match(await page.innerText('#evidence'), /Courier New/);
  await page.click('#use-mix');
  const svg = await download(page, 'svg');
  assert.doesNotMatch(svg.toString(), /A field guide/);
  assert.match(svg.toString(), /FIELDWORK STUDIO/);
  console.log('One-file offline distribution and DEFLATE slide ordering verified.');
}

async function localhost(browser) {
  const server = localServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const page = await browser.newPage();
  try {
    await page.goto(base);
    await page.waitForSelector('#output svg');
    await content(page, V.briefs.exhibition);
    for (const url of ['/.git/config', '/package.json', '/.work/tests/', '/docs/benchmark.json']) {
      const r = await page.request.get(base + url);
      assert.equal(r.status(), 404);
    }
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('[data-tab=code]');
    await page.click('#copy');
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('Copied'));
    assert.deepEqual(JSON.parse(await page.evaluate(() => navigator.clipboard.readText())), V.samples[0].dna);
    console.log('Loopback entry point and clipboard verified.');
  } finally {
    await page.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
(async () => {
  await fs.mkdir(work, { recursive: true });
  const b = await launch();
  try {
    const context = await b.newContext({
      offline: true,
      acceptDownloads: true,
      viewport: { width: 1440, height: 940 },
    });
    const errors = [],
      remote = [];
    context.on('page', (page) => {
      page.on('pageerror', (e) => errors.push(e.message));
    });
    context.on('request', (request) => {
      if (/^https?:/.test(request.url())) remote.push(request.url());
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8500);
    await desktop(page);
    await exportsAndInputs(page);
    await geometry(page);
    await mobileChecks(page);
    await portableAndSlides(page);
    await context.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
    await localhost(b);
    console.log('All browser checks passed on Chromium ' + b.version() + '. Offline mode made zero HTTP requests.');
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
