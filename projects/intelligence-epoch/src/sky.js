import { noiseSource } from './pixel.js';

export const VIEW_W = 480,
  VIEW_H = 266;
const SKIES = [
  ['#141746', '#493d86', '#a9649a', '#fa9976', '#ffd089'],
  ['#151645', '#323985', '#7277ca', '#ffa18b', '#ffdf91'],
  ['#121934', '#283d70', '#7473b1', '#d77191', '#ffb770'],
  ['#17264a', '#28558a', '#558bb6', '#f4a694', '#ffe4b1'],
  ['#111430', '#332869', '#6b439f', '#cf628e', '#ffa071'],
  ['#06192d', '#103e5c', '#287590', '#54bda9', '#ebdb8b'],
  ['#111631', '#332b7d', '#5756bf', '#bc8ec4', '#ffcb9a'],
  ['#0e1537', '#263b78', '#3458a4', '#7d74bf', '#e386aa'],
];
export function skySpec(i) {
  const n = i % 8;
  const night = [5, 7, 10, 13, 16, 17, 18].includes(i);
  const space = i >= 20;
  const colors =
    i >= 18
      ? i === 18
        ? ['#031834', '#142756', '#274c83', '#358c97', '#9bcaad']
        : i === 19
          ? ['#111c41', '#174366', '#177a92', '#50d2be', '#f7cd91']
          : i === 20
            ? ['#090d28', '#172347', '#283668', '#38608a', '#75a7bd']
            : i === 21
              ? ['#120f29', '#331f4b', '#7d3b65', '#c9706c', '#ffb97c']
              : ['#060d20', '#151445', '#302b6e', '#684ba1', '#a675ae']
      : SKIES[n];
  return {
    colors,
    night,
    space,
    accent: night || space ? '#86e5ff' : '#ffd28f',
    sunX: 320 + Math.round(20 * Math.cos(i * 3)),
    sunY: 78 + Math.round(11 * Math.sin(i * 1.65)),
  };
}

