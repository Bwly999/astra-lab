import { kite } from './kite.js';

// One machine, changing questions. Silhouettes are drawn on the original
// 480×266 grid. All projections, wind, orbit and light paths are local.
const holoDark = '#101936',
  holoBlue = '#6cdffa',
  holoMint = '#67ffce',
  holoGold = '#ffc073',
  holoWhite = '#f3fff9',
  holoRose = '#ff8cbe';
const tau = Math.PI * 2;

export function deskCat(p, t) {
  const { sprite, path, rect } = p;
  const x = 234,
    y = 94;
  const a = Math.round(3 * Math.sin(t * 1.75));
  path([x + 22, y + 14, x + 27, y + 12, x + 30, y + 5, x + 34 + a, y + 4], holoDark, 4);
  path([x + 23, y + 15, x + 28, y + 13, x + 31, y + 6, x + 35 + a, y + 5], '#ffad64', 2);
  sprite(
    x,
    y,
    [
      '.1.......1................',
      '.11.....11................',
      '.121...121................',
      '12221112221...............',
      '12322222321...............',
      '12222222221...1111111.....',
      '12212221221111223223211...',
      '122244422222222232232221..',
      '.122444222222222222222221.',
      '.144454444222222222222221.',
      '..12252244422222222222221.',
      '..12444444422222222222221.',
      '..12444444422222222222221.',
      '..12444444422222222322221.',
      '..12444124442222223322221.',
      '..12444124442222233222221.',
      '..12444124442222232222221.',
      '..12222122221222222222221.',
      '..14444144441444444444441.',
      '..11111111111111111111111.',
    ],
    { 1: holoDark, 2: '#f79855', 3: '#b55743', 4: '#ffe9b9', 5: '#eb6d6f' }
  );
  if (t % 4.8 > 4.6) rect(x + 2, y + 6, 7, 1, '#d66e51');
}

export function glassDisplay(p, i, t) {
  const { line, rect, point, poly, ellipse, ring, circle, fade, glow, spark } = p;
  const x = 232,
    y = i >= 16 ? 72 : 74,
    bottom = i >= 16 ? 106 : 99;
  const tint = i === 17 ? holoBlue : i === 16 ? '#c797ff' : i === 14 ? holoGold : holoMint;
  const radius = i >= 16 ? 27 : 18;
  fade(0.1, () => poly([x - 9, bottom, x - radius, y - 9, x + radius, y - 9, x + 9, bottom], tint));
  glow(x, y, 28, tint, 0.2);
  ellipse(x, bottom, 14, 2, holoDark);
  ellipse(x, bottom, 10, 1, tint);
  if (i === 17) {
    ring(x, y + 7, 43, 11, '#508fc8');
    for (let j = 0; j < 3; j++) {
      const a = t * 0.5 + (j / 3) * tau;
      spark(x + 43 * Math.cos(a), y + 7 + 11 * Math.sin(a), j === 0 ? holoGold : holoBlue);
    }
    kite(p, t + 0.6, false, x, y - 4 + Math.sin(t * 1.1) * 2, 0.44);
  } else if (i === 16) {
    // Binary-star study: two lights on unequal orbits with a residual trail.
    for (const j of [1, -1]) {
      const a = t * 0.85 + (j < 0 ? Math.PI : 0),
        r = j < 0 ? 17 : 31,
        light = j < 0 ? holoGold : holoBlue;
      const at = q => [x + r * Math.cos(q), y + r * 0.6 * Math.sin(q) - 0.32 * r * Math.cos(q)];
      for (let k = 0; k < 80; k++) point(...at((k * tau) / 80), k % 3 ? '#9162a7' : light);
      const [u, v] = at(a);
      glow(u, v, 22, light, 0.53);
      circle(u, v, j < 0 ? 7 : 5, light);
      circle(u, v, j < 0 ? 4 : 3, holoWhite);
    }
    spark(x, y, holoWhite);
  } else if (i === 12) {
    for (let j = -18; j <= 18; j++) {
      const h = 1 + 13 * (0.5 + Math.sin(t * 2.3 + j * 0.53) * 0.5) * Math.cos(j * 0.08);
      rect(x + j * 1.87, y - h, 1, h * 2, j % 4 ? holoBlue : holoRose);
    }
    ring(x, y, 39, 18, '#7898cc');
    glow(x, y, 26, holoBlue, 0.27);
  } else if (i === 14) {
    for (let j = 0; j < 3; j++) {
      const u = x - 29 + 8 * j,
        v = y - 20 + 5 * j;
      rect(u, v, 43, 27, '#23304b');
      rect(u + 1, v + 1, 41, 25, ['#5c638d', '#477f99', '#1d3653'][j]);
      rect(u + 4, v + 4, 31, 2, j === 2 ? holoGold : holoBlue);
    }
    for (let j = 0; j < 5; j++) {
      const h = 3 + j * 2 + Math.sin(j + t) * 2;
      rect(x - 8 + j * 6, y + 12 - h, 4, h, j === 4 ? holoGold : holoMint);
    }
  } else if (i === 13 || i === 15) {
    const a = i === 15 ? 7 : 15;
    for (let j = 0; j < 2; j++) {
      const col = j === 0 ? holoBlue : holoGold,
        u = j === 0 ? -a : a;
      const points = [
        [x - 32, y],
        [x - 17, y + u],
        [x + 14, y + u],
        [x + 32, y],
      ];
      p.path(points.flat(), col);
      points.forEach(q => circle(...q, 2, holoWhite));
      const q = (t * (j === 1 && i === 15 ? 1.1 : 0.65) + j) % 3,
        k = Math.floor(q);
      const [a1, b1] = points[k],
        [a2, b2] = points[k + 1];
      circle(a1 + (q - k) * (a2 - a1), b1 + (q - k) * (b2 - b1), 3, col);
    }
  } else {
    const sides = 4 + (i - 8),
      size = 16;
    const project = (k, z) => {
      const a = (k * tau) / sides + t * 0.49 + z * 0.33;
      return [x + size * Math.cos(a), y + 0.37 * size * Math.sin(a) + z * size * 0.64];
    };
    for (let k = 0; k < sides; k++) {
      for (const z of [1, -1]) {
        const a = project(k, z);
        line(...a, ...project(k + 1, z), '#7be1f2');
        circle(...a, 1, holoWhite);
      }
      line(...project(k, -1), ...project(k, 1), tint);
    }
    circle(x, y, 3, holoWhite);
  }
}

