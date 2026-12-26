import { clamp } from './math.mjs';
import { DT, LIMIT, ToyWorld } from './physics.mjs';
import { Session } from './game.mjs';
import { LEVELS, PALETTE } from './levels.mjs';
import { BRUSHES, SWATCHES, Workshop, drawingCode, readDrawing, sampleDrawing } from './workshop.mjs';
import { Camera } from './camera.mjs';
import { Studio } from './gl.mjs';
import { CachedStudio, swatchModel } from './cached.mjs';
import { icon, stars } from './icons.mjs';
import { ToySound } from './sound.mjs';
import { Gestures } from './input.mjs';
import { drawOverlay } from './effects.mjs';

const el = id => document.getElementById(id);
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const label = (id, text) => {
  const item = el(id);
  if (item.textContent !== text) item.textContent = text;
};
const numberTag = n => String(n + 1).padStart(2, '0');
const actionButton = (action, title, svg = '', extra = '') =>
  '<button class="pill ' +
  extra +
  '" data-action="' +
  action +
  '">' +
  (svg ? icon(svg) : '') +
  title +
  '</button>';
const duck = '<i class="hat duck" role="img" aria-label="小咔鸭"></i>';
const STORAGE = 'toy-bay-v1';
const FREE = { id: -1, target: 0, gold: 0, silver: 0, name: '自由试玩' };
const CAPTIONS = [
  '全城准点下班！',
  '汽水放完气啦！',
  '快车散步去了！',
  '苹果滚进篮子！',
  '海风吹散了布丁！',
  '包裹飞向月球！',
  '今天甜度超标！',
];

function preferences() {
  const d = {
    stars: LEVELS.map(() => 0),
    seals: LEVELS.map(() => false),
    best: LEVELS.map(() => 0),
    blocks: [],
    sound: true,
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    quality: 'auto',
  };
  try {
    const x = JSON.parse(localStorage.getItem(STORAGE));
    if (!x) return d;
    for (const k of ['sound', 'still']) if (typeof x[k] === 'boolean') d[k] = x[k];
    if (['auto', 'cache', 'gl'].includes(x.quality)) d.quality = x.quality;
    if (Array.isArray(x.blocks)) d.blocks = x.blocks;
    LEVELS.forEach((l, i) => {
      d.seals[i] = x.seals?.[i] === true;
      if (Number.isInteger(x.stars?.[i])) d.stars[i] = clamp(x.stars[i], 0, 3);
      if (Number.isInteger(x.best?.[i])) d.best[i] = clamp(x.best[i], 0, l.pieces.length * 100);
    });
  } catch {
    /* Storage is optional in a local HTML viewer. */
  }
  return d;
}

