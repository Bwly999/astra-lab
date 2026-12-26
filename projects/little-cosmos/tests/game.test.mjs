import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, packWorld, loadWorld } from '../src/game.mjs';
import { levels, EXIT } from '../src/challenges.mjs';
import { forecast } from '../src/forecast.mjs';
import { STEP, MAX_BODIES, dist } from '../src/dynamics.mjs';
const still = { x: 0, y: 0 };
const place = (game, p, v = still, manual = false) => game.launch(game.request(p, v, manual));
function setup(id) { const g = new Game(); g.enterTrial(id); return g; }
function solve(g) {
  const spec = g.trial.spec;
  if (spec.id === 'trio') {
    for (const p of [{ x: 80, y: 0 }, { x: -139, y: 0 }, { x: 0, y: 200 }]) place(g, p);
  } else if (spec.id === 'dust') {
    g.brush(Array.from({ length: 25 }, (_, k) => ({ x: 143 * Math.cos(k * .08), y: 143 * Math.sin(k * .08) })));
  } else if (spec.pad) {
    const req = g.request(spec.pad, spec.aim, true);
    const f = forecast(g.world, req);
    if (spec.id === 'hit') assert.equal(f.collision.keep, 2);
    if (spec.id === 'sling') {
      const path = f.paths[0].points;
      assert.ok(path.some((x, i) => i % 2 === 0 && dist({ x, y: path[i + 1] }, EXIT) < EXIT.r));
    }
    g.launch(req);
  } else place(g, spec.zone || spec.spot || { x: 145, y: 0 });
}
function wait(g) {
  for (let i = 0; i < 7200 && !g.trial.finished; i++) g.advance(1 / 60);
  assert.ok(g.trial.finished, 'challenge reached terminal state');
}
function miss(g) {
  const spec = g.trial.spec;
  switch (spec.id) {
    case 'dust': g.brush([{ x: 198, y: 0 }]); break;
    case 'trio':
      place(g, { x: 81, y: 0 }, still, true);
      place(g, { x: 138, y: 0 });
      place(g, { x: 206, y: 0 });
      break;
    case 'feast': place(g, { x: -155, y: 188 }); break;
    case 'capture': place(g, spec.pad, { x: 10, y: -10 }, true); break;
    default: place(g, spec.zone || spec.pad || { x: 145, y: 0 }, still, true);
  }
}
for (const spec of levels) {
  test('Challenge ' + spec.id + ' / from setup to failure, retry, success and undo', () => {
    const g = setup(spec.id);
    g.advance(.12); assert.equal(g.world.tick, 0);
    miss(g); wait(g);
    assert.equal(g.trial.phase, 'lost');
    console.log(spec.id + ' miss', g.world.time, g.trial.reason);
    g.trial.hints = true;
    g.restart(); assert.equal(g.trial.phase, 'setup');
    assert.ok(g.trial.hints); assert.equal(g.history.length, 0);
    solve(g); wait(g);
    console.log(spec.id + ' success', g.world.time);
    assert.equal(g.trial.phase, 'won'); assert.equal(g.trial.progress, 1);
    const frozen = packWorld(g); g.advance(.1); assert.equal(packWorld(g), frozen);
    assert.equal(g.launch(g.request({ x: 0, y: 5 }, still, false)), null);
    assert.equal(g.travel(), true); assert.equal(g.trial.phase, 'setup');
    assert.equal(g.travel(true), true); assert.equal(g.trial.phase, 'won');
  });
}

test('Constraints reject off-pad launches, duplicate lanes and extra shots', () => {
  const g = setup('trio');
  assert.equal(place(g, { x: 112, y: 0 }), null);
  assert.ok(place(g, { x: 83, y: 0 }));
  assert.equal(place(g, { x: 0, y: 85 }), null); assert.equal(g.history.length, 1);
  g.advance(.1); assert.equal(g.world.tick, 0);
  g.enterTrial('sling');
  assert.equal(place(g, { x: -42, y: 0 }), null); assert.equal(g.history.length, 0);
  solve(g); assert.equal(place(g, g.trial.spec.pad), null);
  assert.equal(g.history.length, 1);
});