function drawClouds(p, i, rand, colors) {
  const { rect, ellipse, fade } = p;
  for (let k = 0; k < 30; k++) {
    const x = Math.floor(rand(-70, 500)),
      y = Math.floor(rand(24, 118)),
      w = rand(9, 75),
      h = rand(1, 6);
    const col = y < 55 ? colors[3] : colors[4];
    fade(rand(0.09, 0.38), () => {
      for (let n = 0; n < 8; n++) {
        const dx = rand(-0.4, 0.4) * w;
        const rad = Math.floor(rand(0.1, 0.35) * w);
        ellipse(x + dx, y, rad, Math.ceil(h * rand(0.1, 1.1)), col);
      }
      rect(x - w * 0.66, y + 2, w * 1.32, 1, col);
      rect(x - w * 0.45, y + 4, w * 0.72, rand(1, 2), col);
    });
  }
}
function city(p, i, rand, depth) {
  const { rect, point, poly, line, fade } = p;
  const palette =
    i === 19
      ? ['#416d88', '#2b4969', '#193151', '#0e203e']
      : i === 5 || i === 13
        ? ['#42778a', '#305b70', '#1b3859', '#131e40']
        : ['#a55d83', '#714771', '#392e60', '#221e46'];
  const col = palette[depth];
  const base = 135 + depth * 13;
  const glass = ['#ef9985', '#d88796', '#925c8d', '#3a4a79'][depth];
  const yMin = i < 3 ? 0 : i < 8 ? 9 : 20;
  let x = -10;
  while (x < 490) {
    const w = Math.floor(rand(5, depth < 2 ? 15 : 26));
    let h = Math.floor(rand(7, 32 + depth * 4 + yMin));
    if (rand() < 0.08 && i > 2) h += Math.floor(rand(18, 47));
    const y = base - h;
    rect(x, y, w, h + 40, col);
    if (rand() < 0.55) rect(x + 2, y - rand(2, 5), w * 0.54, 5, col);
    if (rand() < 0.23) {
      const antenna = rand(3, 17);
      rect(x + 3, y - antenna, 1, antenna + 1, col);
      point(x + 3, y - antenna, '#ffac86');
    }
    if (i > 5 && h > 54 && rand() < 0.7) {
      poly([x, y, x + w * 0.7, y - 14, x + w, y + 2], col);
      line(x + w - 2, y - 1, x + w - 2, y + h, rand() < 0.6 ? '#56d9ed' : '#ff976f');
    }
    fade(0.3, () => rect(x + w - 2, y, 2, h, glass));
    if (depth >= 1) {
      const step = depth === 1 ? 2 : 4;
      const light = i > 4 && rand() > 0.5 ? '#7adbf5' : '#ffba74';
      for (let a = x + 2; a < x + w - 2; a += step)
        for (let b = y + 3; b < base - 2; b += step) {
          if (rand() < 0.23) rect(a, b, depth === 1 ? 1 : 2, 1, rand() < 0.5 ? light : glass);
        }
    }
    x += w + Math.floor(rand(0, 4));
  }
}
function tower(p, x, y, size, shade, glint) {
  const { line, path, rect, point } = p;
  const levels = 8;
  for (let j = 0; j <= levels; j++) {
    const r = j / levels,
      z = y + size * r;
    const a = size * (0.012 + 0.16 * r * r);
    line(x - a, z, x + a, z, shade);
    if (j === 0) continue;
    const prev = size * (0.012 + 0.16 * ((j - 1) / levels) ** 2);
    line(x - prev, z - size / levels, x + a, z, shade);
    line(x + prev, z - size / levels, x - a, z, shade);
    line(x - prev, z - size / levels, x - a, z, shade, 2);
    line(x + prev, z - size / levels, x + a, z, shade, 2);
    line(x + prev + 2, z - size / levels, x + a + 2, z, glint);
  }
  rect(x - 2, y + 3, 5, 9, shade);
  rect(x, y - 15, 1, 23, shade);
  rect(x - 5, y + 10, 11, 2, shade);
  rect(x - 8, y + size * 0.35, 17, 3, shade);
  path(
    [
      x - 10,
      y + size * 0.36 - 4,
      x - 10,
      y + size * 0.36 + 1,
      x + 10,
      y + size * 0.36 + 1,
      x + 10,
      y + size * 0.36 - 4,
    ],
    shade
  );
  point(x, y - 15, '#fff0b5');
}
function planet(p, i, rand, x, y, r, col) {
  const { ellipse, ring, rect, fade, glow } = p;
  glow(x, y, r * 2, col, 0.22);
  if (i !== 20)
    for (let j = 0; j < 5; j++) ring(x, y, r * (1.41 + j * 0.055), r * 0.31, col, -0.29, Math.PI, Math.PI * 2);
  ellipse(x, y, r, r, '#e7c5a7');
  const bands =
    i === 21
      ? ['#eb9d6e', '#9b5367', '#f5cb90', '#bd6653', '#b96a85']
      : i === 20
        ? ['#569dcc', '#457995', '#62c4c2', '#4871b0', '#415db2']
        : ['#8f73d5', '#674bba', '#6e66bc', '#a598dc', '#5c418c'];
  let c = bands[0];
  for (let j = 1 - r; j < r; j++) {
    const dx = Math.floor(Math.sqrt(r * r - j * j));
    if (rand() < 0.3) c = bands[Math.floor(rand(0, 5))];
    rect(x - dx + 1, y + j, 2 * dx - 1, 1, c);
    fade(0.53, () =>
      rect(
        x + Math.round(dx * (0.12 - (j / r) * 0.56)),
        y + j,
        dx - Math.round(dx * (0.12 - (j / r) * 0.56)),
        1,
        '#1c174c'
      )
    );
  }
  if (i !== 20)
    for (let j = 0; j < 7; j++)
      ring(
        x,
        y,
        r * (1.41 + j * 0.055),
        r * (0.3 + 0.02 * j),
        j % 3 === 0 ? '#f9cc9d' : '#cf93be',
        -0.29,
        0,
        Math.PI
      );
  else {
    for (let k = 0; k < 9; k++) {
      const u = x + Math.floor(rand(-14, 13)),
        v = y + Math.floor(rand(-18, 16));
      ellipse(u, v, rand(5, 10), 1, '#9edfe1');
      rect(u - 2, v - 1, rand(4, 8), 1, '#c6f4ef');
    }
  }
}

