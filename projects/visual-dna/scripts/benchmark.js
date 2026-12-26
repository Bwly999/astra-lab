'use strict';
const { launch, projectURL } = require('./browser.js');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const V = require('..');
const challenge = require('./challenges.js');

function plateSet() {
  return V.samples.map((sample, i) => {
    const { layout, type, palette } = sample.dna;
    return {
      name: sample.id,
      svg: V.referenceSVG(i),
      expected: {
        structure: layout.structure,
        family: type.family,
        margin: layout.margin,
        palette,
      },
    };
  });
}
async function measure(items) {
  const v = window.VisualDNA,
    out = [];
  for (const item of items) {
    const vector = await v.readSVG(item.svg);
    const image = Uint8Array.from(atob(vector.preview.split(',')[1]), (c) => c.charCodeAt(0));
    const [raster] = await v.readReferences([new File([image], 'sample.png', { type: 'image/png' })]);
    const match = await v.fitCoverage(
      vector.report.dna,
      v.briefs.research,
      'landscape',
      vector.report.measured.whitespace
    );
    const record = { name: item.name, reference: vector.report.measured, expected: item.expected, results: {} };
    for (const [method, dna] of Object.entries({
      fixed: v.defaults,
      palette: { ...v.defaults, palette: vector.report.dna.palette },
      raster: raster.report.dna,
      vector: vector.report.dna,
      matched: match.dna,
    })) {
      const model = v.compose(dna, v.briefs.research, 'landscape');
      const generated = await v.readSVG(v.toSVG(model));
      const m = generated.report.measured;
      const inFrame = model.report.ok && !model.report.reflowed;
      record.results[method] = {
        structure: dna.layout.structure,
        margin: dna.layout.margin,
        palette: dna.palette,
        family: dna.type.family,
        space: m.whitespace,
        center: m.balance,
        inFrame,
        contrast: model.report.contrast,
      };
    }
    out.push(record);
  }
  return out;
}
function summarize(records, method) {
  const values = records.map((r) => r.results[method]),
    n = records.length;
  const mean = (fn) => V.round(values.reduce((sum, v, i) => sum + fn(v, records[i]), 0) / n);
  const count = (fn) => values.filter((v, i) => fn(v, records[i])).length;
  const distance = (a, b) => Math.hypot(...V.rgb(a).map((x, i) => x - V.rgb(b)[i]));
  return {
    layoutHits: count((v, r) => v.structure === r.expected.structure),
    marginMAE: mean((v, r) => Math.abs(v.margin - r.expected.margin)),
    roleDistance: mean((v, r) =>
      ['paper', 'ink', 'accent'].reduce((a, key) => a + distance(v.palette[key], r.expected.palette[key]) / 3, 0)
    ),
    typeHits: method === 'raster' ? null : count((v, r) => v.family === r.expected.family),
    whitespaceMAE: mean((v, r) => Math.abs(v.space - r.reference.whitespace)),
    centerError: mean((v, r) => Math.hypot(v.center.x - r.reference.balance.x, v.center.y - r.reference.balance.y)),
    validOutputs: count((v) => v.inFrame && v.contrast >= 4.5),
  };
}
function summary(records) {
  const methods = Object.fromEntries(
    ['fixed', 'palette', 'raster', 'vector', 'matched'].map((k) => [k, summarize(records, k)])
  );
  return {
    references: records.length,
    ...methods,
    layoutMisses: Object.fromEntries(
      ['raster', 'vector'].map((k) => [
        k,
        records
          .filter((r) => r.expected.structure !== r.results[k].structure)
          .map((r) => r.name + ' → ' + r.results[k].structure),
      ])
    ),
  };
}

