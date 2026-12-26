import { ERAS, FUTURE } from './eras.js';
import {
  UNITS,
  MACHINES,
  MODULES,
  EVENTS,
  FUTURES,
  TRACKS,
  BADGES,
  LEGACIES,
  DERIVATIVES,
  SLOT_ERAS,
  CONDITIONS,
} from './catalog.js';

export const STEP = 0.5;
export const OFFLINE_MAX = 8 * 3600;
export const LAST = ERAS.length - 1;
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const sat = n => clamp(n, 0, 1e14);
export const scale = s => 2 ** s.era;
export const floorLevel = s => Math.max(1, 2 * s.era);
export const maxLevel = s => 4 + 2 * s.era + (s.won ? Math.min(10, 2 + s.orbit) : 0);
export const bounded = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
export const has = (mask, index) => !!(mask & (1 << index));
export const moduleOn = (s, i) => has(s.enabled, i) && has(s.owned, i);
export const tier = (s, i) => s.levels[i] - 1 - 2 * s.era;
export const canLoop = s => s.era >= 8;
export const reward = s => (canLoop(s) ? Math.floor((s.era - 5) / 3) + (s.won ? 6 : 0) : 0);
export const projected = s => FUTURES[s.branch];
export const orderEra = s => (s.won ? (s.orbit * 7 + 11) % ERAS.length : s.era);
export const stepName = s => (s.won ? ERAS[orderEra(s)].steps[2] : ERAS[s.era].steps[s.part]);
export const levelCost = (s, i) =>
  !bounded(i, 0, 5) || s.levels[i] >= maxLevel(s)
    ? 0
    : Math.ceil(scale(s) * MACHINES[i].cost * (ERAS[s.era].demand[5] / 45) ** 0.88 * 1.48 ** tier(s, i));
export const legacyCost = (s, i) => 1 + s.meta.legacy[i];

export function rng(s) {
  let n = s.seed;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  s.seed = n >>> 0;
  return s.seed / 4294967296;
}

export function createGame(seed = 57813, meta = null) {
  meta ||= {
    stamps: 0,
    runs: 0,
    echo: 0,
    legacy: [0, 0, 0],
    badges: 0,
    endings: 0,
    stars: 0,
    solved: 0,
    hello: 0,
    autos: 0,
    jobs: 0,
    furthest: 0,
    best: 0,
    stories: 0,
    trial: 0,
    peak: 0,
    setups: [[], []],
  };
  const state = {
    era: 0,
    part: 0,
    won: false,
    orbit: 0,
    time: 0,
    inEra: 0,
    seed: seed >>> 0 || 1,
    data: 24,
    cpu: 26,
    k: 0,
    cash: 31 + 28 * meta.legacy[2],
    checked: 0,
    shipped: 0,
    levels: [1, 1, 1, 1, 1, 1],
    chips: meta.legacy[2],
    owned: 0,
    enabled: 0,
    autoBuild: true,
    autoStudy: true,
    autoShift: true,
    autoInstall: false,
    stories: true,
    priority: 0,
    patents: 0,
    links: [-1, -1, -1],
    triggers: [0, 0, 0],
    profile: 0,
    profileMask: 0,
    policy: 0,
    voltage: 1,
    mix: 30,
    context: 0,
    depth: 0,
    branch: 2,
    allocation: 1,
    direction: 3,
    ideas: 0,
    prototypes: 0,
    rd: 0,
    ranks: [0, 0, 0],
    focus: 0,
    focusCd: 0,
    buyIn: 12,
    eventIn: 48,
    event: -1,
    eventLeft: 0,
    buff: -1,
    buffLeft: 0,
    usedBoard: false,
    turns: [],
    boardSize: 3,
    boardSeed: 0,
    completed: 0,
    paused: false,
    speed: 1,
    sound: false,
    motion: true,
    log: [],
    meta,
  };
  state.boardSeed = Math.floor(rng(state) * 1e9);
  addLog(state, '一盏台灯亮了，工坊开始自动运行。', 'era');
  return state;
}

export function addLog(s, text, kind = 'info') {
  s.log.unshift({ text, kind, time: s.time });
  if (s.log.length > 42) s.log.length = 42;
}

