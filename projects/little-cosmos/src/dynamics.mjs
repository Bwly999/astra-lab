/**
 * Dimensionless Newtonian sandbox. No DOM, clock or audio dependencies.
 * World coordinates are planar. The display projection lives in camera.mjs.
 */
export const G = 720;
export const SOFT2 = 4;
export const STEP = 1 / 120;
export const TAU = 2 * Math.PI;
export const MAX_BODIES = 40;
export const MAX_DUST = 640;
export const TRAIL_LEN = 540;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const speed = a => Math.hypot(a.vx, a.vy);
export const massDefault = { sun: 1000, planet: .15, hole: 2700, comet: .003 };
export const defaultStyle = { sun: 'gold', planet: 'ocean', hole: 'violet', comet: 'ice' };
export const colors = {
  gold: '#ffb063', blue: '#8fdfff', rose: '#ff8977',
  ocean: '#5cd7ff', amber: '#ffcd89', jade: '#68edcd', rust: '#fc8c78',
  ice: '#bcefff', violet: '#d19aff'
};
const priority = { comet: 0, planet: 1, sun: 2, hole: 3 };

export function bodyRadius(type, mass) {
  const base = { sun: 26, planet: 9.4, hole: 16, comet: 3.8 }[type];
  return base * Math.pow(mass / massDefault[type], type === 'planet' ? 0.31 : 0.27);
}

export function circleSpeed(massSum, r) {
  const q = r * r + SOFT2;
  return Math.sqrt(G * massSum * r * r / (q * Math.sqrt(q)));
}

export function barycenter(bodies) {
  let m = 0, x = 0, y = 0, vx = 0, vy = 0;
  for (const b of bodies) {
    m += b.m;
    x += b.x * b.m; y += b.y * b.m;
    vx += b.vx * b.m; vy += b.vy * b.m;
  }
  return m ? { m, x: x / m, y: y / m, vx: vx / m, vy: vy / m }
    : { m: 0, x: 0, y: 0, vx: 0, vy: 0 };
}

export function strongest(bodies, at) {
  let best = null, strength = -1;
  for (const b of bodies) {
    if (b === at) continue;
    const d2 = (b.x - at.x) ** 2 + (b.y - at.y) ** 2;
    const f = b.m / (d2 + SOFT2);
    if (f > strength) { best = b; strength = f; }
  }
  return best;
}

// Prefer the multi-star barycentre only when the group looks compact here.
export function orbitFocus(bodies, at) {
  if (!bodies.length) return null;
  if (bodies.length === 1) return bodies[0];
  const primaries = bodies.filter(b => b.type === 'sun' || b.type === 'hole');
  if (primaries.length > 1) {
    const c = barycenter(primaries);
    const limit = dist(at, c) * 0.53;
    if (primaries.every(b => dist(b, c) < limit)) return c;
  }
  return strongest(bodies, at);
}

export function tangent(focus, p, direction = 1) {
  if (!focus || !direction) return { vx: 0, vy: 0 };
  const r = dist(focus, p);
  const k = direction * circleSpeed(focus.m + (p.m || 0), r) / (r || 1);
  return { vx: focus.vx - (p.y - focus.y) * k, vy: focus.vy + (p.x - focus.x) * k };
}

export function orbitInfo(b, focus) {
  if (!focus || focus === b) return null;
  const x = b.x - focus.x, y = b.y - focus.y;
  const vx = b.vx - focus.vx, vy = b.vy - focus.vy;
  const mu = G * (focus.m + b.m), r = Math.hypot(x, y);
  const energy = (vx * vx + vy * vy) / 2 - mu / Math.sqrt(r * r + SOFT2);
  const h = x * vy - y * vx;
  const ecc = Math.sqrt(Math.max(0, 1 + 2 * energy * h * h / (mu * mu)));
  const a = energy < 0 ? -mu / (2 * energy) : Infinity;
  return { r, energy, ecc, h, a, period: TAU * Math.sqrt(a * a * a / mu) };
}

function traceInit() {
  return { data: new Float32Array(2 * TRAIL_LEN), count: 0, end: 0 };
}
export function traceAdd(b) {
  const t = b.trail;
  t.data[2 * t.end] = b.x;
  t.data[2 * t.end + 1] = b.y;
  t.end = (t.end + 1) % TRAIL_LEN;
  if (t.count < TRAIL_LEN) ++t.count;
}
export function traceClear(b) { b.trail.end = b.trail.count = 0; }