export function emitterBase(p) {
  const { rect, poly, ellipse, line, grad } = p;
  const dark = holoDark;
  for (const x of [164, 291]) {
    const left = x === 164;
    rect(x, 123, 11, 63, dark);
    rect(x + 1, 125, 8, 57, '#34476d');
    rect(x + 3, 126, 3, 49, '#866baf');
    rect(x + 1, 122, 8, 7, '#7092bb');
    rect(x + 3, 121, 4, 4, holoWhite);
    rect(x + (left ? 7 : 0), 129, 2, 48, holoBlue);
    for (let j = 0; j < 6; j++) rect(x + 1, 132 + j * 6, 8, 2, '#2a345d');
    for (let j = 0; j < 3; j++) rect(x + 3, 131 + j * 12, 4, 2, holoMint);
    poly([x - 3, 183, x + 1, 171, x + 10, 171, x + 15, 183, x + 15, 191, x - 3, 191], dark);
    rect(x - 1, 182, 14, 6, '#3f537c');
    rect(x + 1, 182, 9, 1, holoBlue);
  }
  ellipse(232, 184, 67, 10, dark);
  rect(165, 166, 135, 19, dark);
  grad(167, 167, 130, 17, ['#416888', '#283c6a', '#364a74']);
  ellipse(232, 180, 65, 8, '#395679');
  ellipse(232, 177, 65, 8, dark);
  ellipse(232, 176, 65, 7, '#6889a6');
  ellipse(232, 173, 65, 8, dark);
  ellipse(232, 168, 66, 9, '#60669a');
  ellipse(232, 165, 66, 10, '#162245');
  ellipse(232, 164, 60, 9, '#3e80b1');
  ellipse(232, 164, 56, 8, '#142757');
  ellipse(232, 164, 42, 6, '#6deada');
  ellipse(232, 164, 35, 5, '#244e7b');
  ellipse(232, 164, 22, 3, holoBlue);
  for (let j = 0; j < 5; j++) {
    line(176 + j * 4, 175, 178 + j * 4, 181, dark);
    line(274 + j * 4, 181, 276 + j * 4, 175, dark);
  }
  rect(192, 176, 82, 10, dark);
  rect(195, 178, 76, 6, '#2d4666');
}

