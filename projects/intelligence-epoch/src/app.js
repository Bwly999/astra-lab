import { ERAS } from './eras.js';
import { MACHINES, MODULES, FUTURES } from './catalog.js';
import {
  createGame,
  step,
  flow,
  progress,
  has,
  moduleOn,
  STEP,
  clamp,
  complete,
  chooseEvent,
  badges,
  focus,
  upgrade,
  toggleModule,
  selectProfile,
  selectBranch,
  buyLegacy,
  rewind,
  orderEra,
  slotOpen,
  connectItem,
  setTrigger,
} from './engine.js';
import { turnTile } from './circuit.js';
import { compareTimelines, trialStart, trialAdjust, recordTrial } from './compare.js';
import { TRACE_FIELDS } from './traces.js';
import { claimStamp } from './questions.js';
import { Vault, SAVE_KEYS, SAVE_LIMIT, serialize, deserialize, offline } from './storage.js';
import { makeRoom } from './room.js';
import { icon, pix } from './icons.js';
import { demoState, newFlight, advanceFlight, paintDemo } from './demos.js';
import { byId, html, pad, spanTime } from './format.js';
import { paintHud, paintPanel, speedChoices } from './panels.js';
import { modalPage } from './dialogs.js';
import { souvenir } from './souvenirs.js';
import { printPostcard } from './postcard.js';

const uiDialog = byId('dialog');
const roomPaint = makeRoom(byId('room'));
const memory = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
const vault = new Vault(memory);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const handheld = window.matchMedia('(max-width:900px)');

function blankGame() {
  const s = createGame(Math.floor(Math.random() * 4294967295));
  s.motion = !reduced.matches;
  return s;
}
const saved = vault.load();
let game = saved?.game || blankGame();
let catchup = saved ? offline(game, saved.at, Date.now()) : null;
let tab = 0,
  zoom = false,
  boardFace = null,
  modalStack = [],
  sheet = null,
  artDirty = true,
  domDirty = true;
let lastTick = performance.now(),
  lastDraw = -1e6,
  lastHud = -1e6,
  lastSave = -1e6;
let animTime = 0,
  spare = 0,
  hiddenAt = null,
  rafId = 0,
  toastTimer = 0,
  heartUntil = 0,
  sceneTimer = 0,
  contextAudio = null;
let everInteracted = false;
let artStatus = {};
const HOT_PAGES = new Set([
  'study',
  'unit',
  'machine',
  'chain',
  'energy',
  'reliable',
  'event',
  'rd',
  'log',
  'circuit',
  'settings',
  'future',
  'links',
  'album',
]);
const profileTips = [
  '先看谁在等样本。',
  '你看，窗外又亮了一盏灯。',
  '我在，把今天的实验交给我吧。',
  '下一张纸带会写什么呢？',
  '这盏灯一直是给你留的。',
];

