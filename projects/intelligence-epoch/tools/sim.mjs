import { ERAS } from '../src/eras.js';
import { FUTURES, MODULES } from '../src/catalog.js';
import {
  createGame,
  step,
  flow,
  focus,
  toggleModule,
  upgrade,
  suggest,
  STEP,
  OFFLINE_MAX,
} from '../src/engine.js';
import { performance } from 'node:perf_hooks';

const fmt = n => String(Math.trunc(n / 60)).padStart(2, '0') + ':' + String(Math.floor(n) % 60).padStart(2, '0');
function trial(branch, active = false, seed = 57813) {
  const s = createGame(seed),
    starts = [0],
    constraints = [],
    intervals = [];
  s.branch = branch;
  let f5, f20;
  for (let i = 0; i < OFFLINE_MAX / STEP && !s.won; i++) {
    if (active && i % 10 === 0) {
      focus(s);
      const pick = suggest(s);
      if (pick !== -1) upgrade(s, pick);
      for (let j = 0; j < MODULES.length; j++) if (!(s.owned & (1 << j))) toggleModule(s, j);
    }
    if (i % 4 === 0) {
      const r = (constraints[s.era] ??= Array(6).fill(0));
      r[flow(s).constraint]++;
    }
    const prev = s.era;
    step(s);
    if (s.time === 300) f5 = ERAS[s.era].lens;
    if (s.time === 1200) f20 = ERAS[s.era].lens;
    if (s.era !== prev || s.won) {
      starts.push(s.time);
      intervals.push(s.time - starts.at(-2));
    }
  }
  return { s, starts, constraints, intervals, f5, f20 };
}
const start = performance.now();
const runs = FUTURES.flatMap((_, i) => [trial(i), trial(i, true)]);
const rows = ERAS.map((e, i) => ({
  时代: i + 1,
  章节: e.title,
  开始: fmt(runs[4].starts[i]),
  耗时: fmt(runs[4].intervals[i]),
  主动耗时: fmt(runs[5].intervals[i]),
  '瓶颈占比 %': runs[4].constraints[i].map(x => Math.round((x * 200) / runs[4].intervals[i])).join(' / '),
}));
console.table(rows);
console.table(
  runs.map(({ s, f5, f20 }, i) => ({
    分支: FUTURES[s.branch].name,
    值守: i % 2 ? '主动' : '全自动',
    '5 分钟': f5,
    '20 分钟': f20,
    改良: s.ranks.join('/'),
    完成: s.won,
    '分:秒': fmt(s.time),
  }))
);
console.log('CPU time (ms)', Math.round(performance.now() - start));
