import { MAX_BODIES, clamp, speed, dist } from './dynamics.mjs';
import { forecast } from './forecast.mjs';
import { radiusOnScreen } from './sky.mjs';

const atScreen = e => ({ x: e.clientX, y: e.clientY });
const centre = (a, b) => ({ x: (a.x + b.x) * .5, y: (a.y + b.y) * .5 });

export class Gestures {
  constructor(app, el) {
    this.app = app;
    this.game = app.game;
    this.cam = app.game.camera;
    this.space = el;
    this.pointers = new Map();
    this.operation = null;
    this.draft = null;
    this.editing = 0;
    this.refresh = false;
    this.lastPreview = 0;
    this.cancelY = 0;
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', () => this.cancel());
    el.addEventListener('lostpointercapture', e => { if (this.pointers.has(e.pointerId)) this.cancel(); });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      if (this.operation || this.editing) return;
      const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      this.cam.zoomAt(this.cam.zoom * Math.exp(-clamp(e.deltaY * factor * .0014, -.39, .39)), e.clientX, e.clientY);
      this.app.dirty = true; this.app.updateView();
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  get frozen() { return !!(this.operation || this.editing); }
  objectAt(p, touch) {
    let best = null, score = Infinity;
    for (const b of this.game.world.bodies) {
      const r = radiusOnScreen(b, this.cam);
      const d = dist(p, this.cam.toScreen(b));
      if (d <= Math.max(touch ? 18 : 10, r + (touch ? 5 : 2)) && d / (r + 3) < score) {
        best = b; score = d / (r + 3);
      }
    }
    return best;
  }
  down(e) {
    if (e.button > 2 || this.app.sheet.open) return;
    e.preventDefault();
    if (this.app.dismissRate()) return;
    const point = atScreen(e);
    this.pointers.set(e.pointerId, point);
    this.space.setPointerCapture(e.pointerId);
    if (this.pointers.size > 1) {
      this.finishDraft();
      const [a, b] = this.pointers.values(), p = centre(a, b);
      this.operation = { type: 'pinch', anchor: this.cam.toWorld(p.x, p.y),
        zoom: this.cam.zoom, dist: Math.max(8, dist(a, b)) };
      return;
    }
    const g = this.game, trial = g.trial;
    const from = this.cam.toWorld(point.x, point.y);
    const dragView = e.button !== 0 || e.shiftKey;
    const op = this.operation = { type: 'select', start: point, point, from, id: e.pointerId, dragged: false };
    if (g.theater) { op.watch = true; return; }
    const body = this.editing ? null : this.objectAt(point, e.pointerType !== 'mouse');
    if (dragView) {
      op.type = 'pan'; this.space.classList.add('panning'); return;
    }
    if (!this.editing) {
      if (body) { op.body = body.id; return; }
      if (g.tool === 'view' || g.selected || trial?.finished ||
        (trial?.phase === 'active' && g.tool !== 'dust')) return;
      if (trial) {
        const error = trial.allow(from);
        if (error) { op.invalid = error; return; }
        if (trial.spec.pad) op.from = { x: trial.spec.pad.x, y: trial.spec.pad.y };
      }
      if (g.tool !== 'dust' && g.world.bodies.length >= MAX_BODIES) {
        op.invalid = '已放满 ' + MAX_BODIES + ' 个天体，轻点天体可以移除'; return;
      }
    }
    op.type = !this.editing && g.tool === 'dust' ? 'paint' : 'launch';
    if (op.type === 'paint') {
      op.points = [from]; op.last = point;
      this.draft = { points: op.points, hue: trial ? 'jade' : g.config.dust.style };
    }
    if (this.editing) {
      const b = g.world.get(this.editing);
      if (!b) { this.cancel(true); return; }
      op.from = { x: b.x, y: b.y };
    }
    this.app.dragUI(true);
    this.cancelY = this.app.cancelStrip.getBoundingClientRect().top + 8;
    this.refresh = true; this.preview(performance.now(), true);
  }
  move(e) {
    const op = this.operation;
    if (!op || !this.pointers.has(e.pointerId)) {
      if (!op && e.pointerType === 'mouse') this.space.style.cursor =
        !this.editing && this.objectAt(atScreen(e), false) ? 'pointer' : '';
      return;
    }
    const point = atScreen(e);
    this.pointers.set(e.pointerId, point);
    if (op.type === 'wait') return;
    if (op.type === 'pinch') {
      if (this.pointers.size < 2) return;
      const [a, b] = this.pointers.values(), mid = centre(a, b);
      this.cam.anchor(op.anchor, mid.x, mid.y, op.zoom * Math.max(8, dist(a, b)) / op.dist);
      this.app.updateView(); return;
    }
    if (op.id !== e.pointerId) return;
    op.point = point;
    const moved = dist(point, op.start);
    if (moved > (e.pointerType === 'mouse' ? 4 : 8)) op.dragged = true;
    if (op.type === 'select' && op.dragged) {
      op.type = 'pan';
      this.space.classList.add('panning');
    }
    if (op.type === 'pan') {
      this.cam.anchor(op.from, point.x, point.y);
      this.app.updateView(); return;
    }
    if (op.type === 'select') return;
    if (op.type === 'paint') {
      const length = dist(op.last, point);
      const step = clamp(9 * this.cam.s, 5, 16);
      const count = Math.floor(length / step);
      if (count) {
        const dx = (point.x - op.last.x) * step / length, dy = (point.y - op.last.y) * step / length;
        for (let i = 1; i <= count; ++i) {
          op.points.push(this.cam.toWorld(op.last.x + i * dx, op.last.y + i * dy));
          if (op.points.length > 64) op.points.shift();
        }
        op.last = { x: op.last.x + count * dx, y: op.last.y + count * dy };
      }
    }
    this.refresh = true;
    op.cancelled = point.y > this.cancelY || point.x < -8 || point.y < -8 || point.x > this.cam.w + 8;
    this.app.cancelStrip.classList.toggle('hot', op.cancelled);
  }
  makeRequest(op) {
    const trial = this.game.trial;
    const delta = { x: op.point.x - op.start.x, y: op.point.y - op.start.y };
    const dragged = op.dragged && Math.hypot(delta.x, delta.y) > 4;
    let velocity = this.cam.delta(delta.x, delta.y, this.cam.arrowScale);
    const scale = Math.max(1, Math.hypot(velocity.x, velocity.y) / 410);
    velocity.x /= scale; velocity.y /= scale;
    op.snap = false;
    if (trial?.hints && trial.spec.aim) {
      const aim = trial.spec.aim;
      const target = this.cam.arrow(aim.x, aim.y);
      const anchor = this.cam.toScreen(op.from);
      if (dist(delta, target) < 15 || dist(op.point, { x: anchor.x + target.x, y: anchor.y + target.y }) < 15) {
        velocity = aim; op.snap = true;
      }
    }
    return this.game.request(op.from, velocity, dragged, this.editing);
  }
  preview(now, force = false) {
    const op = this.operation;
    if (!op || !this.refresh || (!force && now - this.lastPreview < 25)) return;
    this.refresh = false; this.lastPreview = now;
    if (op.type === 'paint') {
      this.app.measure('绘制星尘 · ' + (10 * op.points.length) + ' 粒', op, 'good');
      return;
    }
    if (op.type !== 'launch' || op.cancelled) return;
    const g = this.game, trial = g.trial;
    const request = this.makeRequest(op);
    const id = trial?.spec.id;
    const plan = forecast(g.world, request, trial);
    if (!plan) return;
    const v = speed(plan.start);
    let label = request.auto && g.world.bodies.length ? '自动入轨' : v < .01 ? '静止放置' : '设定速度';
    if (plan.info && !request.auto && v > 0) label = plan.info.energy >= 0 ? '可能逃逸' : '引力束缚';
    let good = false, warn = !!plan.collision;
    if (plan.collision) label = '约 ' + plan.collision.t.toFixed(1) + ' 秒后相撞';
    if (plan.check) {
      good = plan.check.phase === 'won';
      warn = !good;
      if (id === 'hit') {
        if (good) label = '预计命中';
        else if (!plan.collision) label = '预计错过目标';
      }
      if (id === 'sling') {
        if (good) label = '预计穿过星门';
        else if (!plan.collision) label = plan.check.pass ? '预计错过星门' : '未靠近内圈';
      }
      if (id === 'feast') label = '预计吞下 ' + plan.check.score + ' / 3';
      if (id === 'capture') {
        if (plan.invalidStart) label = '起速不足';
        else if (good) label = op.snap ? '已对准提示 · 预计俘获' : '预计俘获 4 秒';
        else if (!plan.collision) label = plan.longest
          ? '预计只留住 ' + (Math.floor(10 * plan.longest) / 10).toFixed(1) + ' 秒' : '预计逃逸';
      }
    }
    this.draft = { request, plan, good };
    this.app.measure(label + ' · ' + v.toFixed(1) + ' u/s', op, good ? 'good' : warn ? 'warn' : '');
  }
  up(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const op = this.operation;
    if (op?.type !== 'pinch' && op?.type !== 'wait') this.move(e);
    this.pointers.delete(e.pointerId);
    if (this.pointers.size) { this.operation = { type: 'wait' }; return; }
    this.operation = null;
    this.finishDraft();
    if (!op || op.type === 'wait' || op.type === 'pinch' || op.type === 'pan') return;
    if (op.cancelled) { this.app.say('已取消'); return; }
    if (op.watch) { this.app.theater(false); return; }
    if (op.type === 'select') {
      if (op.invalid) this.app.say(op.invalid);
      else {
        this.app.hideToast();
        this.game.selected = op.body ? (op.body === this.game.selected ? 0 : op.body) : 0;
        this.app.sync();
      }
    } else if (op.type === 'paint') {
      this.game.brush(op.points); this.app.afterPlace(null);
    } else {
      if (this.game.trial?.spec.pad && (!op.dragged || dist(op.point, op.start) < 5)) {
        this.app.say('按住发射圈，向外拖动再松手'); return;
      }
      const request = this.makeRequest(op);
      const b = this.game.launch(request);
      if (!b) { this.app.say('请换一个起点'); return; }
      this.editing = 0;
      this.app.afterPlace(b);
    }
  }
  finishDraft() {
    this.space.classList.remove('panning');
    this.draft = null; this.refresh = false;
    this.app.dragUI(false);
  }
  cancel(stopEdit = false) {
    this.pointers.clear(); this.operation = null;
    if (stopEdit && this.editing) {
      this.editing = 0;
      this.app.hintOpen = false;
    }
    this.finishDraft();
  }
}
