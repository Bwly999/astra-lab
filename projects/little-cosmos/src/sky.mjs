import { TAU, TRAIL_LEN, STEP, orbitInfo, strongest, colors, dist, speed, clamp, barycenter } from './dynamics.mjs';
import { EXIT, ZONES } from './challenges.mjs';
import { disk, seeded, drawSun, drawHole, drawPlanet, drawComet, starGlint, halo } from './atlas.mjs';

export function canvasScale(canvas, w, h, dpr) {
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
const typeNames = { planet: '行星', sun: '太阳', comet: '彗星', hole: '黑洞' };
const warmColor = '#ffd9a3';
const coldColor = '#9deaff';
const uiFont = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
export function backdrop(canvas, nebula, w, h, dpr) {
  const c = canvasScale(canvas, w, h, dpr);
  c.fillStyle = '#080b1b'; c.fillRect(0, 0, w, h);
  if (nebula.naturalWidth) {
    c.save(); c.translate(w / 2, h / 2);
    if (h > w) c.rotate(-Math.PI / 2);
    const len = Math.max(Math.max(w, h), Math.min(w, h) * 1.6);
    c.drawImage(nebula, -len * .5, -len * .3125, len, len * .625);
    c.restore();
  }
  const rng = seeded(19004714);
  const area = w * h;
  const stars = Math.round(area / 390);
  const hues = ['#c9c8ff', '#e5f5ff', '#ffffed', '#99ceff', '#ffc8a2'];
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < stars; ++i) {
    const x = rng() * w, y = rng() * h;
    const v = rng() ** 7, size = .29 + .72 * v + .27 * rng();
    const color = hues[Math.floor(rng() * hues.length)];
    c.globalAlpha = .18 + rng() * .44 + v * .38;
    if (v > .78) halo(c, x, y, size * 5.3, color, .52);
    disk(c, x, y, size, color);
  }
  c.globalAlpha = 1;
  const glints = [];
  for (let i = 0; i < Math.floor(8 + area / 59900); ++i) {
    glints.push({ x: rng() * w, y: rng() * h, r: 2.9 + rng() ** 2 * 5,
      color: hues[Math.floor(rng() * hues.length)], phase: rng() * TAU });
  }
  return glints;
}
function stroke(c, x, y, x2, y2, hue, width = 1) {
  c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2);
  c.strokeStyle = hue; c.lineWidth = width; c.stroke();
}
function orbit(c, cam, p, r) {
  const q = cam.toScreen(p);
  c.beginPath(); c.ellipse(q.x, q.y, cam.s * r, cam.s * r * cam.tilt, cam.rot, 0, TAU);
}
function band(c, cam, p, bounds, color) {
  const q = cam.toScreen(p);
  c.save();
  c.translate(q.x, q.y); c.rotate(cam.rot); c.scale(1, cam.tilt);
  c.fillStyle = color + '17';
  c.beginPath(); c.arc(0, 0, bounds[1] * cam.s, 0, TAU);
  c.arc(0, 0, bounds[0] * cam.s, 0, TAU, true); c.fill('evenodd');
  c.strokeStyle = color + '85'; c.lineWidth = 1;
  for (const r of bounds) { c.beginPath(); c.arc(0, 0, r * cam.s, 0, TAU); c.stroke(); }
  c.strokeStyle = color + '73'; c.setLineDash([3, 7]);
  c.beginPath(); c.arc(0, 0, (bounds[0] + bounds[1]) * .5 * cam.s, 0, TAU); c.stroke();
  c.restore();
}
function arrow(c, p, v, color, ghost = false) {
  const len = Math.hypot(v.x, v.y);
  if (len < 2) return;
  c.save();
  c.translate(p.x, p.y);
  c.rotate(Math.atan2(v.y, v.x));
  if (ghost) c.setLineDash([4, 5]);
  stroke(c, 0, 0, len - 5, 0, color, ghost ? 1.6 : 2.2);
  c.fillStyle = color; c.beginPath(); c.moveTo(len, 0);
  c.lineTo(len - 12, -5.5); c.lineTo(len - 9, 0); c.lineTo(len - 12, 5.5);
  c.closePath(); c.fill(); c.restore();
}
function textTag(c, title, x, y, color, size = 12) {
  c.save();
  c.font = '500 ' + size + 'px ' + uiFont; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color; c.shadowBlur = 5; c.shadowColor = '#010310';
  c.fillText(title, x, y); c.restore();
}
function gate(c, cam, p, title, color, t) {
  c.save();
  const q = cam.toScreen(p);
  orbit(c, cam, p, p.r);
  c.fillStyle = color + '1a'; c.fill();
  c.strokeStyle = color; c.lineWidth = 1.6; c.setLineDash([6, 5]); c.lineDashOffset = t * -10; c.stroke();
  c.setLineDash([]);
  halo(c, q.x, q.y, p.r * cam.s * .73, color, .31);
  c.strokeStyle = color; c.beginPath(); c.arc(q.x, q.y, 7, 0, TAU); c.stroke();
  disk(c, q.x, q.y, 2.1, color);
  const labelY = q.y - p.r * cam.s - 14;
  textTag(c, title, clamp(q.x, 34, cam.w - 34), labelY < cam.top - 12 ? q.y + p.r * cam.s + 16 : labelY, color);
  c.restore();
}

