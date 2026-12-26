#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { isDeepStrictEqual } = require('node:util');
const lab = require('./src/lab');
const { corpus, audit, policy } = lab;
const referencePath = path.join(__dirname, 'demo', 'reference.json');

const help = `Algorithm Evolution • single-machine weighted tardiness
Usage: node cli.js <command> [options]

  run        [--seed 73] [--data-seed 2027] [--generations 20] [--population 24]
  verify     [report.json]                  Rerun and compare the entire record
  replay     --case test-mixed-01 [--rule winner] [--file report.json]
  solve      jobs.json [--rule winner | --policy genes.json] [--file report.json]
  score      --policy genes.json [--data-seed 2027]    Training only
  cases      [--split test] [--data-seed 2027]
  minimize   --case test-mixed-02 [--rule tuned] [--file report.json]
  stress     [--file report.json]           Frozen policies on 8 fresh datasets
  bench      [--reps 9] [--file report.json]
  replicate                                 Five fixed search seeds on one dataset

All commands support --json for machine output and --out FILE to save JSON.
Output is create-only. The default report is demo/reference.json.
Seeds are unsigned 32-bit integers. Generations 1..48. Population 8..40.
Rules: ${Object.keys(policy.names).join(', ')}.
Replay accepts E0003 or R0003 on its scored development cases.
Splits: train, validation, test, tiny. Solve accepts a JSON array of 1..80
objects with integer p,w in 1..100 and d in 0..16000. Exact DP is capped at 16.`;

function readJSON(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024) throw new Error('Expected a JSON file up to 8 MiB');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function report(file = referencePath) {
  const result = readJSON(file);
  if (result?.schema !== lab.schema || !result.config) throw new Error('Expected an AE-1 report');
  lab.options(result.config);
  return result;
}

function parse(args, allowed) {
  const options = {}, positional = [];
  const names = ['json', 'out', ...allowed];
  while (args.length) {
    const key = args.shift();
    if (!key.startsWith('--')) {
      positional.push(key);
      continue;
    }
    const flag = key.slice(2);
    if (!names.includes(flag)) throw new Error('Unknown option: ' + key);
    if (Object.hasOwn(options, flag)) throw new Error('Repeated option: ' + key);
    if (flag === 'json') options.json = true;
    else {
      const value = args.shift();
      if (!value || value.startsWith('--')) throw new Error('Missing value for ' + key);
      options[flag] = value;
    }
  }
  return { options, positional };
}

function integer(s) {
  if (!/^\d+$/.test(s)) throw new Error('Expected a nonnegative integer');
  return Number(s);
}

function emit(options, value, lines) {
  if (options.out) {
    fs.writeFileSync(options.out, JSON.stringify(value) + '\n', { flag: 'wx' });
    process.stderr.write('Wrote ' + options.out + '\n');
  }
  if (options.json || (!lines && !options.out)) console.log(JSON.stringify(value));
  else if (lines) console.log(lines.join('\n'));
}

function describe(r) {
  const winner = lab.champion(r);
  const ref = r.baselines.reference;
  const main = r.test.summary.against[ref];
  const n = r.evolution.log.length, kept = r.evolution.accepted;
  const lines = [
    'AE-1   •   search seed ' + r.config.seed + '   •   data seed ' + r.config.dataSeed,
    kept + '/' + n + ' proposals scored, ' + (n - kept) + ' rejected, ' +
      (36 * kept) + ' train schedules per search arm',
    'Champion E' + String(winner.id).padStart(4, '0') + '   ' + JSON.stringify(winner.genes),
    'Train ' + winner.train.mean.toFixed(4) + '%   validation ' + winner.validation.mean.toFixed(4) +
      '%   test ' + main.mean.toFixed(4) + '% normalized delay (lower is better)',
    'Validation comparator: ' + policy.names[ref] + '   •   tuned k = ' + r.baselines.k,
    'Method'.padEnd(27) + 'Test mean'.padStart(12) + '   Evolved W/T/L'
  ];
  for (const [name, pair] of Object.entries(r.test.summary.against)) {
    lines.push(policy.names[name].padEnd(27) + (pair.otherMean.toFixed(4) + '%').padStart(12) +
      '   ' + (name === 'winner' ? '—' : [pair.wins, pair.ties, pair.losses].join('/')));
  }
  lines.push('Reference minus evolved: ' + main.delta.toFixed(4) + ' pp  •  paired 95% CI [' +
    r.test.summary.ci.map(x => x.toFixed(4)).join(', ') + '] pp',
    'Unseen structures: ' + r.test.summary.unseen.delta.toFixed(4) + ' pp across 64 cases',
    'Tiny exact matches: ' + r.tiny.summary.against.exact.ties + '/16. No large-instance optimum claim.');
  return lines;
}

