'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const lab = require('../src/lab');
const { policy, corpus, audit, metrics } = lab;
const reference = require('../demo/reference.json');

test('configuration is bounded and typo-intolerant', () => {
  assert.deepEqual(lab.options({ seed: 0, population: 40, generations: 48 }),
    { seed: 0, dataSeed: 2027, population: 40, generations: 48 });
  for (const bad of [null, [], { seed: -1 }, { dataSeed: 2 ** 32 }, { seed: 1.5 }, { seed: '7' },
    { generations: 0 }, { generations: 49 }, { population: 7 }, { population: 41 }, { pop: 13 }]) {
    assert.throws(() => lab.options(bad));
  }
  assert.throws(() => corpus.partition(0, 'custom'));
});

test('case identities, structures, seeds and actual job data are separated', () => {
  const all = [];
  for (const [split, size] of Object.entries({ train: 36, validation: 24, test: 112, tiny: 16 })) {
    const cases = corpus.partition(2027, split);
    assert.equal(cases.length, size);
    assert.deepEqual(cases, corpus.partition(2027, split));
    assert.notDeepEqual(cases[0].jobs, corpus.partition(2028, split)[0].jobs);
    if (split === 'test') {
      for (const family of corpus.families) assert.equal(cases.filter(c => c.family === family).length, 16);
    }
    for (const c of cases) {
      assert.equal(c.split, split);
      if (['train', 'validation'].includes(split)) assert.ok(corpus.regular.includes(c.family));
      if (split === 'tiny') assert.ok(c.jobs.length <= 12);
      if (c.family === 'long') assert.ok(c.jobs.length >= 52);
      assert.ok(Object.isFrozen(c.jobs[0]));
      audit.validateJobs(c.jobs);
      all.push(c);
    }
  }
  assert.equal(new Set(all.map(c => c.id)).size, all.length);
  assert.equal(new Set(all.map(c => JSON.stringify(c.jobs))).size, all.length);
});

test('complete reference reproduces including all rejection reasons and serialized numerical values', () => {
  const events = [];
  const result = lab.run({}, e => events.push(e));
  assert.deepStrictEqual(result, reference);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result)), result);
  assert.deepStrictEqual(require('../examples/policy.json'), lab.champion(result).genes);
  assert.equal(events.filter(e => e.stage === 'evolution').length, result.config.generations);
  assert.deepEqual([...new Set(events.map(e => e.stage))], ['setup', 'evolution', 'control', 'test', 'tiny']);
  assert.equal(result.evolution.accepted, 454);
  assert.equal(result.control.accepted, result.evolution.accepted);
  assert.equal(result.test.summary.against.tuned.wins, 65);
  assert.equal(result.test.summary.against.tuned.losses, 5);
  assert.equal(result.tiny.summary.against.exact.ties, 15);
});

test('a different training seed changes ancestry and cannot change corpus generation', () => {
  const config = { generations: 3, population: 8, dataSeed: 0 };
  const a = lab.run({ ...config, seed: 0 });
  const b = lab.run({ ...config, seed: 1 });
  assert.notDeepEqual(a.evolution.log, b.evolution.log);
  assert.deepEqual(a.baselines, b.baselines);
  assert.deepEqual(a.test.scores.atc, b.test.scores.atc);
  assert.deepEqual(a.tiny.scores.exact, b.tiny.scores.exact);
  assert.deepEqual(a, lab.run({ ...config, seed: 0 }));
});

test('changing every held-out queue cannot change search, tuning, or finalist selection', () => {
  const trace = [];
  const instrument = {
    ...corpus,
    partition(seed, split) {
      trace.push(split);
      return corpus.partition(['test', 'tiny'].includes(split) ? seed + 1 : seed, split);
    }
  };
  const module = { exports: {} };
  const dependencies = { './corpus': instrument, './audit': audit, './policy': policy, './metrics': metrics };
  const source = fs.readFileSync(require.resolve('../src/lab'), 'utf8');
  vm.runInNewContext(source, { module, require: name => dependencies[name] });
  const config = { seed: 913, generations: 3, population: 9 };
  const altered = JSON.parse(JSON.stringify(module.exports.run(config, e => trace.push('stage:' + e.stage))));
  const normal = lab.run(config);
  assert.ok(trace.indexOf('test') > trace.lastIndexOf('stage:control'));
  assert.ok(trace.indexOf('tiny') > trace.lastIndexOf('stage:test'));
  assert.deepEqual(normal.evolution, altered.evolution);
  assert.deepEqual(normal.control, altered.control);
  assert.deepEqual(normal.baselines, altered.baselines);
  assert.notDeepEqual(normal.test, altered.test);
  assert.notDeepEqual(normal.tiny, altered.tiny);
});

