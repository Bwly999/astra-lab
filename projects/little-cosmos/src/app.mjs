import { Game, styleName, toolList } from './game.mjs';
import { levels } from './challenges.mjs';
import { Sky } from './sky.mjs';
import { Gestures } from './input.mjs';
import { Effects } from './sound.mjs';
import { colors, speed, orbitInfo, strongest, clamp, STEP } from './dynamics.mjs';
import { icon } from './icons.mjs';
import { el, loadWins, storeLocal, recall, picture, paintIcons, Panels } from './panels.mjs';
import { drawIcon } from './atlas.mjs';

const put = (id, value) => { const node = el(id); if (node.textContent !== value) node.textContent = value; };
const press = (item, active) => item.setAttribute('aria-pressed', String(active));
const display = (id, active) => { el(id).hidden = !active; };
const title = (node, value) => { node.title = value; node.setAttribute('aria-label', value); };
const number = (x) => String(x).padStart(2, '0');
const rateList = [.25, .5, 1, 2, 4, 8];
const labelByType = { hole: '虚构黑洞', planet: '行星', sun: '恒星', comet: '彗星' };
const setIcon = (canvas, key) => {
  if (canvas.dataset.current === key) return;
  canvas.dataset.current = key; drawIcon(canvas, key, el('nucleus'));
};

