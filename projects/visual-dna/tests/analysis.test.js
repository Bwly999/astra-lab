'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('..');
require('../src/zip.js');

function panel(w = 200, h = 100, color = '#FFFFFF') {
  const data = new Uint8ClampedArray(w * h * 4);
  const image = { data, width: w, height: h };
  const draw = (x, y, width, height, fill, opacity = 255) => {
    const rgba = [...V.rgb(fill), opacity];
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) data.set(rgba, (j * w + i) * 4);
  };
  draw(0, 0, w, h, color);
  return { image, draw };
}

test('known four-column pixels recover margins, whitespace, centroids, anchors, pitch and contrast', () => {
  const { draw, image } = panel();
  for (let i = 0; i < 4; i++) draw(10 + 50 * i, 10, 30, 80, '#101010');
  const { measured: m, dna, inferred } = V.analyzePixels(image);
  assert.deepEqual(m.margins, { top: 10, bottom: 10, left: 5, right: 5 });
  assert.equal(m.whitespace, 52);
  assert.equal(m.inset, 10);
  assert.deepEqual(m.balance, { x: 50, y: 50, quadrants: [25, 25, 25, 25] });
  assert.equal(m.blocks.count, 4);
  assert.equal(m.blocks.repeats[0].pitch, 25);
  assert.equal(m.blocks.repeats[0].count, 4);
  assert.equal(m.blocks.anchors[0].at, 10);
  assert.ok(Math.abs(m.blocks.periods[0].pitch - 25) < 1);
  assert.deepEqual(
    m.columnGaps.map((g) => g.width),
    [10, 10, 10]
  );
  assert.equal(inferred.columns, 4);
  assert.equal(dna.layout.structure, 'modular');
  assert.equal(dna.palette.paper, '#FFFFFF');
  assert.equal(dna.palette.ink, '#101010');
  assert.equal(inferred.roleSource.secondary, 'generated tint');
  assert.deepEqual(m.typography.levels, []);
  assert.deepEqual(m.typography.declaredFamilies, []);
  assert.ok(inferred.caution.some((s) => s.includes('No declared typeface')));
});

test('transparent and empty images have no invented center or type hierarchy', () => {
  const { draw, image } = panel(96, 96, '#FA1218');
  draw(0, 0, 96, 96, '#001947', 0);
  const r = V.analyzePixels(image);
  assert.equal(r.measured.whitespace, 100);
  assert.equal(r.measured.balance, null);
  assert.equal(r.measured.typography.ratio, null);
  assert.equal(r.dna.palette.paper, '#FFFFFF');
  assert.equal(r.inferred.roleSource.ink, 'contrast fallback');
  assert.ok(r.inferred.caution.length >= 2);
  assert.throws(() => V.analyzePixels({ ...image, width: 21 }));
  assert.throws(() => V.analyzePixels({ ...image, sourceHeight: 0 }));
});

test('a two-column design preserves supplied declarations without source text or image data', () => {
  const { draw, image } = panel();
  draw(12, 9, 70, 81, '#111111');
  draw(108, 9, 80, 81, '#E92918');
  const runs = [
    { family: 'Georgia', weight: 400, size: 40, x: 6, anchor: 'start', color: '#111111', text: 'reference only' },
    { family: 'Arial', weight: 700, size: 10, x: 6, color: '#111111' },
  ];
  const r = V.analyzePixels({ ...image, textRuns: runs, kind: 'SVG' });
  assert.equal(r.measured.typography.ratio, 4);
  assert.equal(r.measured.typography.levels[0].family, 'Georgia');
  assert.equal(r.dna.type.family, 'serif');
  assert.equal(r.dna.palette.accent, '#E92918');
  assert.equal(r.inferred.roleSource.ink, 'declared text fill');
  assert.equal(r.inferred.columns, 2);
  assert.equal(r.dna.layout.structure, 'split');
  assert.ok(!JSON.stringify(r).includes('reference only'));
  assert.ok(!JSON.stringify(r.dna).includes('Georgia'));
});

test('selection of a representative palette never splices unrelated colors', () => {
  const reports = [8, 12, 16].map((m, i) => {
    const { draw, image } = panel(200, 150, ['#FFF7EB', '#FFFFFF', '#161D20'][i]);
    draw(m, m, 200 - m * 2, 150 - m * 2, i === 2 ? '#FFFFFF' : '#161616');
    return V.analyzePixels(image);
  });
  const result = V.combine(reports);
  assert.equal(result.count, 3);
  assert.equal(result.dna.layout.margin, 8);
  assert.deepEqual(result.dna.palette, reports[result.paletteIndex].dna.palette);
  assert.notEqual(result.paletteIndex, 2);
  assert.deepEqual(V.combine([reports[1]]).dna, reports[1].dna);
  assert.throws(() => V.combine([]));
  assert.throws(() => V.combine(Array(7).fill(reports[0])));
});

test('the slide archive subset reads only allowed XML parts and validates data integrity', async () => {
  const bytes = V.zipStore({
    'ppt/presentation.xml': '<document/>',
    'ppt/media/art.png': new Uint8Array([0, 1, 2]),
    'extra.xml': 'ignored',
  });
  const zip = V.openSlidesZip(bytes.buffer);
  assert.deepEqual(zip.names, ['ppt/presentation.xml']);
  assert.equal(await zip.read('ppt/presentation.xml'), '<document/>');
  assert.equal(await zip.read('extra.xml'), null);
  const bad = bytes.slice();
  bad[30 + 'ppt/presentation.xml'.length] ^= 1;
  await assert.rejects(V.openSlidesZip(bad.buffer).read('ppt/presentation.xml'));
  assert.throws(() => V.openSlidesZip(new ArrayBuffer(4)));
});
