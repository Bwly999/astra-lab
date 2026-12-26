// One complete toy session. Input commands are the only mutation path outside
// tick(). Scoring, undo and replay are independent from either canvas renderer.
import { DT, EDGE, ROOF, ToyWorld } from './physics.mjs';
import { clamp, lerp } from './math.mjs';

export const CLIP = 9;
const STEPS = 4; // One replay sample for each four physics ticks.
const MAX_FX = 240;
const savedState = [
  'clock',
  'after',
  'steps',
  'freed',
  'chain',
  'best',
  'lastPoint',
  'won',
  'firstWin',
  'winStep',
  'seed',
];

export class Session {
  constructor(level, emit = () => {}) {
    this.level = level;
    this.emit = emit;
    this.world = new ToyWorld(level.pieces, (pair, speed) => this.collide(pair, speed));
    this.clock = this.steps = this.freed = this.chain = this.best = 0;
    this.lastPoint = -500;
    this.won = this.winStep = this.firstWin = 0;
    this.seed = 17;
    this.history = [];
    this.effects = [];
    this.frames = [];
    this.shatter = new Set();
    this.after = 0;
    this.record();
  }
  get time() {
    return this.clock * DT;
  }
  get score() {
    return this.freed * 100;
  }
  get active() {
    return !this.world.resting || this.after > 0;
  }
  get length() {
    return (this.frames.at(-1).step - this.frames[0].step) * DT;
  }
  get canWatch() {
    return this.length > 0.08;
  }
  fx(type, x, y, color, value = 0) {
    const e = { type, x, y, color, value, t: this.time, seed: ++this.seed };
    this.effects.push(e);
    if (this.effects.length > MAX_FX) this.effects.shift();
    this.emit(type, e);
  }
  save() {
    const snap = { world: this.world.snapshot() };
    for (const k of savedState) snap[k] = this[k];
    this.history.push(snap);
    if (this.history.length > 24) this.history.shift();
    this.steps++;
    this.world.wake();
    this.after = 165;
  }
  undo() {
    const old = this.history.pop();
    if (!old) return false;
    this.world.restore(old.world);
    for (const k of savedState) this[k] = old[k];
    this.shatter.clear();
    this.effects = this.effects.filter(e => e.seed <= this.seed);
    this.frames = this.frames.filter(f => f.step < this.clock);
    this.record();
    this.emit('undo');
    return true;
  }
  award(p) {
    if (p.lit) return;
    p.lit = true;
    this.freed++;
    this.after = Math.max(this.after, 148);
    this.chain = this.clock - this.lastPoint <= 86 ? this.chain + 1 : 1;
    this.best = Math.max(this.chain, this.best);
    this.lastPoint = this.clock;
    this.fx('point', p.x, p.y, p.spec.color, this.chain);
    const l = this.level;
    if (!this.won && l.target && this.freed >= l.target) {
      this.winStep = this.steps;
      this.won = this.steps <= l.gold ? 3 : this.steps <= l.silver ? 2 : 1;
      this.firstWin = this.clock;
      this.after = Math.max(this.after, 228);
      this.emit('win', this.won);
    }
  }
  pop(p, manual) {
    if (!p.alive) return;
    p.alive = false;
    this.award(p);
    if (p === this.world.drag?.p) this.world.release();
    const star = p.spec.skin === 'star';
    this.fx(star ? 'jump' : 'pop', p.x, p.y, p.spec.color, p.spec.skin === 'wafer' ? 2 : p.spec.w);
    if (this.world.toys.every(q => !q.alive)) this.emit('cleared');
    if (!manual) return;
    // Star stickers make a few nearby toys hop. Other stickers simply peel
    // away. There is no prescribed collapse sequence in the level data.
    if (star) {
      for (const q of this.world.toys) {
        if (!q.alive || Math.abs(q.x - p.x) > 2.85 || Math.abs(q.y - p.y) > 2.7) continue;
        q.v = 8.5 + (q.id % 5) * 0.7;
        q.u += Math.sign(q.x - p.x || (q.id % 2 ? -1 : 1)) * (3.6 + (q.id % 4));
        q.spin += q.id % 2 ? 2.2 : -2.2;
      }
    }
  }
  tap(id) {
    const p = this.world.toys[id];
    if (!p?.alive || this.world.drag) return false;
    this.save();
    this.pop(p, true);
    return true;
  }
  grab(id, x, y) {
    const p = this.world.toys[id];
    if (!p?.alive || this.world.drag) return false;
    this.save();
    this.world.grab(p, x, y);
    this.emit('grab');
    return true;
  }
  move(x, y) {
    const d = this.world.drag;
    if (!d) return;
    d.x = clamp(x, -EDGE, EDGE);
    d.y = clamp(y, 0, ROOF);
  }
  letGo(vx = 0, vy = 0) {
    const d = this.world.drag;
    if (!d) return;
    if (Math.hypot(vx, vy) > 2) {
      d.p.u = clamp(lerp(d.p.u, vx, 0.57), -22, 22);
      d.p.v = clamp(lerp(d.p.v, vy, 0.57), -22, 22);
    }
    this.world.release();
    this.emit('drop');
  }
  collide(pair, speed) {
    const { a, b, points } = pair;
    if (speed > 6.4) {
      for (const p of [a, b]) {
        if (p.spec.skin === 'wafer' && this.world.drag?.p !== p) this.shatter.add(p);
      }
    }
    if (a.cooldown > 0 || b.cooldown > 0) return;
    if (a.inv) a.cooldown = 0.11;
    if (b.inv) b.cooldown = 0.11;
    const point = points[0];
    this.fx(a.r || b.r ? 'boing' : 'click', point.x, point.y, b.spec.color, speed);
  }
  tick() {
    if (!this.active) return;
    this.clock++;
    if (this.after) this.after--;
    if (!this.world.resting) {
      this.world.tick();
      for (const p of this.shatter) this.pop(p, false);
      this.shatter.clear();
      for (const p of this.world.toys) {
        if (!p.alive || p.lit) continue;
        const s = p.spec;
        if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 >= 0.52 ** 2 || Math.abs(p.a - (s.angle || 0)) > 0.46)
          this.award(p);
      }
      if (this.world.resting) this.after = Math.max(this.after, 82);
    }
    if (this.clock % STEPS === 0 || !this.active) this.record();
  }
  record() {
    const toys = this.world.toys;
    const pose = new Float32Array(toys.length * 3);
    for (const p of toys) {
      const i = p.id * 3;
      pose[i] = p.alive ? p.x : NaN;
      pose[i + 1] = p.y;
      pose[i + 2] = p.a;
    }
    this.frames.push({
      step: this.clock,
      pose,
      score: this.score,
      count: this.steps,
      chain: this.chain,
      lastPoint: this.lastPoint,
    });
    while (this.clock - this.frames[0].step > CLIP / DT) this.frames.shift();
  }
  seek(seconds) {
    // Read-only. Seeking never updates the solver, score or saved progress.
    const frames = this.frames,
      step = frames[0].step + clamp(seconds, 0, this.length) / DT;
    let i = clamp(Math.floor((step - frames[0].step) / STEPS), 0, frames.length - 1);
    while (i > 0 && frames[i].step > step) i--;
    while (i + 1 < frames.length && frames[i + 1].step <= step + 1e-6) i++;
    const a = frames[i],
      b = frames[i + 1] || a;
    const t = clamp((step - a.step) / Math.max(1, b.step - a.step), 0, 1);
    const toys = this.world.toys.map(p => {
      const j = p.id * 3;
      const x = a.pose[j],
        next = b.pose[j];
      return {
        id: p.id,
        spec: p.spec,
        alive: Number.isFinite(x),
        x: Number.isFinite(next) ? lerp(x, next, t) : x,
        y: lerp(a.pose[j + 1], b.pose[j + 1], t),
        a: lerp(a.pose[j + 2], b.pose[j + 2], t),
      };
    });
    return { toys, time: step * DT, score: a.score, steps: a.count, chain: a.chain, lastPoint: a.lastPoint };
  }
  view() {
    return {
      toys: this.world.toys,
      time: this.time,
      score: this.score,
      steps: this.steps,
      chain: this.chain,
      lastPoint: this.lastPoint,
    };
  }
}