function beep(kind = 'click') {
  if (!game.sound || !everInteracted || document.hidden) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    contextAudio ||= new AC();
    if (contextAudio.state === 'suspended') void contextAudio.resume().catch(() => {});
    const osc = contextAudio.createOscillator(),
      gain = contextAudio.createGain(),
      at = contextAudio.currentTime;
    const [start, end, len] =
      kind === 'epoch'
        ? [285, 930, 0.25]
        : kind === 'buy'
          ? [460, 760, 0.09]
          : kind === 'no'
            ? [330, 180, 0.09]
            : [590, 460, 0.053];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(start, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + len);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.043, at + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(gain);
    gain.connect(contextAudio.destination);
    osc.start(at);
    osc.stop(at + len + 0.01);
  } catch {
    /* Audio is an optional, gesture-initiated enhancement. */
  }
}
function hideMessage() {
  clearTimeout(toastTimer);
  byId('toast').hidden = true;
  byId('sheet-msg').hidden = true;
}
function say(text, error = false) {
  hideMessage();
  const el = byId(uiDialog.open ? 'sheet-msg' : 'toast');
  el.textContent = text;
  el.className = error ? 'error' : '';
  el.hidden = false;
  toastTimer = setTimeout(hideMessage, error ? 4200 : 2350);
}
function showEvolution() {
  const cell = byId('evolve');
  cell.hidden = true;
  if (!game.motion) return;
  void cell.offsetWidth;
  html(cell, '<small>EPOCH ' + pad(game.era + 1) + '</small>' + ERAS[game.era].title);
  cell.hidden = false;
  clearTimeout(sceneTimer);
  sceneTimer = setTimeout(() => (cell.hidden = true), 2800);
}
function storageIssue() {
  if (vault.conflict) return '其他页面已更新进度，本页停止写入。点此选择存档。';
  if (vault.blocked) return '未发现有效存档，原始数据已保留。点此导入或接管。';
  if (!vault.available || vault.error) return (vault.error || '本机存储不可用') + '，请及时导出。';
  if (vault.through > Date.now() + 2000) return '系统时间早于存档，暂不补算离线收益。点此校准。';
  return '';
}
function readSlot(index) {
  try {
    return deserialize(vault.read(index));
  } catch {
    return null;
  }
}
function saveNow(force = false) {
  const ok = vault.write(game, Date.now(), force);
  lastSave = performance.now();
  domDirty = true;
  if (sheet?.page === 'settings') updateSettings(sheet);
  return ok;
}
function updateSettings(d) {
  d.snap = readSlot(2);
  d.backup = readSlot(1);
  d.status = storageIssue() || '进度保存在当前浏览器。移动文件或清理浏览器前请导出。';
  d.error = !!storageIssue();
  d.problem = vault.conflict || vault.blocked;
  d.skew = !d.problem && vault.available && !vault.error && vault.through > Date.now() + 2000;
}
function switchZoom() {
  zoom = !zoom;
  document.body.classList.toggle('zoom', zoom);
  byId('app')
    .querySelectorAll('.mast,.resources,.journal,.desk,footer')
    .forEach(e => (e.inert = zoom));
  artDirty = true;
  domDirty = true;
  if (zoom) byId('expand').focus({ preventScroll: true });
}
function openTab(n) {
  const repeated = tab === n;
  if (zoom) switchZoom();
  closePage();
  tab = n;
  render();
  if (handheld.matches) {
    const dest = byId('desk');
    if (repeated && dest.getBoundingClientRect().top < 70) window.scrollTo({ top: 0, behavior: 'instant' });
    else dest.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}
function pageData(page, i = 0, extra = {}) {
  const d = { page, i, ...extra };
  if (page === 'order' || page === 'era') d.demo = demoState(i, game.branch);
  if (page === 'settings') updateSettings(d);
  if (page === 'links')
    d.slot = Math.max(
      0,
      game.links.findIndex((n, j) => n < 0 && slotOpen(game, j))
    );
  if (page === 'trial') {
    d.levels = trialStart();
    d.trace = compareTimelines(d.levels);
    d.show = 3;
  }
  if (page === 'circuit' && !game.usedBoard && !game.turns.length) game.turns = Array(game.boardSize ** 2).fill(0);
  if (page === 'event') d.event = game.event;
  return d;
}
function paintPage(f = flow(game), replace = false) {
  if (!sheet) return;
  if (sheet.page === 'event') sheet.event = game.event;
  const [title, content] = modalPage(game, f, sheet);
  byId('dialogTitle').textContent = title;
  byId('back').hidden = !modalStack.length;
  html('modal', content, replace);
  if (replace) byId('modal').scrollTop = 0;
  if (sheet.page === 'ending' && replace) {
    boardFace = makeRoom(byId('end-art'));
    boardFace(21 + sheet.i, animTime, 2, 1, true);
  }
  if (sheet.page === 'album' && replace) {
    boardFace = makeRoom(byId('album-art'));
    boardFace(sheet.i, animTime, 2, 1, false, { branch: game.branch });
  }
}
function openPage(page, i = 0, extra = {}, replace = false) {
  hideMessage();
  if (sheet && !replace && modalStack.length < 12) {
    sheet.scroll = byId('modal').scrollTop;
    modalStack.push(sheet);
  }
  sheet = pageData(page, i, extra);
  paintPage(flow(game), true);
  if (!uiDialog.open) uiDialog.showModal();
  byId('modal').scrollTop = 0;
  byId('dialog').querySelector('[data-do="close"]').focus({ preventScroll: true });
  artDirty = true;
}
function closePage() {
  hideMessage();
  sheet = null;
  modalStack = [];
  boardFace = null;
  if (uiDialog.open) uiDialog.close();
  artDirty = true;
}
function backPage() {
  if (!modalStack.length) {
    closePage();
    return;
  }
  hideMessage();
  sheet = modalStack.pop();
  if (sheet.page === 'settings') updateSettings(sheet);
  paintPage(flow(game), true);
  byId('modal').scrollTop = sheet.scroll || 0;
  artDirty = true;
}
function render() {
  domDirty = false;
  const f = flow(game);
  if (artStatus.era === game.era && game.motion) {
    const last = game.levels.findIndex((n, i) => n > artStatus.levels[i]);
    if (last >= 0) {
      artStatus.burst = animTime;
      artStatus.last = last;
    }
  } else artStatus = {};
  Object.assign(artStatus, {
    era: game.era,
    levels: game.levels.slice(),
    power: f.power,
    focus: game.focus > 0,
    connected: f.connected,
    branch: game.branch,
  });
  document.body.classList.toggle('reduce', !game.motion);
  document.body.classList.toggle('still', game.paused);
  paintHud(game, f, tab, zoom);
  paintPanel(game, f, tab);
  const msg = storageIssue();
  byId('warning').hidden = !msg;
  if (msg) byId('warning').firstElementChild.textContent = msg;
  html('saveinfo', icon('save', 13) + (msg ? '查看存档提示' : '本机已保存') + ' · 离线最多 8 小时');
  if (sheet && HOT_PAGES.has(sheet.page)) paintPage(f);
  artDirty = true;
}
function restored(gameCopy, caption) {
  game = gameCopy;
  spare = 0;
  lastTick = performance.now();
  closePage();
  if (zoom) switchZoom();
  tab = 0;
  byId('evolve').hidden = true;
  byId('speech').hidden = true;
  heartUntil = 0;
  const ok = saveNow(true);
  render();
  window.scrollTo(0, 0);
  say(caption + (ok ? '' : '，本机写入失败，请导出'), !ok);
}
function welcome(report) {
  if (!report) return;
  if ((report.spent >= 30 || report.back) && !sheet && !game.paused) openPage('offline', 0, { report });
  else if (report.spent >= 30 && !game.paused) say('已按 1× 补算 ' + spanTime(report.spent) + '。');
}
function runClock(now) {
  if (hiddenAt !== null) return;
  const raw = (now - lastTick) / 1000;
  lastTick = now;
  if (!Number.isFinite(raw) || raw <= 0) return;
  const delta = Math.min(raw, 0.075);
  if (game.motion && !game.paused) animTime += delta;
  if (!game.paused) {
    if (raw > 5) {
      const report = offline(game, 0, raw * 1000);
      domDirty = true;
      spare = 0;
      saveNow();
      welcome(report);
    } else {
      spare += raw * game.speed;
      const era = game.era,
        won = game.won,
        part = game.part;
      while (spare >= STEP) {
        step(game);
        spare -= STEP;
        domDirty = true;
      }
      if (!won && game.won) {
        beep('epoch');
        saveNow();
        if (!sheet) openPage('ending', game.branch);
        else say('文明回信到了，在「回声」中查收。');
      } else if (game.era !== era) {
        beep('epoch');
        showEvolution();
        saveNow();
      } else if (game.part !== part) {
        if (!sheet && game.motion) say('项目完成 · 芯片 +1');
        saveNow();
      }
    }
  }
  if (now - lastSave > 10000 && !game.paused) saveNow();
  if (heartUntil && now > heartUntil) {
    heartUntil = 0;
    byId('speech').hidden = true;
    artDirty = true;
  }
  if (sheet?.demo?.flight && sheet.demo.choice === 2) {
    const g = sheet.demo.flight;
    if (!g.ended) {
      advanceFlight(g, delta);
      if (g.ended) {
        game.meta.stars = Math.max(game.meta.stars, g.score);
        badges(game);
        saveNow();
        paintPage();
      }
    }
  }
}
function frame(now) {
  if (hiddenAt !== null) return;
  runClock(now);
  if (domDirty && now - lastHud > 160) {
    render();
    lastHud = now;
  }
  const running = game.motion && !game.paused;
  const flight = sheet?.demo?.choice === 2 && sheet?.demo?.flight && !sheet.demo.flight.ended;
  const animate = running || flight;
  if (artDirty || (animate && now - lastDraw > (flight ? 16 : 39))) {
    if (!sheet || artDirty) roomPaint(game.era, animTime, game.part, progress(game), heartUntil > 0, artStatus);
    if (sheet?.demo) {
      const canvas = byId('demo');
      if (canvas) paintDemo(canvas, sheet.demo, running ? animTime : 2.7);
    }
    if (sheet?.page === 'ending' && boardFace) boardFace(21 + sheet.i, animTime, 2, 1, true);
    if (sheet?.page === 'album' && boardFace) boardFace(sheet.i, animTime, 2, 1, false, { branch: game.branch });
    artDirty = false;
    lastDraw = now;
  }
  rafId = requestAnimationFrame(frame);
}
function background() {
  if (hiddenAt !== null) return;
  runClock(performance.now());
  hiddenAt = Math.max(Date.now(), vault.through);
  cancelAnimationFrame(rafId);
  if (sheet?.demo?.flight) {
    sheet.demo.flight.down = false;
    sheet.demo.flight.up = false;
  }
  saveNow();
}
function foreground() {
  if (hiddenAt === null || document.hidden) return;
  const now = Date.now(),
    r = offline(game, hiddenAt, now);
  hiddenAt = null;
  lastTick = performance.now();
  spare = 0;
  saveNow();
  welcome(r);
  render();
  rafId = requestAnimationFrame(frame);
}

async function copyOut() {
  const raw = sheet.raw;
  try {
    await navigator.clipboard.writeText(raw);
    say('已复制完整存档。');
  } catch {
    const el = byId('outText');
    if (!el) return;
    el.focus();
    el.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    say(ok ? '已复制完整存档。' : '已全选，请使用系统复制。');
  }
}
function downloadLocal(filename, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function downloadOut() {
  downloadLocal(
    'intelligence-epoch-' + new Date().toISOString().slice(0, 10) + '.json',
    sheet.raw,
    'application/json'
  );
  say('已请求下载。若浏览器拦截，可改用复制文本。');
}
function savePostcard() {
  const source = byId('album-art');
  if (!source || !sheet || sheet.page !== 'album') return;
  try {
    const canvas = printPostcard(source, sheet.i);
    const content = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]), c => c.charCodeAt(0));
    downloadLocal('Intelligence-Epoch-' + pad(sheet.i + 1) + '.png', content, 'image/png');
    say('已请求下载这张明信片。');
  } catch {
    say('浏览器未能生成图片，请用完整浏览器重试。', true);
  }
}
function exportWork(id) {
  try {
    const cover =
      id === 14 ? Uint8Array.from(atob(byId('room').toDataURL().split(',')[1]), c => c.charCodeAt(0)) : null;
    const output = souvenir(id, cover);
    if (!output) return;
    downloadLocal(output.filename, output.content, output.type);
    say('已请求下载 ' + output.filename + '。');
  } catch {
    say('浏览器未能导出作品，请用完整浏览器重试。', true);
  }
}
function inspectImport(raw) {
  try {
    const pending = deserialize(raw.trim());
    openPage('pending', 0, { pending });
  } catch (error) {
    say(error.message + '，原进度未改动。', true);
  }
}
function greet() {
  byId('speech').textContent = profileTips[game.meta.hello % profileTips.length];
  byId('speech').hidden = false;
  game.meta.hello = Math.min(1e14, game.meta.hello + 1);
  heartUntil = performance.now() + 2450;
  badges(game);
  artDirty = true;
}
function snooze(event) {
  if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA' || event.target.tagName === 'SELECT')
    return true;
  return event.ctrlKey || event.altKey || event.metaKey;
}

