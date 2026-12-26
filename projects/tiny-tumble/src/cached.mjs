/*
 * Low-power path. Rasterize each matching 3D toy once, in memory, from the
 * same parametric geometry used by WebGL. The physics and hit test never
 * change. No external textures or canvas readback permissions are required.
 */
import { rgb, toyModel, trayModel } from './models.mjs';
import { meshFor } from './mesh.mjs';
import { clamp } from './math.mjs';

const primitives = new Map();
function bakeToy(parts, cam, k, originZ = 0) {
  const tris = [];
  let left = Infinity,
    right = -Infinity,
    bottom = -Infinity,
    top = Infinity;
  for (const p of parts) {
    const key = p.shape;
    if (!primitives.has(key)) primitives.set(key, meshFor(key, 2));
    const { data, index } = primitives.get(key);
    const v = new Float32Array(data.length);
    const c = Math.cos(p.a),
      s = Math.sin(p.a),
      r = p.r;
    for (let i = 0; i < data.length; i += 6) {
      let u = data[i] * (p.w * 0.5 - r) + data[i + 3] * r;
      let w = data[i + 1] * (p.h * 0.5 - r) + data[i + 4] * r;
      const x = p.x + c * u - s * w,
        y = p.y + s * u + c * w,
        z = p.z - originZ + data[i + 2] * (p.d * 0.5 - r) + data[i + 5] * r;
      const px = k * (cam.cy * x - cam.sy * z);
      const py = k * (cam.sp * cam.sy * x - cam.cp * y + cam.cy * cam.sp * z);
      v[i] = px;
      v[i + 1] = py;
      v[i + 2] = k * (x * cam.eye[0] + y * cam.eye[1] + z * cam.eye[2]);
      left = Math.min(left, px);
      top = Math.min(top, py);
      right = Math.max(right, px);
      bottom = Math.max(bottom, py);
      const nx = data[i + 3] / (r ? 1 : p.w),
        ny = data[i + 4] / (r ? 1 : p.h),
        nz = data[i + 5] / (r ? 1 : p.d);
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      v[i + 3] = (nx * c - ny * s) / len;
      v[i + 4] = (nx * s + ny * c) / len;
      v[i + 5] = nz / len;
    }
    tris.push({ v, index, col: rgb(p.color) });
  }
  left = Math.floor(left) - 2;
  top = Math.floor(top) - 2;
  const W = Math.ceil(right) - left + 2,
    H = Math.ceil(bottom) - top + 2,
    n = W * H;
  const depth = new Float32Array(n).fill(-1e5);
  const nx = new Float32Array(n),
    ny = new Float32Array(n),
    nz = new Float32Array(n);
  const colors = new Uint16Array(n);
  for (let m = 0; m < tris.length; m++) {
    const { v, index } = tris[m];
    for (let j = 0; j < index.length; j += 3) {
      const a = index[j] * 6,
        b = index[j + 1] * 6,
        c = index[j + 2] * 6;
      const x = v[a] - left,
        y = v[a + 1] - top;
      const dx1 = v[b] - v[a],
        dy1 = v[b + 1] - v[a + 1],
        dx2 = v[c] - v[a],
        dy2 = v[c + 1] - v[a + 1];
      const det = dx1 * dy2 - dx2 * dy1;
      if (det >= -0.000001) continue;
      const x0 = Math.ceil(x + Math.min(0, dx1, dx2)),
        x1 = Math.floor(x + Math.max(0, dx1, dx2));
      const y0 = Math.ceil(y + Math.min(0, dy1, dy2)),
        y1 = Math.floor(y + Math.max(0, dy1, dy2));
      const du = dy2 / det,
        dv = -dy1 / det;
      for (let py = y0; py <= y1; py++) {
        let u = (x0 - x) * du - ((py - y) * dx2) / det,
          t = (x0 - x) * dv + ((py - y) * dx1) / det;
        for (let px = x0; px <= x1; px++, u += du, t += dv) {
          if (u < -0.0001 || t < -0.0001 || u + t > 1.0001) continue;
          const f = 1 - u - t,
            i = py * W + px;
          const z = f * v[a + 2] + u * v[b + 2] + t * v[c + 2];
          if (z < depth[i]) continue;
          depth[i] = z;
          colors[i] = m;
          nx[i] = f * v[a + 3] + u * v[b + 3] + t * v[c + 3];
          ny[i] = f * v[a + 4] + u * v[b + 4] + t * v[c + 4];
          nz[i] = f * v[a + 5] + u * v[b + 5] + t * v[c + 5];
        }
      }
    }
  }
  const img = document.createElement('canvas');
  img.width = W;
  img.height = H;
  const ctx = img.getContext('2d');
  const raw = ctx.createImageData(W, H),
    pixels = raw.data;
  const dx = Math.max(2, Math.round(k * 0.048)),
    dy = W * dx;
  const [ex, ey, ez] = cam.eye;
  for (let i = 0; i < n; i++) {
    if (depth[i] < -1e4) continue;
    const len = 1 / Math.sqrt(nx[i] * nx[i] + ny[i] * ny[i] + nz[i] * nz[i] + 1e-7);
    const x = nx[i] * len,
      y = ny[i] * len,
      z = nz[i] * len;
    const d = Math.max(0, -x * 0.455 + y * 0.762 + z * 0.463);
    const eye = Math.max(0, ex * x + ey * y + ez * z),
      up = 0.5 + y * 0.5;
    const half = Math.max(0, -0.154 * x + 0.59 * y + 0.793 * z);
    // Small bevels and nearby details darken their contact edges.
    const ref = depth[i] + dx * 0.85;
    const occ = (depth[i - dx] > ref) + (depth[i + dx] > ref) + (depth[i - dy] > ref) + (depth[i + dy] > ref);
    const light = depth[i - dy - dx] > ref ? 0.56 : 1;
    const occl = 1 - 0.055 * occ;
    const spec = (0.32 * half ** 47 + 0.39 * half ** 151) * light;
    const rim = (1 - eye) ** 3 * (0.17 + 0.175 * up);
    const sky = 0.073 * Math.max(0, 1 - Math.abs(2 * y * eye - ey - 0.45) * 5.5);
    const add = spec + rim + sky + 0.039 * up * up;
    const color = tris[colors[i]].col;
    pixels[i * 4] = 255 * occl * (color[0] * (0.508 + 0.427 * up + 0.396 * d * light) + add);
    pixels[i * 4 + 1] = 255 * occl * (color[1] * (0.503 + 0.433 * up + 0.373 * d * light) + add);
    pixels[i * 4 + 2] = 255 * occl * (color[2] * (0.59 + 0.394 * up + 0.29 * d * light) + add * 1.02);
    pixels[i * 4 + 3] = 255;
  }
  ctx.putImageData(raw, 0, 0);
  return { img, left, top, k, originZ };
}