function futureCell(p, t, branch) {
  const { line, ring, circle, spark, fade, poly, glow } = p;
  const x = 232,
    y = 104,
    tint = [holoMint, holoBlue, '#b39bff'][branch];
  const vertices = [];
  for (let k = 0; k < 8; k++) {
    const a = t * 0.53 + (k * tau) / 8;
    vertices.push([x + 32 * Math.cos(a), y + 13 * Math.sin(a), Math.sin(a)]);
  }
  const top = [x, y - 49 + Math.sin(t) * 3],
    bottom = [x, y + 42 + Math.sin(t) * 3];
  for (let j = 0; j < 2; j++)
    for (let k = 0; k < 8; k++) {
      const a = vertices[k],
        b = vertices[(k + 1) % 8];
      if (a[2] + b[2] > 0 !== !!j) continue;
      const u = a.slice(0, 2),
        v = b.slice(0, 2);
      fade(j ? 0.34 : 0.18, () => {
        poly([...u, ...v, ...top], k % 3 ? tint : holoBlue);
        poly([...u, ...v, ...bottom], k % 2 ? '#467dd9' : holoRose);
      });
      const col = j ? holoWhite : '#678dda';
      line(...u, ...v, col);
      line(...u, ...top, col);
      line(...u, ...bottom, col);
      circle(...u, 2, tint);
    }
  glow(x, y, 39, tint, 0.46);
  circle(x, y, 8, '#bdfeff');
  spark(x, y, holoWhite, 13);
  ring(x, y, 54, 18, holoBlue, -0.13);
  const count = [3, 6, 15][branch];
  for (let k = 0; k < count; k++) {
    const a = t * 1.25 + (k * tau) / count;
    const u = x + 54 * Math.cos(a),
      v = y + 18 * Math.sin(a) - 7 * Math.cos(a);
    spark(u, v, k % 2 ? holoMint : holoGold, 2);
    glow(u, v, 6, tint, 0.34);
  }
}

function tideArchive(p, t) {
  const { ellipse, ring, line, rect, poly, glow } = p;
  const x = 232,
    y = 112 + 2 * Math.sin(t);
  // Synchronized leaves of the retractable roof form a book.
  for (let k = 0; k < 3; k++) ring(x, y + 14 + 8 * k, 46 - 5 * k, 10, '#6cd4e8');
  for (const side of [-1, 1]) {
    const s = side,
      roof = 24 + 16 * (0.5 + 0.5 * Math.sin(t * 0.84));
    const base = [x, y + 11, x + s * 43, y, x + s * 43, y + 11, x, y + 22];
    poly(base, s > 0 ? '#2c83a4' : '#3c74a4');
    line(x, y + 22, x + 43 * s, y + 11, holoMint, 2);
    for (let j = 0; j < 9; j++) {
      const u = 4 + j * 4.5;
      rect(x + s * u, y + 6 - u * 0.25, 2, 7, j % 3 ? holoGold : holoWhite);
      if (j % 2 === 0) rect(x + s * u, y - 21 - u * 0.25, 1, 25, '#8fe4df');
    }
    for (let j = 0; j < 4; j++) {
      const offset = 5 - j * 2,
        dx = 36 + j * 3;
      poly(
        [
          x,
          y - 11 + offset,
          x + s * dx,
          y - roof + offset,
          x + s * dx,
          y - roof - 11 + offset,
          x,
          y - 22 + offset,
        ],
        j === 3 ? '#f9f0bc' : j % 2 ? '#c5795f' : '#ffa681'
      );
      line(x, y - 13 + offset, x + s * dx, y - roof + offset, '#fff5d0');
    }
    for (let j = 0; j < 3; j++)
      line(
        x + s * 9,
        y - 15 - j * 3 - (roof - 11) * 0.2,
        x + s * 36,
        y - 15 - j * 3 - (roof - 11) * 0.8,
        '#cc7a66'
      );
  }
  ellipse(x, y + 39, 23, 2, holoMint);
  glow(x, y, 46, holoBlue, 0.3);
}