function dispatch(id) {
  everInteracted = true;
  const [key, raw, opt] = id.split(':'),
    i = Number(raw),
    n = Number(opt);
  const s = game;
  let changed = false,
    fx = 'click';
  const open = (page, index = 0) => openPage(page, index);
  switch (key) {
    case 'pause':
      s.paused = !s.paused;
      spare = 0;
      lastTick = performance.now();
      changed = true;
      break;
    case 'speed':
      s.speed = speedChoices[(speedChoices.indexOf(s.speed) + 1) % speedChoices.length];
      say('前台 ' + s.speed + '×，离线按 1× 补算。');
      changed = true;
      break;
    case 'sound':
      s.sound = !s.sound;
      say(s.sound ? '音效已开启' : '音效已关闭');
      changed = true;
      break;
    case 'tab':
      openTab(i);
      break;
    case 'expand':
      switchZoom();
      break;
    case 'scout':
      greet();
      changed = true;
      break;
    case 'focus':
      if (focus(s)) {
        fx = 'buy';
        changed = true;
      }
      break;
    case 'chapter':
      open('era', s.era);
      break;
    case 'order':
      open('order', orderEra(s));
      break;
    case 'work':
      open('order', i);
      break;
    case 'souvenir':
      exportWork(i);
      break;
    case 'album':
      open('album', Number.isInteger(i) ? clamp(i, 0, s.meta.furthest) : s.meta.furthest);
      break;
    case 'photo':
      if (sheet?.page === 'album' && Number.isInteger(i) && i >= 0 && i <= s.meta.furthest)
        openPage('album', i, {}, true);
      break;
    case 'postcard':
      savePostcard();
      break;
    case 'era':
      open('era', i);
      break;
    case 'browse':
      openPage('era', i, {}, true);
      break;
    case 'ending':
      open('ending', s.branch);
      break;
    case 'end':
      open('ending', i);
      break;
    case 'unit':
    case 'machine':
      open(key, i);
      break;
    case 'log':
    case 'energy':
    case 'reliable':
    case 'chain':
    case 'study':
    case 'future':
    case 'links':
    case 'rd':
    case 'trial':
    case 'gallery':
    case 'credits':
    case 'settings':
    case 'help':
    case 'reset':
    case 'rewind':
    case 'takeover':
    case 'calibrate':
    case 'event':
    case 'import':
      open(key);
      break;
    case 'circuit':
      open('circuit');
      changed = true;
      break;
    case 'close':
      closePage();
      break;
    case 'back':
      backPage();
      break;
    case 'buy':
      if (upgrade(s, i)) {
        fx = 'buy';
        changed = true;
        say(MACHINES[i].label + ' 已升级至 Lv.' + s.levels[i]);
      } else say('经费不足或已达到本章上限。', true);
      break;
    case 'complete':
      if (complete(s)) {
        closePage();
        changed = true;
        fx = 'epoch';
        if (s.won && s.orbit === 0) open('ending', s.branch);
        else if (s.part === 0) showEvolution();
        else say('已完成。');
      }
      break;
    case 'eventPick':
      if (sheet?.event === s.event && chooseEvent(s, i)) {
        closePage();
        changed = true;
        say(s.log[0].text);
      }
      break;
    case 'module':
      if (toggleModule(s, i)) {
        fx = 'buy';
        changed = true;
        say(MODULES[i].title + (has(s.enabled, i) ? '已启用' : '已关闭'));
      }
      break;
    case 'switch':
      if (['autoStudy', 'autoBuild', 'autoShift', 'autoInstall', 'motion', 'stories'].includes(raw)) {
        s[raw] = !s[raw];
        changed = true;
        if (raw === 'motion' && !s.motion) byId('evolve').hidden = true;
      }
      break;
    case 'slot':
      if (sheet?.page === 'links' && slotOpen(s, i)) sheet.slot = i;
      break;
    case 'trigger':
      if (sheet?.page === 'links') changed = setTrigger(s, sheet.slot, i);
      break;
    case 'connect':
      if (sheet?.page === 'links' && connectItem(s, sheet.slot, i)) {
        changed = true;
        fx = 'buy';
        say(i < 0 ? '已断开，保留本轮图纸。' : '已接入通道 ' + (sheet.slot + 1) + '。');
      }
      break;
    case 'cfg':
      if (raw === 'profile') changed = selectProfile(s, n);
      else if (['voltage', 'policy', 'allocation', 'direction', 'context', 'depth'].includes(raw)) {
        s[raw] = n;
        changed = true;
      }
      break;
    case 'branch':
      if (selectBranch(s, i)) {
        changed = true;
        paintPage();
        say('未来分支已切换至' + FUTURES[i].name + '。');
      }
      break;
    case 'trace':
      sheet.show = i;
      paintPage();
      break;
    case 'traceChart':
      if (sheet?.page === 'trial') {
        openPage('traceChart', 0, { trace: sheet.trace, metric: 4, cursor: sheet.trace[0].samples.length - 1 });
      }
      break;
    case 'metric':
      if (sheet?.page === 'traceChart' && TRACE_FIELDS[i]) {
        sheet.metric = i;
        paintPage();
      }
      break;
    case 'recall':
      if (sheet?.page === 'trial' && s.meta.setups[i]?.length) {
        sheet.levels = s.meta.setups[i].slice();
        sheet.trace = compareTimelines(sheet.levels);
        sheet.show = 3;
        paintPage();
        byId('modal').scrollTop = 0;
      }
      break;
    case 'trialReset':
    case 'adjust':
      if (key === 'trialReset') sheet.levels = trialStart();
      else if (!trialAdjust(sheet.levels, i, n)) break;
      sheet.trace = compareTimelines(sheet.levels);
      paintPage();
      break;
    case 'recordTrial': {
      const before = s.meta.trial,
        highest = s.meta.peak;
      if (recordTrial(s.meta, sheet.levels, sheet.trace)) {
        badges(s);
        paintPage();
        changed = true;
        fx = 'buy';
        say(
          highest < 650 && s.meta.peak >= 650
            ? '达成挑战 · 最亮的那颗星'
            : before < 400 && s.meta.trial >= 400
              ? '达成挑战 · 十倍之后'
              : '实验记录已更新。'
        );
      }
      break;
    }
    case 'turn':
      if (turnTile(s, i)) {
        changed = true;
        fx = 'buy';
        if (s.usedBoard) {
          fx = 'epoch';
          say('全线接通！芯片 +2');
        }
      }
      break;
    case 'resetBoard':
      if (!s.usedBoard) {
        s.turns = Array(s.boardSize ** 2).fill(0);
        changed = true;
      }
      break;
    case 'quiz':
      if (sheet?.demo) {
        if (claimStamp(s, sheet.i, i)) {
          changed = true;
          fx = 'epoch';
          sheet.demo.wrong = false;
          say('新印章 · 芯片 +1');
        } else {
          fx = 'no';
          sheet.demo.wrong = true;
        }
        paintPage();
      }
      break;
    case 'demo':
      if (sheet?.demo) {
        const dm = sheet.demo;
        dm.choice = i;
        dm.flight = dm.id === 17 && i === 2 ? newFlight() : null;
        paintPage();
        artDirty = true;
      }
      break;
    case 'legacy':
      if (buyLegacy(s, i)) {
        changed = true;
        fx = 'buy';
        say('已点亮永久升级。');
      }
      break;
    case 'rewindNow':
      if (rewind(s)) {
        restored(s, '星光仍在，新一轮开始了。');
        fx = 'epoch';
      }
      break;
    case 'snapshot':
      if (vault.snapshot(s, Date.now())) {
        updateSettings(sheet);
        say('手动快照已保存。');
      } else say('快照写入失败，请导出。', true);
      break;
    case 'restore': {
      const pending = readSlot(i);
      if (!pending) say('这份存档不可用，原进度未改动。', true);
      else openPage('restore', i, { pending });
      break;
    }
    case 'export':
      try {
        openPage('export', 0, { raw: serialize(s) });
      } catch {
        say('导出失败，请检查本地存储。', true);
      }
      break;
    case 'copySave':
      void copyOut();
      break;
    case 'download':
      downloadOut();
      break;
    case 'pickFile':
      byId('file').click();
      break;
    case 'importText':
      inspectImport(byId('loadText').value);
      break;
    case 'apply':
      if (sheet.pending) restored(sheet.pending.game, '存档已恢复。');
      break;
    case 'saveNow':
      if (saveNow()) say('本机进度已保存。');
      else say(storageIssue(), true);
      break;
    case 'setTime':
      if (!vault.conflict && !vault.blocked && vault.read(0) === vault.current && saveNow(true)) {
        backPage();
        say('已按本机时间校准，未增加离线收益。');
      } else say('进度已变化，请检查本机存档。', true);
      break;
    case 'force':
      if (saveNow(true)) {
        closePage();
        say('本页已接管。');
      } else say(storageIssue(), true);
      break;
    case 'reload':
      window.location.reload();
      break;
    case 'erase':
      if (byId('resetWord').value.trim() !== '重置') say('请先输入“重置”。', true);
      else if (vault.clear() || !memory) restored(blankGame(), '进度已重置。');
      else say('本机存档未能清除，当前进度已保留。', true);
      break;
    default:
      return;
  }
  if (changed) saveNow();
  beep(fx);
  render();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-do]');
  if (!b || b.disabled) return;
  dispatch(b.dataset.do);
});
document.addEventListener('input', e => {
  if (e.target.id === 'trace-slider' && sheet?.page === 'traceChart') {
    sheet.cursor = clamp(+e.target.value, 0, sheet.trace[0].samples.length - 1);
    paintPage();
  }
  if (e.target.id === 'mix' && !moduleOn(game, 1)) {
    game.mix = clamp(+e.target.value, 15, 65);
    render();
  }
});
document.addEventListener('change', async e => {
  const input = e.target;
  if (input.id === 'mix') {
    saveNow();
    render();
  }
  if (input.id === 'priority') {
    game.priority = clamp(+input.value, 0, 6);
    saveNow();
    render();
  }
  if (input.id === 'file') {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > SAVE_LIMIT) {
      say('文件太大，请使用本游戏导出的 JSON。', true);
      return;
    }
    const d = sheet;
    try {
      const text = await file.text();
      if (sheet === d) inspectImport(text);
    } catch {
      say('读取文件失败，原进度未改动。', true);
    }
  }
});
function steering(e, hasInput) {
  const g = sheet?.demo?.flight;
  if (!g || g.ended) return;
  if (e.target.id === 'demo' && hasInput) {
    const r = e.target.getBoundingClientRect();
    g.goal = clamp(((e.clientY - r.top) * 182) / r.height, 39, 164);
  } else if (e.target.dataset?.flight) g[e.target.dataset.flight] = hasInput;
}
document.addEventListener('pointerdown', e => {
  if (!sheet?.demo?.flight) return;
  if (e.target.id === 'demo' || e.target.dataset?.flight) {
    e.target.setPointerCapture(e.pointerId);
    steering(e, true);
  }
});
document.addEventListener('pointermove', e => {
  if (e.target.id === 'demo' && e.buttons) steering(e, true);
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(ev, e => steering(e, false));
document.addEventListener('keydown', e => {
  if (snooze(e) || e.repeat) return;
  const g = sheet?.demo?.flight;
  if (g && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
    g[e.key === 'ArrowUp' ? 'up' : 'down'] = true;
    e.preventDefault();
    return;
  }
  if (uiDialog.open) return;
  if (e.key === 'Escape' && zoom) dispatch('expand');
  else if (e.key.toLowerCase() === 'p') dispatch('pause');
  else if (/^[1-5]$/.test(e.key)) dispatch('tab:' + (Number(e.key) - 1));
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    dispatch('focus');
  }
});
document.addEventListener('keyup', e => {
  const g = sheet?.demo?.flight;
  if (g && ['ArrowUp', 'ArrowDown'].includes(e.key)) g[e.key === 'ArrowUp' ? 'up' : 'down'] = false;
});
uiDialog.addEventListener('cancel', e => {
  e.preventDefault();
  backPage();
});
uiDialog.addEventListener('click', e => {
  if (e.target === uiDialog) {
    const r = uiDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePage();
  }
});
window.addEventListener('storage', e => {
  if ((e.key === SAVE_KEYS[0] || e.key === null) && vault.read(0) !== vault.current) {
    vault.conflict = true;
    if (sheet?.page === 'settings') updateSettings(sheet);
    render();
  }
});
document.addEventListener('visibilitychange', () => (document.hidden ? background() : foreground()));
window.addEventListener('pagehide', background);
window.addEventListener('pageshow', foreground);
document.querySelectorAll('[data-icon]').forEach(el => html(el, icon(el.dataset.icon, 19)));
html('warning', '<button data-do="settings"></button>');
html('wordmark', pix('brand', 42));
saveNow();
render();
roomPaint(game.era, 0, game.part, progress(game), false, artStatus);
welcome(catchup);
catchup = null;
if (vault.recovered) say('主存档异常，已使用有效备份恢复。');
if (document.hidden) background();
else rafId = requestAnimationFrame(frame);