function challengeGuide(c, cam, trial, w, t, aiming) {
  if (!trial || trial.finished) return;
  const s = trial.spec;
  const ready = trial.phase === 'setup';
  c.save();
  if (s.band) band(c, cam, w.bodies[0], s.band, coldColor);
  if (s.id === 'trio') for (let i = 0; i < 3; ++i) {
    band(c, cam, w.bodies[0], ZONES[i], trial.lanes.includes(i) ? '#73f7b1' : coldColor);
  }
  if (s.zone && ready) gate(c, cam, s.zone, '第二颗太阳', coldColor, t);
  if (s.pad && ready) gate(c, cam, s.pad, aiming ? '' : '发射圈', coldColor, t);
  if (s.id === 'sling') {
    gate(c, cam, EXIT, '星门', warmColor, t);
    orbit(c, cam, w.bodies[0], 74);
    c.strokeStyle = trial.pass ? '#6ef0b9' : '#cf9bff'; c.setLineDash([5, 6]); c.lineWidth = 1.5; c.stroke();
  }
  if (s.id === 'binary' && !ready) {
    const p = cam.toScreen(barycenter(w.bodies));
    stroke(c, p.x - 4, p.y, p.x + 4, p.y, warmColor);
    stroke(c, p.x, p.y - 4, p.x, p.y + 4, warmColor);
    textTag(c, '质心', p.x, p.y + 16, warmColor, 10);
  }
  if (s.id === 'feast' && ready) {
    c.setLineDash([3, 6]);
    for (const b of w.bodies) {
      const from = cam.toScreen(b), to = cam.toScreen({ x: b.x + b.vx * 1.72, y: b.y + b.vy * 1.72 });
      stroke(c, from.x, from.y, to.x, to.y, '#c8e9ff85');
    }
  }
  if (s.id === 'hit') {
    const q = cam.toScreen(w.get(2));
    const r = w.get(2).r * cam.s + 8 + 2 * Math.sin(t * 2);
    c.beginPath(); c.arc(q.x, q.y, r, 0, TAU); c.strokeStyle = warmColor; c.lineWidth = 1.4; c.stroke();
    textTag(c, '目标', q.x, q.y - r - 12, warmColor);
  }
  if (trial.hints && ready) {
    if (s.aim) {
      const start = cam.toScreen(s.pad), v = cam.arrow(s.aim.x, s.aim.y);
      arrow(c, start, v, '#ffe6ac', true);
      const x = start.x + v.x, y = start.y + v.y;
      c.setLineDash([]); c.lineWidth = 1.2; c.strokeStyle = warmColor;
      c.beginPath(); c.arc(x, y, 11 + 2 * Math.sin(t * 3), 0, TAU); c.stroke();
    } else if (s.spot) {
      const p = cam.toScreen(s.spot);
      starGlint(c, p.x, p.y, 15, warmColor);
    }
  }
  c.restore();
}