export class World {
  constructor(seed = 14356789) {
    this.seed = seed >>> 0;
    this.tick = 0;
    this.next = 1;
    this.bodies = [];
    this.dust = [];
    this.dustField = null;
    this.fieldTick = -1;
    this.events = [];
    this.dirty = true;
    this.maxFreq2 = 0;
    this.preview = false;
  }
  get time() { return this.tick * STEP; }
  get(id) { return this.bodies.find(b => b.id === id); }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  clone(preview = false) {
    const w = new World(this.seed);
    w.preview = preview;
    w.next = this.next;
    w.tick = this.tick;
    w.bodies = this.bodies.map(b => ({
      ...b,
      trail: preview ? null : { ...b.trail, data: b.trail.data.slice() }
    }));
    if (!preview) w.dust = this.dust.map(p => ({ ...p }));
    return w;
  }
  add(options) {
    const { type, x, y, vx = 0, vy = 0, m = massDefault[type],
      style = defaultStyle[type], name = '', role = '', made = false } = options;
    if (this.bodies.length >= MAX_BODIES || !Object.hasOwn(massDefault, type) ||
      ![x, y, vx, vy, m].every(Number.isFinite) || m <= 0) return null;
    const b = {
      id: this.next++, type, x, y, vx, vy, ax: 0, ay: 0, m, r: bodyRadius(type, m),
      style, name, role, made, merges: 0, trail: this.preview ? null : traceInit()
    };
    this.bodies.push(b);
    this.dirty = true;
    if (!this.preview) traceAdd(b);
    return b;
  }
  remove(id) {
    const i = this.bodies.findIndex(b => b.id === id);
    if (i < 0) return;
    this.bodies.splice(i, 1);
    this.dirty = true;
  }
  // A tap supplies a relative circular velocity. Shift the whole frame so the
  // total centre-of-mass velocity stays unchanged as a new star joins.
  launch(options, auto = 1) {
    if (!auto || !this.bodies.length) return this.add(options);
    const m = options.m ?? massDefault[options.type];
    const before = barycenter(this.bodies);
    const v = tangent(orbitFocus(this.bodies, options), { ...options, m }, auto);
    const b = this.add({ ...options, ...v });
    if (!b) return null;
    const k = m / (m + before.m);
    const dx = (b.vx - before.vx) * k, dy = (b.vy - before.vy) * k;
    for (const item of this.bodies) {
      item.vx -= dx; item.vy -= dy;
    }
    return b;
  }
  paint(x, y, amount = 12, radius = 10, direction = 1, source = 'paint', style = 'ocean') {
    this.fieldTick = -1;
    const focus = orbitFocus(this.bodies, { x, y });
    for (let i = 0; i < amount; ++i) {
      const a = this.random() * TAU;
      const rad = Math.sqrt(this.random()) * radius;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      const v = tangent(focus, { x: px, y: py }, direction);
      const p = {
        x: px, y: py, ox: px, oy: py, vx: v.vx + (this.random() - .5) * 1.6,
        vy: v.vy + (this.random() - .5) * 1.6, style,
        life: source === 'belt' ? -1 : 80 + this.random() * 20, source,
        size: .45 + this.random() ** 3 * 1.35
      };
      if (this.dust.length >= MAX_DUST) this.dust.shift();
      this.dust.push(p);
    }
  }
  // Kinematic dust has no back-reaction. A staggered leapfrog update uses
  // the massive bodies at the beginning and end of each four-tick interval.
  dustKick(dt, drift) {
    const particles = this.dust;
    if (!particles.length) { this.fieldTick = -1; return; }
    // Adjacent half-kicks see the same positions. Cache only this boundary,
    // never carry the cache into an edited, loaded or cloned world.
    const cached = drift && !this.dirty && this.fieldTick === this.tick;
    if (!this.dustField) this.dustField = new Float64Array(MAX_DUST * 2);
    this.fieldTick = drift ? -1 : this.tick;
    let count = 0;
    outer: for (let i = 0; i < particles.length; ++i) {
      const p = particles[i];
      let ax = 0, ay = 0;
      if (cached) {
        ax = this.dustField[2 * i]; ay = this.dustField[2 * i + 1];
      } else for (let j = 0; j < this.bodies.length; ++j) {
        const b = this.bodies[j];
        const dx = b.x - p.x, dy = b.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < b.r * b.r) continue outer;
        const q = d2 + SOFT2;
        const k = G * b.m / (q * Math.sqrt(q));
        ax += dx * k; ay += dy * k;
      }
      if (!drift) {
        this.dustField[2 * count] = ax; this.dustField[2 * count + 1] = ay;
      }
      p.vx += ax * dt; p.vy += ay * dt;
      if (drift) {
        p.ox = p.x; p.oy = p.y;
        p.x += 2 * dt * p.vx; p.y += 2 * dt * p.vy;
        if (p.life !== -1) {
          p.life -= 2 * dt;
          if (p.life <= 0) continue;
        }
      }
      particles[count++] = p;
    }
    particles.length = count;
  }
  // Symmetric pair forces with Plummer softening. Reuse the last half-kick.
  forces() {
    const list = this.bodies;
    for (let i = 0; i < list.length; ++i) list[i].ax = list[i].ay = 0;
    let fastest = 0;
    for (let i = 0; i < list.length; ++i) {
      const a = list[i];
      for (let j = i + 1; j < list.length; ++j) {
        const b = list[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const q = dx * dx + dy * dy + SOFT2;
        const k = G / (q * Math.sqrt(q));
        fastest = Math.max(fastest, (a.m + b.m) * k);
        const kx = k * dx, ky = k * dy;
        a.ax += kx * b.m; a.ay += ky * b.m;
        b.ax -= kx * a.m; b.ay -= ky * a.m;
      }
    }
    this.maxFreq2 = fastest;
    this.dirty = false;
  }
  merge(a, b) {
    if (priority[a.type] < priority[b.type] ||
      (a.type === b.type && a.m < b.m)) [a, b] = [b, a];
    const m = a.m + b.m;
    const x = (a.x * a.m + b.x * b.m) / m, y = (a.y * a.m + b.y * b.m) / m;
    const dv = Math.hypot(a.vx - b.vx, a.vy - b.vy);
    const event = {
      tick: this.tick, x, y, keep: a.id, lost: b.id, name: a.name, other: b.name,
      type: a.type, style: a.style, r: a.r, energy: .5 * a.m * b.m / m * dv * dv
    };
    this.events.push(event);
    a.x = x; a.y = y;
    a.vx = (a.vx * a.m + b.vx * b.m) / m;
    a.vy = (a.vy * a.m + b.vy * b.m) / m;
    a.m = m; a.r = bodyRadius(a.type, m);
    a.merges += b.merges + 1;
    a.made = a.made || b.made;
    this.remove(b.id);
    if (!this.preview) {
      traceAdd(a);
      if (a.type !== 'hole') {
        const n = Math.min(52, 8 + Math.round(Math.sqrt(event.energy) * .14));
        for (let i = 0; i < n; ++i) {
          const angle = this.random() * TAU;
          const v = (12 + this.random() * 110) * Math.min(1.6, 1 + dv / 600);
          const cx = Math.cos(angle), cy = Math.sin(angle);
          const px = x + cx * (a.r + 1), py = y + cy * (a.r + 1);
          if (this.dust.length >= MAX_DUST) this.dust.shift();
          this.dust.push({ x: px, y: py, ox: px, oy: py, vx: a.vx + cx * v, vy: a.vy + cy * v,
            style: i % 3 ? a.style : b.style, life: 2 + this.random() * 6,
            source: 'impact', size: this.random() * 1.8 + .6 });
        }
      }
    }
  }
  // During a drift each centre follows a segment. Solve the quadratic for
  // first contact, merge there and drift the remainder, including chain hits.
  drift(dt) {
    const list = this.bodies;
    let left = dt;
    do {
      let earliest = left, hitA = null, hitB = null;
      for (let i = 0; i < list.length; ++i) {
        const a = list[i];
        for (let j = i + 1; j < list.length; ++j) {
          const b = list[j], r = a.r + b.r;
          const x = b.x - a.x, vx = b.vx - a.vx;
          if (Math.abs(x) > r + Math.abs(vx) * earliest) continue;
          const y = b.y - a.y, vy = b.vy - a.vy;
          const c = x * x + y * y - r * r;
          if (c <= 0) { earliest = 0; hitA = a; hitB = b; break; }
          if (!earliest) continue;
          const d = x * vx + y * vy;
          if (d >= 0) continue;
          const det = d * d - (vx * vx + vy * vy) * c;
          if (det < 0) continue;
          const t = c / (-d + Math.sqrt(det));
          if (t <= earliest) { earliest = t; hitA = a; hitB = b; }
        }
        if (earliest === 0 && hitA) break;
      }
      if (earliest) {
        for (let i = 0; i < list.length; ++i) {
          const b = list[i];
          b.x += b.vx * earliest; b.y += b.vy * earliest;
        }
      }
      if (!hitA) return;
      this.merge(hitA, hitB);
      left -= earliest;
    } while (left > 0 || !dt);
  }
  integrate(dt) {
    const list = this.bodies;
    if (this.dirty) { this.drift(0); this.forces(); }
    // Refine only for very close pairs. Bound work even in dense collapses.
    const n = Math.min(8, Math.max(1, Math.ceil(Math.sqrt(this.maxFreq2) * dt / 0.022)));
    const h = dt / n;
    for (let k = 0; k < n; ++k) {
      for (let i = 0; i < list.length; ++i) {
        const b = list[i];
        b.vx += b.ax * (.5 * h); b.vy += b.ay * (.5 * h);
      }
      this.drift(h);
      this.forces();
      for (let i = 0; i < list.length; ++i) {
        const b = list[i];
        b.vx += b.ax * (.5 * h); b.vy += b.ay * (.5 * h);
      }
    }
  }
  step() {
    const dustStart = !this.preview && this.tick % 4 === 0;
    if (dustStart) this.dustKick(STEP * 2, true);
    this.integrate(STEP);
    ++this.tick;
    if (!this.preview) {
      if (this.tick % 4 === 0) this.dustKick(STEP * 2, false);
      if (this.tick % 7 === 0) {
        for (const b of this.bodies) traceAdd(b);
      }
    }
  }
  run(seconds) {
    for (let n = Math.round(seconds / STEP); n > 0; --n) this.step();
  }
}
