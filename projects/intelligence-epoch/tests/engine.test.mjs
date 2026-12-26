import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, FUTURE } from '../src/eras.js';
import { FUTURES, DERIVATIVES, MODULES } from '../src/catalog.js';
import { atEra, atEnd, seeded } from './examples.mjs';
import {
  step,
  createGame,
  scale,
  levelCost,
  maxLevel,
  floorLevel,
  advance,
  flow,
  focus,
  progress,
  suggest,
  targets,
  upgrade,
  complete,
  has,
  moduleOn,
  chooseEvent,
  toggleModule,
  connectItem,
  setTrigger,
  selectProfile,
  selectBranch,
  rewind,
  reward,
  buyLegacy,
  STEP,
  OFFLINE_MAX,
  LAST,
  orderEra,
} from '../src/engine.js';
import { validate, deserialize, serialize } from '../src/storage.js';

function near(a, b, tolerance = 1e-8) {
  assert.ok(Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b)), a + ' differs from ' + b);
}
function positiveRates(f) {
  for (const [key, v] of Object.entries(f))
    if (typeof v === 'number') assert.ok(Number.isFinite(v), key + ' is not finite');
  for (const k of ['k', 'checked', 'shipped', 'cash', 'served', 'external', 'training', 'reviewed', 'power'])
    assert.ok(f[k] > 0, 'missing ' + k);
  assert.ok(f.reliability >= 0 && f.reliability <= 1 && f.power <= 1);
}

test('A complete run visits all 72 objectives, even without input or a puzzle', () => {
  for (let branch = 0; branch < 3; branch++)
    for (const seed of [1, 57813, 0x7fffffff, 0xffffffff]) {
      const s = createGame(seed),
        seen = new Set();
      assert.ok(selectBranch(s, branch));
      while (!s.won && s.time < OFFLINE_MAX) {
        const before = s.completed;
        seen.add(3 * s.era + s.part);
        step(s);
        if (s.completed !== before) validate(s);
        if (s.time === 300) assert.ok([4, 5].includes(s.era), 'first five minutes at ' + s.era);
        if (s.time === 1200) assert.ok(s.era >= 8 && s.era <= 11, 'first 20 min at ' + s.era);
      }
      assert.equal(seen.size, 72);
      assert.ok(s.won);
      assert.equal(s.orbit, 0);
      assert.equal(s.chips, 96);
      assert.equal(s.meta.jobs, 24);
      assert.equal(s.meta.endings, 1 << branch);
      assert.equal(s.meta.stamps, 0);
      assert.ok(s.meta.autos > 100);
      assert.ok(s.meta.best < 4 * 3600);
      assert.equal(s.meta.best, s.time);
      assert.ok(s.ranks.every(n => n > 0));
    }
});

test('A disabled switch waits for exactly one manual gate and preserves a limited surplus', () => {
  const s = createGame();
  s.autoStudy = false;
  s.autoShift = false;
  s.autoBuild = false;
  assert.equal(complete(s), false);
  for (let i = 0; i < 3; i++) {
    advance(s, 600);
    assert.equal(progress(s), 1);
    assert.equal(s.part, i);
    assert.equal(s.era, 0);
    assert.ok(s.k <= 1.8 * targets(s).k + 1);
    const surplus = s.k - targets(s).k;
    assert.ok(complete(s));
    near(s.k, surplus);
    assert.equal(s.checked, 0);
    assert.equal(s.shipped, 0);
    validate(s);
  }
  assert.equal(s.era, 1);
  assert.equal(s.meta.autos, 0);
  assert.ok(s.levels.every(n => n === floorLevel(s)));
});

test('Power, review and inference change different parts of the economy', () => {
  const s = createGame();
  const f = flow(s);
  near(f.power, 1);
  near(f.reliability, 1);
  s.levels = [4, 4, 4, 1, 4, 1];
  const brownout = flow(s);
  assert.ok(brownout.power < 0.7);
  assert.ok(brownout.reliability < 0.6);
  s.voltage = 0;
  assert.ok(flow(s).power > brownout.power);
  s.voltage = 1;
  s.levels[5] = 4;
  const weak = flow(s);
  assert.ok(weak.k > brownout.k);
  s.policy = 1;
  const guarded = flow(s);
  near(guarded.reliability, 1);
  assert.ok(guarded.training < weak.training && guarded.pay > weak.pay);
  s.policy = 2;
  const signed = flow(s);
  assert.ok(signed.checked > weak.checked);
  s.policy = 0;
  s.cpu = 0;
  s.mix = 15;
  const low = flow(s);
  s.mix = 65;
  const high = flow(s);
  assert.ok(low.training > high.training);
  assert.ok(high.served > low.served);
  assert.ok(high.samplesBack > low.samplesBack);
});