export function paintSky(p, i) {
  const { colors, space, night, sunX: x, sunY: y } = skySpec(i);
  const rand = noiseSource(1127 + i * 927);
  const { rect, point, circle, ellipse, grad, glow, spark, fade, curve, poly } = p;
  grad(0, 0, VIEW_W, 143, colors);
  rect(0, 143, VIEW_W, 130, colors[4]);
  if (space) {
    for (let n = 0; n < 120; n++) {
      const xx = rand(0, 480);
      glow(xx, 123 - xx / 5 + rand(-15, 15), rand(13, 45), rand() < 0.5 ? '#d16bc9' : '#6259f5', 0.043);
    }
  }
  for (let j = 0; j < (space ? 510 : 128); j++) {
    const xx = rand(0, 480),
      yy = rand(0, space ? 144 : 86);
    fade(rand(0.24, 0.94), () => {
      if (rand() < 0.045) spark(xx, yy, '#fff6cd', rand() < 0.2 ? 2 : 1);
      else point(xx, yy, '#fffde6');
    });
  }
  if (space && i !== 19) {
    planet(
      p,
      i,
      rand,
      i === 23 ? 365 : x,
      y - 5,
      i === 21 ? 58 : i === 20 ? 27 : 39,
      i === 21 ? '#fa9b64' : '#8477ff'
    );
    if (i === 23) planet(p, i, rand, 164, 58, 15, '#6589df');
  } else {
    const r = night ? 18 : i === 0 ? 28 : 26;
    const col = night ? '#9efaff' : '#ffeeb6';
    glow(x, y, 103, night ? '#5d8fff' : '#ff9659', 0.53);
    glow(x, y, 55, night ? '#54cbec' : '#ffc476', 0.42);
    circle(x, y, r, col);
    circle(x, y - 1, r - 1, night ? '#e9fcff' : '#fff6c7');
    if (night) {
      for (let j = 0; j < 6; j++) ellipse(x + rand(-11, 8), y + rand(-10, 10), rand(1, 4), rand(1, 3), '#bddff5');
    } else {
      for (let j = 6; j < r; j += 5) {
        const dx = Math.floor(Math.sqrt(r * r - j * j));
        rect(x - dx, y + j, 2 * dx, 1 + j / 24, j > 20 ? colors[3] : '#ffc381');
      }
    }
    drawClouds(p, i, rand, colors);
    for (let j = 0; j < 12; j++) {
      const u = rand(-47, 32),
        v = rand(4, r + 10);
      rect(x + u, y + v, rand(7, 32), 1, rand() < 0.5 ? '#ffdfa2' : colors[3]);
    }
  }
  // Several overlapping jagged ridges below the skyline.
  for (let m = 0; m < 3; m++) {
    const pts = [-2, 163];
    let y0 = 115 + m * 8;
    for (let j = -2; j < 505; j += 5) {
      y0 = Math.max(85 + m * 10, Math.min(130 + m * 8, y0 + rand(-7, 7)));
      pts.push(j, y0 + 10 * Math.sin(j / 27));
    }
    pts.push(500, 181, -2, 181);
    const rocks = space
      ? ['#544679', '#3b3568', '#292559']
      : night
        ? ['#6b6b9e', '#595588', '#484470']
        : ['#cf7a83', '#ad6686', '#704875'];
    poly(pts, rocks[m]);
  }
  if (i === 19) {
    grad(0, 107, 480, 88, ['#43bcb6', '#3c7093', '#203657']);
    for (let j = 0; j < 300; j++) {
      const u = rand(0, 480);
      rect(u, rand(107, 190), rand(1, 20), 1, Math.abs(x - u) < 40 ? '#ffd09b' : '#6fcbb7');
    }
    for (let j = 0; j < 8; j++) rect(50 + j * 58, 93 + ((j * 11) % 26), 2, 48, '#395876');
  } else if (space) {
    for (let m = 0; m < 3; m++) {
      const a = 122 + m * 18;
      const pts = [0, 217];
      for (let j = 0; j <= 485; j += 5) pts.push(j, a + rand(-5, 5) + Math.sin(j / 29) * 6);
      pts.push(487, 215);
      poly(pts, ['#a57494', '#664479', '#322e59'][m]);
    }
    for (let z = 0; z < 6; z++) {
      const xx = 45 + rand(0, 395),
        sz = rand(6, 25),
        yy = rand(127, 162);
      ellipse(xx, yy, sz, sz * 0.74, '#5cc9e9');
      ellipse(xx, yy + 2, sz - 1, sz * 0.7, '#263568');
      rect(xx - sz - 4, yy, sz * 2 + 8, 8, '#242750');
      for (let j = xx - sz; j < xx + sz; j += 4) rect(j, yy + 2, 2, 1, '#6debe2');
    }
  } else {
    for (let j = 0; j < 4; j++) city(p, i, rand, j);
    tower(p, 395, i < 4 ? 61 : 39, 110, '#2c234b', '#a36389');
    tower(p, 127, i < 4 ? 109 : 73, 83, '#3d2c5b', '#a76182');
    curve(0, 61, 65, 113, 128, i < 4 ? 122 : 89, '#34294c');
    curve(127, i < 4 ? 122 : 89, 253, 175, 396, i < 4 ? 100 : 83, '#362651');
    curve(396, i < 4 ? 100 : 83, 432, 111, 490, 47, '#312445');
  }
  fade(0.11, () => {
    poly([69, 0, 140, 0, 39, 180, -33, 180], '#a3bdf6');
    poly([151, 0, 163, 0, 61, 180, 49, 180], '#a3bdf6');
  });
}

