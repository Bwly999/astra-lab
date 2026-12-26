/**
 * Optional reproduction of the figure-eight preset's three initial parameters.
 * Require a cyclic permutation after exactly one third of a 21.6 s orbit.
 * The renderer never reads this solver. The game integrates all three objects.
 */
import { World, STEP } from '../src/dynamics.mjs';

const third = Math.round(7.2 / STEP);
const mass = 740;
function residual([x, u, v]) {
  const w = new World();
  w.preview = true;
  for (const sign of [-1, 1, 0]) {
    const k = sign ? 1 : -2;
    w.add({ type: 'sun', m: mass, x: x * sign, y: 0, vx: k * u, vy: k * v });
  }
  const goal = [w.bodies[1], w.bodies[2], w.bodies[0]].flatMap(b => [b.x, b.y, b.vx, b.vy]);
  for (let i = 0; i < third; ++i) w.step();
  if (w.bodies.length < 3) throw Error('Initial guess caused contact');
  return w.bodies.flatMap(b => [b.x, b.y, b.vx, b.vy]).map((n, j) => n - goal[j]);
}
function solve3(matrix) {
  for (let i = 0; i < 3; i++) {
    for (let j = i + 1; j < 3; j++) {
      if (Math.abs(matrix[j][i]) > Math.abs(matrix[i][i]))
        [matrix[i], matrix[j]] = [matrix[j], matrix[i]];
    }
    const pivot = matrix[i][i];
    if (Math.abs(pivot) < 1e-10) throw Error('Singular step');
    matrix[i] = matrix[i].map(n => n / pivot);
    for (let j = 0; j < 3; j++) if (j !== i) {
      const ratio = matrix[j][i];
      matrix[j] = matrix[j].map((n, k) => n - ratio * matrix[i][k]);
    }
  }
  return matrix.map(row => row[3]);
}
function dot(u, v) { return u.reduce((sum, n, i) => sum + n * v[i], 0); }
let p = [184, 19, 28];
for (let step = 0; step < 20; step++) {
  const r = residual(p);
  if (Math.hypot(...r) < 1e-10) break;
  const columns = p.map((_, i) => {
    const shifted = d => residual(p.map((x, j) => i === j ? x + d : x));
    const h = 1e-5;
    const left = shifted(-h), right = shifted(h);
    return right.map((value, j) => (value - left[j]) / (2 * h));
  });
  const matrix = columns.map(col => [...columns.map(d => dot(col, d)), -dot(r, col)]);
  const change = solve3(matrix);
  p = p.map((x, j) => x + change[j]);
}
const error = Math.hypot(...residual(p));
console.log({ halfSpan: p[0], vx: p[1], vy: p[2], error });
if (error > 1e-8) process.exitCode = 1;