export function badges(s) {
  BADGES.forEach(([title, , earned], i) => {
    if (!has(s.meta.badges, i) && earned(s)) {
      s.meta.badges |= 1 << i;
      addLog(s, '勋章 · ' + title, 'badge');
    }
  });
}

// Each chapter has two research gates and a commissioned delivery.
// The three gates use different vectors, so a fast lab alone cannot ship.
export function targets(s) {
  const pace = ERAS[s.era].demand[5] * scale(s) * (s.won ? Math.min(8, 0.55 + s.orbit * 0.12) : 1);
  const p = s.part;
  return {
    k: Math.ceil(pace * [0.49, 0.39, 0.21][p]),
    checked: Math.ceil(pace * [0.18, 0.43, 0.22][p]),
    shipped: p === 2 ? Math.ceil(pace * 0.32) : 0,
  };
}
export function progress(s, t = targets(s)) {
  return Math.min(1, s.k / t.k, s.checked / t.checked, t.shipped ? s.shipped / t.shipped : 1);
}
export function eta(s, f = flow(s), t = targets(s)) {
  return Math.max(0, (t.k - s.k) / f.k, (t.checked - s.checked) / f.checked, (t.shipped - s.shipped) / f.shipped);
}

// Commission products are software in this fictional workshop. A lane
// activates by a built-in condition only, never by executing user input.
export const slotOpen = (s, j) => bounded(j, 0, 2) && s.era >= SLOT_ERAS[j];
export const availableItem = (s, i) => s.era > i && DERIVATIVES.find(([n]) => n === i);
export function connectItem(s, j, i) {
  if (!slotOpen(s, j)) return false;
  if (i === -1) {
    if (s.links[j] === -1) return false;
    s.links[j] = -1;
    return true;
  }
  const item = availableItem(s, i);
  if (!item || s.links.includes(i)) return false;
  if (!has(s.patents, i)) {
    if (s.chips < item[1]) return false;
    s.chips -= item[1];
    s.patents |= 1 << i;
  }
  s.links[j] = i;
  addLog(s, '成果接入 · ' + item[2] + ' / ' + CONDITIONS[s.triggers[j]], 'buy');
  badges(s);
  return true;
}
export function setTrigger(s, j, n) {
  if (!slotOpen(s, j) || !bounded(n, 0, CONDITIONS.length - 1)) return false;
  s.triggers[j] = n;
  badges(s);
  return true;
}
function dispatchLinks(s, overloaded, b) {
  const rules = [
    true,
    s.part < 2,
    s.part === 2,
    s.data < UNITS[0].cap * b * 0.25,
    s.cpu < UNITS[1].cap * b * 0.25,
    overloaded,
  ];
  let mask = 0,
    count = 0;
  for (let j = 0; j < s.links.length; j++)
    if (s.links[j] >= 0 && rules[s.triggers[j]]) {
      mask |= 1 << s.links[j];
      count++;
    }
  return { mask, count };
}