export function movingSky(p, i, t) {
  const { point, rect, glow, line, spark, fade } = p;
  const { space } = skySpec(i);
  for (let j = 0; j < (space ? 40 : 15); j++) {
    const wave = Math.sin(t * (1.2 + (j % 3) * 0.5) + j * 6.3);
    if (wave < 0.12) continue;
    const x = 44 + ((j * 113 + i * 17) % 393),
      y = 12 + ((j * 37) % 75);
    fade(0.2 + wave * 0.72, () => spark(x, y, '#ffeac8', j % 5 === 0 ? 2 : 1));
  }
  if (i === 19) {
    for (let j = 0; j < 8; j++) {
      const u = 50 + j * 58,
        z = 93 + ((j * 11) % 26);
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3 + j + t * 0.73;
        line(u, z, u + 17 * Math.cos(ang), z + 17 * Math.sin(ang), '#ffddb1', 2);
      }
      p.circle(u, z, 2, '#587991');
      rect(u - 9 + Math.sin(t + j) * 4, 133 + (j % 5) * 4, 12, 1, '#a6ece1');
    }
  } else if (!space) {
    const y = i < 4 ? 46 : 24;
    if (Math.sin(t * 4) > 0) {
      glow(395, y, 7, '#ff4c64', 0.53);
      rect(394, y, 3, 2, '#ff9d85');
    }
  }
  const shipX = ((t * (space ? 18 : 6) + 207) % 568) - 35;
  if (i < 4) {
    for (let j = 0; j < 4; j++) {
      const x = shipX + j * 8,
        y = 74 + (j === 1 ? -4 : j === 2 ? -1 : 4) + Math.cos(t + j);
      const yy = y + Math.sin(t * 5 + j) * 2;
      line(x, y, x + 3, yy, '#462951');
      line(x + 3, yy, x + 6, y, '#462951');
    }
  } else {
    const y = 64 + 5 * Math.cos(t / 2);
    for (let j = 0; j < 4; j++) {
      const x = ((shipX + j * 179) % 570) - 40,
        z = y + j * 16;
      fade(0.5, () => rect(x - 16, z, 17, 1, j % 2 ? '#ffcc9f' : '#8fffec'));
      rect(x, z - 1, 9, 2, '#c5b8dd');
      rect(x + 3, z - 3, 4, 2, '#443956');
      point(x + 9, z, '#fffde8');
      glow(x - 1, z, 4, '#4df9ed', 0.9);
    }
  }
  const shooting = t % 11;
  if (shooting < 1.7) {
    const x = 317 - shooting * 74,
      y = 2 + shooting * 44;
    fade(Math.sin((shooting / 1.7) * Math.PI) * 0.87, () => {
      line(x, y, x + 34, y - 20, '#e3bcda');
      rect(x, y, 3, 2, '#fffbea');
      glow(x, y, 4, '#ffcd86');
    });
  }
}