test('Costs, upgrade limits, purchase suggestions and installed scripts cannot overdraw', () => {
  for (const i of [0, 4, 10, 17, 19, 23]) {
    const s = atEra(i),
      copy = structuredClone(s);
    const a = suggest(s);
    assert.deepEqual(s, copy);
    assert.ok(a >= 0 && a < 6);
    s.cash = 0;
    assert.ok(!upgrade(s, a));
    assert.ok(!upgrade(s, -1));
    assert.ok(!upgrade(s, 6));
    assert.equal(s.cash, 0);
    s.cash = 1e14;
    for (let j = 0; j < 6; j++) {
      let rest = s.cash,
        last = 0;
      while (s.levels[j] < maxLevel(s)) {
        const cost = levelCost(s, j);
        assert.ok(cost > last);
        rest -= cost;
        assert.equal(upgrade(s, j), true);
        assert.equal(rest, s.cash);
        last = cost;
      }
      assert.equal(levelCost(s, j), 0);
      assert.ok(!upgrade(s, j));
    }
    assert.equal(suggest(s), -1);
    validate(s);
  }
  const s = createGame();
  assert.ok(!toggleModule(s, 0));
  assert.ok(!toggleModule(s, -1));
  s.chips = 100;
  assert.ok(!toggleModule(s, 7));
  assert.ok(toggleModule(s, 0));
  assert.equal(s.buyIn, 4);
  assert.equal(s.chips, 99);
  assert.ok(moduleOn(s, 0));
  assert.ok(toggleModule(s, 0));
  assert.ok(!moduleOn(s, 0));
  assert.equal(s.chips, 99);
});

test('Automation can run independently and consumes real chips, cooldown and orders', () => {
  const s = createGame(408);
  s.autoInstall = true;
  s.autoBuild = false;
  advance(s, 100);
  assert.equal(s.meta.autos, 0);
  assert.ok(moduleOn(s, 0));
  toggleModule(s, 0);
  s.autoBuild = true;
  advance(s, 8000);
  assert.equal(s.owned, 255);
  assert.equal(s.enabled, 254);
  assert.ok(s.meta.autos > 0);
  const earned = 4 * s.era + Math.min(s.part, 2) + (s.won ? 2 * (s.orbit + 1) : 0);
  assert.equal(s.chips, earned - MODULES.reduce((a, m) => a + m.fee, 0));
  const a = createGame();
  const plain = flow(a).k;
  assert.ok(focus(a));
  assert.ok(!focus(a));
  near(flow(a).k / plain, 1.75);
  advance(a, 15);
  assert.equal(a.focus, 0);
  assert.equal(a.focusCd, 50);
  advance(a, 50);
  assert.ok(focus(a));
  validate(s);
});

test('The paired-feedback and pretrained chapters materially change the limiting resource', () => {
  const s = atEra(6);
  const before = flow(s);
  s.part = 1;
  near(flow(s).sampleCost, before.sampleCost * 0.62);
  s.context = 1;
  near(flow(s).computeCost, before.computeCost * 1.36);
  const pair = atEra(9);
  pair.cpu = 0;
  pair.mix = 15;
  pair.data = 0;
  pair.levels = [22, 18, 22, 22, 22, 22];
  const scarce = flow(pair);
  pair.mix = 30;
  const sufficient = flow(pair);
  assert.ok(sufficient.training > scarce.training);
  assert.ok(scarce.feedback);
  const short = atEra(13);
  const quick = flow(short);
  short.depth = 1;
  near(flow(short).serveCost / quick.serveCost, 1.42);
  near(flow(short).checkCap / quick.checkCap, 1.54);
  assert.ok(!selectProfile(createGame(), 0));
  for (let i = 0; i < 4; i++) assert.ok(selectProfile(short, i));
  assert.equal(short.profileMask, 15);
  assert.ok(has(short.meta.badges, 2));
});

