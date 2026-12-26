import {
  createGame,
  advance,
  flow,
  STEP,
  OFFLINE_MAX,
  LAST,
  bounded,
  scale,
  targets,
  maxLevel,
  floorLevel,
  has,
} from './engine.js';
import { BADGES, MODULES, EVENTS, DERIVATIVES, SLOT_ERAS, CONDITIONS } from './catalog.js';
import { circuit } from './circuit.js';
import { validRecord } from './compare.js';

export const SAVE_LIMIT = 80000;
export const SAVE_KEYS = [
  'intelligence-epoch.v1',
  'intelligence-epoch.backup.v1',
  'intelligence-epoch.snapshot.v1',
];
const FORMAT = 'intelligence-epoch/1';
const finite = (n, max = 1e14) => Number.isFinite(n) && n >= 0 && n <= max;
const exactKeys = (obj, ref) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === Object.keys(ref).length &&
  Object.keys(ref).every(k => Object.hasOwn(obj, k));
const numbers = (a, n, lo, hi) => Array.isArray(a) && a.length === n && a.every(x => bounded(x, lo, hi));
const ok = (test, message = '存档字段不符合规则') => {
  if (!test) throw new Error(message);
};
const flags = [
  'won',
  'autoBuild',
  'autoStudy',
  'autoShift',
  'autoInstall',
  'stories',
  'usedBoard',
  'paused',
  'sound',
  'motion',
];
const ranges = {
  era: [0, LAST],
  part: [0, 2],
  seed: [1, 0xffffffff],
  owned: [0, 255],
  enabled: [0, 255],
  priority: [0, 6],
  profile: [0, 3],
  profileMask: [0, 15],
  policy: [0, 2],
  voltage: [0, 2],
  mix: [15, 65],
  context: [0, 1],
  depth: [0, 1],
  branch: [0, 2],
  allocation: [0, 2],
  direction: [0, 3],
  patents: [0, 2 ** (LAST + 1) - 1],
  event: [-1, EVENTS.length - 1],
  buff: [-1, 5],
  boardSeed: [0, 1e9],
  boardSize: [3, 5],
  completed: [0, 1e14],
  chips: [0, 1e14],
  orbit: [0, 1e14],
};
const limits = { focus: 15, focusCd: 65, buyIn: 12, eventIn: 180, eventLeft: 38, buffLeft: 64 };
const logTypes = ['auto', 'buy', 'info', 'era', 'study', 'badge', 'story'];
export function validate(s) {
  const ref = createGame();
  ok(exactKeys(s, ref) && exactKeys(s.meta, ref.meta));
  for (const k of Object.keys(s)) {
    if (typeof ref[k] === 'number') ok(finite(s[k]) || (s[k] === -1 && ['buff', 'event'].includes(k)));
  }
  for (const k of flags) ok(typeof s[k] === 'boolean');
  for (const [k, [lo, hi]] of Object.entries(ranges)) ok(bounded(s[k], lo, hi));
  for (const [k, max] of Object.entries(limits)) ok(finite(s[k], max) && s[k] % STEP === 0);
  ok([1, 2, 4, 8].includes(s.speed) && s.mix % 5 === 0);
  ok((s.event === -1) === (s.eventLeft === 0) && (s.buff === -1) === (s.buffLeft === 0));
  ok(s.event >= 0 === (s.eventIn === 0) && s.focus === Math.max(0, s.focusCd - 50));
  ok(s.time % STEP === 0 && s.inEra % STEP === 0 && s.inEra <= s.time && s.focus <= s.focusCd);
  ok((s.enabled & ~s.owned) === 0 && MODULES.every((m, i) => !has(s.owned, i) || s.era >= m.era));
  const patentMask = DERIVATIVES.reduce((v, [i]) => (s.era > i ? v | (1 << i) : v), 0);
  ok(
    !(s.patents & ~patentMask) && numbers(s.links, 3, -1, LAST) && numbers(s.triggers, 3, 0, CONDITIONS.length - 1)
  );
  ok(
    s.links.every((n, j) => n === -1 || (s.era >= SLOT_ERAS[j] && s.links.indexOf(n) === j && has(s.patents, n)))
  );
  ok(s.triggers.every((n, j) => s.era >= SLOT_ERAS[j] || n === 0));
  ok(s.era >= 5 || !s.context);
  ok(s.era >= 8 ? has(s.profileMask, s.profile) : !s.profileMask && !s.profile);
  ok(s.era >= 13 || !s.depth);
  ok(s.won ? s.era === LAST && s.part === 2 : s.orbit === 0);
  ok(
    s.completed === Math.min(1e14, s.era * 3 + s.part + (s.won ? 1 + s.orbit : 0)) && s.time >= STEP * s.completed
  );
  ok(numbers(s.ranks, 3, 0, 40) && numbers(s.levels, 6, floorLevel(s), maxLevel(s)));
  ok(numbers(s.turns, 0, 0, 3) || numbers(s.turns, s.boardSize ** 2, 0, 3));
  // A player can carry a partially wired board into a later chapter.
  // An untouched board always has the current chapter's size.
  const newSize = s.era < 4 ? 3 : s.era < 12 ? 4 : 5;
  ok(
    s.turns.length
      ? s.boardSize <= newSize && s.usedBoard === circuit(s).solved
      : s.boardSize === newSize && !s.usedBoard
  );
  ok(
    Array.isArray(s.log) &&
      s.log.length <= 42 &&
      s.log.every(
        v =>
          exactKeys(v, { text: 0, kind: 0, time: 0 }) &&
          typeof v.text === 'string' &&
          v.text.length <= 130 &&
          !/[<>&\p{Cc}]/u.test(v.text) &&
          logTypes.includes(v.kind) &&
          finite(v.time, s.time)
      )
  );
  const m = s.meta;
  ok(numbers(m.legacy, 3, 0, 5));
  for (const k of ['runs', 'echo', 'stars', 'solved', 'hello', 'autos', 'jobs']) ok(bounded(m[k], 0, 1e14));
  ok(
    bounded(m.stamps, 0, (1 << (LAST + 1)) - 1) &&
      finite(m.best) &&
      bounded(m.furthest, s.era, LAST) &&
      bounded(m.endings, 0, 7) &&
      bounded(m.badges, 0, (1 << BADGES.length) - 1) &&
      bounded(m.stories, 0, (1 << EVENTS.length) - 1)
  );
  ok(!s.won || has(m.endings, s.branch));
  const orders = Math.min(1e14, s.era + (s.won ? 1 + s.orbit : 0));
  ok(m.jobs >= orders && m.stars <= 30 && validRecord([m.trial, m.peak], m.setups));
  ok(m.solved <= m.jobs + m.runs + 1 && (!s.usedBoard || m.solved > 0));
  ok(!m.best === !m.endings && m.best % STEP === 0);
  if (!m.runs) ok(m.furthest === s.era && m.jobs === orders && m.endings === (s.won ? 1 << s.branch : 0));
  ok(!s.won || (m.best > 0 && m.best <= s.time));
  ok(!m.endings || (m.furthest === LAST && m.best > 0));
  const stampCredits = m.stamps.toString(2).split('1').length - 1;
  const possibleChips =
    s.era * 4 +
    s.part +
    (s.won ? 2 + 2 * s.orbit : 0) +
    m.legacy[2] +
    stampCredits +
    2 * Math.min(m.solved, orders + 1);
  const spent =
    MODULES.reduce((n, item, i) => n + (has(s.owned, i) ? item.fee : 0), 0) +
    DERIVATIVES.reduce((n, [i, fee]) => n + (has(s.patents, i) ? fee : 0), 0);
  ok(s.chips + spent <= possibleChips, '芯片记录与本轮进度不一致');
  ok(
    s.meta.echo + s.meta.legacy.reduce((n, v) => n + (v * (v + 1)) / 2, 0) <= 5 + 20 * m.runs + (s.won ? 8 : 0),
    '回声记录与轮次不一致'
  );
  const t = targets(s),
    f = flow(s);
  ok(s.data <= f.dataCap + 1e-5 && s.cpu <= f.cpuCap + 1e-5);
  ok(s.k <= Math.max(t.k * 2 + 5, scale(s) * 4) && s.checked <= t.checked && s.shipped <= t.shipped);
  ok(s.rd < f.rdTarget + 1 && s.ideas <= f.queueCap + 1 && s.prototypes <= f.queueCap + 1);
  ok(s.era >= 11 || (!s.rd && !s.ideas && !s.prototypes && s.ranks.every(n => !n)));
  return s;
}