function benchmark(r, reps) {
  if (reps < 3 || reps > 31) throw new Error('Repetitions must be in 3..31');
  const cases = corpus.partition(r.config.dataSeed, 'test');
  const names = Object.keys(r.test.scores);
  const samples = Object.fromEntries(names.map(name => [name, []]));
  const rules = Object.fromEntries(names.map(name => [name, lab.resolve(r, name)]));
  const rng = corpus.stream(r.config.seed, 'bench');
  // Three warmups and independently shuffled method order in each batch.
  for (let round = -3; round < reps; round++) {
    for (let i = names.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [names[i], names[j]] = [names[j], names[i]];
    }
    for (const name of names) {
      const start = performance.now();
      for (let i = 0; i < cases.length; i++) {
        const jobs = cases[i].jobs;
        const order = policy.solve(jobs, rules[name], r.baselines.k);
        if (audit.assess(jobs, order).cost !== r.test.scores[name].costs[i]) throw new Error('Cost mismatch');
      }
      if (round >= 0) samples[name].push((performance.now() - start) * 1000 / cases.length);
    }
  }
  const timing = {};
  for (const [name, times] of Object.entries(samples)) {
    times.sort((a, b) => a - b);
    const quantile = q => Number(times[Math.floor(q * times.length)].toFixed(2));
    timing[name] = { p25: quantile(0.25), median: quantile(0.5), p75: quantile(0.75) };
  }
  return { config: r.config, reps, unit: 'microseconds per queue (batch averages)', timing };
}

function replicate() {
  const rows = [];
  for (const seed of [11, 29, 47, 73, 101]) {
    const r = lab.run({ seed });
    const winner = lab.champion(r);
    rows.push({ seed, id: winner.id, genes: winner.genes, accepted: r.evolution.accepted,
      train: winner.train.mean, validation: winner.validation.mean, test: r.test.scores.winner.mean,
      reference: r.baselines.reference, againstReference: r.test.summary.against[r.baselines.reference],
      againstSweeps: r.test.summary.against.sweep, againstRandom: r.test.summary.against.random,
      unseen: r.test.summary.unseen });
  }
  return { schema: lab.schema, config: lab.defaults, rows };
}

