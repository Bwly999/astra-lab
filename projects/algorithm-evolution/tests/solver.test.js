'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { audit, corpus, policy } = require('../src/lab');
const example = require('../examples/queue.json');

function cost(jobs, order) {
  let sum = 0, t = 0;
  for (const i of order) {
    t += jobs[i].p;
    sum += jobs[i].w * Math.max(0, t - jobs[i].d);
  }
  return sum;
}

function brute(jobs) {
  let best = Infinity;
  function visit(prefix, todo) {
    if (!todo.length) best = Math.min(best, cost(jobs, prefix));
    for (const j of todo) visit([...prefix, j], todo.filter(x => x !== j));
  }
  visit([], jobs.map((_, i) => i));
  return best;
}

test('audit reconstructs completion times, penalties, weighted mean delay and lateness', () => {
  const jobs = [{ p: 4, w: 2, d: 4 }, { p: 2, w: 3, d: 3 }];
  const result = audit.assess(jobs, [0, 1], true);
  assert.equal(result.cost, 9);
  assert.equal(result.delay, 30);
  assert.equal(result.late, 1);
  assert.deepEqual(result.steps.map(x => x.cumulative), [0, 9]);
  assert.equal(result.steps[1].start, 4);
  assert.equal(result.steps[1].finish, 6);
  assert.equal(audit.assess(jobs, [1, 0]).cost, 4);
});

test('malformed jobs and schedules cannot acquire fitness', () => {
  for (const jobs of [null, [], [{}], [null], Array(81).fill(example[0])]) {
    assert.throws(() => audit.validateJobs(jobs));
  }
  for (const [key, invalid] of Object.entries({ p: [0, -1, 101, 2.1], d: [-1, 16001, Infinity], w: [0, 101, NaN, '2'] })) {
    for (const v of invalid) assert.throws(() => audit.validateJobs([{ ...example[0], [key]: v }]));
  }
  for (const order of [null, [], [0, 0], [0, 2], [0, 0.5], [1], [-1, 0], [0, '1']]) {
    assert.throws(() => audit.assess(example.slice(0, 2), order));
  }
  assert.throws(() => audit.exact(Array(17).fill(example[0])), /16/);
  assert.throws(() => policy.solve(example, 'unknown'));
  assert.throws(() => policy.solve(example, 'tuned', 0));
  assert.throws(() => policy.solve(example, [1, 1]));
});

test('subset DP agrees with exhaustive enumeration including pathological ties', () => {
  const rng = corpus.stream(147, 'exhaustive');
  const cases = [example, [{ p: 1, w: 1, d: 0 }], Array(7).fill({ p: 4, d: 999, w: 9 })];
  for (let i = 0; i < 10; i++) {
    cases.push(Array.from({ length: 4 + i % 5 }, () => ({
      p: rng.int(1, 15), d: rng.int(0, 50), w: rng.int(1, 10)
    })));
  }
  for (const jobs of cases) assert.equal(cost(jobs, audit.exact(jobs)), brute(jobs));
  assert.equal(brute(example), 74);
});

test('conventional rules match direct fixtures, with stable index ties', () => {
  const expected = { edd: [1, 0, 4, 5, 2, 3], mdd: [1, 0, 4, 3, 5, 2],
    wmdd: [1, 2, 4, 3, 0, 5], wspt: [4, 1, 2, 3, 0, 5], atc: [1, 4, 2, 3, 0, 5] };
  for (const [rule, order] of Object.entries(expected)) {
    assert.deepEqual(policy.solve(example, rule), order);
  }
  for (const rule of [...policy.onePass, 'sweep', 'insert', ...policy.founders]) {
    assert.deepEqual(policy.solve(Array(5).fill({ p: 1, w: 1, d: 9 }), rule), [0, 1, 2, 3, 4]);
  }
});