// Resolve one half-second from available inventory. All resource flows are in
// absolute units per simulation second, except the three R&D queues (batches).
export function flow(s, scenario = null) {
  const i = s.era,
    b = scale(s),
    e = ERAS[i],
    t = s.part,
    lv = s.meta.legacy;
  const [d, c, a, v, w, pace] = e.demand;
  const future = i >= FUTURE ? scenario || projected(s) : null;
  const profileId = i >= 8 ? s.profile : -1;
  const [alg, lab, product] = s.ranks;
  const ai = i >= 11,
    post = i >= 16;
  const experimentShare = ai ? [0.1, 0.22, 0.36][s.allocation] : 0;
  const context = i >= 5 && s.context === 1;
  const deep = i >= 13 && s.depth === 1;
  const mode = s.policy; // 0 pipeline, 1 verify every batch, 2 independent review
  const cap = s.levels.map((_, j) => (j === 5 ? 1.32 : 1.315) ** tier(s, j));
  const research = 1 + lv[0] * 0.12;
  const transient = s.focus > 0 ? 1.75 : 1;
  const base = research * transient;
  // Stage-specific pressure. A power or data dip never stops production.
  const tide = i === 19 ? 1 + 0.34 * Math.sin((s.inEra * Math.PI) / 20) : 1;
  const routing = i === 15 ? (s.inEra % 32 < 14 ? 1.45 : 0.75) : 1;
  const nominal =
    (cap[0] + 3.55 * cap[1] + 1.94 * cap[2] + 1.47 * cap[3] + 1.32 * cap[4]) *
    w *
    (profileId === 3 ? 1.12 : 1) *
    (i === 4 && t < 2 ? 1.11 : 1) *
    (1 + experimentShare * 0.2);
  const supply =
    10.8 *
    cap[5] *
    (future?.power || 1) *
    (profileId === 1 ? 1.26 : 1) *
    (s.buff === 5 ? 1.55 : 1) *
    (1 + lv[1] * 0.15) *
    tide;
  // Read the load *before* an efficiency controller or low-power guard
  // can change it, so neither rule depends on its own outcome.
  const overloaded = nominal * [0.68, 1, 1.58][s.voltage] > supply;
  const { mask: active, count: connected } = dispatchLinks(s, overloaded, b);
  const publicShare = 1 - 0.08 * connected;
  const load = nominal * (has(active, 0) ? 0.82 : 1) * (has(active, 17) ? 1.1 : 1);
  const link = i === 20 && s.inEra % 42 < 15 ? (has(active, 19) ? 0.72 : 0.24) : 1;
  const voltage = moduleOn(s, 2) && load * [0.68, 1, 1.58][s.voltage] > supply * 1.15 ? 0 : s.voltage;
  const demand = load * [0.68, 1, 1.58][voltage];
  const power = Math.min(1, supply / demand);
  const run = power * base * [0.86, 1, 1.26][voltage];
  const watts = b * 10;
  const algEff = 1 + 0.06 * alg;
  const feedback = i === 9 || i === 10;
  const sampleCost =
    d *
    (future?.cost || 1) *
    (i === 6 && t >= 1 ? 0.62 : 1) *
    (i === 1 && t > 0 ? 0.85 : 1) *
    (has(active, 11) ? 0.78 : 1);
  const computeCost =
    (c / algEff) *
    (context ? 1.36 : 1) *
    (i === 0 && t === 2 ? 0.7 : 1) *
    (i === 3 && t >= 1 ? 0.84 : 1) *
    (has(active, 5) ? 0.8 : 1);
  const reviewCost = a * (i === 7 && t === 1 ? 1.21 : 1) * (i === 2 && t === 2 ? 0.78 : 1);
  const serveCost = v * (profileId === 0 ? 1.1 : 1) * (deep ? 1.42 : 1) * routing * (has(active, 13) ? 0.76 : 1);
  const dataCap = UNITS[0].cap * b,
    cpuCap = UNITS[1].cap * b;
  const input =
    run *
    cap[0] *
    4.75 *
    (s.buff === 0 ? 1.65 : 1) *
    (profileId === 0 ? 1.32 : profileId === 2 ? 0.94 : 1) *
    link *
    (has(active, 1) ? 1.32 : 1) *
    (has(active, 19) ? 1.2 : 1);
  const charge = run * cap[1] * 6.2 * (s.buff === 1 ? 1.55 : 1);
  const trainCap = run * cap[2] * 1.67 * (profileId === 1 ? 0.92 : 1) * (has(active, 17) ? 1.38 : 1);
  let checkCap =
    run *
    cap[3] *
    1.57 *
    (s.buff === 3 ? 1.55 : 1) *
    (profileId === 2 ? 1.28 : 1) *
    (future?.check || 1) *
    (1 + 0.09 * lab) *
    (1 + lv[1] * 0.15) *
    (mode === 2 ? 1.13 : 1) *
    (deep ? 1.54 : 1) *
    (has(active, 2) ? 1.32 : 1) *
    (has(active, 17) ? 1.15 : 1);
  let serveCap = run * cap[4] * 1.28 * (s.buff === 4 ? 1.35 : 1);
  if (moduleOn(s, 7) && supply > demand * 1.08) serveCap *= 1 + Math.min(0.32, (supply / demand - 1.08) * 0.66);
  if (moduleOn(s, 3) && checkCap / reviewCost < trainCap * 0.88) {
    checkCap += 0.39 * serveCap;
    serveCap *= 0.85;
  }
  const cpuAvailable = charge + s.cpu / b / STEP;
  const autoMix = moduleOn(s, 1);
  let mix = s.mix / 100;
  if (autoMix) {
    const aim = t === 2 || feedback ? 0.48 : t === 0 ? 0.24 : 0.27;
    mix = clamp((serveCost * serveCap) / Math.max(0.01, charge), aim * 0.82, aim * 1.37);
  }
  const serviceMin = Math.min(serveCap, (cpuAvailable * mix) / serveCost);
  // Only feedback from the reserved service tranche can be used in this tick.
  const rebateFactor = (i >= 8 ? 0.68 : 0.38) * (1 + 0.1 * product) * publicShare * (has(active, 8) ? 1.55 : 1);
  const dataAvailable = input + s.data / b / STEP + serviceMin * rebateFactor;
  const cpuLimited = (cpuAvailable - serviceMin * serveCost) / computeCost;
  const dataLimited = dataAvailable / sampleCost;
  const reviewLimited = checkCap / reviewCost;
  const feedbackLimited = feedback
    ? serviceMin * (i === 9 ? 1.12 : 1.3) * publicShare * (has(active, 8) ? 1.55 : 1)
    : Infinity;
  const training = Math.min(
    trainCap,
    cpuLimited,
    dataLimited,
    mode === 1 ? reviewLimited : Infinity,
    feedbackLimited
  );
  const served = Math.min(serveCap, (cpuAvailable - training * computeCost) / serveCost);
  const samplesBack = served * rebateFactor;
  const reviewed = Math.min(training, reviewLimited);
  const reliability = clamp(reviewed / Math.max(1e-12, training), 0, 1);
  const pay = (0.37 + 0.63 * reliability) * (mode === 1 ? 1.12 : mode === 2 ? 1.17 : 1) * (1 + product * 0.085);
  const grossData = b * (input + samplesBack),
    spentData = b * training * sampleCost;
  const grossCpu = b * charge,
    spentCpu = b * (training * computeCost + served * serveCost);
  const data = clamp(grossData - spentData, -s.data / STEP, (dataCap - s.data) / STEP);
  const cpu = clamp(grossCpu - spentCpu, -s.cpu / STEP, (cpuCap - s.cpu) / STEP);
  const reuse = moduleOn(s, 5) && (s.data > dataCap * 0.6 || s.cpu > cpuCap * 0.6);
  const quality = (1 - experimentShare) * (mode === 2 ? 0.84 : 1);
  const k =
    b *
    training *
    quality *
    (context ? 1.27 : 1) *
    (profileId === 3 ? 1.25 : 1) *
    (s.buff === 2 ? 1.4 : 1) *
    (reuse ? 1.18 : 1) *
    (1 + lab * 0.044);
  const checked = b * reviewed * (1 - experimentShare) * (mode === 2 ? 1.23 : 1);
  const external = served * publicShare;
  const cash = b * external * pay * 1.96 * (s.buff === 4 ? 1.35 : 1) * (has(active, 14) ? 1.42 : 1);
  const shipped = b * external * pay * (i === 14 ? 0.64 + 0.36 * reliability : 1);
  // Product receipts generate candidate improvements, then experiments and an
  // independent review must actually keep up. Huge proposal pools are bounded.
  const baseIdeas = (0.66 * external * pay + 0.34 * training) * experimentShare * (1 + 0.04 * alg);
  const proposals = baseIdeas * (future?.gen || 1);
  const residuals = has(active, 16) ? 1.4 : 1;
  const experiments = Math.min(
    proposals + s.ideas / STEP,
    training * experimentShare * (future?.try || 1) * (post ? 1.13 : 1) * residuals
  );
  const verified = Math.min(
    experiments + s.prototypes / STEP,
    reviewed * experimentShare * (mode === 2 ? 1.35 : 1) * (future ? 1.28 : 1) * residuals
  );
  // A wider idea pool lets reviewers choose more diverse prototypes. The
  // advantage disappears if validation or power is starved. It cannot act
  // as a multiplier on raw resources or skip an independent review.
  const diversity = future
    ? 1 + 0.53 * Math.log2(future.gen) * Math.min(1, verified / Math.max(training * experimentShare, 1e-9)) * power
    : 1;
  const improvement = verified * diversity * (has(active, 18) ? 1.4 : 1);
  const rdTarget = pace * (post ? 0.068 : 0.087) * (1 + 0.026 * (lab + alg + product));
  const queueCap = rdTarget * 2.5;
  const shortfall = [
    [dataLimited, 0],
    [cpuLimited, 1],
    [trainCap, 2],
    [feedbackLimited, 4],
  ].sort((x, y) => x[0] - y[0])[0][1];
  const target = targets(s);
  const timeK = (target.k - s.k) / k,
    timeV = (target.checked - s.checked) / checked,
    timeS = (target.shipped - s.shipped) / shipped;
  let constraint = shortfall;
  if (timeV > timeK && reviewLimited < training * 1.01) constraint = 3;
  if (timeS > Math.max(timeV, timeK)) constraint = served + 1e-6 >= serveCap ? 4 : 1;
  if (power < 0.95) constraint = 5;
  return {
    b,
    data,
    cpu,
    k,
    checked,
    cash,
    shipped,
    dataCap,
    cpuCap,
    grossData,
    grossCpu,
    spentCpu,
    spentData,
    active,
    connected,
    publicShare,
    external: external * b,
    overloaded,
    input: input * b,
    samplesBack: samplesBack * b,
    training: training * b,
    reviewed: reviewed * b,
    served: served * b,
    trainCap: trainCap * b,
    serveCap: serveCap * b,
    checkCap: checkCap * b,
    reviewCost,
    sampleCost,
    computeCost,
    serveCost,
    supply: supply * watts,
    demand: demand * watts,
    power,
    reliability,
    voltage,
    mix,
    autoMix,
    constraint,
    feedback,
    link,
    tide,
    routing,
    experimentShare,
    baseIdeas,
    proposals,
    experiments,
    verified,
    diversity,
    improvement,
    rdTarget,
    queueCap,
    algEff,
    pay,
  };
}

