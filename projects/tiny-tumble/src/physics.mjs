/*
 * A toy tray with spinning tiles, rubber beads and clicks.
 * All distances are in toy cells. No dimensional units or external physics engine.
 * Coordinates point right and up. The camera never affects a simulation tick.
 */
import { clamp } from './math.mjs';

export const DT = 1 / 120;
export const EDGE = 7.45;
export const ROOF = 18;
export const LIMIT = 84;
const PAD = 0.0045;
const SPIN = 17;
const SPEED = 27;
const ITERATIONS = 15;

function tile(spec, id, fixed = false) {
  const { x, y, w, h, angle = 0 } = spec;
  const bead = spec.round === true;
  const inv = fixed ? 0 : 1 / (Math.max(0.4, w * h) ** 0.72 * (bead ? 0.79 : 1));
  const p = {
    spec,
    id,
    x,
    y,
    a: angle,
    u: 0,
    v: 0,
    spin: 0,
    sx: 0,
    sy: 0,
    sw: 0,
    c: 1,
    s: 0,
    rx: w / 2,
    ry: h / 2,
    dx: 0,
    dy: 0,
    inv,
    rot: (inv * (bead ? 8 : 12)) / (bead ? w * w : w * w + h * h),
    r: bead ? w / 2 : 0,
    bounce: spec.bounce ?? (bead ? 0.61 : 0.24),
    grip: bead ? 0.28 : 0.62,
    alive: true,
    lit: false,
    cooldown: 0,
  };
  axes(p);
  return p;
}

function axes(p) {
  p.c = Math.cos(p.a);
  p.s = Math.sin(p.a);
  p.dx = p.r || Math.abs(p.c) * p.rx + Math.abs(p.s) * p.ry;
  p.dy = p.r || Math.abs(p.s) * p.rx + Math.abs(p.c) * p.ry;
}

export function contains(p, x, y, gap = 0) {
  const dx = x - p.x,
    dy = y - p.y;
  if (p.r) return Math.hypot(dx, dy) <= p.r + gap;
  return Math.abs(p.c * dx + p.s * dy) <= p.rx + gap && Math.abs(-p.s * dx + p.c * dy) <= p.ry + gap;
}

// The incident edge gets trimmed to the span of the reference face.
// Two separate contact points keep long bricks from rocking on a flat row.
function boxes(a, b, pair) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const ca = Math.abs(a.c * b.c + a.s * b.s),
    sa = Math.abs(a.c * b.s - a.s * b.c);
  const u = dx * a.c + dy * a.s,
    v = -dx * a.s + dy * a.c;
  const du = a.rx + b.rx * ca + b.ry * sa - Math.abs(u);
  if (du < -PAD) return;
  const dv = a.ry + b.rx * sa + b.ry * ca - Math.abs(v);
  if (dv < -PAD) return;
  const j = dx * b.c + dy * b.s,
    k = -dx * b.s + dy * b.c;
  const dj = b.rx + a.rx * ca + a.ry * sa - Math.abs(j);
  if (dj < -PAD) return;
  const dk = b.ry + a.rx * sa + a.ry * ca - Math.abs(k);
  if (dk < -PAD) return;

  const refA = Math.min(du, dv) < Math.min(dj, dk) + 0.0005;
  const ref = refA ? a : b,
    other = refA ? b : a;
  const faceX = refA ? du < dv : dj < dk;
  const sign = (refA ? (faceX ? u : v) : faceX ? -j : -k) < 0 ? -1 : 1;
  const nx = (faceX ? ref.c : -ref.s) * sign,
    ny = (faceX ? ref.s : ref.c) * sign;
  const reach = faceX ? ref.rx : ref.ry,
    rail = faceX ? ref.ry : ref.rx;
  const cos = nx * other.c + ny * other.s,
    sin = -nx * other.s + ny * other.c;
  const edgeX = Math.abs(cos) > Math.abs(sin);
  const along = edgeX ? other.ry : other.rx;
  const push = -(edgeX ? other.rx : other.ry) * ((edgeX ? cos : sin) >= 0 ? 1 : -1);
  const ex = edgeX ? other.c : -other.s,
    ey = edgeX ? other.s : other.c;
  const x0 = other.x + push * ex,
    y0 = other.y + push * ey;
  const x = x0 - ref.x,
    y = y0 - ref.y;
  const mid = nx * y - ny * x,
    slope = nx * ex + ny * ey;
  const u0 = (-rail - mid) / slope,
    u1 = (rail - mid) / slope;
  const lo = Math.max(Math.min(u0, u1), -along),
    hi = Math.min(Math.max(u0, u1), along);
  if (lo > hi) return;
  pair.nx = refA ? nx : -nx;
  pair.ny = refA ? ny : -ny;
  for (let i = 0; i < 2; i++) {
    const d = i === 0 ? lo : hi;
    if (i === 1 && hi - lo < 0.025) break;
    const px = x - ey * d,
      py = y + ex * d;
    const depth = reach - (px * nx + py * ny);
    if (depth >= -PAD)
      pair.points.push({ x: ref.x + px + nx * depth * 0.5, y: ref.y + py + ny * depth * 0.5, depth });
  }
}