class ToyApp {
  constructor() {
    this.input = el('input');
    this.pen = this.input.getContext('2d');
    this.cam = new Camera();
    this.prefs = preferences();
    this.still = this.prefs.still;
    this.sound = new ToySound(this.prefs.sound);
    this.work = new Workshop(this.prefs.blocks);
    this.canStore = true;
    this.panel = '';
    this.returnTo = '';
    this.quality = '';
    this.replay = null;
    this.physTime = 0;
    this.acc = 0;
    this.last = 0;
    this.lastDraw = -1;
    this.dirty = true;
    this.clockNumber = -1;
    this.wonShown = false;
    this.countdown = 0;
    this.liveNotice = 0;
    this.tipIndex = -1;
    this.selectRenderer();
    this.gesture = new Gestures(this);
    document.querySelectorAll('[data-icon]').forEach(node => (node.innerHTML = icon(node.dataset.icon)));
    document.body.classList.toggle('still', this.still);
    this.soundButton();
    this.bindUI();
    this.save();
    this.start(0);
    requestAnimationFrame(t => this.frame(t));
  }
  save() {
    this.prefs.blocks = this.work.serialize();
    try {
      localStorage.setItem(STORAGE, JSON.stringify(this.prefs));
      this.canStore = true;
    } catch {
      this.canStore = false;
    }
  }
  selectRenderer(forceCache = false) {
    const old = el('scene');
    const previous = this.renderer?.gl;
    const surface = document.createElement('canvas');
    surface.id = 'scene';
    let useCache = this.prefs.quality === 'cache' || forceCache;
    let gl;
    if (!useCache) {
      try {
        gl = surface.getContext('webgl2', {
          alpha: true,
          antialias: true,
          depth: true,
          powerPreference: 'low-power',
        });
        if (!gl) throw Error('No GPU context');
        // Software WebGL often costs hundreds of ms per frame. This check
        // is local only. Renderer names are never stored or transmitted.
        const caps = gl.getExtension('WEBGL_debug_renderer_info');
        const soft =
          caps &&
          /SwiftShader|llvmpipe|softpipe|Software Rasterizer/i.test(
            gl.getParameter(caps.UNMASKED_RENDERER_WEBGL)
          );
        if (soft && this.prefs.quality === 'auto') useCache = true;
        else this.renderer = new Studio(surface);
      } catch {
        useCache = true;
      }
    }
    let next = surface;
    if (useCache) {
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        next = document.createElement('canvas');
        next.id = 'scene';
      }
      this.renderer = new CachedStudio(next);
    } else {
      surface.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        if (this.surface !== surface) return;
        this.selectRenderer(true);
        this.reload();
        this.layout();
        if (this.panel === 'pause') this.open('pause');
        this.toast('已切换到轻量画面');
      });
    }
    this.quality = useCache ? 'cache' : 'gl';
    this.surface = next;
    old.replaceWith(next);
    if (previous && !previous.isContextLost()) {
      previous.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }
  bindUI() {
    document.addEventListener('click', e => {
      const b = e.target.closest('button[data-action]');
      if (!b || b.disabled) return;
      this.sound.unlock();
      const a = b.dataset.action;
      if (a !== 'sound') this.sound.play('ui');
      this.action(a, b.dataset.value);
    });
    el('shade').addEventListener('click', e => {
      if (e.target === el('shade')) this.action('close');
    });
    el('scrub').addEventListener('input', () => {
      if (!this.replay) return;
      this.replay.playing = false;
      this.replay.time = (Number(el('scrub').value) / 1000) * this.session.length;
      this.viewerState();
      this.dirty = true;
    });
    window.addEventListener('resize', () => this.layout());
    window.visualViewport?.addEventListener('resize', () => this.layout());
    document.addEventListener('visibilitychange', () => {
      this.last = 0;
      if (document.hidden && !this.panel) {
        if (this.mode === 'replay') {
          this.replay.playing = false;
          this.viewerState();
        } else this.open('pause');
      }
    });
    window.addEventListener('blur', () => this.gesture.cancel());
    window.addEventListener('pagehide', () => this.finishRecord());
  }
  soundButton() {
    el('sound').innerHTML = icon(this.sound.enabled ? 'sound' : 'mute');
    el('sound').setAttribute('aria-label', this.sound.enabled ? '关闭音效' : '开启音效');
    el('sound').setAttribute('aria-pressed', String(this.sound.enabled));
  }
  layout() {
    if (!this.mode) return;
    const box = el('game').getBoundingClientRect();
    const w = Math.max(1, box.width),
      h = Math.max(1, box.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2.4, Math.sqrt(2450000 / (w * h)));
    for (const canvas of [this.surface, this.input]) {
      const width = Math.max(1, Math.round(w * ratio)),
        height = Math.max(1, Math.round(h * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    }
    const compact = h <= 480 || (w > h && (h <= 600 || w <= 825));
    const edit = this.mode === 'edit';
    const replay = this.mode === 'replay';
    const tools = el(edit ? 'studio' : replay ? 'viewer' : 'dock').getBoundingClientRect();
    const top = el('budget').getBoundingClientRect().bottom;
    const topRow = compact && w <= 550;
    const left = compact && !topRow ? el('mission').getBoundingClientRect().right + 5 : 0;
    const right = compact ? w - (replay ? el('sound').getBoundingClientRect().left : tools.left) + 5 : 0;
    this.cam.size(
      w,
      h,
      compact && !topRow ? 9 : top + 6,
      compact && !replay ? 11 : h - tools.top + (edit ? 12 : replay ? 10 : 44),
      left,
      right
    );
    this.dirty = true;
  }
  chrome() {
    clearTimeout(this.liveNotice);
    el('note').hidden = true;
    document.body.dataset.mode = this.mode;
    document.body.dataset.sky = String(this.stage);
    const edit = this.mode === 'edit',
      replay = this.mode === 'replay',
      free = this.stage < 0;
    el('plans').hidden = !edit;
    el('dock').hidden = edit || replay;
    el('studio').hidden = !edit;
    el('viewer').hidden = !replay;
    el('edit').lastElementChild.textContent = free ? '再搭' : '搭建';
    label('num', edit ? '搭' : free ? '玩' : numberTag(this.stage));
    label('stage', edit ? '自由搭建' : free ? '自由试玩' : LEVELS[this.stage].name);
    el('choose').setAttribute('aria-label', '选择关卡，当前' + el('stage').textContent);
    el('tip').hidden = edit || replay || this.session.steps > 0;
    if (!edit && !replay) {
      label('suggest', free ? '轻点取走 · 拖着甩开 · 再搭可返回' : '轻点拆掉 · 拖着甩开 · 双指缩放');
    }
    el('chain').hidden = true;
    el('advance').hidden = true;
    el('pause').innerHTML = icon('pause');
    el('pause').setAttribute('aria-label', '暂停');
    this.clockNumber = -1;
    this.hudSignature = '';
    this.tipIndex = -1;
    if (replay) this.viewerState();
    this.refresh(this.session.view());
    this.layout();
  }
  reload() {
    if (this.mode === 'edit') {
      this.board = new ToyWorld(this.work.blocks);
      this.renderer.load(this.work.blocks);
    } else this.renderer.load(this.session.level.pieces);
    this.dirty = true;
  }
  start(stage) {
    if (stage < 0 && !this.work.blocks.length) return this.toast('先放一块玩具吧');
    this.close();
    this.closeZoom();
    this.gesture.cancel();
    this.stage = stage;
    this.mode = stage < 0 ? 'free' : 'play';
    const level = stage < 0 ? { ...FREE, pieces: this.work.blocks } : LEVELS[stage];
    this.session = new Session(level, (type, value) => this.event(type, value));
    this.replay = null;
    this.wonShown = false;
    this.countdown = 0;
    this.acc = 0;
    this.physTime = 0;
    this.cam.level(level.pieces, false);
    this.reload();
    this.chrome();
    if (stage < 0) this.session.world.wake();
    this.render(this.session.view());
  }
  event(type, value) {
    if (type === 'point' && !this.still && this.session.chain % 4 === 1) {
      document
        .querySelector('#brand .duck')
        .animate?.(
          [
            { transform: 'rotate(-9deg)' },
            { transform: 'translateY(-5px) rotate(5deg)' },
            { transform: 'rotate(-9deg)' },
          ],
          { duration: 320, easing: 'ease-out' }
        );
    }
    if (type === 'win') {
      this.countdown = 1.7;
      this.prefs.stars[this.stage] = Math.max(value, this.prefs.stars[this.stage]);
      this.prefs.best[this.stage] = Math.max(this.session.score, this.prefs.best[this.stage]);
      this.save();
    }
    if (type === 'cleared') {
      if (this.stage >= 0) {
        this.prefs.seals[this.stage] = true;
        this.finishRecord();
        this.save();
        this.toast('一块不剩，小咔盖上了收纳章！', 2600);
      } else this.toast('清空啦！点「再搭」就能回到图纸。');
      this.hudSignature = '';
    }
    this.sound.play(type, value?.value);
  }
  acted() {
    el('tip').hidden = true;
    if (this.session.won && !this.wonShown) this.countdown = Math.max(this.countdown, 0.73);
    this.dirty = true;
  }
  toast(text, time = 2000) {
    clearTimeout(this.liveNotice);
    label('note', text);
    el('note').hidden = false;
    this.liveNotice = setTimeout(() => (el('note').hidden = true), time);
  }
  closeZoom() {
    el('zoom').hidden = true;
    clearTimeout(this.zoomTimer);
  }
  refresh(view) {
    const g = this.session,
      edit = this.mode === 'edit',
      replay = this.mode === 'replay';
    const active = !replay && !edit;
    const challenge = g.level.target > 0;
    const reach = challenge ? g.level.target * 100 : g.level.pieces.length * 100;
    const done = challenge && view.score >= reach;
    const count = done ? g.winStep : view.steps;
    const { gold, silver } = g.level;
    const rating = done ? g.won : count <= gold ? 3 : count <= silver ? 2 : 1;
    const signature = [
      this.mode,
      view.score,
      view.steps,
      this.work.blocks.length,
      g.canWatch,
      this.work.erasing,
      this.work.turns,
    ].join('/');
    if (signature !== this.hudSignature) {
      this.hudSignature = signature;
      const score = edit ? this.work.blocks.length : view.score;
      const goal = edit ? LIMIT : reach;
      label('score', fmt(score));
      label('goal', '/ ' + fmt(goal));
      label('turns', edit ? '块' : view.steps + ' 手');
      const width = score / Math.max(1, goal);
      el('fill').style.transform = 'scaleX(' + Math.min(1, width) + ')';
      el('track').setAttribute('aria-valuenow', Math.min(score, goal));
      el('track').setAttribute('aria-valuemax', goal);
      const badge = challenge && !edit ? stars(rating) : icon(edit ? 'build' : 'star');
      el('goalStars').innerHTML = badge;
      let text = edit
        ? this.work.erasing
          ? '擦除模式'
          : this.work.turns * 90 + '° · 轻点放置'
        : !challenge
          ? '自由计分'
          : done
            ? '已达标'
            : rating === 3
              ? gold + ' 手内'
              : rating === 2
                ? silver + ' 手内'
                : '达标即得';
      if (active && g.steps && g.world.toys.every(p => !p.alive)) text = '已清盘';
      label('limit', text);
      el('advance').hidden = !active || !done;
      el('advance').firstElementChild.textContent = this.stage === LEVELS.length - 1 ? '选关' : '下一关';
      el('undo').setAttribute('aria-disabled', String(!g.history.length));
      el('replay').setAttribute('aria-disabled', String(!g.canWatch));
      if (edit) {
        el('tools').querySelector('[data-action=undo]').disabled = !this.work.undoList.length;
        el('tools').querySelector('[data-action=redo]').disabled = !this.work.redoList.length;
        el('tools').querySelector('[data-action=clear]').disabled = !this.work.blocks.length;
        el('tools')
          .querySelector('[data-action=erase]')
          .setAttribute('aria-pressed', String(this.work.erasing));
        el('test').disabled = !this.work.blocks.length;
      }
    }
    const chain = view.chain >= 3 && view.time - view.lastPoint * DT < 1.07 && !edit ? view.chain : 0;
    if (this.clockNumber !== chain) {
      this.clockNumber = chain;
      el('chain').hidden = !chain;
      if (chain) {
        label('combo', '×' + chain);
        el('chain').classList.remove('pop');
        void el('chain').offsetWidth;
        el('chain').classList.add('pop');
      }
    }
    if (replay) {
      const r = this.replay,
        t = g.length;
      el('scrub').value = String(Math.round((1000 * r.time) / t));
      label('seconds', r.time.toFixed(1) + ' / ' + t.toFixed(1) + 's');
    }
  }
  render(view) {
    const cam = this.cam;
    const edit = this.mode === 'edit';
    const toys = edit ? this.board.toys : view.toys;
    const selected = edit
      ? (this.work.ghost?.index ?? -1)
      : this.gesture.picked >= 0
        ? this.gesture.picked
        : this.gesture.hover;
    const clock = this.mode === 'replay' ? view.time : this.physTime;
    this.renderer.draw(toys, cam, this.still ? 0 : clock, selected);
    drawOverlay(this, view);
    const wake = el('wake');
    wake.style.left = cam.cx + 'px';
    wake.style.top = cam.cy0 + cam.unit * 2.02 + 'px';
    wake.style.width = cam.unit * 19 + 'px';
    wake.style.height = cam.unit * 2.4 + 'px';
    this.refresh(view);
    this.dirty = false;
    this.lastDraw = this.physTime;
  }
  frame(now) {
    const delta = this.last ? clamp((now - this.last) / 1000, 0, 0.09) : 0;
    this.last = now;
    if (!this.panel) {
      const g = this.session;
      this.physTime += delta;
      if (this.mode === 'replay') {
        const r = this.replay;
        if (r.playing) {
          r.time = Math.min(g.length, r.time + r.speed * delta);
          if (r.time >= g.length) {
            r.playing = false;
            this.viewerState();
          }
          this.dirty = true;
        }
        if (this.dirty) this.render(g.seek(r.time));
      } else if (this.mode === 'edit') {
        if (this.dirty) this.render(g.view());
      } else {
        if (g.active) {
          this.acc += delta;
          while (this.acc >= DT) {
            g.tick();
            this.acc -= DT;
          }
          if (!g.active) this.finishRecord();
          this.dirty = true;
        }
        if (this.cam.follow(g.world.toys, this.still ? 1 : delta)) this.dirty = true;
        if (!el('tip').hidden && this.stage >= 0 && !this.still) {
          const tip = Math.floor(this.physTime / 5) % 3;
          if (tip !== this.tipIndex) {
            this.tipIndex = tip;
            label(
              'suggest',
              [
                matchMedia('(pointer:fine)').matches
                  ? '点击拆掉 · 拖动甩开 · 滚轮缩放'
                  : '轻点拆掉 · 拖着甩开 · 双指缩放',
                '每块首次松动 +100 分，达到目标就过关',
                LEVELS[this.stage].tip,
              ][tip]
            );
          }
        }
        if (!this.still && this.physTime - this.lastDraw > 0.074) {
          if (this.stage === 0 || this.stage === 3) this.dirty = true;
          else if (!this.dirty && g.steps === 0) {
            drawOverlay(this, g.view());
            this.lastDraw = this.physTime;
          }
        }
        if (this.dirty) this.render(g.view());
        if (g.won && !this.wonShown && !this.gesture.pointers.size) {
          this.countdown -= delta;
          if (this.countdown <= 0 && (g.world.resting || this.countdown < -1.7)) {
            this.wonShown = true;
            this.open('win');
          }
        }
      }
    } else if (this.dirty) {
      this.render(this.replay ? this.session.seek(this.replay.time) : this.session.view());
    }
    if (!el('boot').hidden) el('boot').hidden = true;
    requestAnimationFrame(t => this.frame(t));
  }
  enterEdit() {
    this.close();
    this.closeZoom();
    this.gesture.cancel();
    this.stage = -1;
    this.mode = 'edit';
    this.replay = null;
    this.cam.level([], true);
    this.reload();
    this.buildPalette();
    this.chrome();
    this.toast(
      this.work.blocks.length ? '拖动搬家 · 轻点换色 · 开拆试玩' : '点格子放积木，横滑工具栏换造型',
      2400
    );
  }
  buildPalette() {
    const w = this.work;
    const list = el('parts');
    if (!list.childElementCount) {
      BRUSHES.forEach(([skin, width, height, title], i) => {
        const b = document.createElement('button');
        b.dataset.action = 'brush';
        b.dataset.value = String(i);
        b.innerHTML = '<canvas width="94" height="60"></canvas>' + title;
        list.append(b);
        swatchModel(
          b.firstChild,
          {
            skin,
            w: width,
            h: height,
            color: ['coral', 'sky', 'sun', 'lagoon', 'pink'][i % 5],
            round: skin === 'wheel' || skin === 'gum',
          },
          this.cam
        );
      });
      SWATCHES.forEach(c => {
        const b = document.createElement('button');
        b.dataset.action = 'color';
        b.dataset.value = c;
        b.setAttribute(
          'aria-label',
          '颜色 ' +
            ['珊瑚红', '橙色', '黄色', '青柠', '薄荷蓝', '天蓝', '深蓝', '淡紫', '粉色', '奶油白', '藏蓝'][
              SWATCHES.indexOf(c)
            ]
        );
        b.style.backgroundColor = '#' + PALETTE[c];
        el('swatches').append(b);
      });
    }
    [...list.children].forEach((b, i) => {
      b.classList.toggle('selected', i === w.brush && !w.erasing);
      b.setAttribute('aria-pressed', String(i === w.brush && !w.erasing));
      b.firstChild.style.transform =
        'rotate(' +
        (i === w.brush ? w.turns : 0) * -90 +
        'deg) scale(' +
        (w.turns % 2 && i === w.brush ? 0.62 : 1) +
        ')';
    });
    [...el('swatches').children].forEach((b, i) => {
      const selected = SWATCHES[i] === w.color;
      b.classList.toggle('selected', selected);
      b.setAttribute('aria-pressed', String(selected));
      b.innerHTML = selected ? icon('check') : '';
    });
    this.hudSignature = '';
    this.dirty = true;
  }
  blueprint() {
    this.reload();
    this.sound.play('build');
    this.save();
    this.hudSignature = '';
    this.refresh(this.session.view());
  }
  enterReplay() {
    if (!this.session.canWatch) return this.toast('先拆几块，再来看慢镜回放');
    this.gesture.cancel();
    this.closeZoom();
    this.replay = { time: 0, speed: 0.5, playing: true, mode: this.mode, returnTo: this.panel };
    this.close();
    this.mode = 'replay';
    this.chrome();
    this.dirty = true;
  }
  viewerState() {
    const r = this.replay;
    const glyph = icon(r.playing ? 'pause' : r.time >= this.session.length ? 'replay' : 'play');
    el('run').innerHTML = glyph;
    el('pause').innerHTML = glyph;
    const name = r.playing ? '暂停回放' : '播放回放';
    el('run').setAttribute('aria-label', name);
    el('pause').setAttribute('aria-label', name);
    label('speed', r.speed + '×');
  }
  exitReplay() {
    if (!this.replay) return;
    const { mode, returnTo } = this.replay;
    this.mode = mode;
    this.replay = null;
    this.chrome();
    this.dirty = true;
    if (returnTo) this.open(returnTo);
  }
  finishRecord() {
    const g = this.session;
    if (this.stage >= 0 && g.won && g.score > this.prefs.best[this.stage]) {
      this.prefs.best[this.stage] = g.score;
      this.save();
    }
  }
  open(kind, back = '') {
    this.closeZoom();
    this.gesture.cancel();
    this.finishRecord();
    el('note').hidden = true;
    this.panel = kind;
    this.returnTo = back;
    const g = this.session;
    const header = title => '<h2 id="heading">' + title + '</h2>';
    const row = (...buttons) => '<div class="row">' + buttons.join('') + '</div>';
    const btn = actionButton;
    const close =
      '<button class="round x" aria-label="关闭" data-action="close">' + icon('close') + '</button>';
    let html = close;
    if (kind === 'levels') {
      const amount = this.prefs.stars.reduce((a, b) => a + b, 0);
      html += header('玩具海湾') + '<div class="cases">';
      for (const level of LEVELS) {
        const i = level.id;
        const stamp = this.prefs.seals[i]
          ? '<i class="seal" aria-label="收纳章">' + icon('check') + '</i>'
          : '';
        html +=
          '<button class="case ' +
          (i === this.stage ? 'selected' : '') +
          '" data-action="stage" data-value="' +
          i +
          '" aria-label="第' +
          (i + 1) +
          '关 ' +
          level.name +
          '，已得' +
          this.prefs.stars[i] +
          '星">' +
          stamp +
          '<em>' +
          numberTag(i) +
          '</em><i class="thumb" style="background-position:' +
          (i * 100) / (LEVELS.length - 1) +
          '% 50%"></i>' +
          '<b>' +
          level.name +
          '</b><span class="stars">' +
          stars(this.prefs.stars[i]) +
          '</span></button>';
      }
      html +=
        '<button class="case work" data-action="edit">' +
        icon('blocks') +
        '<b>自由搭建</b><small>' +
        this.work.blocks.length +
        ' 块积木</small></button></div>' +
        '<p class="center wide">星星 ' +
        amount +
        ' / ' +
        3 * LEVELS.length +
        '　收纳章 ' +
        this.prefs.seals.filter(Boolean).length +
        ' / ' +
        LEVELS.length +
        '</p>';
    } else if (kind === 'pause') {
      const edit = this.mode === 'edit';
      html +=
        duck + header('歇一会儿') + btn('resume', edit ? '继续搭建' : '继续游戏', 'play', 'yellow primary');
      html += row(btn('levels', '选关', 'grid'), btn('help', '怎么玩', 'help'));
      html += row(
        edit ? btn('home', '镜头归位', 'fit') : btn('reset', '重新开始', 'reset'),
        edit ? btn('clear', '清空', 'trash') : btn('edit', '自由搭建', 'blocks')
      );
      const option = (a, t, v) =>
        '<button class="option" data-action="' + a + '">' + t + '<span>' + v + '</span></button>';
      html += option('sound', '玩具音效', this.sound.enabled ? '开启' : '关闭');
      html += option('still', '减少动效', this.still ? '开启' : '关闭');
      const selected = { auto: '自动', cache: '轻量', gl: '立体' }[this.prefs.quality];
      html += option('quality', '画面模式', selected + ' · 当前' + (this.quality === 'gl' ? '立体' : '轻量'));
      if (!this.canStore) html += '<p>本次页面无法自动保存。可在搭建的图纸盒里复制图纸码。</p>';
    } else if (kind === 'help') {
      const info = (key, title, text) =>
        '<div class="info"><i>' +
        icon(key) +
        '</i><div><strong>' +
        title +
        '</strong><p>' +
        text +
        '</p></div></div>';
      html += header('小咔鸭的玩法卡');
      if (this.mode === 'edit' || this.mode === 'free') {
        html += info(
          'blocks',
          '搭你的玩具城',
          '挑造型、选颜色，轻点网格放置。拖动能搬家，换色后轻点旧积木就能上色。'
        );
        html += info(
          'rotate',
          '旋转与擦除',
          '旋转改变新积木的方向。用橡皮擦移除，点左箭头撤销。工具栏可左右滑动。'
        );
        html += info(
          'play',
          '试玩不改图纸',
          '点「开拆」让积木落下。用「再搭」回到原设计，最多放 ' + LIMIT + ' 块。'
        );
      } else {
        html += info(
          'hand',
          '轻点取走，拖动甩开',
          '轻点或拖拽都算一手。金框星星块能让邻居跳起来，糖球会弹，华夫饼碰重了会碎。'
        );
        html += info(
          'target',
          '每块首次松动得 100 分',
          '取走、挪开或转动到一定程度都算松动。达标得一星，手数越少星越多，可以一直拆。'
        );
        const l = LEVELS[this.stage];
        html += info(
          'star',
          l.name + ' · ' + l.target * 100 + ' 分',
          l.gold + ' 手内达标得三星，' + l.silver + ' 手内得两星。' + l.tip
        );
      }
      html += info(
        'fit',
        '看清每一次连锁',
        '双指缩放，拖空白处平移。桌面可用滚轮。回放可慢放和拖进度，退出就回到现场。'
      );
      if (matchMedia('(pointer:fine)').matches)
        html += '<p class="center">空格暂停　R 重开　Z 撤销　V 回放　F 归位</p>';
      html += btn('close', '知道了', 'check', 'yellow primary');
    } else if (kind === 'win') {
      const next = this.stage === LEVELS.length - 1 ? '回到选关' : '下一关';
      html +=
        '<div class="win center">' +
        duck +
        '<div class="stars">' +
        stars(g.won) +
        '</div>' +
        header(CAPTIONS[this.stage]) +
        '<p>' +
        g.level.name +
        ' · 第 ' +
        g.winStep +
        ' 手达标</p></div>';
      const stat = (n, t) => '<div><strong>' + n + '</strong><small>' + t + '</small></div>';
      html +=
        '<div class="stats">' +
        stat(fmt(g.score), '得分') +
        stat(g.best, '最大连锁') +
        stat(fmt(this.prefs.best[this.stage]), '最高分') +
        '</div>';
      html +=
        '<p class="center">' +
        (this.prefs.seals[this.stage] ? '本关收纳章已集齐。' : '继续拆，清空托盘就能收集一枚收纳章。') +
        '</p>';
      html += btn('next', next, 'next', 'yellow primary');
      html += row(btn('replay', '慢镜回放', 'replay', 'turquoise'), btn('reset', '再试一次', 'reset'));
      html += row(btn('resume', '继续拆', 'play'), btn('levels', '选关', 'grid'));
    } else if (kind === 'plans') {
      html +=
        header('小咔图纸盒') +
        '<p>选中图纸码，复制到备忘录就能保存。把另一份图纸码粘贴在这里，再点「载入」。</p>' +
        '<textarea id="drawing" aria-label="图纸码" rows="4" maxlength="550" autocorrect="off" spellcheck="false" placeholder="粘贴 TOY1- 开头的图纸码"></textarea>' +
        row(btn('markCode', '选中图纸码'), btn('loadCode', '载入', 'plans', 'yellow')) +
        '<p id="codeStatus" role="status">载入和更换示例都能撤销。</p>' +
        btn('sample', '搭一辆点心车', 'blocks', 'turquoise primary');
    } else if (kind === 'clear') {
      html +=
        header('清空搭建盘？') +
        '<p class="center">会收起盘里的 ' +
        this.work.blocks.length +
        ' 块玩具。清空后还能撤销。</p>';
      html += row(btn('close', '取消'), btn('clearYes', '清空', 'trash', 'rose'));
    }
    el('dialog').innerHTML = html;
    el('dialog').dataset.panel = kind;
    if (kind === 'plans') el('drawing').value = drawingCode(this.work);
    el('shade').hidden = false;
    el('game').inert = true;
    document.body.classList.add('frozen');
    el('dialog').scrollTop = 0;
    el('dialog').focus({ preventScroll: true });
    this.dirty = true;
  }
  close() {
    if (!this.panel) return;
    this.panel = '';
    this.returnTo = '';
    el('shade').hidden = true;
    el('game').inert = false;
    document.body.classList.remove('frozen');
    this.dirty = true;
  }
  action(action, value) {
    const edit = this.mode === 'edit',
      w = this.work;
    if (this.mode === 'replay' && ['reset', 'undo', 'camera', 'edit', 'replay'].includes(action)) return;
    switch (action) {
      case 'close':
        if (this.returnTo) this.open(this.returnTo);
        else this.close();
        break;
      case 'resume':
        this.close();
        break;
      case 'sound':
        this.sound.toggle();
        this.sound.play('ui');
        this.prefs.sound = this.sound.enabled;
        this.save();
        this.soundButton();
        if (this.panel === 'pause') this.open('pause');
        break;
      case 'quality':
        this.prefs.quality = { auto: 'cache', cache: 'gl', gl: 'auto' }[this.prefs.quality];
        this.save();
        this.selectRenderer();
        this.reload();
        this.layout();
        this.open('pause');
        break;
      case 'still':
        this.still = !this.still;
        this.prefs.still = this.still;
        this.save();
        document.body.classList.toggle('still', this.still);
        this.open('pause');
        break;
      case 'pause':
        if (this.mode === 'replay') this.action('run');
        else this.open('pause');
        break;
      case 'levels':
      case 'help':
        this.open(action, this.panel);
        break;
      case 'stage':
        this.finishRecord();
        this.start(Number(value));
        break;
      case 'next':
        this.finishRecord();
        if (this.stage === LEVELS.length - 1) this.open('levels');
        else this.start(this.stage + 1);
        break;
      case 'reset':
        if (edit) this.open('clear');
        else {
          this.finishRecord();
          this.start(this.stage);
        }
        break;
      case 'undo':
      case 'redo':
        this.gesture.cancel();
        if (!edit) this.finishRecord();
        if (edit) {
          if (w.swap(action === 'redo')) this.blueprint();
        } else if (this.session.undo()) {
          if (!this.session.won) {
            this.wonShown = false;
            this.countdown = 0;
          }
          if (this.session.steps === 0) {
            this.cam.home();
            el('tip').hidden = false;
            this.tipIndex = -1;
          }
          this.toast('已撤销一手', 800);
          this.dirty = true;
        } else this.toast('还没有可以撤销的操作');
        break;
      case 'camera':
        el('tip').hidden = true;
        if (!el('zoom').hidden) this.closeZoom();
        else {
          el('zoom').hidden = false;
          this.zoomTimer = setTimeout(() => this.closeZoom(), 4200);
        }
        break;
      case 'in':
      case 'out':
        this.cam.adjust(this.cam.center, this.cam.pivot, this.cam.zoom * (action === 'in' ? 1.2 : 1 / 1.2));
        this.dirty = true;
        break;
      case 'home':
        this.cam.home();
        this.closeZoom();
        this.close();
        this.dirty = true;
        break;
      case 'replay':
        if (!edit) this.enterReplay();
        break;
      case 'run':
        if (!this.replay) break;
        if (this.replay.time >= this.session.length) this.replay.time = 0;
        this.replay.playing = !this.replay.playing;
        this.viewerState();
        this.dirty = true;
        break;
      case 'speed':
        this.replay.speed = this.replay.speed === 0.5 ? 0.25 : this.replay.speed === 0.25 ? 1 : 0.5;
        this.viewerState();
        break;
      case 'exitReplay':
        this.exitReplay();
        break;
      case 'edit':
        this.finishRecord();
        this.enterEdit();
        break;
      case 'brush':
        w.brush = Number(value);
        w.erasing = false;
        this.buildPalette();
        break;
      case 'color':
        w.color = value;
        w.erasing = false;
        this.buildPalette();
        break;
      case 'rotate':
        w.turns = (w.turns + 1) % 4;
        w.erasing = false;
        this.buildPalette();
        break;
      case 'erase':
        w.erasing = !w.erasing;
        this.buildPalette();
        break;
      case 'plans':
        this.open('plans');
        break;
      case 'markCode':
        if (el('drawing').value) {
          el('drawing').focus();
          el('drawing').select();
          el('drawing').setSelectionRange(0, el('drawing').value.length);
          label('codeStatus', '已选中，可用系统菜单直接复制。');
        } else label('codeStatus', '先在盘里搭几块，或试试下方的点心车。');
        break;
      case 'loadCode':
      case 'sample': {
        const design = action === 'sample' ? sampleDrawing() : readDrawing(el('drawing').value);
        if (!design) {
          label('codeStatus', '图纸码无效或不完整，请检查后重试。');
          break;
        }
        w.commit(design);
        w.erasing = false;
        this.close();
        this.cam.home();
        this.buildPalette();
        this.blueprint();
        this.toast('图纸已搭好，点「开拆」试试吧');
        break;
      }
      case 'clear':
        this.open('clear', this.panel);
        break;
      case 'clearYes':
        w.commit([]);
        this.close();
        this.blueprint();
        break;
      case 'test':
        this.start(-1);
        break;
    }
  }
}

const app = new ToyApp();