function trail(c, cam, b, crowded, bodies) {
  const t = b.trail;
  if (!t || t.count < 2) return;
  if (b.type === 'sun' && speed(b) < 1.4 && t.count < 50) return;
  const info = orbitInfo(b, strongest(bodies, b));
  const limit = b.role === 'choreography' ? 156 : info ? Math.max(50, Math.round(info.period * 1.035 / (7 * STEP))) : TRAIL_LEN;
  const length = Math.min(t.count, limit, b.type === 'comet' ? 194 : TRAIL_LEN);
  const start = t.end + TRAIL_LEN - length;
  const layers = crowded ? 4 : 16;
  const a = cam.a, m = cam.b, n = cam.c, d = cam.d, tx = cam.tx, ty = cam.ty;
  c.save();
  c.strokeStyle = colors[b.style];
  c.lineJoin = 'round';
  for (let k = 0; k < layers; ++k) {
    const first = Math.floor(length * k / layers);
    const stop = Math.floor(length * (k + 1) / layers);
    if (first === stop) continue;
    const f = (k + 1) / layers;
    c.globalAlpha = (crowded ? .55 : 1) * (.115 + .29 * f + .4 * f ** 6);
    c.lineWidth = .78 + .74 * f ** 5;
    if (b.role === 'choreography' && !crowded) {
      c.globalAlpha = .38 + .55 * f;
      c.lineWidth = 1.15 + .58 * f ** 3;
    }
    c.beginPath();
    for (let i = first; i <= stop; i += crowded && i + 3 <= stop ? 3 : 1) {
      const idx = ((start + i) % TRAIL_LEN) * 2;
      const x = i < length ? t.data[idx] : b.x;
      const y = i < length ? t.data[idx + 1] : b.y;
      const sx = tx + a * x + n * y, sy = ty + m * x + d * y;
      if (i === first) c.moveTo(sx, sy); else c.lineTo(sx, sy);
    }
    c.stroke();
  }
  c.restore();
}

function grains(c, cam, w) {
  c.save(); c.globalCompositeOperation = 'lighter';
  const s = clamp(Math.sqrt(cam.s), .71, 2.2);
  const batches = w.dust.length > 160 ? new Map() : null;
  for (const p of w.dust) {
    const q = cam.toScreen(p);
    if (q.x < -4 || q.y < -4 || q.x > cam.w + 4 || q.y > cam.h + 4) continue;
    const hue = colors[p.style];
    const r = clamp(p.size * s * .64, .5, 2.1);
    c.globalAlpha = (p.source === 'belt' ? .47 : .85) * (p.life < 0 ? 1 : Math.min(1, p.life));
    if (p.source === 'impact' || p.source === 'paint') {
      const old = cam.toScreen({ x: p.ox, y: p.oy });
      if (batches && p.source === 'paint' && p.life > 1) {
        let path = batches.get(hue);
        if (!path) { path = new Path2D(); batches.set(hue, path); }
        path.moveTo(old.x, old.y); path.lineTo(q.x, q.y);
      } else stroke(c, old.x, old.y, q.x, q.y, hue + '9a', r);
    }
    if (r > .92) halo(c, q.x, q.y, r * 4.8, hue, .48);
    c.fillStyle = hue; c.fillRect(q.x - r * .8, q.y - r * .8, r * 1.6, r * 1.6);
  }
  if (batches) {
    c.globalAlpha = .51; c.lineWidth = clamp(.78 * s, .65, 1.4);
    for (const [hue, path] of batches) { c.strokeStyle = hue; c.stroke(path); }
  }
  c.restore();
}

export function radiusOnScreen(b, cam) {
  return Math.max(b.type === 'comet' ? 2.8 : b.type === 'planet' ? 4.5 : 7, b.r * cam.s);
}
function lightAngle(cam, w, b, q) {
  const stars = w.bodies.filter(item => item.type === 'sun' && b !== item);
  const focus = strongest(stars, b) || strongest(w.bodies, b);
  if (!stars.length && focus && focus.m < .1 * b.m) return -2.35;
  if (!focus) return -2.35;
  const from = cam.toScreen(focus);
  return Math.atan2(from.y - q.y, from.x - q.x);
}

function renderBody(c, cam, w, b, t, nucleus) {
  const r = radiusOnScreen(b, cam);
  const q = cam.toScreen(b);
  const margin = Math.max(120, r * 6);
  if (q.x < -margin || q.y < -margin || q.x > cam.w + margin || q.y > cam.h + margin) return;
  c.save();
  c.translate(q.x, q.y);
  if (b.type === 'sun') drawSun(c, r, b.style, t + b.id * 1.31);
  if (b.type === 'hole') drawHole(c, r, t);
  if (b.type === 'planet') drawPlanet(c, r, b.style, lightAngle(cam, w, b, q), t, b.id);
  if (b.type === 'comet') {
    const v = cam.arrow(b.vx, b.vy);
    const anti = lightAngle(cam, w, b, q) + Math.PI;
    const drive = Math.atan2(-v.y, -v.x);
    const angle = Math.atan2(Math.sin(drive) + .4 * Math.sin(anti), Math.cos(drive) + .4 * Math.cos(anti));
    drawComet(c, r, angle, t, clamp(r * (13 + Math.sqrt(speed(b))), 25, cam.w * .48), nucleus);
  }
  c.restore();
}