export function upgrade(s, i, automatic = false) {
  const cost = levelCost(s, i);
  if (!cost || s.cash < cost) return false;
  s.cash -= cost;
  s.levels[i]++;
  if (automatic) s.meta.autos = sat(s.meta.autos + 1);
  addLog(
    s,
    (automatic ? '自动采购 · ' : '升级 · ') + MACHINES[i].label + ' Lv.' + s.levels[i],
    automatic ? 'auto' : 'buy'
  );
  return true;
}

export function suggest(s, f = flow(s)) {
  // Look one purchase ahead. A full training queue and a funding shortage
  // need different priorities. Prices favour neglected equipment.
  const t = targets(s);
  let pick = -1,
    high = -Infinity;
  for (let j = 0; j < 6; j++) {
    const cost = levelCost(s, j);
    if (!cost) continue;
    s.levels[j]++;
    const n = flow(s);
    s.levels[j]--;
    const diff = (a, b) => Math.log(Math.max(0.05, a / b));
    const stageWeight = t.shipped ? 0.6 : 0.1;
    let score =
      diff(n.k, f.k) * (0.53 - stageWeight / 2) +
      diff(n.checked, f.checked) * (0.47 - stageWeight / 2) +
      diff(n.shipped, f.shipped) * stageWeight +
      diff(n.cash, f.cash) * 0.23;
    if (j === f.constraint) score += 0.16;
    if (j === 5 && f.power < 0.94) score += 0.35;
    if (j === 3 && f.reliability < 0.65) score += 0.24;
    if (j === 4 && n.serveCap < 1.1 * n.b) score += 0.07;
    if (s.priority && j === s.priority - 1) score += 0.27;
    score -= tier(s, j) * 0.053;
    score += s.cash >= cost ? 0.045 : 0;
    if (score > high) {
      high = score;
      pick = j;
    }
  }
  return pick;
}

