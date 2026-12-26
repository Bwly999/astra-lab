'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { schema } = require('../scripts/schema');
const { portable } = require('../scripts/build');
const V = require('..');

function command(...args) {
  return spawnSync(process.execPath, ['scripts/render.js', ...args], { encoding: 'utf8' });
}

test('the portable distribution embeds its scripts, typeface, icon and licenses', () => {
  const source = portable();
  assert.match(source, /script-src 'sha256-/);
  assert.match(source, /data:font\/woff2;base64,/);
  assert.match(source, /data:image\/svg\+xml;base64,/);
  assert.match(source, /SIL OPEN FONT LICENSE/);
  assert.match(source, /MIT License/);
  assert.doesNotMatch(source, /<script[^>]+src=|href="(?:src|assets)\/|src="(?:src|assets)\//);
});
test('JSON Schema agrees with the runtime validator and checked-in file', () => {
  const json = schema();
  assert.deepEqual(JSON.parse(readFileSync('docs/visual-dna.schema.json')), json);
  for (const [key, range] of Object.entries(V.bounds)) {
    const [g, k] = key.split('.');
    const field = json.properties[g].properties[k];
    assert.equal(field.minimum, range[0]);
    assert.equal(field.maximum, range[1]);
    const dna = structuredClone(V.defaults);
    dna[g][k] = range[1] + 1;
    assert.throws(() => V.validateDNA(dna));
  }
});
test('command-line rendering matches the library and rejects unknown choices', () => {
  const r = command('--style', 'grove', '--brief', 'research', '--format', 'square', '--type', 'html');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, V.toHTML(V.compose(V.samples[2].dna, V.briefs.research, 'square')));
  const report = command('--dna', 'fixtures/signal.dna.json', '--type', 'report');
  assert.equal(JSON.parse(report.stdout).ok, true);
  const missing = command('--style', 'nonexistent');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Unknown style/);
  assert.equal(command('--type', 'toString').status, 1);
  assert.equal(command('--brief', 'research', '--content', 'fixtures/briefs.json').status, 1);
  assert.equal(command('--help').status, 0);
});
