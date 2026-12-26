'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/codebase_atlas/viewer/graph.js');
const sample = require('../examples/tidepool.atlas.json');
const before = G.index(sample.base);
const after = G.index(sample.head);
const key = (edge) => edge.from + ' → ' + edge.to;

function synthetic(adjacency) {
  const files = Object.entries(adjacency).map(([path, targets]) => ({
    path,
    module: '.',
    language: 'TypeScript',
    status: 'ok',
    calls: [],
    symbols: [],
    imports: targets.map((target, i) => ({ target, resolution: 'local', line: i + 1, typeOnly: false })),
  }));
  return G.index({ files });
}

test('the full fixture graph preserves local evidence and marks external imports', () => {
  assert.equal(before.edges.size, 28);
  assert.equal(after.edges.size, 29);
  assert.equal(after.modules.size, 6);
  assert.equal(after.external.length, 5);
  assert.equal(after.missing.length, 0);
  assert.equal(after.edges.get(G.key('engine/forecast.ts', 'storage/cache.js')).evidence[0].line, 2);
  assert.equal(after.incomingCalls.get('shared/units.ts').length, 2);
  assert.equal(after.edges.has(G.key('engine/currents.ts', 'engine/currents.ts')), false);
});

test('shortest directed path and no reverse or cross-language fiction', () => {
  const expected = [
    'app/dashboard.tsx',
    'engine/forecast.ts',
    'storage/cache.js',
    'storage/keys.js',
    'shared/clock.js',
  ];
  assert.deepEqual(G.path(after, expected[0], expected.at(-1)), expected);
  assert.equal(G.path(after, expected.at(-1), expected[0]), null);
  assert.equal(G.path(after, 'ingest/report.py', 'engine/forecast.ts'), null);
  assert.equal(G.path(after, 'missing', 'missing'), null);
  assert.deepEqual(G.path(after, expected[0], expected[0]), [expected[0]]);
});

test('cycle witness only follows real edges, including a self-loop', () => {
  assert.deepEqual(after.cycles, [['engine/currents.ts', 'engine/swell.ts']]);
  assert.deepEqual(G.cycle(after, after.cycles[0]), [
    'engine/currents.ts',
    'engine/swell.ts',
    'engine/currents.ts',
  ]);
  const graph = synthetic({ a: ['b'], b: ['a', 'c'], c: ['b'], x: ['x'], no: [] });
  assert.deepEqual(graph.cycles, [['a', 'b', 'c'], ['x']]);
  for (const group of graph.cycles)
    for (const start of group) {
      const route = G.cycle(graph, group, start);
      assert.equal(route[0], start);
      assert.equal(route.at(-1), start);
      route.slice(1).forEach((p, i) => assert.ok(graph.edges.has(G.key(route[i], p))));
    }
});

test('type-only links are optional for every traversal', () => {
  const values = G.index(sample.head, false);
  assert.equal(values.edges.size, 24);
  assert.deepEqual(values.cycles, after.cycles);
  assert.equal(G.path(values, 'app/alerts.ts', 'shared/types.ts'), null);
  assert.equal(G.impact(values, ['shared/types.ts']).queue.length, 1);
  assert.equal(G.impact(after, ['shared/types.ts']).queue.length, 5);
});

test('real Git comparison has both gained and lost import routes', () => {
  const c = G.compare(before, after, ['shared/units.ts']);
  assert.equal(c.delta.get('app/chart.tsx'), 'lost');
  assert.equal(c.delta.get('engine/adjust.ts'), 'new');
  assert.equal(c.delta.get('app/dashboard.tsx'), 'both');
  assert.equal(c.after.witness('app/chart.tsx'), null);
  assert.deepEqual(c.before.witness('app/chart.tsx'), ['app/chart.tsx', 'shared/units.ts']);
  assert.deepEqual(c.after.witness('app/dashboard.tsx'), [
    'app/dashboard.tsx',
    'engine/forecast.ts',
    'shared/units.ts',
  ]);
  const removed = G.compare(before, after, ['engine/legacy.ts']);
  assert.equal(removed.after.queue.length, 0);
  assert.deepEqual(removed.before.witness('app/alerts.ts'), [
    'app/alerts.ts',
    'engine/forecast.ts',
    'engine/legacy.ts',
  ]);
});

test('never mix revisions to synthesize impact', () => {
  const old = synthetic({ ui: ['api'], api: [], lib: [] });
  const next = synthetic({ ui: [], api: ['lib'], lib: [] });
  const c = G.compare(old, next, ['lib']);
  assert.equal(c.delta.has('ui'), false);
  assert.equal(c.before.witness('ui'), null);
  assert.equal(c.after.witness('ui'), null);
});