test('Paused state accepts edits without advancing, time warp still uses fixed steps', () => {
  const g = new Game();
  g.paused = true;
  const now = packWorld(g);
  g.advance(.1); assert.equal(packWorld(g), now);
  const b = place(g, { x: 105, y: 108 });
  assert.ok(b);
  const after = packWorld(g); assert.notEqual(after, now);
  g.advance(.1); assert.equal(packWorld(g), after);
  g.paused = false; g.speed = 8;
  for (let i = 0; i < 60; ++i) g.advance(1 / 60);
  assert.equal(g.world.tick, 8 / STEP);
  const shadow = new Game(); place(shadow, { x: 105, y: 108 });
  for (let i = 0; i < 480; ++i) shadow.advance(1 / 60);
  assert.deepEqual(g.world.bodies, shadow.world.bodies);
  assert.deepEqual(g.world.dust, shadow.world.dust);
  assert.ok(g.travel()); assert.equal(packWorld(g), now); assert.ok(g.paused);
});

test('Switching levels keeps the full sandbox, history, zoom, tracking and time controls', () => {
  const g = new Game();
  const first = packWorld(g);
  const b = place(g, { x: 185, y: 48 });
  g.speed = 2; g.paused = true;
  g.camera.zoomAt(2.5); g.camera.track(b);
  const before = packWorld(g);
  for (const spec of levels) { g.enterTrial(spec.id); solve(g); g.advance(.075); }
  g.leaveTrial(); assert.equal(packWorld(g), before);
  assert.equal(g.speed, 2); assert.equal(g.paused, true);
  assert.equal(g.travel(), true); assert.equal(packWorld(g), first);
  assert.equal(g.travel(true), true); assert.equal(packWorld(g), before);
});

test('Deleting, changing velocity, tracing a merged body and resetting are reversible', () => {
  const g = new Game(); g.chooseScene('crash');
  const initial = packWorld(g);
  const b = g.world.bodies[1];
  g.selected = b.id; g.camera.track(b);
  g.launch(g.request(b, { x: 40, y: 20 }, true, b.id));
  assert.equal(g.current().vx, 40); assert.equal(g.current().trail.count, 1);
  assert.ok(g.travel()); assert.equal(g.current().vx, -29);
  g.remove(); assert.equal(g.world.bodies.length, 1); assert.equal(g.camera.follow, 0);
  assert.ok(g.travel());
  for (let i = 0; i < 360; ++i) g.advance(1 / 60);
  assert.equal(g.world.bodies.length, 1); assert.equal(g.camera.follow, 1);
  assert.equal(g.selected, 1); assert.equal(g.camera.x, g.current().x);
  const merged = packWorld(g);
  g.restart(); assert.equal(packWorld(g), initial);
  g.travel(); assert.equal(packWorld(g), merged);
});

test('One paint gesture is one undo step, new actions discard future and history is bounded', () => {
  const g = new Game();
  g.tool = 'dust';
  const before = packWorld(g);
  g.brush([{ x: 90, y: 0 }, { x: 0, y: 90 }]); assert.equal(g.history.length, 1);
  g.travel(); assert.equal(packWorld(g), before);
  g.brush([{ x: 161, y: 30 }]); assert.equal(g.travel(true), false);
  for (let i = 0; i < 33; ++i) g.brush([{ x: i, y: 111 }]);
  assert.equal(g.history.length, 20);
});

