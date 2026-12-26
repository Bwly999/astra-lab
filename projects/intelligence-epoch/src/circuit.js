import { rng, scale, badges, addLog, bounded } from './engine.js';

// Seeded spanning tree. All four ports rotate, including those on the source.
// All tiles being powered is sufficient: this tree has exactly N−1 edges.
function rotateMask(mask, n) {
  return ((mask << n) | (mask >> (4 - n))) & 15;
}
function neighbours(i, n) {
  return [i < n ? -1 : i - n, i % n === n - 1 ? -1 : i + 1, i >= n * (n - 1) ? -1 : i + n, !(i % n) ? -1 : i - 1];
}
export function circuit(s) {
  const n = s.boardSize,
    source = Math.floor(n / 2) * n;
  const seq = { seed: s.boardSeed || 3112 };
  const count = n * n;
  const solution = Array(count).fill(0);
  const seen = [source];
  // Random frontier edge. A node is inserted once, so there are no cycles.
  let edges = [];
  const expose = i =>
    neighbours(i, n).forEach((j, d) => {
      if (j >= 0 && !seen.includes(j)) edges.push([i, j, d]);
    });
  expose(source);
  while (seen.length < count) {
    const [i, j, d] = edges.splice(Math.floor(rng(seq) * edges.length), 1)[0];
    if (seen.includes(j)) continue;
    seen.push(j);
    solution[i] |= 1 << d;
    solution[j] |= 1 << (d + 2) % 4;
    expose(j);
  }
  const initial = solution.map(v => rotateMask(v, Math.floor(rng(seq) * 4)));
  // At least one port faces outside the board. With exactly 2(N−1)
  // ports total this cannot be powered, even for a symmetric seed.
  while (!(initial[0] & 1)) initial[0] = rotateMask(initial[0], 1);
  const tiles = initial.map((v, i) => rotateMask(v, s.turns[i] || 0));
  const lit = new Set([source]);
  for (const i of lit) {
    neighbours(i, n).forEach((j, d) => {
      if (j >= 0 && tiles[i] & (1 << d) && tiles[j] & (1 << (d + 2) % 4)) lit.add(j);
    });
  }
  return { n, source, lit, tiles, solution, solved: lit.size === count };
}
export function turnTile(s, i) {
  if (s.usedBoard || !bounded(i, -1, s.boardSize ** 2 - 1)) return false;
  if (!s.turns.length) s.turns = Array(s.boardSize ** 2).fill(0);
  const hint = i === -1;
  const v = circuit(s);
  if (hint) i = v.tiles.findIndex((x, j) => x !== v.solution[j]);
  if (i < 0) return false;
  do {
    s.turns[i] = (s.turns[i] + 1) % 4;
  } while (hint && circuit(s).tiles[i] !== v.solution[i]);
  if (circuit(s).solved) {
    s.usedBoard = true;
    s.chips = Math.min(1e14, s.chips + 2);
    s.cash = Math.min(1e14, s.cash + scale(s) * (24 + 4 * s.era));
    s.meta.solved = Math.min(1e14, s.meta.solved + 1);
    addLog(s, '电路接通 · 芯片 +2，收到调试经费', 'badge');
    badges(s);
  }
  return true;
}