test('pair-level delta counts and attribution', () => {
  const delta = G.difference(before, after);
  assert.deepEqual(delta.added.map(key), [
    'app/chart.tsx → app/format.ts',
    'engine/adjust.ts → shared/units.ts',
    'engine/forecast.ts → engine/adjust.ts',
  ]);
  assert.deepEqual(delta.deleted.map(key), [
    'app/chart.tsx → shared/units.ts',
    'engine/forecast.ts → engine/legacy.ts',
  ]);
  assert.deepEqual(delta.modified, []);
  const one = synthetic({ a: ['b'], b: [] });
  const updated = structuredClone(one.snapshot);
  updated.files[0].imports[0].typeOnly = true;
  assert.equal(G.difference(one, G.index(updated)).modified.length, 1);
});

test('a multi-source trace picks the nearest change and never revisits a cycle', () => {
  const g = synthetic({ a: ['b', 'c'], b: ['d'], c: ['a', 'x'], d: ['b', 'x'], x: [] });
  const c = G.impact(g, ['d', 'x', 'unknown', 'x']);
  assert.equal(c.queue.length, 5);
  assert.deepEqual(c.witness('a'), ['a', 'b', 'd']);
  assert.deepEqual(c.witness('x'), ['x']);
  assert.equal(c.distance.get('a'), 2);
});

test('parallel statements collapse to one pair without losing lines', () => {
  const g = synthetic({ a: ['b', 'b'], b: [] });
  assert.equal(g.edges.size, 1);
  assert.equal(g.reverse.get('b').length, 1);
  assert.deepEqual(
    g.edges.get(G.key('a', 'b')).evidence.map((e) => e.line),
    [1, 2],
  );
});

test('directory projection keeps contributing file pairs and skips self edges', () => {
  const graph = G.moduleGraph(after, new Set(after.paths));
  assert.equal(graph.groups.size, 6);
  assert.equal(graph.connections.get(G.key('app', 'engine')).edges.length, 2);
  assert.equal(graph.connections.get(G.key('app', 'shared')).typeOnly, true);
  assert.equal(graph.connections.has(G.key('engine', 'engine')), false);
  assert.equal(G.moduleGraph(after, new Set(['app/chart.tsx'])).connections.size, 0);
});

test('compound search covers symbols, language, module, negation and changes', () => {
  const changes = new Map(sample.changes.map(({ path, status }) => [path, status]));
  const cycles = new Set(after.cycles.flat());
  const select = (q) => after.paths.filter((p) => G.match(after.files.get(p), q, changes, cycles));
  assert.deepEqual(select('lang:ts sym:FORECAST -dir:app'), ['engine/forecast.ts']);
  assert.deepEqual(select('is:changed lang:py'), ['model/checks.py']);
  assert.deepEqual(select('is:cycle'), after.cycles[0]);
  assert.deepEqual(select('lang:js -storage'), ['shared/clock.js']);
  assert.deepEqual(select('lang:ts is:unavailable'), []);
});

test('ranks collapse cyclic components and order every cross-component edge', () => {
  const rank = G.ranks(after);
  assert.equal(rank.get('engine/currents.ts'), rank.get('engine/swell.ts'));
  for (const { from, to } of after.edges.values()) assert.ok(rank.get(from) <= rank.get(to));
});

test('10,000-node chain is stack-safe', () => {
  const n = 10000,
    adj = {};
  for (let i = 0; i < n; i++) adj['m' + i] = i + 1 < n ? ['m' + (i + 1)] : [];
  const g = synthetic(adj);
  assert.equal(g.components.length, n);
  assert.equal(g.cycles.length, 0);
  assert.equal(G.path(g, 'm0', 'm9999').length, n);
  assert.equal(G.impact(g, ['m9999']).distance.get('m0'), n - 1);
  assert.equal(G.ranks(g).get('m9999'), n - 1);
});

test('display neighborhood is bounded and cannot alter downstream graph results', () => {
  const start = 'engine/forecast.ts';
  const near = G.neighborhood(after, start);
  assert.equal(near.size, 8);
  assert.ok(near.has('app/dashboard.tsx'));
  assert.ok(!near.has('shared/clock.js'));
  assert.ok(G.neighborhood(after, start, 3).has('shared/clock.js'));
  assert.equal(G.neighborhood(after, start, 5, 3).size, 3);
  assert.equal(G.neighborhood(after, start, 1, 50, new Set([start])).size, 1);
  assert.equal(G.path(after, start, 'shared/clock.js').length, 4);
});