export function toggleModule(s, i) {
  if (!bounded(i, 0, MODULES.length - 1)) return false;
  const m = MODULES[i];
  if (!has(s.owned, i)) {
    if (s.chips < m.fee || s.era < m.era) return false;
    s.owned |= 1 << i;
    s.chips -= m.fee;
    addLog(s, '已安装 · ' + m.title, 'buy');
  }
  s.enabled ^= 1 << i;
  if (i === 0 && moduleOn(s, 0)) s.buyIn = Math.min(4, s.buyIn);
  badges(s);
  return true;
}

export function focus(s) {
  if (s.focusCd > 0 || s.paused) return false;
  s.focus = 15;
  s.focusCd = 65;
  return true;
}

export function chooseEvent(s, option) {
  if (s.event < 0 || !bounded(option, 0, 1)) return false;
  const item = EVENTS[s.event];
  s.buff = item[6 + option];
  s.buffLeft = 64;
  addLog(s, item[0] + ' · ' + item[option ? 4 : 2] + '，' + item[option ? 5 : 3], 'story');
  s.meta.stories |= 1 << s.event;
  s.event = -1;
  s.eventLeft = 0;
  s.eventIn = Math.floor(83 + 90 * rng(s));
  return true;
}

export function selectProfile(s, n) {
  if (s.era < 8 || !bounded(n, 0, 3)) return false;
  s.profile = n;
  s.profileMask |= 1 << n;
  badges(s);
  return true;
}