test('Events resolve once and automatic selection never blocks a run', () => {
  const s = createGame();
  advance(s, 48);
  assert.ok(s.event >= 0);
  assert.ok(!chooseEvent(s, 3));
  assert.ok(chooseEvent(s, 1));
  assert.ok(!chooseEvent(s, 1));
  assert.equal(s.buffLeft, 64);
  advance(s, 64);
  assert.equal(s.buff, -1);
  const other = createGame();
  other.stories = false;
  advance(other, 48.5);
  assert.ok(other.buff >= 0);
  assert.equal(other.event, -1);
  const automatic = createGame();
  advance(automatic, 86);
  assert.ok(automatic.buff >= 0);
  assert.equal(automatic.event, -1);
});

test('The tenfold scenario increases proposal diversity subject to validation and energy', () => {
  const s = atEra(FUTURE);
  assert.ok(!selectBranch(s, 0));
  const f = flow(s);
  near(f.proposals / f.baseIdeas, 10);
  assert.ok(f.verified < f.proposals);
  assert.ok(f.diversity > 1 && f.diversity < 3);
  assert.notEqual(f.k, f.proposals);
  const guard = structuredClone(s);
  guard.branch = 0;
  near(flow(guard).proposals / flow(guard).baseIdeas, FUTURES[0].gen);
  assert.ok(flow(guard).supply > f.supply);
  const middle = structuredClone(s);
  middle.branch = 1;
  near(flow(middle).proposals / flow(middle).baseIdeas, 3);
  s.levels[3] = maxLevel(s);
  s.levels[5] = maxLevel(s);
  const full = flow(s);
  s.levels[5] = floorLevel(s);
  s.levels[3] = floorLevel(s);
  s.voltage = 2;
  const limited = flow(s);
  assert.ok(limited.diversity < full.diversity);
  assert.ok(limited.verified < full.verified);
  const tide = atEra(19);
  tide.inEra = 10;
  const high = flow(tide);
  tide.inEra = 30;
  assert.ok(flow(tide).supply < high.supply * 0.55);
  const moon = atEra(20);
  near(flow(moon).link, 0.24);
  moon.inEra = 18;
  near(flow(moon).link, 1);
});

test('The experimental loop uses capped queues, real trade-offs, then improves all three tracks', () => {
  const s = atEra(17);
  s.ideas = 0;
  s.prototypes = 0;
  s.rd = 0;
  s.ranks = [0, 0, 0];
  const initial = flow(s);
  s.allocation = 2;
  const busy = flow(s);
  assert.ok(busy.k < initial.k && busy.checked < initial.checked);
  assert.ok(busy.verified > initial.verified);
  s.autoStudy = false;
  s.autoShift = false;
  for (let i = 0; i < 6500; i++) {
    const f = flow(s);
    const before = s.ideas + s.prototypes;
    step(s);
    assert.ok(s.ideas + s.prototypes <= before + (f.proposals - f.verified) * STEP + 1e-7);
    assert.ok(s.ideas >= 0 && s.ideas <= f.queueCap + 1e-6);
    assert.ok(s.prototypes >= 0 && s.prototypes <= f.queueCap + 1e-6);
  }
  assert.ok(s.ranks.every(x => x > 0));
  const post = flow(s);
  assert.ok(post.computeCost < initial.computeCost);
  assert.ok(post.algEff > initial.algEff);
  validate(s);
});

test('Reusable products are limited by completion, rules, working lanes and inference cost', () => {
  assert.ok(!connectItem(createGame(), 0, 0));
  const early = atEra(1);
  assert.ok(!connectItem(early, 1, 0));
  assert.ok(!connectItem(early, 0, 1));
  const s = atEra(18),
    start = s.chips;
  const clean = flow(s);
  assert.ok(connectItem(s, 0, 17));
  assert.ok(!connectItem(s, 1, 17));
  assert.equal(s.chips, start - 8);
  assert.ok(flow(s).trainCap > clean.trainCap);
  near(flow(s).publicShare, 0.92);
  assert.ok(setTrigger(s, 0, 2));
  near(flow(s).publicShare, 1);
  assert.ok(!setTrigger(s, 0, 6));
  assert.ok(connectItem(s, 1, 2));
  assert.ok(connectItem(s, 2, 14));
  assert.ok(setTrigger(s, 2, 1));
  assert.ok(has(s.meta.badges, 12));
  assert.ok(flow(s).cash > clean.cash);
  near(flow(s).publicShare, 0.84);
  const rest = s.chips;
  assert.ok(connectItem(s, 1, -1));
  assert.ok(connectItem(s, 1, 2));
  assert.equal(s.chips, rest);
  validate(s);
  s.part = 2;
  near(flow(s).publicShare, 0.84);
  const m = atEra(19);
  assert.ok(!connectItem(m, 0, 19));
  const late = atEra(20);
  assert.ok(connectItem(late, 0, 19));
  assert.ok(setTrigger(late, 0, 3));
  late.data = 0;
  assert.ok(has(flow(late).active, 19));
  late.data = flow(late).dataCap;
  assert.ok(!has(flow(late).active, 19));
  for (const [i, cost] of DERIVATIVES) {
    const g = atEra(i + 1);
    g.chips = cost - 1;
    assert.ok(!connectItem(g, 0, i));
    g.chips++;
    assert.ok(connectItem(g, 0, i));
    assert.ok(has(flow(g).active, i));
    positiveRates(flow(g));
  }
});

