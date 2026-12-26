import { noiseSource } from './pixel.js';

// A small, real fit on wholly synthetic observations. Every fourth point
// is excluded from both the period search and its coefficient estimates.
function observations() {
  const rand = noiseSource(388);
  return Array.from({ length: 39 }, (_, j) => {
    const x = 31 + 7.65 * j;
    const y = 89 + Math.sin(x * 0.057) * 24 + Math.cos(x * 0.112) * 10 + rand(-4, 4);
    return { x, y, hold: j % 4 === 0 };
  });
}
const regressors = (x, period, n) => {
  const angle = (x * Math.PI * 2) / period;
  return [1, Math.sin(angle), Math.cos(angle), Math.sin(2 * angle), Math.cos(2 * angle)].slice(0, n);
};
const dot = (a, b) => a.reduce((v, x, j) => v + x * b[j], 0);

// A tiny least-squares routine for the 3- or 5-column design matrix.
// Modified Gram-Schmidt is adequate here for the fixed observation grid.
export function fitCurve(points, secondHarmonic) {
  const training = points.filter(p => !p.hold);
  const labels = training.map(p => p.y);
  const n = secondHarmonic ? 5 : 3;
  let best = null;
  for (let period = 92; period <= 126; period += 0.5) {
    const data = training.map(p => regressors(p.x, period, n));
    const q = [],
      r = Array.from({ length: n }, () => Array(n).fill(0));
    for (let k = 0; k < n; k++) {
      const v = data.map(row => row[k]);
      for (let j = 0; j < k; j++) {
        r[j][k] = dot(v, q[j]);
        for (let h = 0; h < v.length; h++) v[h] -= r[j][k] * q[j][h];
      }
      r[k][k] = Math.sqrt(dot(v, v));
      q.push(v.map(x => x / r[k][k]));
    }
    const coef = q.map(v => dot(v, labels));
    for (let j = n - 1; j >= 0; j--) {
      for (let k = j + 1; k < n; k++) coef[j] -= r[j][k] * coef[k];
      coef[j] /= r[j][j];
    }
    const predict = x => dot(coef, regressors(x, period, n));
    const loss = training.reduce((a, p) => a + (predict(p.x) - p.y) ** 2, 0);
    if (!best || loss < best.loss) best = { period, predict, loss, coef };
  }
  const reserved = points.filter(p => p.hold);
  const error = reserved.reduce((a, p) => a + Math.abs(best.predict(p.x) - p.y), 0) / reserved.length;
  return { ...best, error };
}
let observationCache;
export function lightCurve() {
  if (!observationCache) {
    const points = observations();
    observationCache = { points, fits: [null, fitCurve(points, false), fitCurve(points, true)] };
  }
  return observationCache;
}
