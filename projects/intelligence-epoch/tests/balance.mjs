// Longer statistical regression, kept separate from the fast unit tests.
// Every passive run starts with one of the same 32 event seeds. No action
// other than a preselected future is injected into the production loop.
import assert from 'node:assert/strict';
import { createGame, advance, rewind, buyLegacy, selectBranch, step, OFFLINE_MAX } from '../src/engine.js';
import { FUTURES } from '../src/catalog.js';
import { trialStart, compareTimelines } from '../src/compare.js';
import { validate, serialize, deserialize } from '../src/storage.js';
import { seeded } from './examples.mjs';

const rand = seeded(19562027);
const seeds = Array.from({ length: 32 }, () => rand(0xffffffff));
const median = xs => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const time = sec => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
const stages = xs => [...new Set(xs)].sort((a, b) => a - b).join(', ');
const records = FUTURES.map(({ name }, branch) => {
  const cuts = [],
    five = [],
    twenty = [],
    retrofit = [];
  for (const seed of seeds) {
    const s = createGame(seed);
    selectBranch(s, branch);
    advance(s, 300);
    five.push(s.era + 1);
    advance(s, 900);
    twenty.push(s.era + 1);
    while (!s.won && s.time < OFFLINE_MAX) step(s);
    assert.ok(s.won && s.meta.endings === 1 << branch);
    validate(s);
    cuts.push(s.time);
    retrofit.push(s.ranks.reduce((a, b) => a + b, 0));
  }
  return {
    name,
    at5: stages(five),
    at20: stages(twenty),
    min: time(Math.min(...cuts)),
    median: time(median(cuts)),
    max: time(Math.max(...cuts)),
    upgrades: median(retrofit),
  };
});
console.table(records);

// Check every legal equipment distribution, including unspent points.
let options = 0,
  winners = 0,
  best = 0,
  bestEquipment,
  maximumScore = 0,
  efficient = [];
const levels = trialStart();
let fullScores = 0;
function scan(j, budget) {
  if (j === levels.length) {
    const traces = compareTimelines(levels);
    const ratio = traces[3].improvement / traces[0].improvement;
    assert.ok(ratio > 0 && ratio <= 20);
    if (ratio > best) {
      best = ratio;
      bestEquipment = levels.slice();
    }
    if (traces[3].improvement > maximumScore) {
      maximumScore = traces[3].improvement;
      efficient = levels.slice();
    }
    if (Math.round(ratio * 100) >= 400) winners++;
    if (Math.round(traces[3].improvement) >= 650) fullScores++;
    options++;
    return;
  }
  for (let n = 0; n <= Math.min(3, budget); n++) {
    levels[j] = n;
    scan(j + 1, budget - n);
  }
}
scan(0, 6);
assert.equal(winners, 54);
assert.equal(fullScores, 1);
assert.equal(Math.round(maximumScore), 684);
assert.notDeepEqual(bestEquipment, efficient);
assert.equal(options, 756);
console.log({ options, winners, fullScores, best, bestEquipment, maximumScore, efficient });

// Fast-forward a player who tries all three endings, buys every legacy
// upgrade and leaves the workshop running for multiple eight-hour sessions.
let game = createGame(9127);
for (let n = 0; n < 5; n++) {
  assert.ok(selectBranch(game, n % 3));
  game.autoInstall = !!(n % 2);
  advance(game, OFFLINE_MAX);
  assert.ok(game.won && game.orbit > 40);
  if (n === 2) assert.equal(game.meta.endings, 7);
  assert.ok(rewind(game));
  for (let grade = 0; grade < 5; grade++) for (let j = 0; j < 3; j++) buyLegacy(game, j);
  game = deserialize(serialize(game, 0)).game;
  assert.equal(game.meta.runs, n + 1);
}
assert.deepEqual(game.meta.legacy, [5, 5, 5]);
console.log('Five complete eight-hour idle cycles. All endings and permanent upgrades verified.');