function beads(a, b, pair) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const d = Math.sqrt(x * x + y * y);
  const depth = a.r + b.r - d;
  if (depth < -PAD) return;
  pair.nx = d ? x / d : 0;
  pair.ny = d ? y / d : 1;
  pair.points.push({ x: a.x + pair.nx * (a.r - depth / 2), y: a.y + pair.ny * (a.r - depth / 2), depth });
}

function boxBead(a, b, pair) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const u = x * a.c + y * a.s,
    v = -x * a.s + y * a.c;
  let nx = u - clamp(u, -a.rx, a.rx),
    ny = v - clamp(v, -a.ry, a.ry);
  let d = Math.sqrt(nx * nx + ny * ny);
  if (d > b.r + PAD) return;
  if (d > 0.00001) {
    nx /= d;
    ny /= d;
  } else if (a.rx - Math.abs(u) < a.ry - Math.abs(v)) {
    nx = u > 0 ? 1 : -1;
    ny = 0;
    d = Math.abs(u) - a.rx;
  } else {
    nx = 0;
    ny = v > 0 ? 1 : -1;
    d = Math.abs(v) - a.ry;
  }
  pair.nx = nx * a.c - ny * a.s;
  pair.ny = nx * a.s + ny * a.c;
  const depth = b.r - d;
  pair.points.push({ x: b.x - pair.nx * (b.r - depth / 2), y: b.y - pair.ny * (b.r - depth / 2), depth });
}

function impulse(a, b, pt, px, py) {
  a.u -= px * a.inv;
  a.v -= py * a.inv;
  a.spin -= (pt.ax * py - pt.ay * px) * a.rot;
  b.u += px * b.inv;
  b.v += py * b.inv;
  b.spin += (pt.bx * py - pt.by * px) * b.rot;
}

// Keep penetration correction separate from physical velocity so a squeezed
// stack cannot gain energy just from contact correction.
function prepare(pair, old) {
  const { a, b, nx, ny, points } = pair;
  const reuse = old && nx * old.nx + ny * old.ny > 0.98;
  let impact = 0;
  for (const p of points) {
    p.ax = p.x - a.x;
    p.ay = p.y - a.y;
    p.bx = p.x - b.x;
    p.by = p.y - b.y;
    p.an = p.ax * ny - p.ay * nx;
    p.bn = p.bx * ny - p.by * nx;
    p.at = p.ax * nx + p.ay * ny;
    p.bt = p.bx * nx + p.by * ny;
    p.mn = 1 / (a.inv + b.inv + a.rot * p.an ** 2 + b.rot * p.bn ** 2);
    p.mt = 1 / (a.inv + b.inv + a.rot * p.at ** 2 + b.rot * p.bt ** 2);
    const speed = (b.u - a.u) * nx + (b.v - a.v) * ny + p.bn * b.spin - p.an * a.spin;
    impact = Math.max(impact, -speed);
    p.rebound = speed < -2.4 ? -speed * Math.max(a.bounce, b.bounce) : 0;
    p.bias = clamp(((p.depth - PAD) * 0.24) / DT, 0, 6);
    p.n = p.t = p.split = 0;
    if (reuse) {
      let best = 0.035,
        hit;
      for (const q of old.points) {
        const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (d < best && !q.used) {
          best = d;
          hit = q;
        }
      }
      if (hit) {
        p.n = hit.n * 0.96;
        p.t = hit.t * 0.96;
        hit.used = true;
      }
    }
  }
  if (points.length === 2) {
    const [p, q] = points;
    pair.k = a.inv + b.inv + a.rot * p.an * q.an + b.rot * p.bn * q.bn;
    const det = 1 / (p.mn * q.mn) - pair.k ** 2;
    pair.both = det > 0.0001 ? 1 / det : 0;
  }
  return impact;
}

