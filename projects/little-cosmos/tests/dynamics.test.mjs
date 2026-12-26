import test from 'node:test';
import assert from 'node:assert/strict';
import {
  World, TAU, STEP, G, SOFT2, MAX_BODIES, MAX_DUST, dist, circleSpeed, barycenter, orbitInfo
} from '../src/dynamics.mjs';
import { forecast, applyLaunch } from '../src/forecast.mjs';
import { makeScene, scenes } from '../src/scenes.mjs';
import { Camera } from '../src/camera.mjs';
import { visitorEnergy } from '../src/challenges.mjs';

const near = (value, target, eps = 1e-8) => assert.ok(Math.abs(value - target) <= eps,
  value + ' differs from ' + target + ' by more than ' + eps);
const invariants = w => {
  let energy = 0, angular = 0;
  const bs = w.bodies, centre = barycenter(bs);
  for (let i = 0; i < bs.length; ++i) {
    const a = bs[i];
    energy += .5 * a.m * (a.vx ** 2 + a.vy ** 2);
    angular += a.m * (a.x * a.vy - a.y * a.vx);
    for (let j = 0; j < i; ++j)
      energy -= G * a.m * bs[j].m / Math.sqrt(dist(a, bs[j]) ** 2 + SOFT2);
  }
  return { energy, angular, centre };
};
const metrics = [
  ['single star', 'sun', 'planet', 1000, .15, 145, 1000, 1e-5],
  ['equal binary', 'sun', 'sun', 1000, 1000, 170, 500, 2e-5],
  ['unequal binary', 'sun', 'sun', 1000, 400, 106, 500, 4e-5],
  ['retrograde outer planet', 'sun', 'planet', 1000, .4, 238, 300, 5e-6],
  ['tight black hole orbit', 'hole', 'comet', 2700, .003, 27, 1000, .003]
];
for (const [name, primary, secondary, m1, m2, r, rounds, tolerance] of metrics) {
  test('Long-term stability / ' + name, () => {
    const w = new World();
    const a = w.add({ type: primary, m: m1, x: -r * m2 / (m1 + m2), y: 0 });
    const b = w.launch({ type: secondary, m: m2, x: r * m1 / (m1 + m2), y: 0 },
      name.includes('retrograde') ? -1 : 1);
    const period = TAU * r / circleSpeed(a.m + b.m, r);
    const before = invariants(w);
    let maxRadius = 0, maxEnergy = 0, maxAngular = 0, angle = 0, prevAngle = 0;
    for (let n = 0; n < Math.ceil(period * rounds / STEP); ++n) {
      w.step();
      const phi = Math.atan2(b.y - a.y, b.x - a.x);
      angle += Math.atan2(Math.sin(phi - prevAngle), Math.cos(phi - prevAngle)); prevAngle = phi;
      maxRadius = Math.max(maxRadius, Math.abs(dist(a, b) - r));
      if (n % 101) continue;
      const now = invariants(w);
      maxEnergy = Math.max(maxEnergy, Math.abs((now.energy - before.energy) / before.energy));
      maxAngular = Math.max(maxAngular, Math.abs((now.angular - before.angular) / before.angular));
    }
    console.log(JSON.stringify({ name, period, rounds, observedTurns: angle / TAU,
      maxRadius, maxRelativeRadius: maxRadius / r, maxEnergy, maxAngular }));
    assert.equal(w.events.length, 0);
    assert.ok(maxRadius / r < tolerance);
    assert.ok(maxEnergy < 6e-6);
    assert.ok(maxAngular < 3e-11);
    near(barycenter(w.bodies).vx, 0, 1e-9);
    assert.ok(Math.abs(angle / TAU) > rounds * .996);
  });
}

test('Elliptic launch remains bound and energy error stays bounded', () => {
  const w = new World();
  const a = w.add({ type: 'sun', x: 0, y: 0 });
  const b = w.add({ type: 'comet', x: 210, y: 0, vx: 0, vy: 45 });
  const start = invariants(w);
  let min = Infinity, max = 0, energyError = 0;
  for (let i = 0; i < 360000; i++) {
    w.step();
    min = Math.min(min, dist(a, b)); max = Math.max(max, dist(a, b));
    if (i % 17 === 0) energyError = Math.max(energyError, Math.abs(1 - invariants(w).energy / start.energy));
  }
  console.log(JSON.stringify({ name: 'ellipse', min, max, energyError }));
  assert.equal(w.bodies.length, 2);
  assert.ok(min > 80 && min < 94 && max < 210.02 && energyError < .0001);
});

