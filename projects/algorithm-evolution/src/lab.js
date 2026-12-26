/* Search, selection and holdout evaluation. Shared verbatim by the CLI and browser. */
(function (root, make) {
  'use strict';
  if (typeof module === 'object') {
    module.exports = make(require('./corpus'), require('./audit'), require('./policy'), require('./metrics'));
  } else root.AELab = make(root.AECorpus, root.AEAudit, root.AEPolicy, root.AEMetrics);
})(globalThis, function (corpus, audit, policy, metrics) {
  'use strict';
  const schema = 'algorithm-evolution/AE-1';
  const defaults = Object.freeze({ seed: 73, dataSeed: 2027, generations: 20, population: 24 });
  const bounds = Object.freeze({ generations: Object.freeze([1, 48]), population: Object.freeze([8, 40]) });
  const shortlist = 6;

  function options(values = {}) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new TypeError('Invalid options');
    for (const key of Object.keys(values)) {
      if (!Object.hasOwn(defaults, key)) throw new Error('Unknown option: ' + key);
    }
    const cfg = { ...defaults, ...values };
    corpus.seedValue(cfg.seed);
    corpus.seedValue(cfg.dataSeed);
    for (const [key, [min, max]] of Object.entries(bounds)) {
      if (!Number.isInteger(cfg[key]) || cfg[key] < min || cfg[key] > max) {
        throw new RangeError(key + ' must be an integer from ' + min + ' to ' + max);
      }
    }
    return Object.freeze(cfg);
  }

  function suite(seed, split) {
    const cases = corpus.partition(seed, split);
    return { cases, queues: cases.map(c => policy.prepare(c.jobs)) };
  }

  function evaluate(set, rule, k = 2) {
    let sum = 0;
    const costs = [];
    for (let i = 0; i < set.cases.length; i++) {
      const jobs = set.cases[i].jobs;
      const q = set.queues[i];
      const order = rule === 'exact' ? audit.exact(jobs) :
        rule === 'insert' ? policy.improve(jobs, policy.dispatch(q, 'atc')) :
          policy.dispatch(q, rule, k);
      const result = audit.assess(jobs, order);
      sum += result.delay;
      costs.push(result.cost);
    }
    return { mean: metrics.rounded(sum / costs.length), costs };
  }

  const trainRank = (a, b) => a.train.mean - b.train.mean ||
    a.active - b.active || a.id - b.id;
  const validationRank = (a, b) => a.validation.mean - b.validation.mean || trainRank(a, b);

  function conventional(train, validation) {
    const grid = policy.grid.map(k => ({ k, train: evaluate(train, 'tuned', k) }));
    let tuned = grid[0];
    for (const row of grid) if (row.train.mean < tuned.train.mean) tuned = row;
    const records = {};
    let reference = policy.onePass[0];
    for (const name of policy.onePass) {
      const record = {
        train: name === 'tuned' ? tuned.train : evaluate(train, name),
        validation: evaluate(validation, name, tuned.k)
      };
      records[name] = record;
      if (record.validation.mean < records[reference].validation.mean) reference = name;
    }
    return { grid, k: tuned.k, records, reference };
  }

  function tournament(pool, rng, exclude) {
    const choices = exclude ? pool.filter(p => p.id !== exclude.id) : pool;
    let best = rng.pick(choices);
    for (let j = 0; j < 2; j++) {
      const alt = rng.pick(choices);
      if (trainRank(alt, best) < 0) best = alt;
    }
    return best;
  }

  function attempt(log, seen, genes, generation, parents, kind, train) {
    const id = log.length + 1;
    const record = { id, generation, parents, kind, genes, active: genes.filter(Boolean).length };
    log.push(record);
    const reason = policy.reject(genes);
    if (reason) {
      record.rejected = reason;
      return record;
    }
    const key = policy.canonical(genes);
    if (seen.has(key)) {
      record.rejected = 'duplicate';
      record.duplicateOf = seen.get(key);
      return record;
    }
    seen.set(key, id);
    // Structural invalidity is logged above. Unexpected solver/auditor failures
    // abort the experiment instead of dropping inconvenient benchmark cases.
    record.train = evaluate(train, genes);
    return record;
  }

  function select(pool, validation) {
    const finalists = pool.slice().sort(trainRank).slice(0, shortlist);
    for (const p of finalists) p.validation = evaluate(validation, p.genes);
    finalists.sort(validationRank);
    return finalists.map(p => p.id);
  }

  function* search(cfg, train, validation) {
    const rng = corpus.stream(cfg.seed, 'search');
    const log = [], rounds = [], seen = new Map();
    let pool = [];
    for (let g = 0; g < cfg.generations; g++) {
      const batch = [];
      for (let i = 0; i < cfg.population; i++) {
        let genes, kind;
        const parents = [];
        if (g === 0 && i < policy.founders.length) {
          genes = policy.founders[i].slice();
          kind = 'founder';
        } else if (g === 0 || rng.next() < 0.08) {
          genes = policy.randomGenes(rng);
          kind = 'random';
        } else {
          const a = tournament(pool, rng);
          const b = rng.next() < 0.45 ? tournament(pool, rng, a) : null;
          parents.push(a.id);
          if (b) parents.push(b.id);
          kind = b ? 'crossover' : 'mutation';
          genes = policy.breed(a.genes, b && b.genes, rng);
        }
        const entry = attempt(log, seen, genes, g, parents, kind, train);
        if (entry.train) batch.push(entry);
      }
      pool = pool.concat(batch).sort(trainRank).slice(0, cfg.population);
      const sorted = batch.map(p => p.train.mean).sort((a, b) => a - b);
      rounds.push({
        generation: g, leader: pool[0].id, best: pool[0].train.mean,
        median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
        accepted: batch.length, survivors: pool.map(p => p.id)
      });
      yield { stage: 'evolution', done: g + 1, total: cfg.generations,
        best: pool[0].train.mean, evaluations: seen.size * train.cases.length };
    }
    return { log, rounds, accepted: seen.size, finalists: select(pool, validation) };
  }

  function* randomSearch(cfg, target, train, validation) {
    const rng = corpus.stream(cfg.seed, 'control');
    const log = [], seen = new Map(), pool = [];
    while (seen.size < target && log.length < target * 3) {
      const i = log.length;
      const fixed = i < policy.founders.length;
      const genes = fixed ? policy.founders[i].slice() : policy.randomGenes(rng);
      const entry = attempt(log, seen, genes, Math.floor(i / cfg.population), [],
        fixed ? 'founder' : 'random', train);
      if (entry.train) pool.push(entry);
      if (log.length % cfg.population === 0) {
        yield { stage: 'control', done: seen.size, total: target };
      }
    }
    if (seen.size !== target) throw new Error('Control could not match the evaluation budget');
    return { log, accepted: seen.size, finalists: select(pool, validation) };
  }

  function* experiment(values = {}) {
    const config = options(values);
    const train = suite(config.dataSeed, 'train');
    const validation = suite(config.dataSeed, 'validation');
    yield { stage: 'setup', done: 0, total: 1 };
    const baselines = conventional(train, validation);
    const evolution = yield* search(config, train, validation);
    const control = yield* randomSearch(config, evolution.accepted, train, validation);
    const winner = evolution.log[evolution.finalists[0] - 1];
    const random = control.log[control.finalists[0] - 1];
    const rules = { winner: winner.genes, random: random.genes };
    for (const name of [...policy.onePass, 'insert', 'sweep']) rules[name] = name;
    rules.raw = winner.genes.slice(0, policy.terms.length).concat([0, 0, 0]);
    // This is the only point in an experiment at which held-out cases exist.
    const report = { schema, config, baselines, evolution, control };
    for (const split of ['test', 'tiny']) {
      const data = suite(config.dataSeed, split);
      if (split === 'tiny') rules.exact = 'exact';
      const scores = {};
      let done = 0;
      for (const [name, rule] of Object.entries(rules)) {
        scores[name] = evaluate(data, rule, baselines.k);
        yield { stage: split, done: ++done, total: Object.keys(rules).length };
      }
      const summary = metrics.summarize(data.cases, scores, baselines.reference, config.dataSeed);
      if (split === 'tiny') {
        for (const row of metrics.table(data.cases, scores)) {
          if (Object.values(row.raw).some(value => value < row.raw.exact)) {
            throw new Error('A policy beat the exact solver');
          }
        }
      }
      report[split] = { scores, summary };
    }
    return report;
  }

  function run(config, onProgress = () => {}) {
    const it = experiment(config);
    for (;;) {
      const event = it.next();
      if (event.done) return event.value;
      onProgress(event.value);
    }
  }

  function champion(report, source = 'evolution') {
    const pool = report[source];
    return pool.log[pool.finalists[0] - 1];
  }

  function resolve(report, name) {
    if (name === 'winner') return champion(report).genes;
    if (name === 'raw') return champion(report).genes.slice(0, policy.terms.length).concat([0, 0, 0]);
    if (name === 'random') return champion(report, 'control').genes;
    if (!Object.hasOwn(policy.names, name)) throw new Error('Unknown rule');
    return name;
  }

  function caseRows(report, split = 'test') {
    if (split !== 'test' && split !== 'tiny') throw new Error('Expected test or tiny partition');
    return metrics.table(corpus.partition(report.config.dataSeed, split), report[split].scores);
  }

  // Replay only existing evaluations. Browsing an ancestor never expands the holdout.
  function replay(report, id, name = 'winner') {
    const split = id.split('-')[0];
    const cases = corpus.partition(report.config.dataSeed, split);
    const i = cases.findIndex(c => c.id === id);
    if (i === -1) throw new Error('Unknown case ID');
    const c = cases[i];
    let rule, recorded;
    if (split === 'test' || split === 'tiny') {
      if (!Object.hasOwn(report[split].scores, name)) throw new Error('Rule was not tested on this partition');
      rule = resolve(report, name);
      recorded = report[split].scores[name];
    } else if (policy.onePass.includes(name)) {
      rule = name;
      recorded = report.baselines.records[name][split];
    } else {
      let item;
      if (name === 'winner' || name === 'random') {
        item = champion(report, name === 'winner' ? 'evolution' : 'control');
      } else if (typeof name === 'string' && /^R[0-9]+$/.test(name)) {
        item = report.control.log[Number(name.slice(1)) - 1];
      } else if (typeof name === 'number' && Number.isInteger(name) && name > 0) {
        item = report.evolution.log[name - 1];
      }
      if (!item || !item[split]) throw new Error('No recorded evaluation on this partition');
      rule = item.genes;
      recorded = item[split];
    }
    const decisions = [], moves = [];
    const order = policy.solve(c.jobs, rule, report.baselines.k, decisions, moves);
    const result = audit.assess(c.jobs, order, true);
    if (recorded.costs[i] !== result.cost) throw new Error('Replay differs from recorded cost');
    return { ...c, rule: name, order, decisions, moves, ...result };
  }

  // Manual experiments are separated from the scored search and its holdouts.
  function workshop(dataSeed, genes, parent = null) {
    const error = policy.reject(genes);
    if (error) throw new Error('Invalid policy: ' + error);
    if (parent !== null && policy.reject(parent)) throw new Error('Invalid parent');
    const data = suite(dataSeed, 'train');
    const draft = evaluate(data, genes);
    const result = { split: 'train', dataSeed, genes: genes.slice(), draft };
    if (parent !== null) {
      result.parent = evaluate(data, parent);
      const rows = metrics.table(data.cases, { draft, parent: result.parent });
      result.paired = metrics.paired(rows, 'draft', 'parent');
    }
    return result;
  }

  // Post-hoc diagnostic only. Never add reduced cases to a report or to selection.
  // A first-improvement scan restarts after every deletion, retaining original due dates.
  function minimize(report, caseId, opponent = report.baselines.reference) {
    if (!caseId.startsWith('test-') || !Object.hasOwn(report.test.scores, opponent) || opponent === 'winner') {
      throw new Error('Choose a scored comparison on a test queue');
    }
    const original = replay(report, caseId);
    const other = replay(report, caseId, opponent);
    if (original.cost <= other.cost) throw new Error('The selected policy must strictly lose on this case');
    const rules = [resolve(report, 'winner'), resolve(report, opponent)];
    const comparison = (indices, trace = false) => {
      const jobs = indices.map(i => original.jobs[i]);
      const values = rules.map(rule => {
        const order = policy.solve(jobs, rule, report.baselines.k);
        return { order, ...audit.assess(jobs, order, trace) };
      });
      return { jobs, winner: values[0], opponent: values[1], gap: values[0].cost - values[1].cost };
    };
    let kept = original.jobs.map((_, i) => i);
    const history = [];
    let attempts = 0;
    let margins = [];
    while (kept.length > 1) {
      margins = [];
      let changed = false;
      for (const index of kept) {
        const subset = kept.filter(i => i !== index);
        const probe = comparison(subset);
        attempts++;
        if (probe.gap > 0) {
          kept = subset;
          history.push({ removed: index, n: kept.length, gap: probe.gap });
          changed = true;
          break;
        }
        margins.push({ removed: index, gap: probe.gap });
      }
      if (!changed) break;
    }
    const reduced = comparison(kept, true);
    // Diagnose local minima independently of the optimized insertion delta.
    const neighborhood = { attempts: 0, best: null, improving: 0 };
    for (let from = 0; from < kept.length; from++) {
      for (let to = 0; to < kept.length; to++) {
        if (from === to) continue;
        const trial = reduced.winner.order.slice();
        trial.splice(to, 0, trial.splice(from, 1)[0]);
        const cost = audit.assess(reduced.jobs, trial).cost;
        neighborhood.attempts++;
        if (neighborhood.best === null || neighborhood.best > cost) neighborhood.best = cost;
        if (cost < reduced.winner.cost) neighborhood.improving++;
      }
    }
    reduced.neighborhood = neighborhood;
    if (kept.length <= 16) {
      const order = audit.exact(reduced.jobs);
      reduced.exact = { order, ...audit.assess(reduced.jobs, order, true) };
    }
    return { caseId, comparator: opponent, originalSize: original.jobs.length, originalGap: original.cost - other.cost,
      attempts, history, kept, margins, reduced };
  }

  // External replication uses exactly the already-selected methods and parameters.
  function stress(report) {
    const config = options(report.config);
    const names = ['winner', 'random', 'raw', 'insert', 'sweep', ...policy.onePass];
    const rules = names.map(name => [name, resolve(report, name)]);
    const bySeed = [], rows = [];
    for (let seed = 31001; bySeed.length < 8; seed++) {
      if (seed === config.dataSeed) continue;
      const data = suite(seed, 'test');
      const scores = Object.fromEntries(rules.map(([key, rule]) =>
        [key, evaluate(data, rule, report.baselines.k)]));
      const block = metrics.table(data.cases, scores);
      rows.push(...block);
      bySeed.push({ seed, scores });
    }
    const pairs = subset => Object.fromEntries(names.map(name =>
      [name, metrics.paired(subset, 'winner', name)]));
    return { schema, config, k: report.baselines.k, reference: report.baselines.reference,
      frozen: { winner: rules[0][1], random: rules[1][1] },
      bySeed, overall: pairs(rows), unseen: pairs(rows.filter(row => corpus.shifted.includes(row.family))) };
  }

  return Object.freeze({ schema, defaults, bounds, options, experiment, run, workshop, minimize, stress,
    champion, resolve, caseRows, replay, trainRank, corpus, audit, policy, metrics });
});