export class CachedStudio {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.cache = new Map();
    const stamp = document.createElement('canvas');
    stamp.width = 128;
    stamp.height = 128;
    const c = stamp.getContext('2d'),
      g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(71,35,47,.58)');
    g.addColorStop(0.42, 'rgba(82,41,31,.36)');
    g.addColorStop(1, 'rgba(89,42,33,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    this.spot = stamp;
  }
  load(pieces) {
    this.specs = pieces;
    this.sprites = null;
  }
  prepare(cam) {
    if (!this.board) this.board = bakeToy(trayModel(), cam, 85);
    this.sprites = this.specs.map(s => {
      const key = [s.skin, s.w, s.h, s.color, s.direction, !!s.round].join('~');
      if (this.cache.has(key)) return this.cache.get(key);
      const parts = toyModel(s);
      const rotor = parts.find(p => p.rate);
      const still = rotor ? parts.filter(p => !p.rate && p.z < rotor.z) : parts;
      const base = bakeToy(still, cam, 100);
      const moving = rotor
        ? bakeToy(
            parts.filter(p => p.rate || p.z >= rotor.z),
            cam,
            100,
            rotor.z
          )
        : null;
      const sprite = { base, moving, rate: rotor?.rate };
      if (this.cache.size >= 96) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(key, sprite);
      return sprite;
    });
  }
  draw(toys, cam, time, picked = -1) {
    if (!this.sprites) this.prepare(cam);
    const ctx = this.ctx,
      u = cam.unit,
      dpr = this.canvas.width / cam.w;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cam.w + 1, cam.h + 1);
    const stamp = (sprite, x, y, a, scale = 1) => {
      const [px, py] = cam.project(x, y, sprite.originZ);
      const f = (u / sprite.k) * scale;
      ctx.save();
      ctx.translate(px, py);
      // Conjugate rotation by the projected XY basis for a flat playfield.
      const c = Math.cos(a),
        s = Math.sin(a);
      const h = cam.cy,
        v = cam.cp,
        r = cam.sy * cam.sp;
      ctx.transform(c + (r * s) / v, (h * s) / v, (-(v + (r * r) / v) * s) / h, c - (r * s) / v, 0, 0);
      ctx.drawImage(sprite.img, sprite.left * f, sprite.top * f, sprite.img.width * f, sprite.img.height * f);
      ctx.restore();
    };
    stamp(this.board, 0, 0, 0);
    for (const p of toys) {
      if (!p.alive) continue;
      const [px, py] = cam.project(p.x, 0);
      const w = p.spec.w,
        h = p.spec.h;
      const height = p.spec.round ? h : Math.abs(w * Math.sin(p.a)) + Math.abs(h * Math.cos(p.a));
      const width = p.spec.round ? w : Math.abs(w * Math.cos(p.a)) + Math.abs(h * Math.sin(p.a));
      const gap = Math.max(0, p.y - height * 0.5);
      if (gap > 2) continue;
      const rx = u * (width * 0.7 + 0.22),
        ry = u * 0.37;
      ctx.globalAlpha = Math.max(0, 0.85 - 0.45 * gap);
      ctx.drawImage(this.spot, px - rx, py - ry, rx * 2, ry * 2);
    }
    ctx.globalAlpha = 1;
    const alive = toys
      .filter(p => p.alive)
      .sort((a, b) => (a.id === picked ? 1 : b.id === picked ? -1 : a.y - b.y || a.x - b.x));
    for (const p of alive) {
      const { base, moving, rate } = this.sprites[p.id];
      const scale = p.id === picked ? 1.048 : 1;
      stamp(base, p.x, p.y, p.a, scale);
      if (moving) stamp(moving, p.x, p.y, p.a + time * rate, scale);
    }
  }
}

// The editor buttons show actual toy models, not abstract shape names.
export function swatchModel(canvas, spec, cam) {
  const s = bakeToy(toyModel(spec), cam, 36);
  const k = Math.min(canvas.width / s.img.width, canvas.height / s.img.height);
  const w = s.img.width * k,
    h = s.img.height * k;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.drawImage(s.img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
}
