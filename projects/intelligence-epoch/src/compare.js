import { FUTURE } from './eras.js';
import { FUTURES } from './catalog.js';
import { createGame, flow, produce, advanceResearch, STEP, bounded } from './engine.js';

// A fixed synthetic workload. All four traces start from the same empty
// buffers; only the branch coefficients vary. No live state is passed in.
export const TRIAL_SECONDS = 360;
export const TRIAL_SAMPLE = 6;
export const TRIAL_BUDGET = 6;
export const TRIAL_BASE = { name: '2026 基线', gen: 1, cost: 1, check: 1, power: 1, try: 1 };
export const TRIAL_CASES = [TRIAL_BASE, ...FUTURES];
export const trialBudget = levels => TRIAL_BUDGET - levels.reduce((a, b) => a + b, 0);
export const trialStart = () => [0, 0, 0, 0, 0, 0];
export function trialAdjust(levels, j, amount) {
  if (
    !bounded(j, 0, 5) ||
    ![-1, 1].includes(amount) ||
    !bounded(levels[j] + amount, 0, 3) ||
    trialBudget(levels) < amount
  )
    return false;
  levels[j] += amount;
  return true;
}
function runTrial(levels, branch) {
  const s = createGame(2027);
  s.era = FUTURE;
  s.allocation = 2;
  s.direction = 3;
  s.levels = levels.map(n => 37 + n);
  s.data = 0;
  s.cpu = 0;
  s.cash = 0;
  const totals = { proposals: 0, experiments: 0, verified: 0, improvement: 0, shipped: 0, power: 0 };
  const samples = [
    { second: 0, proposals: 0, experiments: 0, verified: 0, improvement: 0, waiting: 0, dropped: 0 },
  ];
  let droppedIdeas = 0,
    droppedPrototypes = 0;
  for (let tick = 0; tick < TRIAL_SECONDS / STEP; tick++) {
    const f = flow(s, branch);
    for (const k of Object.keys(totals)) totals[k] += f[k] * STEP;
    droppedIdeas += Math.max(0, s.ideas + (f.proposals - f.experiments) * STEP - f.queueCap);
    droppedPrototypes += Math.max(0, s.prototypes + (f.experiments - f.verified) * STEP - f.queueCap);
    produce(s, f);
    advanceResearch(s, f);
    const second = (tick + 1) * STEP;
    if (second % TRIAL_SAMPLE === 0) {
      const { proposals, experiments, verified, improvement } = totals;
      samples.push({
        second,
        proposals,
        experiments,
        verified,
        improvement,
        waiting: s.ideas + s.prototypes,
        dropped: droppedIdeas + droppedPrototypes,
      });
    }
  }
  totals.power /= TRIAL_SECONDS;
  return {
    ...totals,
    samples,
    ranks: s.ranks,
    droppedIdeas,
    droppedPrototypes,
    dropped: droppedIdeas + droppedPrototypes,
    waiting: s.ideas + s.prototypes,
    name: branch.name,
    gen: branch.gen,
  };
}
export function compareTimelines(levels) {
  if (
    !Array.isArray(levels) ||
    levels.length !== 6 ||
    !levels.every(n => bounded(n, 0, 3)) ||
    trialBudget(levels) < 0
  )
    throw RangeError('无效的试验配额');
  return TRIAL_CASES.map(b => runTrial(levels, b));
}

// Maximal relative speed and maximal absolute output are two different
// objectives. Keep both configurations so a personal best can be replayed.
export function trialScores(trace) {
  return [Math.round((trace[3].improvement / trace[0].improvement) * 100), Math.round(trace[3].improvement)];
}
export function recordTrial(meta, levels, trace) {
  const scores = trialScores(trace);
  let updated = false;
  for (const [i, key] of ['trial', 'peak'].entries()) {
    if (scores[i] <= meta[key]) continue;
    meta[key] = scores[i];
    meta.setups[i] = levels.slice();
    updated = true;
  }
  return updated;
}

// Imported records can be re-scored locally. Cache only the scores, never
// the traces, so writing a routine autosave stays inexpensive.
const scoreCache = new Map();
export function validRecord(scores, levels) {
  if (!scores.every(n => bounded(n, 0, 2000)) || !Array.isArray(levels) || levels.length !== 2) return false;
  return levels.every((v, i) => {
    if (!Array.isArray(v)) return false;
    if (!scores[i]) return !v.length && !scores[1 - i];
    if (v.length !== 6 || !v.every(n => bounded(n, 0, 3)) || trialBudget(v) < 0) return false;
    const key = v.join('');
    if (!scoreCache.has(key)) scoreCache.set(key, trialScores(compareTimelines(v)));
    const result = scoreCache.get(key);
    return result[i] === scores[i] && result[1 - i] <= scores[1 - i];
  });
}
