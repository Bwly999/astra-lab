'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const lab = require('../src/lab');
const report = require('../demo/reference.json');

test('frozen-policy replication is independent of training and validates every stored queue', () => {
  const stored = require('../demo/stress.json');
  assert.deepStrictEqual(lab.stress(report), stored);
  assert.equal(stored.overall.winner.n, 896);
  assert.equal(stored.unseen.winner.n, 512);
  assert.deepStrictEqual(stored.frozen.winner, lab.champion(report).genes);
  assert.deepStrictEqual(stored.frozen.random, lab.champion(report, 'control').genes);
  assert.deepStrictEqual(stored.bySeed.map(r => r.seed), [31001, 31002, 31003, 31004, 31005, 31006, 31007, 31008]);
  assert.ok(stored.overall.tuned.delta > 0 && stored.overall.sweep.delta < 0 && stored.overall.random.delta < 0);
  const r = lab.run({ dataSeed: 31005, generations: 1, population: 8 });
  assert.equal(r.evolution.log.length, 8);
  assert.equal(r.evolution.rounds.length, 1);
  const alternative = lab.stress(r);
  assert.ok(!alternative.bySeed.some(x => x.seed === 31005));
  assert.equal(alternative.bySeed.at(-1).seed, 31009);
});

test('reducer preserves a strict loss and checks every possible final deletion', () => {
  const snapshot = structuredClone(report);
  const reduced = lab.minimize(report, 'test-mixed-02');
  assert.deepStrictEqual(reduced, require('../demo/counterexample.json'));
  assert.deepStrictEqual(report, snapshot);
  const original = lab.replay(report, reduced.caseId);
  const gap = subset => {
    const jobs = subset.map(i => original.jobs[i]);
    function cost(rule) {
      return lab.audit.assess(jobs, lab.policy.solve(jobs, lab.resolve(report, rule), report.baselines.k)).cost;
    }
    return cost('winner') - cost(reduced.comparator);
  };
  let retained = original.jobs.map((_, i) => i);
  for (const step of reduced.history) {
    retained = retained.filter(i => i !== step.removed);
    assert.equal(step.n, retained.length);
    assert.equal(gap(retained), step.gap);
    assert.ok(step.gap > 0);
  }
  assert.deepEqual(retained, reduced.kept);
  assert.deepEqual(reduced.reduced.jobs, retained.map(i => original.jobs[i]));
  assert.equal(retained.length, 7);
  assert.equal(reduced.margins.length, retained.length);
  for (const [i, row] of reduced.margins.entries()) {
    assert.equal(row.removed, retained[i]);
    assert.equal(row.gap, gap(retained.filter(k => k !== row.removed)));
    assert.ok(row.gap <= 0);
  }
  assert.throws(() => lab.minimize(report, 'test-uneven-09'), /strictly lose/);
  assert.throws(() => lab.minimize(report, 'train-mixed-02'));
  assert.throws(() => lab.minimize(report, 'test-mixed-02', 'winner'));
  assert.throws(() => lab.minimize(report, 'test-mixed-02', 'exact'));
});

test('exhaustive failure witness: 5,040 permutations and all 42 single-job insertions', () => {
  const { reduced: r } = require('../demo/counterexample.json');
  const cost = order => lab.audit.assess(r.jobs, order).cost;
  const values = [];
  function enumerate(order, left) {
    if (!left.length) values.push(cost(order));
    else for (const x of left) enumerate([...order, x], left.filter(y => y !== x));
  }
  enumerate([], r.winner.order);
  assert.equal(values.length, 5040);
  assert.equal(Math.min(...values), 560);
  assert.equal(values.filter(x => x === 560).length, 1);
  assert.equal(values.filter(x => x < r.winner.cost).length, 4);
  assert.equal(cost(r.exact.order), 560);
  assert.equal(cost(r.opponent.order), 560);
  assert.equal(cost(r.winner.order), 596);
  const neighbors = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (i !== j) {
    const trial = r.winner.order.slice();
    const [job] = trial.splice(i, 1);
    trial.splice(j, 0, job);
    neighbors.push(cost(trial));
  }
  assert.equal(neighbors.length, 42);
  assert.equal(Math.min(...neighbors), 602);
  assert.deepEqual(r.neighborhood, { attempts: neighbors.length, best: 602, improving: 0 });
});

test('20,000 seeded gene proposals are deterministic and always fit the closed grammar or fail explicitly', () => {
  const { policy, corpus } = lab;
  const a = corpus.stream(98, 'proposal-test');
  const b = corpus.stream(98, 'proposal-test');
  const pool = policy.founders.slice();
  let accepted = 0;
  for (let i = 0; i < 20000; i++) {
    function propose(rng) {
      if (rng.next() < 0.1) return policy.randomGenes(rng);
      return policy.breed(rng.pick(pool), rng.next() < 0.5 ? null : rng.pick(pool), rng);
    }
    const g = propose(a);
    assert.deepEqual(g, propose(b));
    assert.equal(g.length, 13);
    const reason = policy.reject(g);
    if (reason) assert.ok(['complexity', 'bounds', 'constant'].includes(reason));
    else {
      assert.ok(g.slice(0, 10).every(x => Number.isInteger(x) && Math.abs(x) <= 24));
      assert.ok(g.slice(10).every(x => Number.isInteger(x) && x >= 0 && x < 7));
      assert.ok(g.slice(0, 10).filter(Boolean).length <= 8);
      accepted++;
      pool.push(g);
      if (pool.length > 64) pool.shift();
    }
  }
  assert.ok(accepted > 0 && accepted < 20000);
});
