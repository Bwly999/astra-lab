import { clamp } from './dynamics.mjs';

export const MIN_ZOOM = 1e-8;
export const MAX_ZOOM = 14;

/** Affine projection of the orbital plane. All gesture deltas use its inverse. */
export class Camera {
  constructor() {
    this.x = this.y = 0;
    this.zoom = 1;
    this.radius = 268;
    this.flat = false;
    this.follow = 0;
    this.resize(390, 844, 94, 182);
  }
  resize(w, h, top, bottom) {
    this.w = w; this.h = h;
    this.top = top; this.bottom = bottom;
    this.cx = w / 2;
    this.cy = (top + h - bottom) / 2;
    const width = Math.max(160, w - (w >= 960 ? 158 : 28));
    const height = Math.max(120, h - top - bottom);
    const portrait = height > width;
    this.tilt = this.flat ? 1 : clamp(Math.min(width, height) / Math.max(width, height), .59, .79);
    this.rot = this.flat ? 0 : portrait ? -1.205 : -.315;
    this.cos = Math.cos(this.rot);
    this.sin = Math.sin(this.rot);
    const rx = Math.hypot(this.cos, this.sin * this.tilt);
    const ry = Math.hypot(this.sin, this.cos * this.tilt);
    this.unit = Math.min(width / rx, height / ry) / (2 * this.radius);
    this.arrowScale = clamp(Math.min(w, h) / 520, .5, 1.04);
    this.basis();
  }
  basis() {
    const s = this.unit * this.zoom;
    this.s = s;
    this.a = s * this.cos; this.b = s * this.sin;
    this.c = -s * this.sin * this.tilt; this.d = s * this.cos * this.tilt;
    this.tx = this.cx - this.a * this.x - this.c * this.y;
    this.ty = this.cy - this.b * this.x - this.d * this.y;
  }
  reset(radius = this.radius) {
    this.x = this.y = this.follow = 0;
    this.radius = radius; this.zoom = 1;
    this.resize(this.w, this.h, this.top, this.bottom);
  }
  toScreen(p) {
    return { x: this.tx + this.a * p.x + this.c * p.y, y: this.ty + this.b * p.x + this.d * p.y };
  }
  delta(dx, dy, factor = this.s) {
    return { x: (dx * this.cos + dy * this.sin) / factor, y: (dy * this.cos - dx * this.sin) / (factor * this.tilt) };
  }
  toWorld(x, y) {
    const p = this.delta(x - this.cx, y - this.cy);
    p.x += this.x; p.y += this.y;
    return p;
  }
  arrow(vx, vy) {
    return {
      x: (this.cos * vx - this.sin * vy * this.tilt) * this.arrowScale,
      y: (this.sin * vx + this.cos * vy * this.tilt) * this.arrowScale
    };
  }
  anchor(p, sx, sy, zoom = this.zoom) {
    this.follow = 0;
    this.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    const delta = this.delta(sx - this.cx, sy - this.cy, this.zoom * this.unit);
    this.x = p.x - delta.x; this.y = p.y - delta.y;
    this.basis();
  }
  zoomAt(zoom, sx = this.cx, sy = this.cy) {
    const tracking = this.follow && sx === this.cx && sy === this.cy ? this.follow : 0;
    this.anchor(this.toWorld(sx, sy), sx, sy, zoom);
    this.follow = tracking;
  }
  track(b) {
    this.follow = b.id; this.x = b.x; this.y = b.y; this.basis();
  }
  fit(items) {
    const far = this.zoom < .08;
    this.reset();
    if (!items.length) return 'all';
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const item of items) {
      const p = this.toScreen(item);
      const rad = Math.max(7, (item.r || 0) * 1.8 * this.s);
      l = Math.min(l, p.x - rad); r = Math.max(r, p.x + rad);
      t = Math.min(t, p.y - rad); b = Math.max(b, p.y + rad);
    }
    const full = this.toWorld((l + r) / 2, (t + b) / 2);
    const zoom = Math.min((this.w - 56) / (r - l), (this.h - this.top - this.bottom) / (b - t), 1);
    // A runaway comet can move the bounding box millions of units away.
    // A second tap at a very wide field returns to a useful local scale.
    if (zoom * .94 < MIN_ZOOM || (zoom * .94 < .08 && far)) {
      const primary = items.reduce((main, item) => item.m > main.m ? item : main);
      this.anchor(primary, this.cx, this.cy, 1);
      return 'primary';
    }
    if (zoom < .999 || l < 0 || r > this.w || t < this.top || b > this.h - this.bottom) {
      this.anchor(full, this.cx, this.cy, zoom * .94);
    }
    return this.zoom < .08 ? 'wide' : 'all';
  }
  save() {
    const { x, y, zoom, radius, follow } = this;
    return { x, y, zoom, radius, follow };
  }
  restore(state) {
    Object.assign(this, state);
    this.resize(this.w, this.h, this.top, this.bottom);
  }
}