test('World serialization validates the whole record atomically and restores paused', () => {
  const g = new Game(); g.advance(.1);
  const b = place(g, { x: 155, y: 100 });
  g.camera.track(b);
  const save = packWorld(g);
  g.chooseScene('blank'); assert.ok(loadWorld(g, save)); assert.ok(g.paused);
  assert.equal(packWorld(g), save);
  const invalid = [
    d => { d.bodies[0].style = 'unavailable'; },
    d => { d.bodies[0].m = -1; },
    d => { d.bodies[0].name = '<img src=x>'; },
    d => { d.bodies[1].id = d.bodies[0].id; },
    d => { d.camera.follow = -9; },
    d => { d.dust[0].x = null; },
    d => { d.bodies = Array(MAX_BODIES + 1).fill(d.bodies[0]); }
  ];
  for (const alter of invalid) {
    const d = JSON.parse(save); alter(d);
    assert.equal(loadWorld(g, JSON.stringify(d)), false);
    assert.equal(packWorld(g), save);
  }
  assert.equal(loadWorld(g, 'broken json'), false);
});

test('Free-play capture needs sustained binding by motion, and the notice is reversible', () => {
  const g = new Game();
  const reports = [];
  const fly = seconds => {
    for (let i = 0; i < seconds * 60; i++) g.advance(1 / 60, event => reports.push(event));
  };
  g.chooseScene('wander');
  fly(1.5);
  assert.equal(reports.length, 0);
  fly(3.5);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].capture, true);
  const b = g.world.get(reports[0].id);
  assert.equal(b.captured, true);
  g.launch(g.request(b, still, false, b.id));
  assert.equal(b.captured, false);
  g.travel();
  assert.equal(g.world.get(b.id).captured, true);
  fly(4);
  assert.equal(reports.length, 2);
  assert.equal(reports[1].lost, b.id);
  g.chooseScene('wander');
  fly(.2);
  const visitor = g.world.get(3);
  g.launch(g.request(visitor, still, false, visitor.id));
  fly(2);
  assert.equal(reports.filter(e => e.capture).length, 1, 'editing velocity cannot manufacture capture');
});
test('One-shot previews match the real challenge state and timing for 100 independent choices', () => {
  for (const id of ['hit', 'sling', 'feast', 'capture']) {
    const outcomes = new Set();
    for (let i = 0; i < 25; ++i) {
      const g = setup(id), spec = g.trial.spec;
      const x = i % 5 - 2, y = Math.floor(i / 5) - 2;
      const shot = spec.spot
        ? g.request({ x: spec.spot.x + 13 * x, y: spec.spot.y + 12 * y }, still, false)
        : g.request(spec.pad, { x: spec.aim.x + x * 14, y: spec.aim.y + y * 15 }, true);
      const initial = packWorld(g);
      const plan = forecast(g.world, shot, g.trial);
      assert.equal(packWorld(g), initial);
      assert.equal(g.trial.phase, 'setup'); assert.deepEqual(g.trial.ids, []);
      assert.ok(g.launch(shot));
      wait(g);
      assert.equal(plan.check.phase, g.trial.phase);
      assert.equal(plan.check.reason, g.trial.reason);
      assert.equal(plan.check.score, g.trial.score);
      if (!plan.invalidStart) assert.equal(plan.span, g.world.time);
      outcomes.add(g.trial.phase);
    }
    assert.deepEqual(outcomes, new Set(['won', 'lost']));
  }
});
test('A distant escape fits both bodies, persists and offers one-tap return to the primary', () => {
  for (const [w, h] of [[320, 568], [667, 375], [1440, 900]]) {
    const g = new Game();
    g.chooseScene('blank');
    const star = place(g, { x: -57, y: 116 });
    g.tool = 'comet';
    place(g, { x: 1e6, y: -3e6 }, { x: 285, y: -80 }, true);
    const cam = g.camera;
    cam.resize(w, h, 60, 137);
    assert.equal(cam.fit(g.world.bodies), 'wide');
    for (const b of g.world.bodies) {
      const p = cam.toScreen(b);
      assert.ok(p.x > 0 && p.x < w && p.y > 60 && p.y < h - 137);
    }
    assert.ok(cam.zoom < .004);
    const saved = packWorld(g);
    assert.equal(loadWorld(g, saved), true);
    assert.equal(cam.fit(g.world.bodies), 'primary');
    assert.equal(cam.zoom, 1);
    assert.equal(cam.x, star.x);
    assert.equal(cam.y, star.y);
  }
});