// FNV-1a detects a damaged transfer. A client-only file cannot enforce fairness.
export function checksum(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function serialize(s, at = Date.now()) {
  validate(s);
  ok(bounded(at, 0, 8640000000000000), '时间无效');
  return JSON.stringify({ format: FORMAT, at, game: s, check: checksum(at + '|' + JSON.stringify(s)) });
}
export function deserialize(raw) {
  ok(typeof raw === 'string' && raw.length > 0 && raw.length <= SAVE_LIMIT, '文件为空或过大');
  let obj;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new Error('存档不是有效的 JSON');
  }
  ok(exactKeys(obj, { format: 0, at: 0, game: 0, check: 0 }) && obj.format === FORMAT, '不支持的存档版本');
  ok(bounded(obj.at, 0, 8640000000000000), '存档时间无效');
  validate(obj.game);
  ok(obj.check === checksum(obj.at + '|' + JSON.stringify(obj.game)), '校验不符，存档可能已损坏');
  return obj;
}
export function offline(game, at, now) {
  const delta = now - at;
  const anomaly = !Number.isFinite(delta) || delta < -2000 || delta > 1000 * OFFLINE_MAX;
  const gap = Number.isFinite(delta) ? Math.max(0, delta / 1000) : 0;
  const before = {
    era: game.era,
    completed: game.completed,
    autos: game.meta.autos,
    cash: game.cash,
    jobs: game.meta.jobs,
  };
  const spent = advance(game, Math.min(gap, OFFLINE_MAX));
  return { before, gap, spent, anomaly, back: delta < -2000 };
}