export function selectBranch(s, n) {
  if (s.era >= FUTURE || !bounded(n, 0, FUTURES.length - 1)) return false;
  s.branch = n;
  return true;
}
export function buyLegacy(s, n) {
  if (!bounded(n, 0, LEGACIES.length - 1) || s.meta.legacy[n] >= 5 || s.meta.echo < legacyCost(s, n)) return false;
  s.meta.echo -= legacyCost(s, n);
  s.meta.legacy[n]++;
  addLog(s, '已点亮 · ' + LEGACIES[n][0], 'badge');
  return true;
}
export function rewind(s) {
  if (!canLoop(s)) return false;
  const m = s.meta;
  m.runs = sat(m.runs + 1);
  m.echo = sat(m.echo + reward(s));
  const next = createGame(Math.floor(rng(s) * 4294967295), m);
  for (const k of ['sound', 'motion', 'stories', 'branch']) next[k] = s[k];
  Object.assign(s, next);
  addLog(s, '回到 1956 年。上一轮的星光仍在。', 'era');
  return true;
}

export function complete(s) {
  const t = targets(s);
  if (progress(s, t) < 1) return false;
  s.k = Math.max(0, s.k - t.k);
  s.checked = 0;
  s.shipped = 0;
  s.completed = sat(s.completed + 1);
  if (s.part !== 2) {
    addLog(s, '研究完成 · ' + stepName(s), 'study');
    s.part++;
    s.chips = sat(s.chips + 1);
    return true;
  }
  s.meta.jobs = sat(s.meta.jobs + 1);
  s.chips = sat(s.chips + 2);
  addLog(s, '已交付 · ' + stepName(s) + '，芯片 +2', 'study');
  if (s.won) {
    s.orbit = sat(s.orbit + 1);
    if (s.orbit % 5 === 0 && s.orbit <= 40) {
      s.meta.echo = sat(s.meta.echo + 1);
      addLog(s, '远航巡礼 · 回声 +1', 'badge');
    }
  } else if (s.era === LAST) {
    s.won = true;
    s.meta.endings |= 1 << s.branch;
    if (!s.meta.best || s.time < s.meta.best) s.meta.best = s.time;
    addLog(s, '收到文明回信 · ' + projected(s).end, 'era');
  } else {
    s.era++;
    s.part = 0;
    s.inEra = 0;
    s.meta.furthest = Math.max(s.meta.furthest, s.era);
    s.levels = s.levels.map(n => Math.max(floorLevel(s), n));
    if (s.era === 8) s.profileMask |= 1 << s.profile;
    if (s.era === FUTURE) addLog(s, '进入虚构未来 · ' + projected(s).name, 'story');
    addLog(s, ERAS[s.era].when + ' · ' + ERAS[s.era].title, 'era');
  }
  if (s.usedBoard || !s.turns.length) {
    s.usedBoard = false;
    s.turns = [];
    s.boardSeed = Math.floor(rng(s) * 1e9);
    s.boardSize = s.era < 4 ? 3 : s.era < 12 ? 4 : 5;
  }
  badges(s);
  return true;
}

