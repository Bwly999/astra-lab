import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ERAS, FUTURE, SOURCES } from '../src/eras.js';
import { DERIVATIVES } from '../src/catalog.js';
import { QUESTIONS, claimStamp, stampCount } from '../src/questions.js';
import { DEMO_CHOICES, advanceFlight, newFlight } from '../src/demos.js';
import { rewind } from '../src/engine.js';
import {
  compareTimelines,
  trialStart,
  trialAdjust,
  trialBudget,
  recordTrial,
  validRecord,
} from '../src/compare.js';
import { serialize, deserialize } from '../src/storage.js';
import { circuit, turnTile } from '../src/circuit.js';
import { fitCurve, lightCurve } from '../src/observations.js';
import { KITE_FACES, KITE_POINTS } from '../src/kite.js';
import { WORKS, souvenir } from '../src/souvenirs.js';
import { atEra, seeded } from './examples.mjs';

test('Historical citations, commissioned outputs and fiction are separate and complete', () => {
  assert.equal(ERAS.length, 24);
  assert.equal(FUTURE, 18);
  assert.equal(new Set(ERAS.map(x => x.title)).size, 24);
  assert.equal(new Set(ERAS.map(x => x.demo)).size, 24);
  assert.equal(DEMO_CHOICES.length, ERAS.length);
  assert.equal(QUESTIONS.length, ERAS.length);
  for (const [i, e] of ERAS.entries()) {
    for (const key of ['when', 'title', 'lens', 'fact', 'why', 'job', 'quote', 'demo']) assert.ok(e[key].trim());
    assert.equal(e.steps.length, 3);
    assert.equal(e.demand.length, 6);
    assert.ok(e.demand.every(x => x > 0));
    assert.equal(e.refs.length > 0, i < FUTURE);
    for (const k of e.refs) {
      const [caption, url] = SOURCES[k];
      assert.ok(caption.length > 4);
      assert.equal(new URL(url).protocol, 'https:');
    }
    assert.ok(DEMO_CHOICES[i].length >= 3);
    const [, answers, correct] = QUESTIONS[i];
    assert.equal(answers.length, 3);
    assert.ok(answers[correct].trim());
  }
  assert.match(ERAS[8].fact, /ada、babbage、curie、davinci/);
  assert.match(ERAS[17].fact, /受邀企业/);
  assert.match(ERAS[17].fact, /不同/);
  assert.match(ERAS[FUTURE].fact, /假如/);
  assert.match(ERAS[FUTURE].fact, /十倍/);
  assert.equal(new Set(DERIVATIVES.map(d => d[0])).size, 12);
  const listed = fs.readFileSync(new URL('../src/dialogs.js', import.meta.url), 'utf8');
  for (const k of Object.keys(SOURCES)) assert.ok(listed.includes("'" + k + "'"), k + ' absent from credits');
  assert.equal(Object.keys(SOURCES).length, 26);
});
test('Quizzes are optional and one-time across a rewind', () => {
  const g = atEra(9),
    start = g.chips;
  for (let i = 0; i < 24; i++) {
    const index = QUESTIONS[i][2];
    assert.ok(!claimStamp(g, i, (index + 1) % 3));
    assert.ok(claimStamp(g, i, index));
    assert.ok(!claimStamp(g, i, index));
  }
  assert.equal(stampCount(g), 24);
  assert.equal(g.chips, start + 24);
  assert.equal(g.meta.echo, 5);
  assert.ok(!claimStamp(g, -1, 0));
  assert.ok(rewind(g));
  assert.equal(stampCount(g), 24);
  assert.equal(g.chips, 0);
  assert.ok(!claimStamp(g, 0, QUESTIONS[0][2]));
  assert.equal(deserialize(serialize(g, 0)).game.meta.stamps, 2 ** 24 - 1);
});

