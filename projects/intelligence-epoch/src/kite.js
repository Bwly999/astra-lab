// Low-poly spacecraft with real 3-axis transforms, face sorting and projection.
export const KITE_POINTS = [
  [0, 0, 2.9],
  [-0.73, -0.17, -1.5],
  [0.73, -0.17, -1.5],
  [0, 0.59, -0.75],
  [0, -0.52, -1.2],
  [-2.7, -0.22, -1.67],
  [2.7, -0.22, -1.67],
  [-0.38, 0.12, 1.21],
  [0.38, 0.12, 1.21],
  [0, 1.22, -1.8],
  [-0.29, 0.3, -1.43],
  [0.29, 0.3, -1.43],
  [-0.48, -0.03, -2],
  [0.48, -0.03, -2],
  [-1.95, -0.14, -1.2],
  [1.95, -0.14, -1.2],
  [-1.75, -0.13, -1.64],
  [1.75, -0.13, -1.64],
];
export const KITE_FACES = [
  [[0, 1, 4], '#657dae'],
  [[0, 2, 4], '#415e90'],
  [[0, 7, 3], '#e4f7ff'],
  [[0, 8, 3], '#ffdaa4'],
  [[7, 1, 3], '#718abe'],
  [[8, 2, 3], '#4b6597'],
  [[0, 7, 1], '#a1c7e1'],
  [[0, 8, 2], '#8aaecd'],
  [[7, 5, 1], '#5dbcb2'],
  [[8, 6, 2], '#48a3b3'],
  [[5, 14, 16], '#f6b474'],
  [[6, 15, 17], '#f6b474'],
  [[9, 10, 3], '#e6946c'],
  [[9, 11, 3], '#ffcc87'],
  [[1, 4, 2, 3], '#405784'],
  [[1, 12, 4], '#73f5ff'],
  [[2, 13, 4], '#70a8ff'],
  [[10, 11, 9], '#dc7b61'],
  [[7, 8, 3], '#1d5094'],
];
export function kite(p, t, top, x0 = 180, y0 = 94, magnification = 1) {
  const pts = KITE_POINTS,
    faces = KITE_FACES.slice();
  const yaw = top ? 0 : t * 0.72 + 0.35,
    pitch = top ? 1.49 : 0.45 + Math.sin(t * 0.39) * 0.21,
    roll = top ? 0 : Math.cos(t * 0.87) * 0.12;
  const vertices = pts.map(([x, y, z]) => {
    const xx = x * Math.cos(yaw) + z * Math.sin(yaw),
      zz = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const yy = y * Math.cos(pitch) - zz * Math.sin(pitch),
      depth = y * Math.sin(pitch) + zz * Math.cos(pitch);
    const zoom = magnification * (top ? 21 : 240 / (8 - depth));
    return [
      x0 + zoom * (xx * Math.cos(roll) - yy * Math.sin(roll)),
      y0 - zoom * (xx * Math.sin(roll) + yy * Math.cos(roll)),
      depth,
    ];
  });
  const zavg = ([ids]) => ids.reduce((a, k) => a + vertices[k][2], 0) / ids.length;
  faces.sort((a, b) => zavg(a) - zavg(b));
  for (const [ids, color] of faces) {
    const xy = ids.flatMap(k => vertices[k].slice(0, 2));
    p.poly(xy, color);
    p.path(xy.concat(xy.slice(0, 2)), '#305678');
  }
  for (const k of [12, 13]) {
    const [x, y, d] = vertices[k];
    if (d > -0.6) p.glow(x, y, (9 + 2 * Math.sin(t * 9)) * magnification, '#54ebff', 0.7);
  }
}
