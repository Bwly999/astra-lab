/* Paired reporting operates on audited costs. No reporting statistic feeds the search. */
(function (root, make) {
  'use strict';
  if (typeof module === 'object') module.exports = make(require('./corpus'), require('./audit'));
  else root.AEMetrics = make(root.AECorpus, root.AEAudit);
})(globalThis, function (corpus, audit) {
  'use strict';
  const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;
  const rounded = number => Number(number.toFixed(12));

  function table(cases, scores) {
    return cases.map((c, i) => {
      const { scale } = audit.validateJobs(c.jobs);
      const raw = {}, normalized = {};
      for (const [name, record] of Object.entries(scores)) {
        raw[name] = record.costs[i];
        normalized[name] = 100 * raw[name] / scale;
      }
      return { id: c.id, family: c.family, count: c.jobs.length, raw, normalized };
    });
  }

  function paired(rows, a, b) {
    if (!rows.length) throw new Error('No paired observations');
    const first = mean(rows.map(r => r.normalized[a]));
    const second = mean(rows.map(r => r.normalized[b]));
    let wins = 0, losses = 0;
    for (const row of rows) {
      if (row.raw[a] < row.raw[b]) wins++;
      if (row.raw[a] > row.raw[b]) losses++;
    }
    return { mean: rounded(first), otherMean: rounded(second), delta: rounded(second - first),
      reduction: second === 0 ? null : rounded(100 * (1 - first / second)),
      wins, ties: rows.length - wins - losses, losses, n: rows.length };
  }

  function interval(rows, a, b, seed) {
    if (!rows.length) throw new Error('No instances to resample');
    const { pick } = corpus.stream(seed, 'paired/bootstrap');
    const families = [...new Set(rows.map(r => r.family))];
    const groups = families.map(family => rows.filter(r => r.family === family)
      .map(r => r.normalized[b] - r.normalized[a]));
    const draws = [];
    for (let i = 0; i < 2000; i++) {
      let diff = 0;
      for (const group of groups) {
        for (let k = 0; k < group.length; k++) diff += pick(group);
      }
      draws.push(diff / rows.length);
    }
    draws.sort((a, b) => a - b);
    return [rounded(draws[49]), rounded(draws[1949])];
  }

  function summarize(cases, scores, reference, dataSeed) {
    const rows = table(cases, scores);
    const against = Object.fromEntries(Object.keys(scores).map(key =>
      [key, paired(rows, 'winner', key)]));
    const families = Object.fromEntries([...new Set(rows.map(r => r.family))].map(family =>
      [family, paired(rows.filter(r => r.family === family), 'winner', reference)]));
    const result = { against, families };
    if (!scores.exact) {
      const known = rows.filter(r => corpus.regular.includes(r.family));
      const unseen = rows.filter(r => corpus.shifted.includes(r.family));
      result.known = paired(known, 'winner', reference);
      result.unseen = paired(unseen, 'winner', reference);
      result.ci = interval(rows, 'winner', reference, dataSeed);
    }
    return result;
  }
  return Object.freeze({ mean, rounded, table, paired, interval, summarize });
});