function moonTelescope(p, t) {
  const { poly, ellipse, line, circle, spark, glow, ring } = p;
  const x = 230,
    y = 107;
  ellipse(x, y + 34, 28, 5, holoDark);
  ellipse(x, y + 33, 25, 4, holoBlue);
  for (const side of [1, -1]) {
    line(x - 3, y - 2, x + side * 18, y + 32, '#435bb5', 6);
    line(x - 2, y - 5, x + side * 18, y + 32, '#afc9ec', 2);
  }
  const angle = t * 0.23;
  const angle2 = -0.69 + 0.15 * Math.sin(angle);
  p.ctx.save();
  p.ctx.translate(x, y);
  p.ctx.rotate(angle2);
  poly([-39, -13, 39, -13, 23, 4, 0, 14, -23, 4], '#4d63ad');
  for (let j = -2; j <= 2; j++) line(j * 17, -12, 0, 11, '#9cbcf1');
  ellipse(0, -13, 39, 10, '#bdd8f9');
  ellipse(0, -13, 36, 8, '#3154a0');
  ring(0, -13, 26, 5, holoBlue);
  ring(0, -13, 14, 3, holoMint);
  for (let j = -1; j <= 1; j++) line(0, -43, j * 34, -13, j ? holoWhite : holoMint, 1);
  circle(0, -44, 4, holoGold);
  circle(0, -44, 2, holoWhite);
  for (let j = 0; j < 3; j++) {
    const d = 6 + ((j * 7 + t * 6) % 21);
    ring(0, -44, d, d, holoBlue, 0, 3.95, 5.48);
  }
  glow(0, -44, 14, holoBlue, 0.52);
  p.ctx.restore();
  for (let m = 0; m < 5; m++) spark(250 + m * 8, 77 + Math.sin(m + t * 0.4) * 10, holoGold, (m % 2) + 1);
}

function habitat(p, x, y, r, t, tint, spin) {
  const { ellipse, ring, line, circle, glow, rect } = p;
  ellipse(x, y, r, r, '#1a2754');
  const v = Math.cos(t * 0.39 + spin) * 0.9;
  for (let j = 0; j < 8; j++) {
    const a = spin + (j * tau) / 8 + t * 0.4;
    const u = x + r * Math.cos(a),
      w = y + r * 0.57 * Math.sin(a);
    line(x, y, u, w, '#4874ac');
  }
  ring(x, y, r, r * 0.56, tint);
  ring(x, y, r, r, holoBlue, v);
  ring(x, y, r, 0.9 * r, '#5f99de', v + 0.7);
  ring(x, y, r * 1.35, r * 0.3, tint, v);
  for (let n = 0; n < 9; n++) {
    const a = t * 0.77 + (n * tau) / 9,
      u = r * 1.35 * Math.cos(a),
      b = r * 0.3 * Math.sin(a);
    rect(
      x + u * Math.cos(v) - b * Math.sin(v) - 1,
      y + u * Math.sin(v) + b * Math.cos(v) - 1,
      3,
      3,
      n % 2 ? holoWhite : holoGold
    );
  }
  circle(x, y, 5, tint);
  circle(x, y, 2, holoWhite);
  glow(x, y, r + 7, tint, 0.55);
}

function lightSails(p, t) {
  const { line, poly, circle, glow, ring, rect } = p;
  const x = 231,
    y = 105;
  circle(x, y, 17, holoGold);
  circle(x, y, 14, '#fff9cc');
  glow(x, y, 48, '#ffb26b', 0.69);
  for (let j = 0; j < 12; j++) {
    const r = 32 + 3 * (j % 3),
      a = t * 0.28 + (j * tau) / 12;
    const v = (angle, r) => [x + r * Math.cos(angle), y + r * Math.sin(angle)];
    const coords = [...v(a - 0.19, r), ...v(a + 0.17, r + 2), ...v(a + 0.21, r * 1.44), ...v(a - 0.18, r * 1.4)];
    poly(coords, ['#417697', '#4270ad', '#bb8bc7'][j % 3]);
    p.path([...coords, ...coords.slice(0, 2)], j % 4 ? holoMint : holoGold);
    line(...v(a - 0.19, r), ...v(a + 0.21, r * 1.44), holoWhite);
    line(...v(a, r), ...v(a, 22), '#ecb265');
    rect(...v(a + 0.21, r * 1.44), 2, 2, holoWhite);
  }
  ring(x, y, 58, 20, holoGold, -0.48);
}

