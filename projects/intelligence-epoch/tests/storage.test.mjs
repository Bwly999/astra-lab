import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, advance, step, STEP, OFFLINE_MAX, flow, focus } from '../src/engine.js';
import {
  Vault,
  SAVE_KEYS,
  SAVE_LIMIT,
  serialize,
  deserialize,
  validate,
  offline,
  checksum,
} from '../src/storage.js';
import { atEra, atEnd, seeded } from './examples.mjs';
import { clockText, fmt, signed, spanTime } from '../src/format.js';

const stamp = 1800000000000;
class TestStorage {
  constructor() {
    this.store = new Map();
  }
  setItem(k, v) {
    if (this.full) throw Object.assign(Error('no room'), { name: 'QuotaExceededError' });
    this.store.set(k, v);
  }
  getItem(k) {
    if (this.denied) throw Error('read denied');
    return this.store.get(k) ?? null;
  }
  removeItem(k) {
    if (this.denied) throw Error('no write');
    this.store.delete(k);
  }
}
function pack(game, at = stamp) {
  return JSON.stringify({
    format: 'intelligence-epoch/1',
    at,
    game,
    check: checksum(at + '|' + JSON.stringify(game)),
  });
}

test('Every era and the cruising end state have a lossless validated round-trip', () => {
  for (const g of [...Array.from({ length: 24 }, (_, i) => atEra(i)), atEnd()]) {
    const raw = serialize(g, stamp);
    assert.ok(Buffer.byteLength(raw) < SAVE_LIMIT);
    const obj = deserialize(raw);
    assert.equal(obj.at, stamp);
    assert.deepEqual(g, obj.game);
    assert.equal(serialize(obj.game, obj.at), raw);
  }
});
test('Offline and foreground paths apply identical half-second decisions', () => {
  for (const i of [0, 8, 11, 17, 18, 19, 20, 23]) {
    const a = atEra(i),
      b = structuredClone(a);
    a.speed = b.speed = 8;
    a.autoInstall = b.autoInstall = true;
    const seconds = 700;
    const r = offline(a, stamp, stamp + seconds * 1000 + 499);
    for (let k = 0; k < seconds / STEP; k++) step(b);
    assert.equal(r.spent, seconds);
    assert.equal(r.anomaly, false);
    assert.deepEqual(a, b);
    validate(a);
  }
});
test('Eight-hour ceiling, paused saves, negative jumps, millisecond residue and malformed clocks', () => {
  const a = createGame(),
    b = createGame();
  const report = offline(a, stamp, stamp + 365 * 86400000);
  assert.equal(report.spent, 28800);
  assert.equal(report.anomaly, true);
  assert.equal(advance(b, 1e19), OFFLINE_MAX);
  assert.deepEqual(a, b);
  assert.ok(a.won);
  validate(a);
  const p = createGame();
  p.paused = true;
  const copy = structuredClone(p);
  assert.equal(offline(p, 0, 86400000).spent, 0);
  assert.deepEqual(copy, p);
  assert.equal(focus(p), false);
  const c = createGame();
  for (const delta of [-10000000, -1, 0, 499, NaN, Infinity, -Infinity]) {
    const r = offline(c, stamp, stamp + delta);
    assert.equal(r.back, delta < -2000);
    assert.equal(r.spent, 0);
    assert.deepEqual(c, createGame());
  }
  assert.equal(offline(c, stamp, stamp + 500).spent, 0.5);
  assert.equal(advance(c, NaN), 0);
  assert.equal(advance(c, Infinity), 0);
  assert.equal(advance(c, -1), 0);
  assert.equal(advance(c, 0.499999), 0);
  assert.equal(c.time, 0.5);
});
test('A clock rollback preserves the prior mark until explicitly re-anchored', () => {
  const db = new TestStorage(),
    v = new Vault(db);
  v.load();
  const g = createGame();
  assert.ok(v.write(g, stamp));
  advance(g, 5);
  assert.ok(v.write(g, stamp - 86400000));
  assert.equal(v.through, stamp);
  const after = new Vault(db),
    saved = after.load();
  assert.equal(saved.at, stamp);
  assert.equal(offline(saved.game, saved.at, stamp).spent, 0);
  assert.equal(offline(saved.game, saved.at, stamp + 1000).spent, 1);
  assert.ok(after.write(saved.game, stamp - 86400000, true));
  assert.equal(after.through, stamp - 86400000);
});
test('Invalid JSON, huge imports, checksum damage and disguised invalid states are rejected', () => {
  const s = createGame();
  const raw = serialize(s, stamp);
  for (const v of [
    '',
    null,
    42,
    {},
    '[]',
    '0',
    'null',
    '{bad',
    ' '.repeat(SAVE_LIMIT + 1),
    raw.replace('31', '30'),
    raw.replace('epoch/1', 'epoch/9'),
    raw.replace('1800000000000', '1800000000001'),
  ]) {
    assert.throws(() => deserialize(v));
  }
  for (const n of [-1, 0.1, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => serialize(s, n));
    assert.throws(() => deserialize(pack(s, n)));
  }
  const mutations = [
    x => (x.era = 99),
    x => (x.seed = 0),
    x => (x.time = 0.03),
    x => (x.inEra = 2),
    x => (x.speed = 16),
    x => (x.mix = 100),
    x => (x.mix = 31),
    x => (x.eventIn = 0),
    x => (x.focusCd = 62),
    x => (x.priority = -2),
    x => (x.owned = 257),
    x => (x.owned = 128),
    x => (x.enabled = 1),
    x => (x.levels[3] = 999),
    x => x.levels.push(1),
    x => (x.levels = '123456'),
    x => (x.autoShift = 1),
    x => (x.tools = '<script>'),
    x => (x.cash = 1e100),
    x => (x.cash = -40),
    x => (x.chips = 1000),
    x => (x.focus = 3),
    x => (x.eventLeft = 15),
    x => (x.buffLeft = -3),
    x => (x.completed = 1),
    x => (x.won = true),
    x => (x.orbit = 1),
    x => (x.checked = 1e12),
    x => (x.k = 1e9),
    x => (x.data = 400),
    x => (x.cpu = false),
    x => (x.ranks = [1, 1, 1]),
    x => (x.ideas = 2),
    x => (x.rd = 3),
    x => (x.profileMask = 4),
    x => (x.context = 1),
    x => (x.depth = 1),
    x => (x.patents = 1),
    x => (x.links[0] = 0),
    x => (x.triggers[2] = 2),
    x => (x.direction = 41),
    x => (x.turns = [5]),
    x => (x.turns = Array(9).fill(4)),
    x => (x.boardSize = 6),
    x => (x.boardSize = 5),
    x => (x.usedBoard = true),
    x => (x.meta.solved = 9),
    x => (x.meta.best = 125),
    x => (x.meta.trial = 444),
    x => (x.meta.peak = 9999),
    x => (x.meta.setups = [[0, 0, 0], []]),
    x => (x.meta.jobs = 7),
    x => (x.meta.furthest = 5),
    x => (x.meta.echo = 100),
    x => (x.meta.legacy = [0, 0, 5]),
    x => (x.meta.endings = 4),
    x => (x.meta.stars = 99),
    x => (x.meta.furthest = 25),
    x => (x.meta.badges = 1 << 30),
    x => (x.meta.stamps = 1 << 24),
    x => (x.log[0].text = '<img src=x>'),
    x => (x.log[0].kind = 'unknown'),
    x => (x.log[0].time = 99),
    x => (x.log[0].text = 'x'.repeat(140)),
    x => (x.log[0].text = 'bad\u0015'),
    x => (x.log = null),
    x => Object.defineProperty(x, '__proto__', { value: { polluted: true }, enumerable: true }),
    x => (x.meta.constructor = 1),
    x => (x.meta = null),
  ];
  for (const change of mutations) {
    const x = structuredClone(s);
    change(x);
    assert.throws(() => validate(x), undefined, String(change));
    assert.throws(() => deserialize(pack(x)), undefined, String(change));
  }
  for (const x of [NaN, Infinity, -Infinity, '01', null]) assert.throws(() => serialize({ ...s, k: x }, stamp));
  assert.equal({}.polluted, undefined);
});