test('High-speed swept impact merges at first contact and conserves linear momentum', () => {
  const w = new World();
  const a = w.add({ type: 'planet', x: -180, y: 0, vx: 53000, vy: 4, m: .41 });
  const b = w.add({ type: 'planet', x: 180, y: 0, vx: -41000, vy: -4, m: .22 });
  const centre = barycenter(w.bodies);
  w.step();
  assert.equal(w.events.length, 1); assert.equal(w.bodies.length, 1);
  assert.equal(w.events[0].lost, b.id);
  near(a.m, centre.m); near(a.vx, centre.vx); near(a.vy, centre.vy);
  near(a.x, centre.x + centre.vx * STEP); near(a.y, centre.y + centre.vy * STEP);
  assert.ok(w.dust.length > 0);
});

test('Fast misses are not collapsed into impacts', () => {
  const w = new World();
  w.add({ type: 'planet', x: -180, y: -26, vx: 53000 });
  w.add({ type: 'planet', x: 180, y: 26, vx: -41000 });
  w.step(); assert.equal(w.bodies.length, 2); assert.equal(w.events.length, 0);
});

test('A dense, exactly overlapping stack collapses without NaNs or duplicate events', () => {
  const w = new World();
  for (let i = 0; i < MAX_BODIES; ++i) w.add({
    type: ['planet', 'comet', 'sun', 'hole'][i % 4], x: 9, y: -11, vx: i - 20, vy: .34 * i
  });
  const before = barycenter(w.bodies);
  assert.equal(w.add({ type: 'sun', x: 0, y: 0 }), null);
  w.step();
  assert.equal(w.events.length, MAX_BODIES - 1);
  const item = w.bodies[0]; assert.equal(item.type, 'hole');
  near(item.m, before.m); near(item.vx, before.vx); near(item.vy, before.vy);
  assert.equal(new Set(w.events.map(e => e.lost)).size, MAX_BODIES - 1);
  w.run(100);
  near(item.x, before.x + (100 + STEP) * before.vx, 1e-7);
});

test('Massless dust never moves an isolated primary, never exceeds its pool and can be absorbed', () => {
  const w = new World();
  const star = w.add({ type: 'sun', x: 0, y: 0 });
  w.paint(0, 0, 50, 9); w.run(.1);
  assert.equal(w.dust.length, 0);
  w.paint(-156, 0, 3000);
  assert.equal(w.dust.length, MAX_DUST);
  w.run(40);
  near(star.x, 0); near(star.y, 0); near(star.vx, 0); near(star.vy, 0);
  assert.equal(w.dust.length, MAX_DUST);
  assert.ok(w.dust.every(p => Math.abs(dist(p, star) - 156) < 24));
  w.run(62); assert.equal(w.dust.length, 0);
});

test('Predictions do not mutate the live system and track launch and collision outcomes', () => {
  const w = new World();
  w.add({ type: 'sun', x: 0, y: 0 });
  let before = w.clone();
  const request = { options: { type: 'planet', x: 146, y: 0 }, auto: 1 };
  const prediction = forecast(w, request);
  assert.deepEqual(w.bodies, before.bodies); assert.equal(w.next, before.next);
  const planet = applyLaunch(w, request); w.run(prediction.span);
  const path = prediction.paths[0].points;
  assert.ok(dist(planet, { x: path.at(-2), y: path.at(-1) }) < .05);
  const manual = { options: { type: 'comet', x: -90, y: 0, vx: 15, vy: 0 }, auto: 0 };
  const hit = forecast(w, manual).collision;
  assert.ok(hit); assert.equal(hit.keep, 1);
  before = w.time;
  applyLaunch(w, manual);
  while (!w.events.length && w.time - before < 3) w.step();
  near(w.time - before, hit.t, .025);
  assert.equal(w.events[0].lost, hit.lost);
});

test('All eight sandbox scenes evolve from live initial values', () => {
  for (const s of scenes) {
    const w = makeScene(s.id), initial = w.bodies.length;
    w.preview = true; // gravitational bodies only for the long horizon
    if (['garden', 'binary', 'braid', 'moons'].includes(s.id)) {
      w.run(1200);
      assert.equal(w.bodies.length, initial);
      assert.ok(w.bodies.every(b => Math.hypot(b.x, b.y) < 320));
    } else {
      w.run(12);
      if (s.id === 'blank') assert.equal(w.bodies.length, 0);
      else assert.ok(w.bodies.length < initial);
    }
  }
});