test('genomes reject excessive, unbounded or constant priorities, including malformed instructions', () => {
  const genes = policy.founders[0];
  const zero = genes.map(() => 0);
  assert.equal(policy.reject(zero), 'constant');
  assert.equal(policy.reject(genes.map((v, i) => i < 9 ? 1 : 0)), 'complexity');
  for (const bad of [25, -25, NaN, Infinity, 1.5, '3', null]) {
    assert.equal(policy.reject([bad, ...genes.slice(1)]), 'bounds');
  }
  assert.equal(policy.reject([...genes.slice(0, -1), 7]), 'visit');
  const copy = genes.map(v => v * 2);
  assert.equal(policy.canonical(genes), policy.canonical(copy));
  assert.notEqual(policy.canonical(genes), policy.canonical(genes.map(v => -v)));
  assert.equal(policy.canonical([...genes.slice(0, 10), 1, 0, 4]),
    policy.canonical([...copy.slice(0, 10), 0, 1, 4]));
  for (const g of policy.founders) assert.equal(policy.reject(g), null);
});

function relocated(order, from, to) {
  const trial = order.slice();
  trial.splice(to, 0, trial.splice(from, 1)[0]);
  return trial;
}

test('all six sweep orders and steepest insertion match brute force cost changes', () => {
  const rng = corpus.stream(29, 'movement');
  for (let r = 0; r < 25; r++) {
    const jobs = Array.from({ length: 6 + r % 8 }, () => ({
      p: rng.int(1, 25), d: rng.int(0, 140), w: rng.int(1, 10)
    }));
    for (let k = 0; k <= 6; k++) {
      const rule = k === 0 ? 'insert' : [...policy.founders[1].slice(0, 10), k, k, k];
      const moves = [], decisions = [];
      const final = policy.solve(jobs, rule, 2, decisions, moves);
      let orig = decisions.map(d => d.ranked[0].index);
      for (const m of moves) {
        const initial = cost(jobs, orig);
        let best = Infinity;
        const start = k ? m.from : 0, end = k ? m.from + 1 : orig.length;
        for (let from = start; from < end; from++) {
          for (let to = 0; to < orig.length; to++) best = Math.min(best, cost(jobs, relocated(orig, from, to)));
        }
        assert.equal(orig[m.from], m.index);
        orig = relocated(orig, m.from, m.to);
        assert.equal(cost(jobs, orig), best);
        assert.equal(initial - best, m.saved);
        assert.ok(m.saved > 0);
      }
      assert.deepEqual(orig, final);
      assert.ok(moves.length <= 3 * (k ? jobs.length : 1));
      assert.equal(audit.assess(jobs, final).cost, cost(jobs, final));
    }
  }
});

test('priority features and pressure are recomputed from the remaining queue', () => {
  const jobs = example;
  const genes = [3, -3, 1, 0, 1, 1, 0, 1, -2, 1, 0, 0, 0];
  const decisions = [];
  const order = policy.solve(jobs, genes, 2, decisions);
  const q = x => Math.round(1024 * x);
  decisions.forEach((decision, i) => {
    const total = order.slice(i).reduce((s, j) => s + jobs[j].p, 0);
    const t = decision.t;
    assert.equal(decision.mean, total / (jobs.length - i));
    const rho = order.slice(i).filter(j => jobs[j].d <= t + total / 2)
      .reduce((s, j) => s + jobs[j].p, 0) / total;
    assert.equal(decision.pressure, rho);
    for (const { index, value } of decision.ranked) {
      const { w, p, d } = jobs[index];
      const s = Math.max(d - p - t, 0);
      const late = Math.max(t + p - d, 0);
      const b = Math.min(1, s / decision.mean);
      const expected = 3 * q(Math.log(w)) - 3 * q(Math.log(p)) + q(s / decision.mean)
        + q(b) + q(Math.min(1, late / p)) + q(b * Math.log(w))
        - 2 * q(b * Math.log(p / decision.mean)) + q(rho * s / decision.mean);
      assert.equal(value, expected);
    }
  });
});