test('Random one-character damage to a real late save never silently changes game state', () => {
  const source = atEra(22),
    raw = serialize(source, stamp),
    r = seeded(71);
  for (let n = 0; n < 500; n++) {
    const i = r(raw.length);
    const corrupt = raw.slice(0, i) + (raw[i] === 'X' ? 'Y' : 'X') + raw.slice(i + 1);
    assert.throws(() => deserialize(corrupt));
  }
});
test('Storage snapshots, backup rotation and damaged-primary recovery', () => {
  const db = new TestStorage(),
    v = new Vault(db),
    a = createGame();
  assert.equal(v.load(), null);
  assert.equal(v.blocked, false);
  assert.ok(v.write(a, stamp));
  assert.ok(v.snapshot(a, stamp));
  advance(a, 10);
  assert.ok(v.write(a, stamp + 10000));
  assert.ok(v.write(a, stamp + 11000));
  assert.equal(deserialize(v.read(1)).game.time, 0, 'timestamp-only writes preserve distinct backups');
  advance(a, 10);
  assert.ok(v.write(a, stamp + 20000));
  assert.equal(deserialize(v.read(1)).game.time, 10);
  assert.equal(deserialize(v.read(2)).game.time, 0);
  db.setItem(SAVE_KEYS[0], 'invalid');
  const next = new Vault(db),
    valid = next.load();
  assert.ok(next.recovered);
  assert.equal(valid.game.time, 10);
  assert.ok(next.write(valid.game, stamp + 20001));
  assert.equal(deserialize(next.read(1)).game.time, 10);
  db.setItem(SAVE_KEYS[0], 'invalid');
  db.setItem(SAVE_KEYS[1], 'invalid');
  const snapshot = new Vault(db);
  assert.equal(snapshot.load().game.time, 0);
  assert.ok(snapshot.clear());
  assert.equal(db.store.size, 0);
});
test('Multi-tab conflicts, invalid-only saves, read denial and quota errors keep a recovery path', () => {
  const db = new TestStorage(),
    a = new Vault(db),
    b = new Vault(db),
    g = createGame();
  a.load();
  assert.ok(a.write(g, stamp));
  b.load();
  advance(g, 8);
  assert.ok(a.write(g, stamp + 8000));
  assert.equal(b.write(createGame(), stamp + 9000), false);
  assert.ok(b.conflict);
  assert.equal(b.snapshot(g, stamp + 9000), false);
  assert.equal(deserialize(db.getItem(SAVE_KEYS[0])).game.time, 8);
  assert.ok(b.write(createGame(), stamp + 9000, true));
  assert.equal(b.conflict, false);
  assert.equal(a.write(g, stamp + 10000), false);
  db.setItem(SAVE_KEYS[0], 'invalid');
  db.setItem(SAVE_KEYS[1], 'broken');
  const bad = new Vault(db);
  assert.equal(bad.load(), null);
  assert.equal(bad.blocked, true);
  assert.equal(bad.write(g, stamp), false);
  assert.equal(db.getItem(SAVE_KEYS[0]), 'invalid');
  assert.ok(bad.write(g, stamp, true));
  db.full = true;
  advance(g, 1);
  assert.equal(bad.write(g, stamp + 1), false);
  assert.match(bad.error, /不足/);
  assert.equal(deserialize(db.getItem(SAVE_KEYS[0])).game.time, 8);
  db.full = false;
  db.denied = true;
  const no = new Vault(db);
  assert.equal(no.load(), null);
  assert.equal(no.available, false);
  assert.equal(no.clear(), false);
  const none = new Vault(null);
  assert.equal(none.write(g, stamp), false);
  assert.equal(none.snapshot(g, stamp), false);
  assert.equal(none.clear(), false);
  assert.deepEqual(deserialize(serialize(g, stamp)).game, g);
});
test('Extremely large but finite resources remain bounded, formatted and serializable', () => {
  const s = atEnd();
  s.cash = 1e14;
  s.ranks = [40, 40, 40];
  s.meta.autos = 1e14;
  s.meta.hello = 1e14;
  s.time = 1e14;
  s.inEra = 1e14;
  validate(s);
  advance(s, 3600);
  validate(s);
  assert.equal(s.time, 1e14);
  assert.ok(s.cash <= 1e14);
  const f = flow(s);
  for (const n of [0, 1e-10, 0.005, 0.95, 9999.9, 1e8, 1e12, 1e14, -1e10, Infinity, NaN, f.cash, f.k]) {
    for (const str of [fmt(n), signed(n), spanTime(n)]) assert.doesNotMatch(str, /NaN|Infinity|undefined/);
  }
  assert.equal(clockText(90061), '25:01:01');
  assert.equal(fmt(1e8), '1亿');
  assert.equal(fmt(1e4), '1万');
  assert.equal(fmt(9999.9), '1万');
});
