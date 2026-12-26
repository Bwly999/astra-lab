import { STEP, orbitFocus, orbitInfo, clamp, traceClear, traceAdd } from './dynamics.mjs';

export function applyLaunch(world, request) {
  if (request.edit) {
    const b = world.get(request.edit);
    if (!b) return null;
    b.vx = request.options.vx; b.vy = request.options.vy;
    if (!world.preview) { traceClear(b); traceAdd(b); }
    return b;
  }
  return world.launch(request.options, request.auto);
}

// Integrate a disposable copy. No prescribed conics, no hidden aim correction.
// A large sandbox receives a shorter and coarser prediction to cap drag cost.
export function forecast(world, request, trial = null) {
  const w = world.clone(true);
  const b = applyLaunch(w, request);
  if (!b) return null;
  const id = b.id;
  const start = { ...b };
  const others = w.bodies.filter(x => x !== b);
  const info = orbitInfo(b, orbitFocus(others, b));
  // For a one-shot challenge, evaluate its actual win/loss conditions on
  // the same 120 Hz steps. The other trials still show open-ended orbits.
  const check = trial && ['hit', 'sling', 'feast', 'capture'].includes(trial.spec.id)
    ? trial.clone() : null;
  if (check) check.placed(w, b);
  const all = check?.spec.id === 'feast';
  const invalidStart = check?.finished;
  const n = w.bodies.length;
  const stride = check ? 1 : n < 9 ? 2 : n < 17 ? 4 : 6;
  const dt = STEP * stride;
  const duration = !info ? 5 : clamp(info.period * 1.02, 5, 26);
  const steps = check ? Math.round(check.spec.timeout / STEP) + 1
    : Math.min(Math.ceil(duration / dt), n <= 10 ? 1600 : n <= 20 ? 420 : 150);
  const every = Math.max(1, Math.floor(steps / 200));
  const paths = (all ? w.bodies : [b]).map(item => ({
    id: item.id, points: [item.x, item.y], hit: null
  }));
  let collision = null, span = 0, longest = 0;
  for (let k = 1; k <= steps; ++k) {
    w.events.length = 0;
    w.integrate(dt);
    w.tick += stride;
    span = k * dt;
    if (check && !check.finished) {
      check.update(w, w.events);
      longest = Math.max(longest, check.timer * STEP);
    }
    for (const e of w.events) {
      const hit = { ...e, t: span };
      if ((e.keep === id || e.lost === id) && !collision) collision = hit;
      for (const path of paths) {
        if (path.hit || (e.keep !== path.id && e.lost !== path.id)) continue;
        path.hit = hit;
        path.points.push(hit.x, hit.y);
      }
    }
    const done = (!all && collision) || (check?.finished && (!invalidStart || span >= 2));
    if (done || k % every === 0 || k === steps) {
      for (const path of paths) {
        if (path.hit) continue;
        const item = w.get(path.id);
        if (item) path.points.push(item.x, item.y);
      }
    }
    if (done) break;
  }
  return { id, start, info, paths, collision, span, check, longest, invalidStart };
}
