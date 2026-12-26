// Node 18+ with no packages. Set STRESS=1 for repeatable grab-and-throw fuzz.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { rng } from '../src/math.mjs';
import { EDGE, ROOF, DT, LIMIT, ToyWorld } from '../src/physics.mjs';
import { Session, CLIP } from '../src/game.mjs';
import { LEVELS, PALETTE } from '../src/levels.mjs';
import { Camera } from '../src/camera.mjs';
import { meshFor } from '../src/mesh.mjs';
import { toyModel, trayModel } from '../src/models.mjs';
import { BRUSHES, SWATCHES, Workshop, drawingCode, readDrawing, sampleDrawing } from '../src/workshop.mjs';

const shots = [[0], [10], [12], [0, 10], [2], [1, 9], [1, 13]];
let checks = 0;
const start = performance.now();
function group(name, fn) {
  fn();
  console.log('ok', ++checks, name);
}
function settle(game, cap = 2400) {
  let i = 0;
  while (game.active && i++ < cap) game.tick();
  assert.ok(!game.active, 'session should rest in ' + cap + ' ticks');
}
function checkTray(world) {
  for (const p of world.toys) {
    if (!p.alive) continue;
    assert.ok(Number.isFinite(p.x + p.y + p.a + p.u + p.v + p.spin), 'all numbers are finite');
    assert.ok(Math.abs(p.x) < EDGE + 0.05 && p.y > -0.05 && p.y < ROOF + 0.05, 'centre out of tray');
    assert.ok(p.dx > 0 && p.dy > 0 && Math.abs(p.c * p.c + p.s * p.s - 1) < 1e-6);
  }
}
group('stage bounds, legal starting positions and no idle scoring', () => {
  assert.ok(LEVELS.length >= 5);
  for (const l of LEVELS) {
    assert.ok(l.pieces.length <= LIMIT && l.target > 0 && l.target <= l.pieces.length);
    assert.ok(l.gold > 0 && l.gold < l.silver && l.silver < l.target);
    const s = new Session(l);
    checkTray(s.world);
    for (const p of s.world.toys) {
      assert.ok(p.x - p.dx >= -EDGE && p.x + p.dx <= EDGE && p.y - p.dy >= -1e-6 && p.y + p.dy <= ROOF);
      for (const q of s.world.toys.slice(p.id + 1)) {
        assert.ok(
          Math.abs(p.x - q.x) >= p.dx + q.dx - 1e-5 || Math.abs(p.y - q.y) >= p.dy + q.dy - 1e-5,
          l.name + ' initial overlap ' + p.id + ',' + q.id
        );
      }
    }
    s.world.wake();
    settle(s);
    assert.equal(s.score, 0);
    assert.equal(s.won, 0);
  }
});
group('stable 12-cell flat stack and rolling bead rebound', () => {
  const tower = new ToyWorld(Array.from({ length: 12 }, (_, i) => ({ x: 0, y: i + 0.5, w: 1, h: 1 })));
  tower.wake();
  for (let i = 0; i < 600; i++) tower.tick();
  assert.ok(tower.resting && tower.toys.at(-1).y > 11.35 && Math.abs(tower.toys.at(-1).x) < 0.1);
  const ball = new ToyWorld([{ x: 0, y: 5, w: 1, h: 1, round: true }]);
  ball.wake();
  let jumped = false;
  for (let i = 0; i < 630; i++) {
    ball.tick();
    if (ball.toys[0].v > 3) jumped = true;
  }
  assert.ok(jumped && ball.resting);
});
group('every level has a touch-only three-star solution', () => {
  for (const l of LEVELS) {
    const events = [];
    const s = new Session(l, (k, v) => events.push(k));
    for (const i of shots[l.id]) {
      assert.ok(s.tap(i));
      assert.equal(s.tap(i), false);
      settle(s);
    }
    assert.equal(s.won, 3, l.name);
    assert.equal(s.steps, shots[l.id].length);
    assert.ok(s.freed >= l.target && s.score === s.freed * 100);
    assert.equal(events.filter(e => e === 'win').length, 1);
    assert.equal(s.freed, s.world.toys.filter(p => p.lit).length);
  }
});
group('every single toy can be tapped, unique point awards and varied outcomes', () => {
  let total = 0;
  for (const l of LEVELS) {
    const achieved = new Set();
    for (let id = 0; id < l.pieces.length; id++) {
      const s = new Session(l);
      assert.ok(s.tap(id));
      settle(s);
      checkTray(s.world);
      assert.ok(s.score > 0 && s.score <= l.pieces.length * 100);
      assert.equal(s.freed, s.world.toys.filter(p => p.lit).length);
      achieved.add(s.score);
      total++;
    }
    assert.ok(achieved.size >= 3);
  }
  console.log('    unique tap cases', total);
});
group('a single tile never scores twice, all star tiers and no move lockout', () => {
  const l = {
    ...LEVELS[0],
    target: 4,
    gold: 2,
    silver: 3,
    pieces: [-3, -1, 1, 3].map(x => ({ x, y: 0.5, w: 1, h: 1, skin: 'brick' })),
  };
  for (const rating of [1, 2, 3]) {
    const s = new Session({ ...l, target: 5 - rating });
    for (let i = 0; i < 4; i++) {
      s.tap(i);
      settle(s);
    }
    assert.equal(s.won, rating);
    assert.equal(s.score, 400);
    assert.ok(!s.world.toys.some(p => p.alive));
  }
  const s = new Session(l);
  s.grab(0, -3, 0.5);
  s.move(-3, 4);
  for (let i = 0; i < 40; i++) s.tick();
  s.letGo();
  assert.equal(s.score, 100);
  s.tap(0);
  assert.equal(s.score, 100);
});
group('undo during a tumble reconstructs solver and point history', () => {
  for (const l of LEVELS) {
    const a = new Session(l),
      b = new Session(l);
    a.tap(shots[l.id][0]);
    b.tap(shots[l.id][0]);
    for (let i = 0; i < 49; i++) {
      a.tick();
      b.tick();
    }
    const spare = a.world.toys.find(p => p.alive);
    a.tap(spare.id);
    for (let i = 0; i < 44; i++) a.tick();
    assert.ok(a.undo());
    assert.deepEqual(a.world.snapshot(), b.world.snapshot());
    for (let i = 0; i < 140; i++) {
      a.tick();
      b.tick();
    }
    assert.deepEqual(a.world.snapshot(), b.world.snapshot());
    assert.deepEqual([a.score, a.won, a.clock, a.best], [b.score, b.won, b.clock, b.best]);
    a.undo();
    assert.equal(a.steps, 0);
    assert.equal(a.score, 0);
    assert.ok(!a.canWatch && a.world.resting);
  }
});
group('nine-second replay is bounded, reversible and purely observational', () => {
  const s = new Session(LEVELS[0]);
  s.grab(25, 0, 10.88);
  for (let i = 0; i < 1750; i++) {
    s.move(Math.cos(i / 130), 13);
    s.tick();
  }
  s.letGo();
  assert.ok(s.length <= CLIP && s.length >= CLIP - 0.05);
  assert.ok(s.frames.length <= 1 + CLIP / DT / 4);
  const before = s.world.snapshot(),
    score = s.score;
  const a = s.seek(2.357),
    end = s.seek(1000),
    begin = s.seek(-5);
  assert.ok(end.time > begin.time && end.time <= s.time);
  assert.deepEqual(s.seek(2.357), a);
  assert.deepEqual(s.world.snapshot(), before);
  assert.equal(s.score, score);
});
group('camera inverse, zoom anchoring and all initial targets on narrow screens', () => {
  const c = new Camera();
  for (const level of LEVELS) {
    const w = new ToyWorld(level.pieces);
    c.level(level.pieces, false);
    c.size(320, 568, 140, 137);
    for (const p of w.toys) {
      const [px, py] = c.project(p.x, p.y, 0.63);
      const [wx, wy] = c.unproject(px, py, 0.63);
      assert.ok(Math.abs(wx - p.x) < 1e-7 && Math.abs(wy - p.y) < 1e-7);
      assert.equal(c.pick(w.toys, px, py, 7)?.id, p.id);
    }
    const b = c.unproject(146, 289);
    c.adjust(146, 289, 1.25);
    const a = c.unproject(146, 289);
    assert.ok(Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) < 1e-6);
  }
});
group('workshop rotation, erase, undo, redo, load and strict share codes', () => {
  const w = new Workshop();
  assert.ok(w.start(0.43, 0.3));
  assert.equal(w.put(), 'changed');
  assert.equal(w.blocks[0].x, 0.5);
  w.turns = 1;
  w.start(0.5, 2);
  assert.equal(w.put(), 'changed');
  assert.equal(w.blocks[1].angle, Math.PI / 2);
  w.erasing = true;
  w.start(0.5, 2);
  w.put();
  assert.equal(w.blocks.length, 1);
  w.swap();
  assert.equal(w.blocks.length, 2);
  w.swap(true);
  assert.equal(w.blocks.length, 1);
  w.commit(sampleDrawing());
  assert.equal(w.blocks.length, 16);
  const code = drawingCode(w);
  assert.deepEqual(readDrawing(code.toLowerCase()), w.blocks);
  assert.deepEqual(new Workshop(w.serialize()).blocks, w.blocks);
  for (const bad of [
    null,
    {},
    '',
    'TOY1-',
    'TOY1-ZZZZ',
    code.slice(0, -1),
    code + code.slice(5, 9),
    'TOY1-<svg>',
    code.repeat(10),
  ])
    assert.equal(readDrawing(bad), null);
  assert.equal(
    new Workshop([
      [-1, 'blue', 0, 0, 0],
      [3, 'oops', 3, 1, 1],
      [1, 'blue', 0, 1, 24],
      [0, 'sun', 0, 0, 0.3],
      [0, 'sun', 0, '0', 1],
      [2, 'blue', 0, null, 2],
      [0, 'cream', 0, 2, [5]],
    ]).blocks.length,
    0
  );
  for (let i = 0; i < BRUSHES.length; i++)
    for (const color of SWATCHES)
      for (let r = 0; r < 4; r++) {
        const test = new Workshop([[i, color, r, 1, 5]]);
        assert.deepEqual(readDrawing(drawingCode(test)), test.blocks);
      }
});
group('all model parameters, shades and mesh indices are valid', () => {
  const shapes = new Set(),
    parts = trayModel();
  for (const l of LEVELS) for (const s of l.pieces) parts.push(...toyModel(s));
  for (let i = 0; i < BRUSHES.length; i++)
    parts.push(...toyModel(new Workshop([[i, 'coral', 0, 0, 5]]).blocks[0]));
  for (const p of parts) {
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.r + p.a + p.rate));
    assert.ok(Math.min(p.w, p.h, p.d) > 0);
    assert.ok(PALETTE[p.color] || /^[a-f\d]{6}$/i.test(p.color), p.color);
    shapes.add(p.shape);
  }
  for (const shape of shapes)
    for (const detail of [1, 2]) {
      const m = meshFor(shape, detail);
      assert.ok(m.data.every(Number.isFinite));
      assert.ok(m.index.length > 0 && m.index.every(i => i < m.data.length / 6));
    }
});
group('maximum-size editable tray remains playable', () => {
  const rows = Array.from({ length: LIMIT }, (_, i) => [
    0,
    'blue',
    0,
    -5.5 + (i % 12),
    0.5 + Math.floor(i / 12),
  ]);
  const w = new Workshop(rows);
  assert.equal(w.blocks.length, LIMIT);
  assert.equal(readDrawing(drawingCode(w)).length, LIMIT);
  w.start(0, 10);
  assert.equal(w.put(), 'full');
  const g = new Session({ pieces: w.blocks, target: 0 });
  g.tap(1);
  settle(g);
  checkTray(g.world);
  assert.equal(g.won, 0);
});
if (process.env.STRESS === '1')
  group('ninety deterministic tray stress runs', () => {
    const random = rng(993);
    let n = 0,
      longest = 0;
    for (let i = 0; i < 90; i++) {
      const s = new Session(LEVELS[i % LEVELS.length]);
      for (let j = 0; j < 9; j++) {
        const alive = s.world.toys.filter(p => p.alive);
        if (!alive.length) break;
        const hit = alive[Math.floor(random() * alive.length)],
          drag = random() < 0.76;
        if (drag) s.grab(hit.id, hit.x + (random() - 0.5) * hit.spec.w, hit.y);
        else s.tap(hit.id);
        const duration = Math.floor(random() * 170) + 20,
          x = (random() - 0.5) * 15,
          y = random() * 17;
        for (let k = 0; k < duration; k++) {
          if (drag && k < duration * 0.8) s.move(x, y);
          else s.letGo((random() - 0.5) * 48, (random() - 0.5) * 45);
          s.tick();
          checkTray(s.world);
          n++;
        }
        s.letGo();
      }
      const t = s.clock;
      settle(s);
      longest = Math.max(s.clock - t, longest);
      checkTray(s.world);
    }
    console.log('    input-loop updates', n, 'longest tail in ticks', longest);
  });
console.log(checks + ' groups passed, ' + ((performance.now() - start) / 1000).toFixed(2) + ' s');
