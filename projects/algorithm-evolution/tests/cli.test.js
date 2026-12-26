'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const lab = require('../src/lab');
const root = path.resolve(__dirname, '..');

function invoke(command, args, status = 0) {
  const run = spawnSync(process.execPath, [command, ...args], {
    cwd: root, encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024
  });
  assert.equal(run.status, status, run.stderr);
  return run;
}

function cli(...args) {
  return JSON.parse(invoke('cli.js', [...args, '--json']).stdout);
}

test('run from CLI, verify, replay and refuse to overwrite or verify a tampered report', t => {
  const out = path.join(root, 'out');
  fs.mkdirSync(out, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(out, 'cli-test-'));
  const file = path.join(scratch, 'report.json');
  t.after(() => {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(scratch);
  });
  const args = ['run', '--population', '8', '--generations', '2', '--seed', '123', '--data-seed', '3', '--out', file];
  const report = cli(...args);
  assert.deepEqual(report, JSON.parse(fs.readFileSync(file, 'utf8')));
  assert.equal(report.config.seed, 123);
  assert.equal(report.evolution.log.length, 16);
  assert.equal(cli('verify', file).verified, true);
  assert.match(invoke('cli.js', args, 1).stderr, /EEXIST/);
  assert.deepEqual(cli('replay', '--case', 'test-uneven-03', '--file', file),
    JSON.parse(JSON.stringify(lab.replay(report, 'test-uneven-03'))));
  report.test.scores.winner.costs[0]++;
  fs.writeFileSync(file, JSON.stringify(report));
  assert.match(invoke('cli.js', ['verify', file], 1).stderr, /Verification failed/);
});

test('solver, exact comparison, training-only edits and case export use the published entry point', () => {
  const a = cli('solve', 'examples/queue.json');
  const b = cli('solve', 'examples/queue.json', '--rule', 'exact');
  const c = cli('solve', 'examples/queue.json', '--policy', 'examples/policy.json');
  assert.equal(b.cost, 74);
  assert.equal(a.cost, b.cost);
  assert.deepEqual(a.order, c.order);
  const score = cli('score', '--policy', 'examples/policy.json');
  assert.equal(score.split, 'train');
  assert.deepEqual(score.draft, lab.champion(require('../demo/reference.json')).train);
  assert.deepEqual(cli('cases', '--split', 'tiny'), lab.corpus.partition(2027, 'tiny'));
  assert.equal(cli('replay', '--case', 'train-tight-01', '--rule', 'E0001').rule, 1);
  assert.equal(cli('replay', '--case', 'train-tight-01', '--rule', 'R0001').rule, 'R0001');
  assert.equal(cli('replay', '--case', 'test-mixed-02', '--rule', 'winner').cost, 2231);
});

test('CLI errors are explicit, bounded, and fail closed', () => {
  for (const args of [
    ['run', '--seed', '-1'], ['run', '--seed', '1', '--seed', '2'], ['run', '--data-seed', '4294967296'],
    ['run', '--generations', '0'], ['run', '--population', '1000'], ['run', '--foo'],
    ['replay', '--case', 'test-long-03', '--rule', 'exact'], ['replay'],
    ['bench', '--reps', '32'], ['score', '--policy', 'examples/queue.json'],
    ['solve', 'examples/queue.json', '--rule', 'exact', '--policy', 'examples/policy.json'],
    ['solve', 'examples/policy.json'], ['cases', '--split', 'unknown'], ['verify', 'examples/queue.json']
  ]) {
    const { stderr } = invoke('cli.js', args, 1);
    assert.match(stderr, /^Error: /);
  }
});

test('the standalone demo matches the exact code and saved evidence', () => {
  assert.match(invoke('tools/bundle.js', ['--check']).stdout, /matches/);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal(/<script[^>]+src=/.test(html), false);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /id="reference"/);
});