test('The wandering comet loses specific energy to a live binary', () => {
  const w = makeScene('wander'), comet = w.bodies[2];
  const e0 = visitorEnergy(w, comet);
  w.run(5);
  const e1 = visitorEnergy(w, comet);
  console.log(JSON.stringify({ name: 'capture', e0, atFiveSeconds: e1 }));
  assert.ok(e0 > 1000 && e1 < -3000 && w.bodies.length === 3);
  const other = new World(); other.add({ type: 'sun', x: 0, y: 0, m: 2000 });
  const testComet = other.add({ type: 'comet', x: -208, y: 0, vx: 80, vy: -105 });
  other.run(5);
  assert.ok(orbitInfo(testComet, other.bodies[0]).energy > 0);
});

test('Stress high mass, extreme velocities, bad public inputs and bounded collection sizes', () => {
  for (let seed = 413; seed < 426; ++seed) {
    const w = new World(seed);
    assert.equal(w.add({ type: 'sun', x: NaN, y: 0 }), null);
    assert.equal(w.add({ type: 'planet', x: 0, y: Infinity }), null);
    assert.equal(w.add({ type: 'hole', x: 0, y: 0, m: -1 }), null);
    for (let j = 0; j < MAX_BODIES; ++j) {
      const a = w.random() * TAU, r = 40 + w.random() * 300;
      w.add({ type: ['comet', 'planet', 'sun', 'hole'][j % 4], m: j % 4 === 3 ? 8100 : undefined,
        x: r * Math.cos(a), y: r * Math.sin(a), vx: (w.random() - .5) * 1800, vy: (w.random() - .5) * 1800 });
    }
    const m = barycenter(w.bodies).m;
    w.paint(260, 20, MAX_DUST); w.run(7);
    assert.ok(w.dust.length <= MAX_DUST && w.bodies.length <= MAX_BODIES);
    near(barycenter(w.bodies).m, m, 1e-7);
    for (const b of [...w.bodies, ...w.dust]) assert.ok([b.x, b.y, b.vx, b.vy].every(Number.isFinite));
  }
});

test('Phone, tablet, flat and tilted camera projections are invertible at all zooms', () => {
  const camera = new Camera();
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1200, 800], [2560, 1440]]) {
    for (const flat of [true, false]) for (const zoom of [.004, .08, .5, 1, 3.5, 14]) {
      camera.flat = flat; camera.resize(w, h, 64, 135);
      camera.anchor({ x: -119, y: 183 }, w * .39, h * .34, zoom);
      const p = camera.toScreen({ x: -119, y: 183 });
      near(p.x, w * .39); near(p.y, h * .34);
      const q = camera.toWorld(57, 233), screen = camera.toScreen(q);
      near(screen.x, 57); near(screen.y, 233);
      const arrow = camera.arrow(-34, 128);
      const velocity = camera.delta(arrow.x, arrow.y, camera.arrowScale);
      near(velocity.x, -34); near(velocity.y, 128);
    }
  }
});

test('Figure-eight returns after 100 cycles and reacts immediately to a genuine edit', () => {
  const w = makeScene('braid'), start = w.clone();
  w.run(21.6 * 100);
  const residual = Math.max(...w.bodies.map((b, i) => dist(b, start.bodies[i])));
  const velocityResidual = Math.max(...w.bodies.map((b, i) => Math.hypot(
    b.vx - start.bodies[i].vx, b.vy - start.bodies[i].vy)));
  console.log(JSON.stringify({ name: 'three stars, 100 cycles', residual, velocityResidual }));
  assert.equal(w.bodies.length, 3);
  assert.ok(residual < 1e-5);
  assert.ok(velocityResidual < 1e-5);
  w.bodies[0].vx += 7;
  w.run(21.6);
  assert.ok(w.bodies.length < 3 || w.bodies.some((b, i) => dist(b, start.bodies[i]) > 10));
});

test('Cached and direct dust forces agree through repainting, absorption, mergers and cloning', () => {
  let fast = makeScene('garden'), direct = fast.clone();
  for (let tick = 0; tick < 720; ++tick) {
    for (const w of [fast, direct]) {
      if (tick === 36) w.paint(148, 17, 590, 19);
      if (tick === 112) w.paint(2, 2, 85, 32);
      if (tick === 164) w.add({ type: 'sun', x: -100, y: 25, m: 190 });
      if (tick === 176) w.add({ type: 'sun', x: -96, y: 27, m: 132 });
      if (tick === 344) w.remove(7);
      if (tick === 484) w.paint(0, 100, 630, 70, -1);
    }
    if (tick === 248 || tick === 551) fast = fast.clone();
    direct.fieldTick = -1; // Compare to two independent force evaluations.
    fast.step(); direct.step();
    if (tick % 36 === 35) {
      assert.deepEqual(fast.dust, direct.dust);
      assert.deepEqual(fast.bodies, direct.bodies);
      assert.deepEqual(fast.events, direct.events);
      fast.events.length = direct.events.length = 0;
    }
  }
});
