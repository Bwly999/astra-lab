/*
 * Unit meshes with separate support points and outward normals. A roundover
 * of constant width is added in the vertex shader after non-uniform sizing.
 * Each shape is uploaded once, regardless of the number of bricks.
 */
import { TAU } from './math.mjs';
export function meshFor(shape, detail = 1) {
  const data = [],
    index = [];
  function vert(seed, normal) {
    const length = Math.hypot(...normal) || 1;
    data.push(...seed, ...normal.map(x => x / length));
    return data.length / 6 - 1;
  }
  function tri(a, b, c) {
    // Orient each triangle outwards for both the main pass and the light.
    const pt = i => [0, 1, 2].map(k => data[6 * i + k] + data[6 * i + 3 + k] * 0.134);
    const p = pt(a),
      u = pt(b).map((v, i) => v - p[i]),
      v = pt(c).map((v, i) => v - p[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n.reduce((s, x, k) => s + x * data[6 * a + 3 + k], 0) < 0) index.push(a, c, b);
    else index.push(a, b, c);
  }
  function grid(cols, rows, fn) {
    const start = data.length / 6;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        fn(i, j);
        if (i && j) {
          const k = start + j * (cols + 1) + i;
          tri(k, k - 1, k - cols - 1);
          tri(k - 1, k - cols - 2, k - cols - 1);
        }
      }
  }
  if (shape === 'box') {
    const t = detail === 2 ? [-1, -0.48, -0, +0, 0.48, 1] : [-1, -0, +0, 1];
    for (let k = 0; k < 3; k++)
      for (const side of [-1, 1]) {
        grid(t.length - 1, t.length - 1, (i, j) => {
          const n = [0, 0, 0],
            s = [0, 0, 0];
          s[k] = n[k] = side;
          n[(k + 1) % 3] = t[i];
          n[(k + 2) % 3] = t[j];
          s[(k + 1) % 3] = i < t.length / 2 ? -1 : 1;
          s[(k + 2) % 3] = j < t.length / 2 ? -1 : 1;
          vert(s, n);
        });
      }
  } else if (shape === 'disc' || shape === 'peg') {
    const seg = detail === 2 ? 40 : 15;
    const rings = detail === 2 ? [-3, -2, -1, 1, 2, 3] : [-3, -1, 1, 3];
    const axes = (x, y, z) => (shape === 'disc' ? [x, y, z] : [x, z, -y]);
    grid(seg, rings.length - 1, (i, j) => {
      const a = (TAU * i) / seg,
        x = Math.cos(a),
        y = Math.sin(a),
        sign = Math.sign(rings[j]);
      const angle = ((Math.abs(rings[j]) - 1) * Math.PI) / 4;
      vert(axes(x, y, sign), axes(x * Math.cos(angle), y * Math.cos(angle), sign * Math.sin(angle)));
    });
    for (const side of [-1, 1]) {
      const c = vert(axes(0, 0, side), axes(0, 0, side)),
        k = side === 1 ? (rings.length - 1) * (seg + 1) : 0;
      for (let i = 0; i < seg; i++) tri(c, k + i, k + i + 1);
    }
  } else if (shape === 'ball') {
    const n = detail === 2 ? 28 : 14;
    grid(n, n / 2, (i, j) => {
      const a = (i * TAU) / n,
        b = (j / n - 0.25) * TAU;
      const p = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      vert(p, p);
    });
  } else if (shape === 'cone') {
    grid(32, 1, (i, j) => {
      const a = (TAU * i) / 32,
        x = Math.cos(a),
        z = Math.sin(a);
      vert([x * (j ? 0.065 : 1), 2 * j - 1, z * (j ? 0.065 : 1)], [x, 0.465, z]);
    });
    for (const side of [-1, 1]) {
      const c = vert([0, side, 0], [0, side, 0]),
        k = side === 1 ? 33 : 0;
      for (let i = 0; i < 32; i++) tri(c, k + i, k + i + 1);
    }
  } else {
    const pts =
      shape === 'roof'
        ? [
            [-1, -1],
            [1, -1],
            [0, 1],
          ]
        : Array.from({ length: 10 }, (_, i) => {
            const a = (i * TAU) / 10,
              r = i % 2 ? 0.525 : 1;
            return [-Math.sin(a) * r, Math.cos(a) * r];
          });
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i],
        q = pts[(i + 1) % pts.length];
      const n = [q[1] - p[1], p[0] - q[0], 0];
      const a = vert([...p, -1], n),
        b = vert([...q, -1], n),
        c = vert([...q, 1], n),
        d = vert([...p, 1], n);
      tri(a, b, c);
      tri(c, d, a);
      for (const k of [-1, 1]) {
        const norm = [0, 0, k];
        tri(vert([0, 0, k], norm), vert([...p, k], norm), vert([...q, k], norm));
      }
    }
  }
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}