export function advanceResearch(s, f) {
  if (!f.experimentShare) return;
  s.ideas = clamp(s.ideas + (f.proposals - f.experiments) * STEP, 0, f.queueCap);
  s.prototypes = clamp(s.prototypes + (f.experiments - f.verified) * STEP, 0, f.queueCap);
  if (s.ranks.every(n => n >= 40)) return;
  s.rd += f.improvement * STEP;
  if (s.rd >= f.rdTarget) {
    s.rd -= f.rdTarget;
    let direction = s.direction;
    if (moduleOn(s, 6)) direction = [2, 0, 1, 1, 2, 0][f.constraint];
    if (direction === 3 || s.ranks[direction] === 40) direction = s.ranks.indexOf(Math.min(...s.ranks));
    s.ranks[direction]++;
    addLog(s, '工艺改良 · ' + TRACKS[direction][0] + ' Lv.' + s.ranks[direction], 'study');
    badges(s);
  }
}

export function produce(s, f) {
  s.data = clamp(s.data + f.data * STEP, 0, f.dataCap);
  s.cpu = clamp(s.cpu + f.cpu * STEP, 0, f.cpuCap);
  s.cash = sat(s.cash + f.cash * STEP);
}

export function step(s) {
  if (s.paused) return;
  if (moduleOn(s, 4) && s.focusCd <= 0) focus(s);
  const f = flow(s);
  const t = targets(s);
  s.time = sat(s.time + STEP);
  s.inEra = sat(s.inEra + STEP);
  produce(s, f);
  // Limit hoarding. Waiting on a disabled research switch cannot skip many eras.
  s.k = clamp(s.k + f.k * STEP, 0, t.k * 1.8 + 1);
  s.checked = Math.min(t.checked, s.checked + f.checked * STEP);
  if (t.shipped) s.shipped = Math.min(t.shipped, s.shipped + f.shipped * STEP);
  advanceResearch(s, f);
  if (s.focusCd) s.focusCd = Math.max(0, s.focusCd - STEP);
  if (s.focus) s.focus = Math.max(0, s.focus - STEP);
  if (s.buffLeft > 0) {
    s.buffLeft = Math.max(0, s.buffLeft - STEP);
    if (s.buffLeft <= 0) s.buff = -1;
  }
  if (s.event >= 0) {
    s.eventLeft -= STEP;
    if (s.eventLeft <= 0 || !s.stories) {
      const m = EVENTS[s.event];
      chooseEvent(s, m[7] === f.constraint || (m[6] !== f.constraint && rng(s) > 0.5) ? 1 : 0);
    }
  } else {
    s.eventIn -= STEP;
    if (s.eventIn <= 0) {
      s.eventIn = 0;
      s.event = Math.floor(rng(s) * EVENTS.length);
      s.eventLeft = 38;
    }
  }
  if (s.autoBuild || s.autoInstall) {
    s.buyIn -= STEP;
    if (s.buyIn <= 0) {
      if (s.autoInstall) {
        const m = MODULES.findIndex((v, i) => v.era <= s.era && !has(s.owned, i) && s.chips >= v.fee);
        if (m !== -1) toggleModule(s, m);
      }
      if (s.autoBuild) {
        const u = suggest(s, flow(s));
        if (u !== -1) upgrade(s, u, true);
      }
      s.buyIn = moduleOn(s, 0) ? 4 : 12;
    }
  }
  if (progress(s, t) >= 1 && (s.part === 2 ? s.autoShift : s.autoStudy)) complete(s);
}

export function advance(s, seconds) {
  if (s.paused || !Number.isFinite(seconds) || seconds <= 0) return 0;
  const ticks = Math.floor(Math.min(seconds, OFFLINE_MAX) / STEP);
  for (let i = 0; i < ticks; i++) step(s);
  return ticks * STEP;
}