test('Rotating circuits are always initially open, solvable, and pay only once', () => {
  const rand = seeded(795);
  for (const n of [3, 4, 5]) {
    const state = atEra({ 3: 0, 4: 4, 5: 12 }[n]);
    for (let seed = 0; seed < 160; seed++) {
      const g = structuredClone(state);
      g.boardSize = n;
      g.boardSeed = seed ? rand(1e9) : 0;
      const original = circuit(g);
      assert.ok(!original.solved);
      assert.equal(
        original.solution.reduce((a, v) => a + v.toString(2).split('1').length - 1, 0),
        2 * (n * n - 1)
      );
      assert.ok(!turnTile(g, n * n));
      assert.ok(!turnTile(g, -2));
      const before = g.chips;
      for (let turn = 0; turn < n * n && !g.usedBoard; turn++) assert.ok(turnTile(g, -1));
      assert.ok(g.usedBoard);
      assert.equal(circuit(g).lit.size, n * n);
      assert.equal(g.chips, before + 2);
      assert.ok(!turnTile(g, 0));
      assert.equal(g.chips, before + 2);
      assert.ok(circuit(deserialize(serialize(g, stampForTest())).game).solved);
    }
  }
});
function stampForTest() {
  return 1760000000000;
}

test('Touch-scale trial controls have hard limits. A tenfold proposal rate needs supporting infrastructure', () => {
  const levels = trialStart(),
    a = compareTimelines(levels);
  assert.equal(trialBudget(levels), 6);
  assert.equal(a.length, 4);
  assert.equal(a[3].gen, 10);
  assert.ok(a[3].verified < a[3].experiments && a[3].experiments < a[3].proposals);
  assert.ok(a[3].improvement / a[0].improvement < 3);
  assert.ok(a[3].power < a[0].power);
  for (const v of [5, 5, 5, 3, 3, 3]) assert.ok(trialAdjust(levels, v, 1));
  assert.equal(trialBudget(levels), 0);
  assert.ok(!trialAdjust(levels, 1, 1));
  assert.ok(!trialAdjust(levels, 3, 2));
  const b = compareTimelines(levels);
  assert.ok(b[3].improvement / b[0].improvement >= 4);
  assert.ok(b[3].verified > a[3].verified);
  assert.ok(b[3].improvement / b[0].improvement < 10);
  assert.deepEqual(compareTimelines(levels), b);
  assert.ok(trialAdjust(levels, 5, -1));
  assert.throws(() => compareTimelines([1, 2, 3, 4, 5, 6]));
  assert.throws(() => compareTimelines([0, 0, 0, 0, 0]));
  for (const t of b) {
    assert.ok(Math.abs(t.proposals - t.dropped - t.waiting - t.verified) < 1e-6);
  }
});

test('Trial samples conserve the complete candidate pool, including evictions and both queues', () => {
  for (const levels of [trialStart(), [0, 0, 0, 3, 0, 3], [2, 1, 2, 1, 0, 0]]) {
    for (const path of compareTimelines(levels)) {
      assert.equal(path.samples.length, 61);
      let last = path.samples[0];
      for (const [i, point] of path.samples.entries()) {
        assert.equal(point.second, i * 6);
        assert.ok(Object.values(point).every(n => Number.isFinite(n) && n >= 0));
        assert.ok(Math.abs(point.proposals - point.verified - point.waiting - point.dropped) < 1e-6);
        for (const k of ['proposals', 'experiments', 'verified', 'improvement', 'dropped'])
          assert.ok(point[k] >= last[k]);
        last = point;
      }
      for (const k of ['proposals', 'experiments', 'verified', 'improvement', 'waiting', 'dropped'])
        assert.equal(path[k], last[k]);
    }
  }
});

test('Two different personal bests can be replayed after a rewind and cannot be falsified by editing scores', () => {
  const s = atEra(8),
    a = [0, 0, 0, 3, 0, 3],
    b = [1, 1, 0, 2, 0, 2];
  assert.ok(recordTrial(s.meta, a, compareTimelines(a)));
  assert.ok(recordTrial(s.meta, b, compareTimelines(b)));
  assert.ok(!recordTrial(s.meta, b, compareTimelines(b)));
  assert.equal(s.meta.trial, 440);
  assert.equal(s.meta.peak, 684);
  assert.deepEqual(s.meta.setups, [a, b]);
  assert.ok(validRecord([440, 684], s.meta.setups));
  assert.ok(!validRecord([440, 685], s.meta.setups));
  assert.ok(!validRecord([440, 684], [b, a]));
  assert.ok(!validRecord([0, 684], [[], b]));
  assert.ok(rewind(s));
  const restored = deserialize(serialize(s, 0)).game;
  assert.deepEqual(restored.meta.setups, [a, b]);
  a[0] = 1;
  assert.equal(s.meta.setups[0][0], 0);
  restored.meta.setups[0][0] = 1;
  assert.throws(() => serialize(restored, 0));
});