export class Vault {
  constructor(storage) {
    this.db = storage;
    this.current = null;
    this.through = 0;
    this.blocked = false;
    this.conflict = false;
    this.error = '';
    this.recovered = false;
    this.available = !!storage;
  }
  read(index) {
    try {
      return this.db?.getItem(SAVE_KEYS[index]) || null;
    } catch {
      this.available = false;
      return null;
    }
  }
  load() {
    this.current = this.read(0);
    const list = [this.current, this.read(1), this.read(2)];
    for (let i = 0; i < list.length; i++) {
      if (!list[i]) continue;
      try {
        const obj = deserialize(list[i]);
        this.recovered = i > 0;
        this.through = obj.at;
        return obj;
      } catch {
        /* Try the previous checked copy or the explicit snapshot. */
      }
    }
    this.blocked = list.some(Boolean);
    return null;
  }
  write(s, at, force = false) {
    if (!this.db) {
      this.error = '浏览器未开放存储';
      return false;
    }
    if (!force && (this.blocked || this.conflict)) return false;
    const prior = this.read(0);
    if (!force && this.current !== prior) {
      this.conflict = true;
      return false;
    }
    try {
      // A rollback cannot make the same wall-clock interval payable twice.
      // Replacing the save or explicitly re-anchoring it is a player action.
      const timestamp = force ? at : Math.max(at, this.through);
      const raw = serialize(s, timestamp);
      if (prior && prior !== raw) {
        let old;
        try {
          old = deserialize(prior);
        } catch {}
        if (old && JSON.stringify(old.game) !== JSON.stringify(s)) this.db.setItem(SAVE_KEYS[1], prior);
      }
      this.db.setItem(SAVE_KEYS[0], raw);
      this.through = timestamp;
      this.current = raw;
      this.blocked = false;
      this.conflict = false;
      this.available = true;
      this.error = '';
      return true;
    } catch (error) {
      this.error = error?.name === 'QuotaExceededError' ? '本地空间不足' : '写入失败，请导出存档';
      return false;
    }
  }
  snapshot(s, at) {
    if (!this.db || this.conflict || this.blocked) return false;
    try {
      this.db.setItem(SAVE_KEYS[2], serialize(s, at));
      return true;
    } catch {
      return false;
    }
  }
  clear() {
    if (!this.db) return false;
    try {
      for (const key of SAVE_KEYS) this.db.removeItem(key);
      this.current = null;
      this.through = 0;
      this.conflict = false;
      this.blocked = false;
      return true;
    } catch {
      return false;
    }
  }
}