function stress() {
  const v = window.VisualDNA;
  const c = document.createElement('canvas').getContext('2d');
  const cases = [
    ...Object.values(v.briefs),
    {
      ...v.briefs.workshop,
      title: 'Materials research and participatory design at the waterfront',
      summary: 'Bring a specimen from your last field visit. '.repeat(8),
      facts: v.briefs.workshop.facts.map((f) => ({ ...f, value: f.value + ' | transfer at the north entrance' })),
    },
  ];
  let total = 0,
    noFit = 0,
    overflow = 0,
    missed = 0,
    badContrast = 0,
    adapted = 0,
    forcedContrast = 0;
  for (const s of v.samples)
    for (const brief of cases)
      for (const format of Object.keys(v.formats)) {
        const model = v.compose(s.dna, brief, format);
        const base = v.compose(s.dna, v.briefs.exhibition, format);
        const raw = v.fields(brief);
        // A fixed-template baseline with ordinary word wrapping. Preserve each
        // text box, line count and point size of the exhibition example.
        const overset = base.zones.some((z) => {
          const style = base.lines.find((l) => l.field === z.field);
          if (!style) return !!raw[z.field];
          c.font = style.weight + ' ' + style.size + 'px ' + v.fonts[style.family];
          const fits = (row) =>
            c.measureText(row).width + Array.from(row).length * style.size * style.spacing <= z.width + 1;
          const rows = [];
          for (const hardLine of raw[z.field].split('\n')) {
            let row = '';
            for (const word of hardLine.split(/\s+/)) {
              const next = row ? row + ' ' + word : word;
              if (row && !fits(next)) {
                rows.push(row);
                row = word;
              } else row = next;
            }
            rows.push(row);
          }
          return rows.length > base.lines.filter((l) => l.field === z.field).length || rows.some((row) => !fits(row));
        });
        if (overset) noFit++;
        if (model.report.overflow.length || model.report.collisions.length) overflow++;
        if (model.report.missing.length) missed++;
        if (model.report.reflowed) adapted++;
        if (model.report.contrast < 4.5) badContrast++;
        const low = { ...s.dna, palette: { ...s.dna.palette, ink: s.dna.palette.paper } };
        const corrected = v.compose(low, brief, format);
        if (corrected.report.inkAdjusted && corrected.report.contrast >= 4.5) forcedContrast++;
        total++;
      }
  return {
    total,
    fixedBoxOverflow: noFit,
    solverOverflow: overflow,
    missingFields: missed,
    belowContrast: badContrast,
    reflows: adapted,
    sameInkAndPaperCorrected: forcedContrast,
  };
}

(async () => {
  const browser = await launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.goto(projectURL());
    await page.waitForSelector('#output svg');
    const development = summary(await page.evaluate(measure, plateSet()));
    const additional = summary(await page.evaluate(measure, challenge));
    const layouts = await page.evaluate(stress);
    const report = { browser: 'Chromium ' + browser.version(), development, additional, layouts };
    const json = JSON.stringify(report, null, 2) + '\n';
    console.log(json);
    if (process.argv.includes('--write')) fs.writeFileSync('docs/benchmark.json', json);
    if (process.argv.includes('--check')) {
      // Browser text rasterizers differ. Gate structural properties rather than exact sample values.
      for (const suite of [development, additional]) {
        assert.ok(suite.vector.layoutHits > suite.fixed.layoutHits);
        assert.ok(suite.raster.layoutHits > suite.fixed.layoutHits);
        assert.ok(suite.vector.marginMAE < suite.fixed.marginMAE);
        assert.ok(suite.vector.roleDistance < suite.fixed.roleDistance);
        assert.ok(suite.matched.whitespaceMAE <= suite.vector.whitespaceMAE + 0.2);
        assert.equal(suite.matched.validOutputs, suite.references);
        assert.equal(suite.vector.validOutputs, suite.references);
        assert.equal(suite.raster.validOutputs, suite.references);
      }
      assert.equal(layouts.solverOverflow + layouts.missingFields + layouts.belowContrast, 0);
      assert.equal(layouts.sameInkAndPaperCorrected, layouts.total);
      assert.ok(layouts.fixedBoxOverflow > 0);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