function main(argv) {
  const command = argv.shift();
  if (!command || ['help', '-h', '--help'].includes(command)) return console.log(help);
  const commands = {
    run: ['seed', 'data-seed', 'population', 'generations'], verify: [], replay: ['case', 'rule', 'file'],
    minimize: ['case', 'rule', 'file'], stress: ['file'],
    solve: ['rule', 'file', 'policy'], score: ['policy', 'data-seed'], cases: ['split', 'data-seed'], bench: ['reps', 'file'], replicate: []
  };
  if (!Object.hasOwn(commands, command)) throw new Error('Unknown command. Run node cli.js help');
  const { options: o, positional } = parse(argv, commands[command]);
  if (positional.length > (['verify', 'solve'].includes(command) ? 1 : 0)) throw new Error('Unexpected argument');
  if (o.out && fs.existsSync(o.out)) throw new Error('EEXIST: output already exists');
  if (command === 'run') {
    const config = {};
    for (const name of commands.run) if (o[name]) {
      config[name === 'data-seed' ? 'dataSeed' : name] = integer(o[name]);
    }
    const start = performance.now();
    const r = lab.run(config);
    const elapsed = Math.round(performance.now() - start);
    emit(o, r, [...describe(r), 'Run time: ' + elapsed + ' ms (excluded from saved evidence)']);
  } else if (command === 'verify') {
    const r = report(positional[0]);
    if (!isDeepStrictEqual(lab.run(r.config), r)) throw new Error('Verification failed: report differs from fresh run');
    emit(o, { verified: true, config: r.config }, ['Verified all records, costs, selections and summaries by rerunning AE-1.']);
  } else if (command === 'score') {
    if (!o.policy) throw new Error('Expected --policy genes.json');
    emit(o, lab.workshop(integer(o['data-seed'] || String(lab.defaults.dataSeed)), readJSON(o.policy)));
  } else if (command === 'cases') {
    const data = corpus.partition(integer(o['data-seed'] || String(lab.defaults.dataSeed)), o.split || 'test');
    emit(o, data);
  } else if (command === 'replicate') {
    const result = replicate();
    const lines = ['Seed    Test mean    Δ vs ref (pp)   Δ vs sweeps (pp)   Δ vs random (pp)'];
    for (const row of result.rows) {
      lines.push(String(row.seed).padEnd(8) + row.test.toFixed(4).padEnd(13) +
        row.againstReference.delta.toFixed(4).padEnd(16) + row.againstSweeps.delta.toFixed(4).padEnd(19) +
        row.againstRandom.delta.toFixed(4));
    }
    emit(o, result, lines);
  } else if (command === 'minimize') {
    if (!o.case) throw new Error('Expected --case test-mixed-02 or another loss');
    emit(o, lab.minimize(report(o.file), o.case, o.rule));
  } else if (command === 'stress') {
    const result = lab.stress(report(o.file));
    const lines = ['Frozen policies across ' + result.overall.winner.n + ' additional queues',
      'Method'.padEnd(27) + 'Delay       Minus evolved (pp)'];
    for (const [name, row] of Object.entries(result.overall)) {
      lines.push(policy.names[name].padEnd(27) + (row.otherMean.toFixed(4) + '%').padEnd(12) + row.delta.toFixed(4));
    }
    emit(o, result, lines);
  } else if (command === 'bench') {
    const result = benchmark(report(o.file), integer(o.reps || '9'));
    emit(o, result, [result.unit + ' • median [quartiles]', ...Object.entries(result.timing).map(
      ([name, t]) => policy.names[name].padEnd(27) + t.median + ' [' + t.p25 + ', ' + t.p75 + ']')]);
  } else {
    if (o.policy && (o.rule || o.file)) throw new Error('A custom policy does not use --file or --rule');
    const r = o.policy ? null : report(o.file);
    const rule = o.policy ? 'custom' : o.rule || 'winner';
    if (command === 'replay') {
      if (!o.case) throw new Error('Expected --case, for example test-mixed-01');
      const key = /^E\d+$/.test(rule) ? Number(rule.slice(1)) : rule;
      emit(o, lab.replay(r, o.case, key));
    } else {
      if (!positional[0]) throw new Error('Expected a JSON jobs file');
      const jobs = readJSON(positional[0]);
      const moves = [], decisions = [];
      const activeRule = o.policy ? readJSON(o.policy) : lab.resolve(r, rule);
      if (o.policy && policy.reject(activeRule)) throw new Error('Invalid policy: ' + policy.reject(activeRule));
      const order = policy.solve(jobs, activeRule, r ? r.baselines.k : 2, decisions, moves);
      emit(o, { rule, order, moves, ...audit.assess(jobs, order, true) });
    }
  }
}

try { main(process.argv.slice(2)); }
catch (error) {
  console.error('Error: ' + error.message);
  process.exitCode = 1;
}
