import { clamp, lerp } from './math.mjs';
import { bounds } from './levels.mjs';
import { contains } from './physics.mjs';

// Slightly overhead orthographic view. Projecting an interaction back onto
// the front of a toy (not its centre) matters most on a narrow phone.
export class Camera {
  constructor() {
    this.yaw = 0.192;
    this.pitch = 0.256;
    this.sy = Math.sin(this.yaw);
    this.cy = Math.cos(this.yaw);
    this.sp = Math.sin(this.pitch);
    this.cp = Math.cos(this.pitch);
    this.right = [this.cy, 0, -this.sy];
    this.up = [-this.sy * this.sp, this.cp, -this.cy * this.sp];
    this.eye = [this.sy * this.cp, this.sp, this.cy * this.cp];
    this.fit = { top: 11, side: 5 };
    this.home();
  }
  home() {
    this.zoom = this.targetZoom = 1;
    this.panX = this.panY = 0;
    this.auto = true;
    this.extent = 1;
  }
  level(pieces, build) {
    this.fit = build ? { top: 14, side: 6.1 } : bounds(pieces);
    this.home();
  }
  size(w, h, top, bottom, left = 0, right = 0) {
    this.w = w;
    this.h = h;
    this.pad = top;
    this.end = h - bottom;
    const room = Math.max(80, this.end - this.pad);
    const { top: height, side } = this.fit;
    const lift = Math.max(7.5, height) * this.cp + 0.64;
    const span = Math.max(10.77, side * 2 + 1.05);
    // In a narrow landscape window the tools sit beside the toys. Shift
    // the playfield only as far as needed to keep its controls reachable.
    const available = Math.max(80, w - left - right);
    this.fitUnit = Math.min(available / span, room / (lift + 2.28));
    const radius = (this.fitUnit * span) / 2;
    this.center = clamp(w / 2, left + radius, w - right - radius);
    this.safeWidth = 2 * Math.min(this.center - left, w - right - this.center);
    const free = Math.max(0, room - (lift + 2.28) * this.fitUnit);
    this.base = this.pad + lift * this.fitUnit + free * 0.575;
    this.pivot = (this.end + this.pad) / 2;
    this.constrain();
  }
  get unit() {
    return this.fitUnit * this.zoom;
  }
  get cx() {
    return this.center + this.panX;
  }
  get cy0() {
    return this.pivot + (this.base - this.pivot) * this.zoom + this.panY;
  }
  project(x, y, z = 0) {
    return [
      this.cx + (x * this.cy - z * this.sy) * this.unit,
      this.cy0 - (y * this.cp - x * this.sy * this.sp - z * this.cy * this.sp) * this.unit,
    ];
  }
  unproject(sx, sy, z = 0.63) {
    const x = ((sx - this.cx) / this.unit + z * this.sy) / this.cy;
    return [x, ((this.cy0 - sy) / this.unit + x * this.sy * this.sp + z * this.cy * this.sp) / this.cp];
  }
  pick(toys, sx, sy, fat = 0) {
    const [x, y] = this.unproject(sx, sy);
    const fuzzy = Math.min(0.34, fat / this.unit);
    let hit = null,
      best = Infinity;
    for (const p of toys) {
      if (!p.alive || !contains(p, x, y, fuzzy)) continue;
      const dx = x - p.x,
        dy = y - p.y;
      const dist = Math.hypot(dx / p.rx, dy / p.ry);
      const priority = (contains(p, x, y) ? 0 : 3) + dist;
      if (priority < best) {
        hit = p;
        best = priority;
      }
    }
    return hit;
  }
  adjust(x, y, zoom, dx = 0, dy = 0) {
    this.auto = false;
    const next = clamp(zoom, 0.67, 2.65);
    const k = next / this.zoom;
    this.panX += dx + (x - this.cx) * (1 - k);
    this.panY += dy + (y - this.pivot - this.panY) * (1 - k);
    this.zoom = next;
    this.constrain();
  }
  constrain() {
    const limX = Math.max(0, 7.8 * this.unit - this.w * 0.22);
    const limY = Math.max(0, 8.6 * this.unit - (this.end - this.pad) * 0.2);
    this.panX = clamp(this.panX, -limX, limX);
    this.panY = clamp(this.panY, -limY, limY);
  }
  follow(toys, dt) {
    if (!this.auto) return false;
    // Only widen during a run. Never chase individual falling toys.
    let reach = 0,
      high = 0;
    for (const p of toys) {
      if (!p.alive) continue;
      reach = Math.max(reach, Math.abs(p.x) + p.dx);
      high = Math.max(high, p.y + p.dy);
    }
    const zH =
      (this.pivot - this.pad) / Math.max(1, (high + 0.28) * this.fitUnit * this.cp - (this.base - this.pivot));
    const zW = this.safeWidth / ((Math.min(7.63, reach) * 2 + 0.49) * this.fitUnit);
    this.targetZoom = Math.max(0.68, Math.min(this.targetZoom, zW, zH));
    if (Math.abs(this.zoom - this.targetZoom) < 0.0004) return false;
    this.zoom = lerp(this.zoom, this.targetZoom, 1 - Math.exp(-dt * 7));
    return true;
  }
}
