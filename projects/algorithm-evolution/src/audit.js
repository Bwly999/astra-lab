/* A schedule contains only job indices. All clock and cost claims are recomputed here. */
(function (root, make) {
  'use strict';
  if (typeof module === 'object') module.exports = make();
  else root.AEAudit = make();
})(globalThis, function () {
  'use strict';

  function validateJobs(jobs) {
    if (!Array.isArray(jobs) || jobs.length < 1 || jobs.length > 80) {
      throw new RangeError('Expected 1 to 80 jobs');
    }
    let duration = 0, weight = 0;
    for (const job of jobs) {
      if (!job || !Number.isInteger(job.p) || job.p < 1 || job.p > 100 ||
          !Number.isInteger(job.d) || job.d < 0 || job.d > 16000 ||
          !Number.isInteger(job.w) || job.w < 1 || job.w > 100) {
        throw new RangeError('Integer jobs require p and w in 1..100 and d in 0..16000');
      }
      duration += job.p;
      weight += job.w;
    }
    return { duration, weight, scale: duration * weight };
  }

  function assess(jobs, order, trace = false) {
    const { duration, weight, scale } = validateJobs(jobs);
    if (!Array.isArray(order) || order.length !== jobs.length) {
      throw new Error('Expected one index per job');
    }
    const seen = new Uint8Array(jobs.length);
    let time = 0, cost = 0, late = 0;
    const steps = trace ? [] : null;
    for (const i of order) {
      if (!Number.isInteger(i) || i < 0 || i >= jobs.length || seen[i]) {
        throw new Error('Not a permutation: repeated or invalid job index');
      }
      seen[i] = 1;
      const { p, d, w } = jobs[i];
      time += p;
      const tardiness = Math.max(0, time - d);
      cost += w * tardiness;
      if (tardiness) late++;
      if (trace) steps.push({ index: i, start: time - p, finish: time, due: d,
        weight: w, tardiness, penalty: w * tardiness, cumulative: cost });
    }
    if (time !== duration || cost < 0 || cost > scale) throw new Error('Audit invariant failed');
    return { cost, delay: 100 * cost / scale, duration, weight, late, steps };
  }

  // Bellman recurrence: fix the last job in a subset. Its finish is order independent.
  function exact(jobs) {
    validateJobs(jobs);
    if (jobs.length > 16) throw new RangeError('Exact solver is capped at 16 jobs');
    const size = 1 << jobs.length;
    const sums = new Uint16Array(size);
    const costs = new Float64Array(size);
    const last = new Uint8Array(size);
    for (let set = 1; set < size; set++) {
      const bit = set & -set;
      sums[set] = sums[set ^ bit] + jobs[31 - Math.clz32(bit)].p;
      let best = Infinity;
      for (let rest = set; rest; rest &= rest - 1) {
        const b = rest & -rest;
        const i = 31 - Math.clz32(b);
        const j = jobs[i];
        const cost = costs[set ^ b] + j.w * Math.max(0, sums[set] - j.d);
        if (cost < best) {
          best = cost;
          last[set] = i;
        }
      }
      costs[set] = best;
    }
    const order = [];
    for (let s = size - 1; s; s ^= 1 << last[s]) order.push(last[s]);
    order.reverse();
    if (assess(jobs, order).cost !== costs[size - 1]) throw new Error('DP certificate mismatch');
    return order;
  }
  return Object.freeze({ validateJobs, assess, exact });
});
