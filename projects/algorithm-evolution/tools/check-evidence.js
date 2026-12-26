#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const record = name => require('../demo/' + name + '.json');
function invoke(file, ...args) {
  return execFileSync(process.execPath, [file, ...args], {
    cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024
  });
}

const calls = [
  ['reference', 'run'],
  ['replication', 'replicate'],
  ['stress', 'stress'],
  ['counterexample', 'minimize', '--case', 'test-mixed-02', '--rule', 'tuned']
];
for (const [key, ...args] of calls) {
  const generated = JSON.parse(invoke('cli.js', ...args, '--json'));
  assert.deepEqual(generated, record(key), key + ' differs from a fresh CLI run');
  console.log('Reproduced ' + key + '.');
}

const timing = record('timing');
assert.deepEqual(timing.config, record('reference').config);
assert.deepEqual(Object.keys(timing.timing).sort(), Object.keys(record('reference').test.scores).sort());
for (const t of Object.values(timing.timing)) {
  assert.ok(t.p25 > 0 && t.p25 <= t.median && t.median <= t.p75);
}
console.log('Timing metadata matches the recorded methods. Durations are not deterministic.');
invoke('tools/bundle.js', '--check');
invoke('tools/figure.js', '--check');
console.log('Offline demo and README chart match source and evidence.');