function resolve(pair) {
  const { a, b, nx, ny, grip, points } = pair;
  // Solve the two ends of a flat contact together. This removes the
  // accidental left/right preference of alternating scalar impulses.
  if (pair.both) {
    const [p, q] = points;
    const v = (b.u - a.u) * nx + (b.v - a.v) * ny;
    const b1 = v + p.bn * b.spin - p.an * a.spin - p.rebound - p.n / p.mn - pair.k * q.n;
    const b2 = v + q.bn * b.spin - q.an * a.spin - q.rebound - q.n / q.mn - pair.k * p.n;
    let n1 = (b2 * pair.k - b1 / q.mn) * pair.both;
    let n2 = (b1 * pair.k - b2 / p.mn) * pair.both;
    if (n1 < 0 || n2 < 0) {
      n1 = Math.max(0, -b1 * p.mn);
      n2 = 0;
      if (n1 * pair.k + b2 < 0) {
        n1 = 0;
        n2 = Math.max(0, -b2 * q.mn);
      }
    }
    const d1 = n1 - p.n,
      d2 = n2 - q.n;
    impulse(a, b, p, nx * d1, ny * d1);
    impulse(a, b, q, nx * d2, ny * d2);
    p.n = n1;
    q.n = n2;
  }
  for (const p of points) {
    if (!pair.both) {
      const vn = (b.u - a.u) * nx + (b.v - a.v) * ny + p.bn * b.spin - p.an * a.spin;
      const dn = Math.max(-p.n, (p.rebound - vn) * p.mn);
      p.n += dn;
      impulse(a, b, p, dn * nx, dn * ny);
    }
    const vt = (b.v - a.v) * nx - (b.u - a.u) * ny + p.bt * b.spin - p.at * a.spin;
    const t = clamp(p.t - vt * p.mt, -grip * p.n, grip * p.n),
      dt = t - p.t;
    p.t = t;
    impulse(a, b, p, -dt * ny, dt * nx);
    if (p.bias || p.split) {
      const correction = (b.sx - a.sx) * nx + (b.sy - a.sy) * ny + p.bn * b.sw - p.an * a.sw;
      const change = Math.max(-p.split, (p.bias - correction) * p.mn);
      p.split += change;
      a.sx -= change * nx * a.inv;
      a.sy -= change * ny * a.inv;
      a.sw -= change * p.an * a.rot;
      b.sx += change * nx * b.inv;
      b.sy += change * ny * b.inv;
      b.sw += change * p.bn * b.rot;
    }
  }
}