export class App {
  constructor() {
    this.game = new Game();
    this.sky = new Sky(el('space'), el('backdrop'), this.game.camera, el('nebula'), el('nucleus'));
    this.sheet = el('sheet');
    this.cancelStrip = el('cancelStrip');
    this.sound = new Effects();
    this.wins = loadWins();
    this.sky.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.readPreferences();
    this.clock = 0;
    this.time = 0;
    this.fxTime = 0;
    this.dirty = true;
    this.statsAt = 0;
    this.quality = 2;
    this.cadence = 1 / 60;
    this.slowFor = this.fastFor = 0;
    this.simplePanels = false;
    this.announced = null;
    this.hintOpen = true;
    this.firstPlacement = true;
    this.input = new Gestures(this, el('space'));
    this.panels = new Panels(this);
    this.controls();
    this.sync(); this.resize(); this.hint();
    this.sky.draw(this.game, this.time);
    display('loading', false);
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }
  readPreferences() {
    try {
      const saved = JSON.parse(recall('settings'));
      if (!saved) return;
      if (typeof saved.labels === 'boolean') this.game.labels = saved.labels;
      if (typeof saved.flat === 'boolean') this.game.camera.flat = saved.flat;
      if (typeof saved.trails === 'boolean') this.game.trails = saved.trails;
      if (typeof saved.reduced === 'boolean') this.sky.reduced = saved.reduced;
    } catch { /* Defaults also work in a private file viewer. */ }
  }
  savePreferences() {
    storeLocal('settings', JSON.stringify({ labels: this.game.labels, trails: this.game.trails,
      flat: this.game.camera.flat, reduced: this.sky.reduced }));
  }
  controls() {
    for (const item of document.querySelectorAll('[data-icon]')) item.innerHTML = icon(item.dataset.icon);
    const g = this.game;
    const buttons = toolList.map(t => {
      const img = t.id === 'view' ? '<span class="toolGraphic">' + icon('view') + '</span>' : picture(t.icon);
      return (t.id === 'view' ? '<i></i>' : '') + '<button id="tool-' + t.id + '" data-tool="' + t.id + '" title="' +
        t.name + (t.id === 'view' ? ' · 拖动平移，再点一次清屏观星' : ' · 再次点击可设置') + '">' + img + t.name +
        (t.id === 'view' ? '' : '<span class="adjust">' + icon('sliders') + '</span>') + '</button>';
    });
    el('tools').innerHTML = buttons.join('');
    paintIcons(el('tools'));
    for (const item of document.querySelectorAll('[data-tool]')) item.onclick = () => this.selectTool(item.dataset.tool);
    el('rates').innerHTML = rateList.map(n => '<button data-rate="' + n + '">' + n + '×</button>').join('');
    for (const b of el('rates').querySelectorAll('button')) b.onclick = () => {
      g.speed = Number(b.dataset.rate);
      this.dismissRate(); this.sync();
    };
    el('pause').onclick = () => {
      if (g.trial?.phase === 'setup') { this.say('完成布置后自动开始'); return; }
      if (g.trial?.finished) return;
      this.input.cancel(true);
      g.paused = !g.paused;
      this.sync(); this.clock = 0;
    };
    el('rate').onclick = () => {
      const wasHidden = el('rates').hidden;
      document.body.classList.toggle('ratesOpen', wasHidden);
      display('rates', wasHidden); el('rate').setAttribute('aria-expanded', String(wasHidden));
    };
    el('audio').onclick = async () => {
      el('audio').disabled = true;
      const enabled = await this.sound.toggle();
      el('audio').disabled = false;
      if (enabled === null) { this.say('暂时无法播放音效，可继续静音游戏'); return; }
      el('audio').innerHTML = icon(enabled ? 'sound' : 'silent');
      press(el('audio'), enabled); title(el('audio'), enabled ? '关闭音效' : '开启音效');
      this.say(enabled ? '音效已开启' : '音效已关闭');
    };
    el('undo').onclick = () => this.travel();
    el('reset').onclick = () => {
      g.restart(); this.changed();
      this.say(g.trial ? '已重新布置' : '已重置，可撤销');
    };
    el('trails').onclick = () => {
      g.trails = !g.trails; press(el('trails'), g.trails); this.dirty = true;
      this.savePreferences(); this.say(g.trails ? '轨迹已显示' : '轨迹已隐藏');
    };
    el('fit').onclick = () => {
      this.input.cancel(true);
      let view;
      if (g.trial) g.camera.reset(g.trial.spec.scale);
      else view = g.camera.fit(g.world.bodies);
      g.selected = 0; this.sync();
      this.say(view === 'wide' ? '已显示全景，再点取景框回到主天体'
        : view === 'primary' ? '已回到质量最大的天体' : '已回到全景');
    };
    el('out').onclick = () => this.zoom(.8);
    el('inside').onclick = () => this.zoom(1.25);
    el('help').onclick = () => this.panels.guide();
    el('scenesButton').onclick = () => g.trial ? this.leave() : this.panels.worlds();
    el('challengesButton').onclick = () => this.panels.map();
    el('closeInfo').onclick = () => { g.selected = 0; this.sync(); };
    el('follow').onclick = () => {
      const b = g.current();
      if (!b) return;
      if (g.camera.follow === b.id) g.camera.follow = 0;
      else g.camera.track(b);
      g.selected = 0; this.sync();
    };
    el('tracking').onclick = () => { g.camera.follow = 0; this.sync(); };
    el('remove').onclick = () => { g.remove(); this.sync(); this.say('已移除，可撤销'); };
    el('edit').onclick = () => {
      if (g.trial || !g.selected) return;
      this.input.editing = g.selected;
      this.hideToast(); this.sync(); this.hint('在空处拖出新速度，轻点让它停下');
    };
    el('cancelEdit').onclick = () => { this.input.cancel(true); this.hintOpen = false; this.sync(); };
    el('tip').onclick = () => {
      if (!g.trial || g.trial.finished) return;
      g.trial.hints = !g.trial.hints;
      this.sync();
    };
    el('tipClose').onclick = () => { if (g.trial) g.trial.hints = false; this.sync(); };
    el('again').onclick = () => { g.restart(); this.changed(); };
    el('endTrial').onclick = () => this.leave();
    el('next').onclick = () => {
      const t = g.trial;
      if (!t) return;
      if (t.phase === 'won') {
        const i = levels.indexOf(t.spec) + 1;
        if (i === levels.length) this.panels.map(); else this.level(levels[i].id);
      } else {
        g.restart(); g.trial.hints = true; this.changed();
      }
    };
    window.addEventListener('resize', () => { this.input.cancel(); this.resize(); });
    document.addEventListener('visibilitychange', () => {
      this.input.cancel(true);
      this.clock = 0; this.sync();
    });
    window.addEventListener('blur', () => { this.input.cancel(); this.clock = 0; });
    document.addEventListener('keydown', e => this.hotkey(e));
    document.addEventListener('pointerdown', e => {
      if (e.target !== el('space') && !el('rates').contains(e.target) && !el('rate').contains(e.target)) this.dismissRate();
    });
  }
  hotkey(e) {
    if (this.sheet.open || e.altKey || e.repeat) return;
    if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !this.game.trial) {
      this.theater(!this.game.theater); return;
    }
    if (this.game.theater && e.key === 'Escape') { this.theater(false); return; }
    if (this.game.theater && e.key !== ' ') return;
    if (e.key === 'Escape') {
      if (this.dismissRate()) return;
      this.input.cancel(true); this.game.selected = 0; this.hintOpen = false; this.sync(); return;
    }
    if (this.input.operation) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); this.travel(e.shiftKey); }
      return;
    }
    const keys = { ' ': 'pause', f: 'fit', r: 'reset', t: 'trails', '+': 'inside', '=': 'inside', '-': 'out', '?': 'help' };
    const target = keys[e.key.toLowerCase()];
    if (target) { e.preventDefault(); el(target).click(); return; }
    if (e.key >= '1' && e.key <= '6' && !this.game.trial) this.selectTool(toolList[Number(e.key) - 1].id);
  }
  dismissRate() {
    if (el('rates').hidden) return false;
    document.body.classList.remove('ratesOpen');
    display('rates', false); el('rate').setAttribute('aria-expanded', 'false'); return true;
  }
  updateTools() {
    for (const tool of toolList) {
      const button = el('tool-' + tool.id);
      press(button, this.game.tool === tool.id);
      if (tool.id === 'view' || tool.id === 'dust') continue;
      const art = button.querySelector('canvas'), style = this.game.config[tool.id].style;
      if (style !== art.dataset.art) { art.dataset.art = style; drawIcon(art, style, el('nucleus')); }
    }
    el('space').classList.toggle('view', this.game.tool === 'view' && !this.input.editing);
  }
  theater(enabled) {
    if (this.game.trial) return;
    this.input.cancel(true);
    this.game.selected = 0; this.game.theater = enabled;
    document.body.classList.toggle('theater', enabled);
    this.hideToast();
    clearTimeout(this.cleanTimer);
    display('cleanNote', enabled);
    if (enabled) this.cleanTimer = setTimeout(() => display('cleanNote', false), 2450);
    this.sync(); this.resize(false);
  }
  selectTool(id) {
    const g = this.game;
    if (g.trial) return;
    if (id === 'view' && g.tool === id && !this.input.editing && !g.selected) {
      this.theater(true); return;
    }
    if (id === g.tool && id !== 'view' && !this.input.editing && !g.selected) { this.panels.options(); return; }
    this.input.cancel(true);
    g.selected = 0; g.tool = id;
    this.sound.emit('tap');
    this.hideToast(); this.hint(); this.sync();
  }
  level(id) { this.game.enterTrial(id); this.changed(); }
  leave() { this.game.leaveTrial(); this.changed(); }
  zoom(factor) {
    const cam = this.game.camera;
    cam.zoomAt(cam.zoom * factor); this.dirty = true;
    this.updateView();
    const label = cam.zoom < .01 ? '1/' + Math.round(1 / cam.zoom) : cam.zoom.toFixed(2);
    this.say('视野倍率 ' + label + '×', 950);
  }
  changed() {
    this.input.cancel(true); this.announced = null;
    this.hideToast(); this.sky.marks.length = 0;
    this.clock = 0; this.hintOpen = false;
    this.sync(); this.resize(false);
    if (!this.game.trial) this.hint();
  }
  travel(redo = false) {
    if (this.game.travel(redo)) {
      this.changed();
      this.say(redo ? '已重做' : '已撤销');
    }
  }
  dragUI(active) {
    document.body.classList.toggle('dragging', active);
    this.dirty = true;
    this.cancelStrip.hidden = !active;
    this.cancelStrip.classList.remove('hot');
    if (!active) display('measurement', false);
    this.clock = 0;
  }
  measure(message, op, mood) {
    const bubble = el('measurement');
    put('measurement', message);
    bubble.hidden = false; bubble.className = 'tinyBubble' + (mood ? ' ' + mood : '');
    // Reserve the header while aiming. Keep the measurement out of the
    // launch arc even when a short phone viewport puts it above the pad.
    const { w, h } = this.game.camera;
    const overHeader = op.point.y < 92 && Math.abs(op.point.x - w / 2) < 154;
    bubble.style.top = overHeader && h > 335 ? this.input.cancelY - 58 + 'px' : 'var(--t)';
  }
  afterPlace(b) {
    const g = this.game;
    this.hideToast(); this.hintOpen = false;
    if (b) {
      this.sky.mark(b, colors[b.style], 'place', b.r);
      this.sound.emit('place');
    } else this.sound.emit('dust');
    if (this.firstPlacement && !g.trial && !g.selected && g.tool !== 'view') {
      this.firstPlacement = false;
      this.say('再点已选工具，可调整创作设置', 3050);
    }
    if (g.paused && !g.trial) this.say((g.selected ? '已改速' : '已放置') + '，点击播放观察运动');
    this.sync();
    if (g.trial?.finished) this.showOutcome();
  }
  say(message, ms = 1950) {
    if (this.game.trial?.finished) return;
    clearTimeout(this.toastTimer);
    document.body.classList.add('announcing');
    put('toast', message); display('toast', true); display('hint', false);
    this.toastTimer = setTimeout(() => { this.hideToast(); this.syncHint(); }, ms);
  }
  hideToast() {
    clearTimeout(this.toastTimer);
    document.body.classList.remove('announcing');
    display('toast', false);
  }
  hint(message = null) {
    const g = this.game;
    if (g.trial) return;
    let desc = toolList.find(item => item.id === g.tool).desc;
    if (!g.world.bodies.length && g.tool === 'sun') desc = '轻点空处，点亮第一颗太阳';
    if (g.tool !== 'view' && g.tool !== 'dust' && g.config[g.tool].auto === 0) desc = '轻点静止放置，拖动设置速度';
    if (g.tool === 'hole' && g.config.hole.auto) desc = '轻点自动入轨，拖动设置速度';
    put('hintText', message || desc);
    this.hintOpen = true; this.syncHint();
  }
  syncHint() {
    display('hint', this.hintOpen && !this.game.trial && (!this.game.selected || this.input.editing) && el('toast').hidden);
  }
  updateView() {
    const b = this.game.world.get(this.game.camera.follow);
    document.body.classList.toggle('tracking', !!b);
    display('tracking', !!b && !this.input.editing);
    if (b) put('trackingName', '追踪 ' + b.name);
  }
  updateStats() {
    const g = this.game, t = g.trial, w = g.world;
    document.body.classList.toggle('crowded', this.simplePanels || w.bodies.length >= 22 || w.dust.length > 490);
    put('objectCount', w.bodies.length + ' 个天体');
    put('elapsed', 'T + ' + number(Math.floor(w.time / 60)) + ':' + number(Math.floor(w.time % 60)));
    if (t) {
      put('missionState', t.status);
      el('progress').firstElementChild.style.transform = 'scaleX(' + clamp(t.progress, 0, 1) + ')';
    }
    const b = g.current();
    if (b && !this.input.editing) {
      setIcon(el('infoIcon'), b.style);
      put('infoName', b.name);
      put('infoType', (b.type === 'planet' || b.type === 'sun' ? styleName[b.style] : '') + labelByType[b.type] +
        (b.captured ? ' · 暂时俘获 ' + ((w.tick - b.boundSince) * STEP).toFixed(1) + ' s'
          : b.merges ? ' · 合并 ' + b.merges + ' 次' : ''));
      put('infoMass', String(Number(b.m.toPrecision(4))));
      put('infoSpeed', speed(b).toFixed(1));
      const host = strongest(w.bodies, b);
      const info = orbitInfo(b, host);
      const valid = info && host.m > b.m * .1 && info.period < 10000;
      put('infoThird', valid ? '估计周期' : '半径');
      put('infoPeriod', valid ? info.period.toFixed(1) + ' s' : b.r.toFixed(1));
      put('followText', g.camera.follow === b.id ? '取消追踪' : '追踪');
    }
    this.updateView();
  }
  sync() {
    this.dirty = true;
    const g = this.game, t = g.trial;
    document.body.classList.toggle('paused', g.held);
    document.body.classList.toggle('trial', !!t);
    document.body.classList.toggle('launcher', !!t?.spec.pad);
    put('sceneName', t ? '退出挑战' : g.scene.name);
    title(el('scenesButton'), t ? '退出挑战，回到自由沙盒' : '切换星系和管理存档');
    put('challengeText', this.compact ? '挑战' : '星图挑战');
    put('completed', this.wins.size + '/' + levels.length);
    const iconName = t?.phase === 'setup' ? 'clock' : g.held ? 'play' : 'pause';
    el('pause').innerHTML = icon(iconName);
    title(el('pause'), t?.phase === 'setup' ? '等待布置' : g.held ? '继续播放' : '暂停');
    el('pause').disabled = !!t?.finished;
    el('undo').disabled = !g.history.length;
    el('rate').firstElementChild.textContent = g.speed + '×';
    el('rate').classList.toggle('fraction', g.speed < 1);
    for (const b of el('rates').querySelectorAll('button')) press(b, Number(b.dataset.rate) === g.speed);
    press(el('trails'), g.trails);
    display('tools', !t); display('mission', !!t && !t.finished);
    document.body.classList.toggle('finished', !!t?.finished);
    const inspecting = !!g.current() && !this.input.editing && !t?.finished;
    document.body.classList.toggle('inspecting', inspecting);
    display('info', inspecting);
    display('cancelEdit', !!this.input.editing);
    display('remove', !t); display('edit', !t);
    display('outcome', !!t?.finished);
    display('tipCard', !!t?.hints && !t.finished && !g.selected && t.phase === 'setup');
    if (t) {
      const spec = t.spec;
      setIcon(el('missionArt'), spec.id === 'dust' ? 'dust' : spec.style);
      put('missionName', number(levels.indexOf(spec) + 1) + '  ' + spec.title);
      put('missionGoal', spec.goal);
      put('tipText', spec.hint);
      press(el('tip'), t.hints);
      el('tip').disabled = t.finished || t.phase === 'active';
    }
    this.updateTools(); this.syncHint(); this.updateStats();
  }
  showOutcome() {
    const t = this.game.trial;
    if (!t?.finished || this.announced === t) return;
    this.announced = t;
    this.input.cancel(true); this.dismissRate(); this.hideToast();
    const won = t.phase === 'won';
    if (won) {
      this.wins.add(t.spec.id);
      storeLocal('wins', JSON.stringify([...this.wins]));
      this.sound.emit('victory');
    }
    el('medal').innerHTML = icon(won ? 'trophy' : 'refresh');
    put('outcomeKind', won ? '挑战完成  ·  ' + this.wins.size + ' / ' + levels.length : '未达成目标');
    put('outcomeTitle', won ? t.spec.title : '换条轨道试试');
    put('outcomeText', t.reason);
    put('again', '再试一次');
    put('next', won ? (levels.indexOf(t.spec) === levels.length - 1 ? '返回星图' : '下一关') : '带提示重试');
    this.sync();
  }
  resize(assets = true) {
    this.dirty = true;
    const w = el('app').clientWidth, h = el('app').clientHeight;
    if (!w || !h) return;
    this.compact = w <= 670 || h <= 540;
    put('challengeText', this.compact ? '挑战' : '星图挑战');
    const bar = el('bar').getBoundingClientRect(), dock = el('dockArea').getBoundingClientRect();
    const low = h <= 540 && w > h;
    el('app').style.setProperty('--above', Math.ceil(h - dock.top) + (low ? 10 : 14) + 'px');
    const top = Math.ceil(bar.bottom + (low ? 5 : 21));
    const bottom = Math.ceil(h - dock.top + (low ? 5 : this.game.trial ? 19 : 42));
    this.game.camera.resize(w, h, this.game.theater ? 8 : top, this.game.theater ? 8 : bottom);
    if (assets) this.sky.resize(this.quality);
  }
  frame(now) {
    const g = this.game;
    const dt = this.clock ? Math.min(.18, (now - this.clock) / 1000) : 0;
    this.clock = now;
    if (!document.hidden && !this.sheet.open) {
      this.input.preview(now);
      if (!this.input.frozen) {
        g.advance(dt, e => {
          if (e.capture) {
            this.sky.mark(e, '#91ffd2', 'place', e.r);
            this.say(e.name + ' 被双星暂时俘获', 2600);
            return;
          }
          const kind = e.type === 'hole' ? 'sink' : 'merge';
          this.sky.mark(e, colors[e.style], kind, e.r);
          this.sound.emit(kind);
          if (!g.trial) this.say(e.name + (kind === 'sink' ? ' 吞下了 ' : ' 合并了 ') + e.other);
        });
        if (g.trial?.finished) this.showOutcome();
      }
      if (!g.held && !this.input.frozen) this.time += dt;
      if (now - this.statsAt > 94) { this.updateStats(); this.statsAt = now; }
      if (dt && !g.held && !this.input.frozen) this.tuneResolution(dt);
      this.fxTime += dt;
      if (!g.held || this.dirty || this.input.operation || this.sky.marks.length) {
        this.sky.draw(g, this.time, this.input.draft, this.fxTime);
        this.dirty = false;
      }
    }
    requestAnimationFrame(this.frame);
  }
  // Drop costly background blur first, then adjust the foreground raster
  // under sustained load. Physics and collision checks remain unchanged.
  tuneResolution(dt) {
    this.cadence += .085 * (dt - this.cadence);
    this.slowFor = this.cadence > .035 ? this.slowFor + dt : 0;
    this.fastFor = this.cadence < .022 ? this.fastFor + dt : 0;
    if (this.slowFor > .8 && !document.body.classList.contains('crowded')) {
      this.simplePanels = true;
      this.slowFor = 0;
      document.body.classList.add('crowded');
    }
    if (devicePixelRatio <= 1) return;
    const top = Math.min(2, devicePixelRatio);
    const next = this.slowFor > 1.3 ? Math.max(1, Math.min(this.quality, top) - .5)
      : this.fastFor > 7 ? Math.min(top, this.quality + .5) : this.quality;
    if (next === this.quality) return;
    this.quality = next; this.slowFor = this.fastFor = 0;
    this.sky.resize(next, true);
  }
}

function startGame() {
  try { new App(); }
  catch (err) { el('loading').textContent = '星空未能启动，请使用支持 Canvas 的现代浏览器打开。'; throw err; }
}
if (document.readyState === 'complete') startGame();
else window.addEventListener('load', startGame, { once: true });