test('The ending keeps cruising, gives a bounded prize, then rewinds with collections intact', () => {
  const early = createGame();
  assert.ok(!rewind(early));
  assert.equal(reward(early), 0);
  const s = atEnd();
  assert.equal(reward(s), 12);
  s.motion = false;
  s.sound = true;
  const old = s.meta.best;
  const orders = new Set();
  for (let i = 0; i < 48; i++) {
    orders.add(orderEra(s));
    s.cash = 1e14;
    s.k = targets(s).k;
    s.checked = targets(s).checked;
    s.shipped = targets(s).shipped;
    s.time += STEP;
    assert.ok(complete(s));
    validate(s);
  }
  assert.equal(orders.size, ERAS.length);
  assert.equal(s.meta.echo, 8);
  assert.equal(s.meta.best, old);
  assert.ok(rewind(s));
  assert.equal(s.meta.runs, 1);
  assert.equal(s.meta.endings, 4);
  assert.equal(s.meta.echo, 20);
  assert.equal(s.era, 0);
  assert.equal(s.cash, 31);
  assert.equal(s.sound, true);
  assert.equal(s.motion, false);
  assert.ok(buyLegacy(s, 2));
  assert.equal(s.meta.echo, 19);
  assert.ok(!buyLegacy(s, 3));
  selectBranch(s, 0);
  advance(s, OFFLINE_MAX);
  assert.ok(s.won);
  assert.ok(rewind(s));
  assert.equal(s.cash, 59);
  selectBranch(s, 1);
  advance(s, OFFLINE_MAX);
  assert.equal(s.meta.endings, 7);
  assert.ok(has(s.meta.badges, 11));
  validate(s);
});

test('Seeded stress: production conservation and playable state at every sampled tick', () => {
  const r = seeded(8642);
  for (let branch = 0; branch < 3; branch++) {
    const s = createGame(9412 + branch);
    s.branch = branch;
    for (let tick = 0; tick < 41000; tick++) {
      if (!(tick % 367)) {
        s.voltage = r(3);
        s.mix = 15 + 5 * r(11);
        s.policy = r(3);
        s.priority = r(7);
        if (s.era >= 5) s.context = r(2);
        if (s.era >= 8) selectProfile(s, r(4));
        if (s.era >= 11) {
          s.allocation = r(3);
          s.direction = r(4);
        }
        if (s.era >= 13) s.depth = r(2);
        const j = r(3);
        connectItem(s, j, DERIVATIVES[r(DERIVATIVES.length)][0]);
        setTrigger(s, j, r(6));
        toggleModule(s, r(8));
        focus(s);
        assert.deepEqual(deserialize(serialize(s, 3456)).game, s);
      }
      if (tick % 49 === 0) {
        const f = flow(s);
        positiveRates(f);
        assert.ok(f.spentData <= f.grossData + s.data / STEP + 0.0001);
        assert.ok(f.spentCpu <= f.grossCpu + s.cpu / STEP + 0.0001);
        near(f.grossData, f.input + f.samplesBack);
        near(f.spentCpu, f.training * f.computeCost + f.served * f.serveCost);
        near(f.spentData, f.sampleCost * f.training);
        near(f.external, f.served * f.publicShare);
        assert.ok(f.reviewed <= f.training + 0.0001);
        assert.ok(f.training <= f.trainCap + 0.0001);
        assert.ok(f.served <= f.serveCap + 0.0001);
        near(f.data, Math.max(-s.data / STEP, Math.min(f.grossData - f.spentData, (f.dataCap - s.data) / STEP)));
        near(f.cpu, Math.max(-s.cpu / STEP, Math.min(f.grossCpu - f.spentCpu, (f.cpuCap - s.cpu) / STEP)));
        near(f.b, scale(s));
        validate(s);
      }
      step(s);
    }
    validate(s);
    assert.ok(s.era >= LAST - 2);
  }
});
