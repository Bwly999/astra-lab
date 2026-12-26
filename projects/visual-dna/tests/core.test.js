'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const V = require('..');

const compact = (str) => str.replace(/\s/gu, '');
function verify(model, content) {
  const { lines, width, height, report } = model;
  assert.ok(report.ok, JSON.stringify(report));
  assert.deepEqual(report.missing, []);
  assert.deepEqual(report.overflow, []);
  assert.deepEqual(report.collisions, []);
  assert.ok(V.contrast(report.ink, model.dna.palette.paper) >= 4.5);
  for (const [name, text] of Object.entries(V.fields(content))) {
    const runs = lines.filter((l) => l.field === name);
    assert.equal(compact(runs.map((l) => l.text).join('')), compact(text));
  }
  for (const l of lines) {
    assert.ok(l.x >= -0.01 && l.top >= -0.01 && l.width > 0 && l.height > 0);
    assert.ok(l.x + l.width <= width + 0.03 && l.top + l.height <= height + 0.03);
    assert.ok(l.size >= 11);
  }
}

test('12 authored plates are reproducible and use all layout and artwork families', () => {
  assert.equal(new Set(V.samples.map((s) => s.id)).size, 12);
  assert.equal(new Set(V.samples.map((s) => s.dna.layout.structure)).size, Object.keys(V.structures).length);
  assert.equal(new Set(V.samples.map((s) => s.dna.art.motif)).size, Object.keys(V.motifs).length);
  for (const [i, sample] of V.samples.entries()) {
    const svg = V.referenceSVG(i);
    assert.equal(fs.readFileSync('fixtures/' + sample.id + '.svg', 'utf8').trim(), svg);
    assert.doesNotMatch(svg, /href|<script|<image|<path|url\(/);
  }
  const result = V.toSVG(V.compose(V.samples[0].dna, V.briefs.exhibition));
  assert.equal(result, fs.readFileSync('fixtures/phase-shift.svg', 'utf8').trim());
  assert.equal(result.includes('COLOUR ARCHIVE'), false);
});

test('288 preset × brief × format layouts preserve content, bounds, contrast and size', () => {
  for (const s of V.samples)
    for (const c of Object.values(V.briefs))
      for (const [format, dims] of Object.entries(V.formats)) {
        const model = V.compose(s.dna, c, format);
        verify(model, c);
        assert.deepEqual([model.width, model.height], dims);
        assert.equal(model.report.reflowed, false);
      }
});

test('same inputs produce byte-stable SVG, HTML and JSX without state changes', () => {
  for (const sample of V.samples) {
    const dna = structuredClone(sample.dna),
      content = structuredClone(V.briefs.workshop);
    const a = V.compose(dna, content),
      b = V.compose(dna, content);
    for (const render of [V.toSVG, V.toHTML, V.toJSX]) assert.equal(render(a), render(b));
    assert.deepEqual(dna, sample.dna);
    assert.deepEqual(content, V.briefs.workshop);
  }
});

test('reflow preserves maximum-length fields, hard breaks and long graphemes', () => {
  const stress = {
    kicker: 'K'.repeat(80),
    edition: 'WW'.repeat(40),
    title: '漢'.repeat(200),
    summary: 'small text '.repeat(58),
    facts: Array.from({ length: 3 }, () => ({ label: 'LA'.repeat(24), value: 'É'.repeat(120) })),
  };
  for (const format of Object.keys(V.formats)) {
    const model = V.compose(V.defaults, stress, format);
    verify(model, stress);
    assert.equal(model.report.reflowed, true);
    assert.ok(model.height > V.formats[format][1]);
  }
  const emoji = '👩🏽‍💻';
  const brief = { ...V.briefs.exhibition, title: emoji.repeat(25), summary: 'e\u0301'.repeat(240) };
  const model = V.compose(V.defaults, brief, 'mobile');
  verify(model, brief);
  for (const line of model.lines.filter((l) => l.field === 'title'))
    assert.equal(line.text.split(emoji).join(''), '');
});

test('mixed parameter extrema and sparse content fit without dropping required text', () => {
  const formats = Object.keys(V.formats);
  const sparse = {
    kicker: '',
    edition: '',
    title: 'Alone',
    summary: '',
    facts: Array.from({ length: 3 }, () => ({ label: '', value: '' })),
  };
  const verbose = {
    ...V.briefs.research,
    title: 'New approaches to measuring coastal ecosystems',
    summary:
      'A moving observation platform records coastal biomass, wave periods, local rainfall, salinity and air temperature. '.repeat(
        3
      ),
  };
  for (let i = 0; i < 144; i++) {
    const dna = structuredClone(V.samples[i % V.samples.length].dna);
    const edge = Math.floor(i / 12);
    for (const [path, [lo, hi]] of Object.entries(V.bounds)) {
      const [g, k] = path.split('.');
      dna[g][k] = edge % 2 ? hi : lo;
    }
    dna.layout.align = ['right', 'left', 'center'][edge % 3];
    dna.palette.ink = dna.palette.paper;
    const c = i % 3 === 0 ? sparse : verbose;
    const model = V.compose(dna, c, formats[Math.floor(edge / 2)]);
    verify(model, c);
    assert.ok(model.report.inkAdjusted);
    assert.doesNotMatch(V.toSVG(model), /NaN|undefined|Infinity/);
  }
});

test('contrast adjustment uses actual sRGB ratios and preserves draft colors', () => {
  assert.equal(V.contrast('#000000', '#FFFFFF'), 21);
  assert.equal(V.contrast('#7A7A7A', '#7A7A7A'), 1);
  assert.ok(V.contrast('#767676', '#FFFFFF') > 4.5 && V.contrast('#777777', '#FFFFFF') < 4.5);
  for (let i = 0; i <= 255; i++) {
    const bg = V.hex([i, 255 - i, i]),
      ink = V.readable(bg, bg);
    assert.ok(V.contrast(ink, bg) >= 4.5);
    assert.equal(V.readable(ink, bg), ink);
  }
});

test('strict data contracts reject unsupported CSS, dimensions, stray fields and invalid Unicode', () => {
  for (const change of [
    { version: 2 },
    { extra: 'x' },
    { palette: { ...V.defaults.palette, ink: 'red' } },
    { layout: { ...V.defaults.layout, align: 'middle' } },
    { art: { ...V.defaults.art, density: 9.5 } },
    { type: { ...V.defaults.type, family: 'unregistered' } },
    { layout: { ...V.defaults.layout, gap: NaN } },
    { type: null },
    { palette: [] },
  ])
    assert.throws(() => V.validateDNA({ ...V.defaults, ...change }));
  assert.throws(() => V.compose(V.defaults, V.briefs.exhibition, 'toString'));
  for (const change of [
    { title: '\n' },
    { title: '\0' },
    { title: '\ud800' },
    { title: 'x'.repeat(201) },
    { facts: [] },
  ])
    assert.throws(() => V.validateContent({ ...V.briefs.exhibition, ...change }));
  const draft = structuredClone(V.defaults);
  draft.palette.paper = '#aabbcc';
  assert.equal(V.validateDNA(draft).palette.paper, '#AABBCC');
});

test('content is data in all three source exports', () => {
  const content = {
    ...V.briefs.workshop,
    title: '<tag> & {book}',
    summary: 'Use $& or $1; quotes " and apostrophes \' are preserved.',
  };
  const model = V.compose(V.defaults, content);
  for (const render of [V.toHTML, V.toSVG, V.toJSX]) {
    const out = render(model);
    assert.doesNotMatch(out, /<tag>|<script|foreignObject/);
  }
  assert.match(V.toHTML(model), /&lt;tag&gt; &amp; \{book\}/);
  assert.match(V.toJSX(model), /\\u003Ctag\\u003E/);
  assert.match(V.toJSX(model), /xmlSpace=/);
  assert.match(V.toHTML(model), /<h1>/);
});

test('the audit catches independent missing-text and geometry faults', () => {
  const model = V.compose(V.defaults, V.briefs.research);
  const broken = {
    ...model,
    lines: model.lines.filter((l) => l.field !== 'title'),
    input: V.fields(model.content),
    paper: model.dna.palette.paper,
    ink: model.dna.palette.ink,
  };
  broken.artwork[0].x = -5;
  broken.zones[1] = { ...broken.zones[0], field: 'edition' };
  const report = V.audit(broken);
  assert.equal(report.ok, false);
  assert.deepEqual(report.missing, ['title']);
  assert.ok(report.overflow.includes('art'));
  assert.ok(report.collisions.length);
});