test('Flight speed is bounded. The medal can be earned and the score freezes on finish', () => {
  const g = newFlight();
  g.up = true;
  for (let n = 0; n < 60; n++) advanceFlight(g, 0.05);
  assert.ok(g.y >= 39);
  g.up = false;
  for (let n = 0; n < 3000 && !g.ended; n++) {
    const first = g.objects.find(x => !x.kind && x.x > 39);
    if (first) g.goal = first.y;
    advanceFlight(g, 1 / 60);
    assert.ok(g.y >= 39 && g.y <= 164);
  }
  assert.ok(g.ended);
  assert.ok(g.score >= 8 && g.score <= 30);
  const clone = structuredClone(g);
  advanceFlight(g, 90);
  assert.deepEqual(g, clone);
  const blank = newFlight();
  advanceFlight(blank, 1e9);
  assert.ok(blank.time < 0.1);
});

test('Synthetic scientific commission fits the training split, with ten hidden observations', () => {
  const { points, fits } = lightCurve();
  assert.equal(points.filter(v => v.hold).length, 10);
  assert.equal(points.length, 39);
  const perturbed = points.map(v => ({ ...v, y: v.hold ? v.y + 100 : v.y }));
  const other = fitCurve(perturbed, true);
  assert.deepEqual(other.coef, fits[2].coef);
  assert.equal(other.period, fits[2].period);
  assert.ok(other.error > 95);
  assert.ok(fits[2].error < fits[1].error && fits[2].error > 0);
  const csv = souvenir(16).content.trim().split('\r\n');
  assert.equal(csv.length, 40);
  assert.equal(souvenir(11).content.trim().split('\r\n').length, 5);
});

test('The OBJ contains exactly the ship used in the real-time preview', () => {
  assert.equal(WORKS.length, 4);
  const lines = souvenir(17).content.trim().split('\n');
  const parse = line => line.slice(2).split(' ').map(Number);
  const points = lines.filter(l => l.startsWith('v ')).map(parse);
  const faces = lines.filter(l => l.startsWith('f ')).map(parse);
  assert.deepEqual(points, KITE_POINTS);
  assert.deepEqual(
    faces,
    KITE_FACES.map(([f]) => f.map(n => n + 1))
  );
  assert.ok(faces.flat().every(i => i >= 1 && i <= points.length));
  assert.equal(souvenir(-1), null);
});

test('PPTX has three slides and a native chart matching the nested workbook', () => {
  // Small PNG for testing the binary packaging, never rendered in the game.
  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const deck = souvenir(14, image);
  assert.equal(deck.filename, 'star-port-briefing.pptx');
  const result = spawnSync('python3', [new URL('inspect_deck.py', import.meta.url).pathname], {
    input: deck.content,
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr?.toString());
});

test('Building is reproducible. The single file contains no external assets or request code', () => {
  const entry = new URL('../index.html', import.meta.url);
  const first = fs.readFileSync(entry);
  const r = spawnSync(process.execPath, [new URL('../tools/build.mjs', import.meta.url).pathname]);
  assert.equal(r.status, 0, r.stderr.toString());
  const second = fs.readFileSync(entry);
  assert.ok(first.equals(second), 'run npm run build after source changes');
  const page = second.toString();
  assert.ok(page.includes(fs.readFileSync(new URL('../LICENSE', import.meta.url), 'utf8').trim()));
  assert.match(page, /connect-src 'none'/);
  assert.equal((page.match(/<script>/g) || []).length, 1);
  assert.doesNotMatch(
    page,
    /\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(|<script\s+src=|@(font-face|import)|<iframe|\beval\s*\(/i
  );
  assert.doesNotMatch(page, /\b(import|export) \{[^}]+\} from/);
  assert.ok(second.length < 600000);
});
