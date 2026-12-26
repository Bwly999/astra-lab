/* Bounded feature algebra. Genomes are data and never become executable source. */
(function (root, make) {
  'use strict';
  if (typeof module === 'object') module.exports = make(require('./audit'));
  else root.AEPolicy = make(root.AEAudit);
})(globalThis, function (audit) {
  'use strict';
  const terms = Object.freeze([
    'ln(w)', 'ln(p)', 's / μ', 'ln(1 + s / p)', 'min(1, s / μ)',
    'min(1, late / p)', 'min(1, s / p)', 'b × ln(w)', 'b × ln(p / μ)', 'ρ × s / μ'
  ]);
  const visits = Object.freeze(['skip', 'forward', 'reverse', 'penalty', 'longest', 'low density', 'due']);
  const passes = 3;
  const maximum = 24;
  const activeLimit = 8;
  const founders = [
    [12, -12, -6, 0, 0, 0, 0, 0, 0, 0],
    [12, -12, -12, 0, 0, 0, 0, 0, 0, 0],
    [12, -12, 0, -12, 0, 0, 0, 0, 0, 0],
    [12, -12, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, -12, 0, -12, 0, 0, 0, 0, 0, 0]
  ];
  founders.forEach(g => {
    g.push(0, 0, 0);
    Object.freeze(g);
  });
  Object.freeze(founders);
  const onePass = Object.freeze(['edd', 'wspt', 'mdd', 'wmdd', 'atc', 'tuned']);
  const grid = Object.freeze([0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8]);
  const names = Object.freeze({ edd: 'EDD', wspt: 'WSPT', mdd: 'MDD', wmdd: 'WMDD',
    atc: 'ATC', tuned: 'Tuned ATC', insert: 'ATC + 3 moves', sweep: 'Tuned ATC + 3 sweeps',
    raw: 'Evolved priorities only', winner: 'Evolved',
    random: 'Random search', exact: 'Exact DP' });

  function reject(genes) {
    if (!Array.isArray(genes) || genes.length !== terms.length + passes) return 'shape';
    let nonzero = 0;
    for (let i = 0; i < genes.length; i++) {
      const gene = genes[i];
      if (i >= terms.length) {
        if (!Number.isInteger(gene) || gene < 0 || gene >= visits.length) return 'visit';
        continue;
      }
      if (!Number.isInteger(gene) || Math.abs(gene) > maximum) return 'bounds';
      if (gene) nonzero++;
    }
    if (!nonzero) return 'constant';
    if (nonzero > activeLimit) return 'complexity';
    return null;
  }

  // Positive rescalings cannot affect an argmax. Treat them as one genome.
  function canonical(genes) {
    let factor = 0;
    for (let g of genes.slice(0, terms.length)) {
      g = Math.abs(g);
      while (g) [factor, g] = [g, factor % g];
    }
    const priorityKey = genes.slice(0, terms.length).map(v => v / (factor || 1)).join(',');
    return priorityKey + '/' + genes.slice(terms.length).filter(Boolean).join(',');
  }

  function randomGenes(rng) {
    const genes = Array(terms.length).fill(0);
    genes[0] = rng.int(1, 21);
    genes[1] = -rng.int(1, 21);
    genes[2] = -rng.int(0, 18) || 0; // JSON has only one representation for zero.
    for (let i = 3; i < genes.length; i++) {
      if (rng.next() < 0.34) genes[i] = rng.int(-14, 14);
    }
    for (let i = 0; i < passes; i++) genes.push(rng.next() < 0.35 ? 0 : rng.int(1, visits.length - 1));
    return genes;
  }

  function breed(a, b, rng) {
    const genes = a.map((x, i) => b && rng.next() < 0.5 ? b[i] : x);
    const edits = rng.next() < 0.66 ? 1 : rng.int(2, 3);
    for (let j = 0; j < edits; j++) {
      const i = rng.int(0, genes.length - 1);
      if (i >= terms.length) {
        genes[i] = rng.int(0, visits.length - 1);
        continue;
      }
      const op = rng.next();
      if (op < 0.13) genes[i] = 0;
      else if (op < 0.24) genes[i] = rng.int(-maximum, maximum);
      else genes[i] += rng.pick([-8, -4, -3, -2, -1, 1, 2, 3, 4, 8]);
    }
    return genes; // Invalid offspring are logged, never silently repaired.
  }

  const quantize = x => Math.round(1024 * x);

  // Quantize before weighting, so a comparison is between two small exact integers.
  function priority(j, t, mean, pressure, g) {
    const delta = j.d - t - j.p;
    const s = Math.max(0, delta);
    const b = Math.min(1, s / mean);
    let value = g[0] * j.lw + g[1] * j.lp;
    if (s) {
      value += g[2] * quantize(s / mean);
      if (g[3]) value += g[3] * quantize(Math.log1p(s / j.p));
      value += g[4] * quantize(b) + g[6] * quantize(Math.min(1, s / j.p));
      if (g[7]) value += g[7] * quantize(b * j.logW);
      if (g[8]) value += g[8] * quantize(b * Math.log(j.p / mean));
      if (g[9]) value += g[9] * quantize(pressure * s / mean);
    } else if (g[5]) {
      value += g[5] * quantize(Math.min(1, -delta / j.p));
    }
    return value;
  }

  function basePriority(j, t, mean, name, k) {
    switch (name) {
      case 'edd': return -j.d;
      case 'wspt': return j.w / j.p;
      case 'mdd': return -Math.max(j.p, j.d - t);
      case 'wmdd': return -Math.max(j.p, j.d - t) / j.w;
      case 'atc':
      case 'tuned':
        // Log order avoids underflow on custom jobs with distant due dates.
        return j.logRatio - Math.max(0, j.d - t - j.p) / (k * mean);
      default: throw new RangeError('Unknown dispatch rule');
    }
  }

  function prepare(jobs) {
    const { duration } = audit.validateJobs(jobs);
    const items = jobs.map(({ p, d, w }, i) => ({
      p, d, w, i, logW: Math.log(w), lw: quantize(Math.log(w)),
      lp: quantize(Math.log(p)), logRatio: Math.log(w / p)
    }));
    return { duration, items };
  }

  // Remaining items stay in index order, so ties always favor the smaller ID.
  function dispatch(queue, rule, k = 2, decisions = null, moves = null) {
    if (rule === 'sweep') {
      const base = dispatch(queue, 'tuned', k, decisions);
      return repair(queue.items, base, [1, 2, 1], moves);
    }
    const g = Array.isArray(rule) ? rule : null;
    if (g && reject(g)) throw new RangeError('Invalid policy: ' + reject(g));
    if (!g && !onePass.includes(rule)) throw new RangeError('Unknown dispatch rule');
    if (rule === 'tuned' && !grid.includes(k)) throw new RangeError('Invalid ATC k');
    const remaining = queue.items.slice();
    const order = [];
    let t = 0;
    while (remaining.length) {
      const load = queue.duration - t;
      const mean = load / remaining.length;
      let dueLoad = 0;
      if (g && (g[9] || decisions)) {
        for (const j of remaining) if (j.d <= t + load / 2) dueLoad += j.p;
      }
      const pressure = dueLoad / load;
      let at = 0, best = -Infinity;
      const ranked = decisions ? [] : null;
      for (let a = 0; a < remaining.length; a++) {
        const j = remaining[a];
        const value = g ? priority(j, t, mean, pressure, g) :
          basePriority(j, t, mean, rule, rule === 'tuned' ? k : 2);
        if (ranked) ranked.push({ index: j.i, value });
        if (value > best) {
          best = value;
          at = a;
        }
      }
      const next = remaining.splice(at, 1)[0];
      if (ranked) {
        ranked.sort((a, b) => b.value - a.value || a.index - b.index);
        decisions.push({ t, mean, pressure: g ? pressure : null, ranked });
      }
      t += next.p;
      order.push(next.i);
    }
    return g ? repair(queue.items, order, g.slice(terms.length), moves) : order;
  }

  function clock(jobs, order) {
    let time = 0;
    return order.map(i => (time += jobs[i].p));
  }

  const cost = (job, t) => job.w * Math.max(0, t - job.d);

  // Move one job across a contiguous interval. Each crossed job changes its
  // finish by exactly +/- the moved job's duration. All other costs cancel.
  function bestMove(jobs, order, finish, from) {
    const job = jobs[order[from]];
    const original = cost(job, finish[from]);
    let saved = 0, to = from;
    for (let direction = -1; direction <= 1; direction += 2) {
      let crossed = 0, end = finish[from];
      for (let j = from + direction; j >= 0 && j < order.length; j += direction) {
        const other = jobs[order[j]];
        end += direction * other.p;
        crossed += cost(other, finish[j] - direction * job.p) - cost(other, finish[j]);
        const gain = original - cost(job, end) - crossed;
        if (gain > saved || (gain === saved && gain > 0 && j < to)) {
          to = j;
          saved = gain;
        }
      }
    }
    return { index: order[from], from, to, saved };
  }

  function move(order, entry, moves, pass, visit) {
    order.splice(entry.to, 0, order.splice(entry.from, 1)[0]);
    if (moves) moves.push({ pass, visit, ...entry });
  }

  function visitOrder(jobs, order, code) {
    const queue = order.slice();
    if (code === 1) return queue;
    if (code === 2) return queue.reverse();
    const f = clock(jobs, order);
    const priorities = [];
    for (let i = 0; i < order.length; i++) {
      const x = order[i], job = jobs[x];
      if (code === 3) priorities[x] = cost(job, f[i]);
      if (code === 4) priorities[x] = job.p;
      if (code === 5) priorities[x] = -job.w / job.p;
      if (code === 6) priorities[x] = -job.d;
    }
    return queue.sort((a, b) => priorities[b] - priorities[a] || a - b);
  }

  function repair(jobs, order, program, moves) {
    for (let pass = 0; pass < program.length; pass++) {
      const code = program[pass];
      if (!code) continue;
      let changed = false;
      for (const index of visitOrder(jobs, order, code)) {
        const best = bestMove(jobs, order, clock(jobs, order), order.indexOf(index));
        if (best.saved > 0) {
          move(order, best, moves, pass, visits[code]);
          changed = true;
        }
      }
      if (!changed) break; // Every move was tried in the same unmodified state.
    }
    return order;
  }

  function improve(jobs, schedule, moves = null) {
    const order = schedule.slice();
    let value = audit.assess(jobs, order).cost;
    for (let pass = 0; pass < passes; pass++) {
      const f = clock(jobs, order);
      let best = null;
      for (let i = 0; i < order.length; i++) {
        const candidate = bestMove(jobs, order, f, i);
        if (candidate.saved && (!best || candidate.saved > best.saved)) best = candidate;
      }
      if (!best) break;
      move(order, best, moves, pass, 'steepest');
      value -= best.saved;
    }
    if (audit.assess(jobs, order).cost !== value) throw new Error('Insertion certificate mismatch');
    return order;
  }

  function solve(jobs, rule, k = 2, decisions = null, moves = null) {
    if (rule === 'exact') return audit.exact(jobs);
    const queue = prepare(jobs);
    if (rule === 'insert') return improve(jobs, dispatch(queue, 'atc', k, decisions), moves);
    return dispatch(queue, rule, k, decisions, moves);
  }

  return Object.freeze({ terms, maximum, visits, passes, activeLimit, founders, onePass, names, grid,
    reject, canonical, randomGenes, breed, prepare, dispatch, improve, solve });
});