export class ToyWorld {
  constructor(specs, onImpact = () => {}) {
    if (specs.length > LIMIT) throw new Error('Toy tray full');
    this.toys = specs.map((s, i) => tile(s, i));
    const wall = (x, y, w, h, id) => tile({ x, y, w, h, bounce: 0.21 }, id, true);
    this.all = [
      wall(0, -1, EDGE * 2 + 4, 2, LIMIT),
      wall(-EDGE - 1, ROOF / 2, 2, ROOF + 2, LIMIT + 1),
      wall(EDGE + 1, ROOF / 2, 2, ROOF + 2, LIMIT + 2),
      wall(0, ROOF + 1, EDGE * 2 + 4, 2, LIMIT + 3),
      ...this.toys,
    ];
    this.onImpact = onImpact;
    this.cache = new Map();
    this.drag = null;
    this.resting = true;
    this.quiet = 0;
  }
  wake() {
    this.resting = false;
    this.quiet = 0;
  }
  grab(p, x, y) {
    this.wake();
    const dx = x - p.x,
      dy = y - p.y;
    this.drag = {
      p,
      x,
      y,
      ax: clamp(p.c * dx + p.s * dy, -p.rx, p.rx),
      ay: clamp(p.c * dy - p.s * dx, -p.ry, p.ry),
    };
  }
  release() {
    this.drag = null;
  }
  tow() {
    const { p, x, y, ax, ay } = this.drag;
    const dx = p.c * ax - p.s * ay,
      dy = p.c * ay + p.s * ax;
    const ex = x - p.x - dx,
      ey = y - p.y - dy;
    // Soft, speed-limited grip. An off-centre grab also spins the piece.
    const tx = clamp(ex * 23, -24, 24),
      ty = clamp(ey * 23, -24, 24);
    const fx = (tx - p.u + dy * p.spin) * 0.38;
    const fy = (ty - p.v - dx * p.spin) * 0.38;
    p.u += fx;
    p.v += fy + 27 * DT;
    p.spin = p.spin * 0.82 + (dx * fy - dy * fx) * Math.min(1.7, p.rot / p.inv) * 0.48;
  }
  tick() {
    if (this.resting) return;
    const toys = this.toys,
      pairs = [],
      cache = new Map();
    for (const p of toys) {
      if (!p.alive) continue;
      p.u *= p.r ? 0.996 : 0.9989;
      p.v = p.v * 0.9989 - 27 * DT;
      p.spin *= p.r ? 0.978 : 0.996;
      p.sx = p.sy = p.sw = 0;
      p.cooldown = Math.max(0, p.cooldown - DT);
    }
    if (this.drag) this.tow();
    const list = this.all;
    for (let i = 0; i < list.length - 1; i++) {
      const p = list[i];
      if (!p.alive) continue;
      for (let j = Math.max(i + 1, 4); j < list.length; j++) {
        const q = list[j];
        if (!q.alive || Math.abs(p.x - q.x) > p.dx + q.dx + PAD || Math.abs(p.y - q.y) > p.dy + q.dy + PAD)
          continue;
        const swap = p.r && !q.r;
        const a = swap ? q : p,
          b = swap ? p : q;
        const pair = { a, b, points: [], nx: 0, ny: 0, grip: Math.sqrt(p.grip * q.grip) };
        if (a.r) beads(a, b, pair);
        else if (b.r) boxBead(a, b, pair);
        else boxes(a, b, pair);
        if (!pair.points.length) continue;
        const key = p.id * 128 + q.id;
        const impact = prepare(pair, this.cache.get(key));
        if (impact > 2.6) this.onImpact(pair, impact);
        cache.set(key, pair);
        pairs.push(pair);
      }
    }
    this.cache = cache;
    for (const { a, b, nx, ny, points } of pairs) {
      for (const p of points) impulse(a, b, p, nx * p.n - ny * p.t, ny * p.n + nx * p.t);
    }
    for (let i = 0; i < ITERATIONS; i++) {
      for (let j = 0; j < pairs.length; j++) resolve(pairs[j]);
    }
    let fastest = this.drag ? Infinity : 0;
    for (const p of toys) {
      if (!p.alive) continue;
      p.u = clamp(p.u, -SPEED, SPEED);
      p.v = clamp(p.v, -SPEED, SPEED);
      p.spin = clamp(p.spin, -SPIN, SPIN);
      p.x += DT * (p.u + p.sx);
      p.y += DT * (p.v + p.sy);
      p.a += DT * (p.spin + p.sw);
      axes(p);
      fastest = Math.max(fastest, p.u ** 2 + p.v ** 2 + p.spin ** 2);
    }
    // A single grazing bead contact can add one tiny velocity spike.
    // Decay the quiet timer on small spikes so a resting pile can sleep.
    if (fastest > 0.11) this.quiet = 0;
    else if (fastest > 0.013) this.quiet = Math.max(0, this.quiet - 2 * DT);
    else this.quiet += DT;
    if (this.quiet > 0.36) {
      for (const p of toys) {
        p.u = p.v = p.spin = 0;
      }
      this.cache.clear();
      this.resting = true;
    }
  }
  snapshot() {
    // Keep warm-start impulses so an undo during a tumble is deterministic.
    const cache = [];
    for (const [key, pair] of this.cache) {
      const points = pair.points.map(({ x, y, n, t }) => ({ x, y, n, t }));
      cache.push([key, { nx: pair.nx, ny: pair.ny, points }]);
    }
    return {
      resting: this.resting,
      quiet: this.quiet,
      cache,
      toys: this.toys.map(({ x, y, a, u, v, spin, lit, alive, cooldown }) => ({
        x,
        y,
        a,
        u,
        v,
        spin,
        lit,
        alive,
        cooldown,
      })),
    };
  }
  restore(snap) {
    this.resting = snap.resting;
    this.quiet = snap.quiet;
    this.release();
    this.cache = new Map(
      snap.cache.map(([key, pair]) => [key, { ...pair, points: pair.points.map(p => ({ ...p })) }])
    );
    snap.toys.forEach((state, i) => {
      const p = Object.assign(this.toys[i], state);
      axes(p);
    });
  }
}