function labelBodies(c, cam, bodies, selected, enabled, trial) {
  const drawn = [];
  const small = cam.w < 590 || cam.h < 520;
  const fontSize = small ? 10.8 : 12;
  c.save(); c.font = '500 ' + fontSize + 'px ' + uiFont; c.textBaseline = 'middle';
  for (const b of bodies) {
    const p = cam.toScreen(b), r = radiusOnScreen(b, cam);
    const focus = selected === b.id || cam.follow === b.id;
    if (focus) {
      c.save(); c.strokeStyle = '#fffaffd6'; c.lineWidth = 1.3;
      for (let k = 0; k < 4; ++k) {
        const a = k * Math.PI / 2 + .28;
        c.beginPath(); c.arc(p.x, p.y, r + 8, a, a + .86); c.stroke();
      }
      c.restore();
    }
    if ((!enabled || trial || bodies.length > 12) && !focus) continue;
    if (b.type === 'comet' && !focus && bodies.length > 4) continue;
    const title = b.name || typeNames[b.type] + ' ' + b.id;
    const width = c.measureText(title).width;
    const extent = r * (b.type === 'hole' ? 2.05 : 1.05) + (small ? 13 : 18);
    const sign = p.x > cam.cx + cam.w * .25 ? -1 : 1;
    const offsets = [[sign, -1], [-sign, -1], [sign, 1], [-sign, 1]];
    for (const [xdir, ydir] of offsets) {
      const endX = p.x + xdir * extent * .69;
      const y = p.y + ydir * extent * .75;
      const center = endX + xdir * (width / 2 + 11);
      if (center - width / 2 < 10 || center + width / 2 > cam.w - 10 || y < cam.top - 8 || y > cam.h - cam.bottom + 12) continue;
      if (drawn.some(q => Math.abs(q.x - center) < (q.w + width) * .5 + 9 && Math.abs(q.y - y) < 16)) continue;
      if (bodies.some(other => other !== b && dist(cam.toScreen(other), { x: center, y }) < radiusOnScreen(other, cam) + width * .5 + 6)) continue;
      drawn.push({ x: center, w: width, y });
      c.strokeStyle = '#d8e7ff73'; c.lineWidth = .8; c.beginPath();
      c.moveTo(p.x + xdir * (r + 4) * .69, p.y + ydir * (r + 4) * .75);
      c.lineTo(endX, y); c.lineTo(endX + xdir * 6, y); c.stroke();
      c.textAlign = 'center'; c.fillStyle = focus ? '#ffffff' : '#dee7ffdf';
      c.shadowColor = '#020420'; c.shadowBlur = 5;
      c.fillText(title, center, y); c.shadowBlur = 0;
      break;
    }
  }
  c.restore();
}

function drawForecast(c, cam, w, draft, t, nucleus) {
  if (draft?.points) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const rng = seeded(5237);
    for (const p of draft.points) {
      const q = cam.toScreen(p);
      halo(c, q.x, q.y, 14, colors[draft.hue], .34);
      for (let k = 0; k < 10; ++k) {
        const r = 13 * Math.sqrt(rng()), a = rng() * TAU;
        disk(c, q.x + r * Math.cos(a), q.y + r * Math.sin(a), .55 + rng(), colors[draft.hue]);
      }
    }
    c.restore();
    return;
  }
  if (!draft?.plan) return;
  const { plan, request, good } = draft;
  const color = good ? '#91ffd2' : plan.collision || plan.check ? '#ff9280' : '#b4f4ff';
  const at = cam.toScreen(plan.start);
  c.save();
  for (const path of plan.paths) {
    c.save();
    const lead = plan.id === path.id;
    const points = path.points;
    c.beginPath();
    for (let j = 0; j < points.length; j += 2) {
      const x = points[j], y = points[j + 1];
      const sx = cam.tx + cam.a * x + cam.c * y, sy = cam.ty + cam.b * x + cam.d * y;
      if (j === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
    }
    c.strokeStyle = lead ? color : '#ffde95';
    c.globalAlpha = lead ? .88 : .72; c.lineWidth = lead ? 1.75 : 1.35;
    c.setLineDash(lead ? [5, 5] : [3, 6]);
    c.lineDashOffset = -t * 8;
    c.stroke();
    if (path.hit) {
      const p = cam.toScreen(path.hit);
      c.setLineDash([]); c.lineWidth = 2;
      c.beginPath(); c.arc(p.x, p.y, 10, 0, TAU); c.stroke();
      stroke(c, p.x - 4, p.y - 4, p.x + 4, p.y + 4, color, 1.6);
      stroke(c, p.x - 4, p.y + 4, p.x + 4, p.y - 4, color, 1.6);
    }
    c.restore();
  }
  if (!request.edit) {
    c.globalAlpha = .78;
    renderBody(c, cam, w, plan.start, t, nucleus);
  }
  c.globalAlpha = 1;
  const radius = radiusOnScreen(plan.start, cam);
  c.strokeStyle = color; c.lineWidth = 1.3; c.beginPath(); c.arc(at.x, at.y, radius + 5, 0, TAU); c.stroke();
  const v = cam.arrow(plan.start.vx, plan.start.vy);
  arrow(c, at, v, color);
  c.restore();
}