test('all candidates have valid lineage, auditable fitness and strict survivor ranking', () => {
  const { evolution: e, control, config } = reference;
  const train = corpus.partition(config.dataSeed, 'train');
  const weights = train.map(c => audit.validateJobs(c.jobs).scale);
  assert.equal(e.log.length, config.generations * config.population);
  assert.equal(e.accepted, control.accepted);
  for (const arm of [e, control]) {
    const unique = new Set();
    for (const [i, entry] of arm.log.entries()) {
      assert.equal(entry.id, i + 1);
      assert.equal(entry.parents.length, entry.kind === 'crossover' ? 2 : entry.kind === 'mutation' ? 1 : 0);
      assert.equal(new Set(entry.parents).size, entry.parents.length);
      for (const p of entry.parents) {
        assert.ok(arm.log[p - 1].generation < entry.generation);
        assert.ok(e.rounds[entry.generation - 1].survivors.includes(p));
      }
      if (entry.rejected) {
        assert.equal(entry.train, undefined);
        assert.equal(entry.validation, undefined);
        if (entry.rejected === 'duplicate') {
          assert.ok(entry.duplicateOf < entry.id);
          assert.equal(policy.canonical(entry.genes), policy.canonical(arm.log[entry.duplicateOf - 1].genes));
        } else assert.equal(entry.rejected, policy.reject(entry.genes));
      } else {
        assert.equal(policy.reject(entry.genes), null);
        const key = policy.canonical(entry.genes);
        assert.equal(unique.has(key), false);
        unique.add(key);
        assert.equal(entry.train.costs.length, train.length);
        const normalized = entry.train.costs.map((cost, j) => {
          assert.ok(Number.isSafeInteger(cost) && cost >= 0 && cost <= weights[j]);
          return cost * 100 / weights[j];
        });
        assert.equal(metrics.rounded(metrics.mean(normalized)), entry.train.mean);
        assert.equal(!!entry.validation, arm.finalists.includes(entry.id));
        assert.equal(entry.test, undefined);
      }
    }
    assert.equal(arm.accepted, unique.size);
    const best = arm.log.filter(c => c.train).sort(lab.trainRank).slice(0, 6);
    best.sort((a, b) => a.validation.mean - b.validation.mean || lab.trainRank(a, b));
    assert.deepEqual(arm.finalists, best.map(c => c.id));
  }
  for (const round of e.rounds) {
    const retained = e.log.filter(c => c.train && c.generation <= round.generation)
      .sort(lab.trainRank).slice(0, config.population);
    assert.deepEqual(round.survivors, retained.map(c => c.id));
    assert.equal(round.best, retained[0].train.mean);
    assert.equal(round.leader, retained[0].id);
  }
  assert.ok(e.log.some(x => x.kind === 'crossover'));
  assert.ok(e.log.some(x => x.kind === 'mutation'));
  assert.notEqual(e.rounds.at(-1).leader, e.finalists[0]);
});

test('replay rejects unscored pairs and checks cost tampering', () => {
  const r = reference;
  const picked = lab.replay(r, 'test-mixed-02');
  assert.equal(picked.cost, 2231);
  assert.equal(lab.replay(r, 'test-mixed-02', 'tuned').cost, 2142);
  assert.equal(picked.steps.at(-1).cumulative, picked.cost);
  const raw = lab.replay(r, 'test-mixed-02', 'raw');
  assert.equal(raw.cost - picked.cost, picked.moves.reduce((s, m) => s + m.saved, 0));
  assert.equal(lab.replay(r, 'train-mixed-01', 1).cost, r.evolution.log[0].train.costs[0]);
  assert.equal(lab.replay(r, 'train-mixed-01', 'R0006').cost, r.control.log[5].train.costs[0]);
  assert.throws(() => lab.replay(r, 'test-mixed-02', 1), /not tested/);
  assert.throws(() => lab.replay(r, 'test-mixed-02', 'R0006'), /not tested/);
  assert.throws(() => lab.replay(r, 'validation-mixed-01', 1), /No recorded/);
  assert.throws(() => lab.replay(r, 'test-mixed-01', 'exact'));
  assert.throws(() => lab.replay(r, 'test-mixed-99'));
  const corrupt = structuredClone(r);
  corrupt.test.scores.winner.costs[0]++;
  assert.throws(() => lab.replay(corrupt, 'test-mixed-01'), /differs/);
});

test('paired differences, relative reductions, zero comparator and confidence bounds', () => {
  const rows = [5, 3, 7].map(x => ({ family: 'x', raw: { a: x, b: 4 }, normalized: { a: x, b: 4 } }));
  assert.deepEqual(metrics.paired(rows, 'a', 'b'), {
    mean: 5, otherMean: 4, reduction: -25, delta: -1, wins: 1, ties: 0, losses: 2, n: 3
  });
  assert.deepEqual(metrics.interval(rows, 'a', 'a', 7), [0, 0]);
  const zero = [{ family: 'x', raw: { a: 2, b: 0 }, normalized: { a: 2, b: 0 } }];
  assert.equal(metrics.paired(zero, 'a', 'b').reduction, null);
  assert.deepEqual(metrics.interval(zero, 'a', 'b', 7), [-2, -2]);
  assert.throws(() => metrics.paired([], 'a', 'b'));
});

test('manual changes are evaluated on training only and leave the parent untouched', () => {
  const parent = lab.champion(reference).genes;
  const copy = parent.slice();
  const draft = [...parent.slice(0, 10), 0, 0, 0];
  const result = lab.workshop(reference.config.dataSeed, draft, parent);
  assert.equal(result.split, 'train');
  assert.equal(result.draft.costs.length, 36);
  assert.deepEqual(result.parent, lab.champion(reference).train);
  assert.equal(result.paired.wins, 0);
  assert.equal(result.test, undefined);
  assert.deepEqual(parent, copy);
  assert.throws(() => lab.workshop(1, [99]));
});
