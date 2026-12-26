import { PALETTE } from './levels.mjs';
import { clamp, rng, TAU } from './math.mjs';
import { DT } from './physics.mjs';
import { GRID_H, GRID_W, dimensions } from './workshop.mjs';

const colors = ['#ffcf27', '#ff6854', '#42d9ea', '#48d99f', '#ff84c1', '#fff4be'];
function sparkle(ctx, x, y, r, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8,
      l = r * (i % 2 ? 0.28 : 1);
    ctx.lineTo(Math.sin(a) * l, Math.cos(a) * l);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function ring(ctx, x, y, r, color, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function grid(ctx, cam, work) {
  const u = cam.unit;
  const [x, y] = cam.project(0, 0, 0.67);
  ctx.save();
  ctx.transform(u * cam.cy, u * cam.sy * cam.sp, 0, -u * cam.cp, x, y);
  const left = -GRID_W / 2;
  ctx.fillStyle = '#1c5e8733';
  ctx.fillRect(left, 0, GRID_W, GRID_H);
  ctx.strokeStyle = '#ffffff9c';
  ctx.lineWidth = 1 / u;
  ctx.beginPath();
  for (let j = 0; j <= GRID_W; j++) {
    ctx.moveTo(left + j, 0);
    ctx.lineTo(left + j, GRID_H);
  }
  for (let j = 0; j <= GRID_H; j++) {
    ctx.moveTo(left, j);
    ctx.lineTo(-left, j);
  }
  ctx.stroke();
  ctx.strokeStyle = '#eefaff';
  ctx.lineWidth = 2 / u;
  ctx.strokeRect(left, 0, GRID_W, GRID_H);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const p of work.blocks) {
    const [w, h] = dimensions(p);
    ctx.fillRect(p.x - w / 2 - 0.02, p.y - h / 2 - 0.02, w + 0.04, h + 0.04);
  }
  ctx.globalCompositeOperation = 'source-over';
  const ghost = work.ghost;
  if (ghost) {
    const { piece: p, ok } = ghost;
    const [w, h] = dimensions(p);
    ctx.fillStyle = ok ? '#' + PALETTE[p.color] + 'ae' : '#ff656598';
    ctx.strokeStyle = ok ? '#fffaca' : '#fb2e43';
    ctx.lineWidth = 3 / u;
    ctx.beginPath();
    if (p.round) ctx.arc(p.x, p.y, w / 2, 0, TAU);
    else ctx.rect(p.x - w / 2, p.y - h / 2, w, h);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Reconstructed analytically from event time and seed, so chips and glints
// rewind with the scrubber. Each chip has its own floor bounce and spin.
function burst(ctx, cam, event, age) {
  const t = age,
    u = cam.unit;
  const jump = event.type === 'jump';
  const many = jump ? 26 : 17;
  const random = rng(event.seed * 712);
  const [x, y] = cam.project(event.x, event.y, 0.79);
  if (t < 0.32) {
    const q = t / 0.32;
    ctx.globalAlpha = 1 - q;
    ring(ctx, x, y, u * (0.21 + Math.sqrt(q) * (jump ? 2.15 : 1.17)), '#fffdd7', u * (0.03 + 0.106 * (1 - q)));
  }
  for (let i = 0; i < many; i++) {
    const a = (TAU * (i + random() * 0.6)) / many;
    const vx = Math.cos(a) * (1.3 + random() * 3.7) * (jump ? 1.62 : 1);
    const vy = Math.sin(a) * 5.8 + 3.7;
    const g = 14;
    const hit = (vy + Math.sqrt(vy * vy + 4 * g * event.y)) / (2 * g);
    let h = event.y + vy * t - g * t * t;
    if (t > hit) {
      const d = t - hit;
      h = Math.max(0, (2 * g * hit - vy) * 0.37 * d - g * d * d);
    }
    const [px, py] = cam.project(event.x + vx * t, h, 1.08 + random() * 0.66);
    const life = 0.46 + 0.49 * random(),
      size = (0.081 + 0.163 * random()) * u;
    const spin = random() * TAU + t * vx * 3.5;
    if (t >= life) continue;
    ctx.globalAlpha = clamp((life - t) * 3.8, 0, 1);
    if (i % 4 === 0) sparkle(ctx, px, py, size * 1.21, spin, '#fff9b0');
    else {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(spin);
      ctx.fillStyle = '#773e3b80';
      ctx.fillRect(-size * 0.5, -size * 0.213, size, size * 0.82);
      ctx.fillStyle = i % 3 === 0 || jump ? colors[i % colors.length] : '#' + PALETTE[event.color];
      ctx.fillRect(-size * 0.5, -size * 0.39, size, size * 0.78);
      ctx.fillStyle = '#ffffff80';
      ctx.fillRect(-size * 0.5, -size * 0.39, size, size * 0.21);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function effects(ctx, app, view) {
  const { cam, session } = app;
  const u = cam.unit;
  const tags = [];
  let points = 0,
    flashes = 0;
  for (let i = session.effects.length - 1; i >= 0; i--) {
    const e = session.effects[i],
      age = view.time - e.t;
    if (age < 0) continue;
    if (age > 1.15) break;
    const [x, y] = cam.project(e.x, e.y, 0.96);
    if (e.type === 'point') {
      if (++points > 7 || age > 0.69) continue;
      const size = clamp(u * 0.525, 13, 23);
      const py = y - u * 0.54 - age * size * 2.56;
      if (tags.some(([a, b]) => Math.abs(a - x) < size * 3.4 && Math.abs(b - py) < size * 1.45)) continue;
      tags.push([x, py]);
      ctx.globalAlpha = clamp((0.69 - age) * 5, 0, 1);
      ctx.font = '1000 ' + size + 'px system-ui,sans-serif';
      ctx.lineWidth = size * 0.254;
      ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#184064';
      ctx.fillStyle = '#fff785';
      ctx.strokeText('+100', x, py);
      ctx.fillText('+100', x, py);
      ctx.globalAlpha = 1;
    } else if (e.type === 'pop' || e.type === 'jump') {
      burst(ctx, cam, e, age);
    } else if (age < 0.21 && e.value > 4 && ++flashes <= 9) {
      ctx.globalAlpha = 1 - age / 0.21;
      for (let j = 0; j < 3; j++) {
        const a = (TAU * j) / 3 + e.seed * 0.46;
        const len = u * (0.12 + age * 1.97);
        sparkle(ctx, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.139 * u, a, '#fffbdc');
      }
      ctx.globalAlpha = 1;
    }
  }
  if (session.won) {
    const t = view.time - session.firstWin * DT;
    if (t >= 0 && t < 1.84) {
      const random = rng(972);
      ctx.globalAlpha = clamp((1.84 - t) * 2, 0, 1);
      for (let i = 0; i < 81; i++) {
        const x = cam.w * (0.5 + (random() - 0.5) * t * 1.93);
        const y = cam.h * (0.41 - random() * 0.9 * t + 0.72 * t * t);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 7 + random() * TAU);
        ctx.fillStyle = colors[i % 6];
        ctx.fillRect(-4, -2, 9, 5);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }
}

export function drawOverlay(app, view) {
  const { pen: ctx, cam, work, mode, session, still, physTime } = app;
  const scale = app.input.width / cam.w;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, cam.w + 2, cam.h + 2);
  if (app.stage === 5) {
    const r = rng(613);
    for (let i = 0; i < 32; i++) {
      const x = r() * cam.w,
        y = r() * cam.h * 0.47;
      if (Math.abs(x - cam.w / 2) < cam.unit * 4.65 && y > cam.pad) continue;
      sparkle(ctx, x, y, 2 + r() * 2.8, 0, '#fffacfce');
    }
  }
  if (mode === 'edit') grid(ctx, cam, work);
  else {
    if (!still) {
      effects(ctx, app, view);
      if (view.steps === 0 && mode === 'play') {
        const special = view.toys.find(p => p.alive && p.spec.skin === 'star');
        if (special) {
          const a = physTime * 2.7;
          const [x, y] = cam.project(special.x, special.y, 0.93);
          const r = Math.min(special.spec.w, special.spec.h) * cam.unit * 0.517;
          for (let i = 0; i < 3; i++) {
            const f = a * 0.41 + (i * TAU) / 3;
            sparkle(
              ctx,
              x + Math.cos(f) * r,
              y + Math.sin(f) * r,
              Math.max(0, Math.sin(a + i * 2.1)) * 7 + 2,
              f,
              '#ffffdf'
            );
          }
        }
      }
    }
    const drag = session.world.drag;
    if (drag && mode !== 'replay') {
      const [ax, ay] = cam.project(drag.p.x, drag.p.y, 0.86),
        [bx, by] = cam.project(drag.x, drag.y, 0.63);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffe458';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ring(ctx, bx, by, 12, '#fff', 3);
    }
  }
}