export class Sky {
  constructor(space, sky, camera, nebula, nucleus) {
    this.foreground = space; this.background = sky;
    this.cam = camera; this.nebula = nebula; this.nucleus = nucleus;
    this.marks = []; this.glints = [];
    this.frameTime = 0;
    this.reduced = false;
  }
  resize(scale = 2, foregroundOnly = false) {
    const { w, h } = this.cam;
    const pixelRatio = Math.min(devicePixelRatio || 1, scale, Math.sqrt(3700000 / (w * h)));
    this.c = canvasScale(this.foreground, w, h, pixelRatio);
    if (!foregroundOnly) this.glints = backdrop(this.background, this.nebula, w, h, Math.min(pixelRatio, 1.75));
  }
  mark(p, hue, kind, radius = 1) {
    this.marks.push({ x: p.x, y: p.y, hue, kind, radius, t: this.frameTime });
    if (this.marks.length > 24) this.marks.shift();
  }
  effects(t) {
    const { cam, c } = this;
    this.marks = this.marks.filter(mark => t - mark.t < 1.65);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const mark of this.marks) {
      const age = (t - mark.t) / (mark.kind === 'place' ? .67 : 1.6);
      if (age >= 1) continue;
      const p = cam.toScreen(mark);
      const radius = Math.max(5, mark.radius * cam.s);
      const progress = mark.kind === 'sink' ? (1 - age) ** 3 : 1 - (1 - age) ** 3;
      const extent = radius + progress * (mark.kind === 'place' ? 26 : 90);
      c.globalAlpha = (1 - age) ** 2 * .91;
      c.strokeStyle = mark.hue; c.lineWidth = 1.9 - age;
      c.beginPath(); c.arc(p.x, p.y, extent, 0, TAU); c.stroke();
      if (mark.kind !== 'place' && !this.reduced) {
        halo(c, p.x, p.y, extent * 1.77, mark.hue, .96);
        if (age < .22) starGlint(c, p.x, p.y, radius * 3.8 * (1 - age * 4), '#fff6d4');
        for (let i = 0; i < 24; ++i) {
          const a = i * 2.4 + age * .1, d = extent * (i % 6 + 1) * .21;
          const u = Math.cos(a), v = Math.sin(a);
          stroke(c, p.x + d * u, p.y + d * v, p.x + d * u * .88, p.y + d * v * .88,
            i % 3 ? mark.hue : '#ffead8', 1.25);
        }
      }
    }
    c.restore();
  }
  draw(state, time, draft = null, fxTime = time) {
    const { world: w, trial, trails, selected, labels } = state;
    const { cam, c } = this;
    this.frameTime = fxTime;
    const t = this.reduced ? 0 : time;
    c.clearRect(0, 0, cam.w, cam.h);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const g of this.glints) {
      c.globalAlpha = .56 + .19 * Math.sin(t * .94 + g.phase);
      starGlint(c, g.x, g.y, g.r, g.color);
    }
    c.restore();
    challengeGuide(c, cam, trial, w, t, !!draft);
    if (trails) for (const b of w.bodies) trail(c, cam, b, w.bodies.length > 14, w.bodies);
    grains(c, cam, w);
    const order = w.bodies.slice().sort((a, b) => a.y - b.y);
    for (const b of order) renderBody(c, cam, w, b, t, this.nucleus);
    this.effects(fxTime);
    if (!state.theater) labelBodies(c, cam, w.bodies, selected, labels, trial);
    drawForecast(c, cam, w, draft, t, this.nucleus);
  }
}