function beacon(p, t) {
  const { path, ellipse, line, circle, spark, glow, poly, fade, rect } = p;
  const y = 2 * Math.sin(t * 0.9);
  const nodes = [
    [190, 123],
    [182, 100],
    [200, 81],
    [221, 54],
    [249, 66],
    [266, 83],
    [281, 107],
    [276, 126],
    [252, 141],
    [217, 149],
  ];
  for (let j = 0; j < nodes.length; j++) {
    const [x, z] = nodes[j],
      q = (j + t * 1.6) % nodes.length;
    line(x, z, ...nodes[(j + 1) % nodes.length], '#5095c1');
    spark(x, z, j % 3 ? holoBlue : holoWhite, 2);
    glow(x, z, 8, holoBlue, 0.4);
    if (q < 1) circle(x, z, 3, holoGold);
  }
  p.ctx.save();
  p.ctx.translate(232, 108 + Math.round(y));
  ellipse(-8, 26, 22, 5, holoDark);
  ellipse(-8, 25, 21, 4, '#d06b48');
  ellipse(-8, 24, 18, 3, holoGold);
  path([-7, 24, -21, -1, 1, -26, 13, -23], holoDark, 5);
  path([-6, 25, -20, 0, 2, -25, 14, -22], '#e57047', 3);
  for (const [x, z] of [
    [-4, 23],
    [-18, 1],
    [3, -24],
  ]) {
    circle(x, z, 5, holoDark);
    circle(x, z, 3, holoGold);
    circle(x, z, 1, holoDark);
  }
  fade(0.28, () => poly([9, -9, 27, -15, 42, 23, 12, 25], '#ffe493'));
  circle(18, -11, 8, '#fffdd9');
  poly([1, -6, 5, -17, 11, -24, 21, -24, 33, -14], holoDark);
  poly([3, -8, 7, -17, 12, -22, 21, -22, 30, -14], '#f97b49');
  line(1, -6, 32, -14, holoGold, 2);
  glow(19, -8, 31, '#ffb84d', 0.64);
  for (let j = 0; j < 13; j++) rect(11 + j * 2, 22 - ((j * 17 + t * 7) % 27), 1, 1, holoWhite);
  p.ctx.restore();
}

export function stellarDisplay(p, i, t, part, ratio, branch = 2) {
  const { rect, poly, line, fade, glow, circle, spark } = p;
  const tint = [holoMint, holoBlue, '#be97ff'][branch];
  fade(0.12, () => poly([190, 165, 170, 68, 292, 68, 274, 165], tint));
  for (let j = 0; j < 14; j++) {
    const y = (j * 13 + t * 12) % 96,
      sign = j % 2 ? 1 : -1;
    fade(0.55 - y / 192, () =>
      line(232 + sign * (21 + j * 2 + y * 0.2), 163 - y, 232 + sign * (22 + j * 2 + y * 0.2), 159 - y, tint)
    );
  }
  glow(232, 130, 88, tint, 0.2);
  for (let j = 0; j < 6; j++) {
    const a = t * 0.6 + (j * tau) / 6;
    circle(232 + 53 * Math.cos(a), 165 + 7 * Math.sin(a), 1, j % 2 ? holoWhite : tint);
  }
  switch (i) {
    case 18:
      futureCell(p, t, branch);
      break;
    case 19:
      tideArchive(p, t);
      break;
    case 20:
      moonTelescope(p, t);
      break;
    case 21: {
      const shifts = [5 * Math.sin(t * 0.62), 4 * Math.cos(t * 0.44)];
      const a = [201, 119 + shifts[0]],
        b = [263, 86 + shifts[1]];
      line(...a, ...b, holoMint);
      for (let j = 0; j < 4; j++) {
        const k = (j * 0.25 + t * 0.38) % 1;
        spark(a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1]), holoWhite, 1);
      }
      habitat(p, ...a, 22, t, holoBlue, 0);
      habitat(p, ...b, 25, t, holoGold, 2);
      break;
    }
    case 22:
      lightSails(p, t);
      break;
    case 23:
      beacon(p, t);
      break;
  }
  for (const x of [169, 296]) {
    spark(x, 123, tint);
    glow(x, 123, 14, holoBlue, 0.41);
  }
  rect(196, 179, Math.round(74 * ratio), 3, holoMint);
  for (let j = 0; j < 3; j++) rect(223 + j * 7, 187, 4, 2, j === part ? holoGold : '#486ba9');
}
