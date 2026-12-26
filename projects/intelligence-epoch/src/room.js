import { deskCat, glassDisplay, emitterBase, stellarDisplay } from './installations.js';
import { noiseSource, pen, layer } from './pixel.js';
import { paintSky, movingSky, VIEW_W, VIEW_H } from './sky.js';

const ink = '#0b0e24',
  black = '#060c19',
  dark = '#141831',
  blue = '#2d3453',
  steel = '#535f7b',
  light = '#a6a0a4';
const peach = '#ffad68',
  sun = '#ffdb96',
  mint = '#6afcce',
  aqua = '#6ccfff',
  violet = '#b891ff';

function casing(p, x, y, w, h, type = 0, r = 2) {
  const { rect, rounded } = p;
  const colors = [
    [dark, '#373d59', '#69718b', '#12172a', '#232b46'],
    ['#58384a', '#e6ac83', '#ffdaa3', '#7e5057', '#ad6d5b'],
    ['#634b55', '#dcc1a3', '#fff0bc', '#876563', '#b38f79'],
    ['#193751', '#2c5570', '#71bfd8', '#11243b', '#23405a'],
    ['#2d2556', '#54457c', '#b996de', '#221b49', '#483a79'],
  ][type];
  rounded(x - 1, y - 1, w + 2, h + 2, r + 1, ink);
  rounded(x, y, w, h, r, colors[0]);
  rounded(x + 1, y + 1, w - 3, h - 3, r, colors[1]);
  rect(x + r, y, w - r * 2, 1, colors[2]);
  rect(x + 2, y + h - 4, w - 5, 2, colors[4]);
  rect(x + 1, y + r, 1, h - 2 * r - 1, colors[4]);
  rect(x + w - 4, y + 2, 2, h - 5, colors[3]);
  if (w > 15) {
    rect(x + 3, y + 3, 1, 1, colors[3]);
    rect(x + w - 6, y + 3, 1, 1, colors[3]);
    rect(x + w - 6, y + h - 6, 1, 1, colors[3]);
    rect(x + 3, y + h - 6, 1, 1, colors[3]);
  }
}

function plant(p, x, y, size, rand, glowing = false) {
  const { rect, poly, path, ellipse } = p;
  const colors = glowing
    ? ['#1f4260', '#266992', '#47cbd2', '#aeffee']
    : ['#142745', '#1a4b4f', '#2b7966', '#90be73'];
  for (let j = 0; j < 24; j++) {
    const k = j % 2 ? 1 : -1;
    const length = rand(0.5, 1.1) * size;
    const u = x + rand(0.06, 0.72) * size * k,
      v = y - length + rand(0, size * 0.5);
    const m = x + (u - x) * 0.5,
      n = v + (y - v) * 0.19;
    const w = rand(2, 5);
    poly([x, y, m - w, n, u, v, m + w, n], colors[j < 8 ? 0 : j < 19 ? 1 : 2]);
    path([x, y - 1, m, n + 2, u, v], colors[j > 20 ? 3 : 2]);
  }
  const w = size * 0.35;
  poly([x - w, y, x + w, y, x + w * 0.75, y + w * 1.19, x - w * 0.75, y + w * 1.19], ink);
  poly([x - w + 1, y, x + w - 2, y, x + w * 0.61, y + w, x - w * 0.68, y + w], glowing ? '#596997' : '#a9514a');
  rect(x - w, y - 1, w * 2, 3, glowing ? '#879dbb' : '#d87958');
  rect(x - w + 3, y + 3, w * 0.25, Math.max(1, w - 4), glowing ? '#7f91b0' : '#df795a');
  ellipse(x, y - 2, w, 1, '#302139');
}

function windowFrame(p, i, rand) {
  const { rect, grad, curve, line, path, poly, glow } = p;
  // Roof trusses, frosted window edges and asymmetrical cable looms.
  grad(0, 0, VIEW_W, 14, [ink, '#191934', '#343451']);
  rect(0, 13, 480, 3, ink);
  rect(0, 16, 480, 1, '#78506c');
  for (let x = 0; x < 480; x += 36) {
    rect(x, 3, 33, 5, '#2a2a48');
    rect(x + 1, 6, 29, 2, ink);
    rect(x + 5, 2, 2, 3, steel);
  }
  for (const x of [0, 457]) {
    rect(x, 0, 27, 200, ink);
    rect(x + 3, 12, 15, 180, blue);
    rect(x + 13, 21, 6, 154, dark);
    rect(x + 7, 23, 1, 105, '#845266');
    for (let y = 15; y < 150; y += 20) rect(x + 5, y, 13, 3, '#202541');
  }
  for (const x of [33, 443]) {
    rect(x - 3, 16, 11, 161, ink);
    rect(x - 2, 16, 6, 159, blue);
    rect(x + 3, 16, 1, 150, '#905477');
    poly([x, 37, x, 16, x + (x > 240 ? -21 : 21), 16], ink);
  }
  for (const x of [106, 420]) {
    rect(x, 14, 5, 157, ink);
    rect(x + 1, 16, 2, 149, '#383654');
    rect(x + 5, 17, 1, 147, '#a96d72');
    rect(x - 3, 20, 11, 9, dark);
    rect(x - 1, 21, 8, 1, steel);
  }
  rect(14, 161, 455, 23, ink);
  rect(21, 163, 442, 9, '#363655');
  rect(21, 163, 441, 1, '#ce826e');
  rect(19, 152, 439, 4, '#211b38');
  rect(19, 152, 439, 1, '#6a495e');
  for (const a of [
    [1, 25, 56, 60, 114, 5],
    [1, 8, 30, 77, 76, 6],
    [72, 3, 116, 43, 164, 4],
    [98, 2, 169, 51, 213, 3],
    [165, 0, 210, 28, 255, 0],
    [363, 10, 433, 78, 472, 12],
    [372, 12, 457, 54, 475, 41],
    [410, -3, 437, 80, 488, 46],
  ]) {
    curve(...a, ink, 2);
    if (rand() > 0.45) curve(a[0], a[1] + 5, a[2] + 1, a[3] + 7, a[4], a[5] - 4, '#201d37');
  }
  for (let x = 0; x < 10; x++) {
    const u = Math.round(rand(4, 156));
    rect(u, 12, 2, rand(8, 19), dark);
    rect(u - 1, 16, 4, 4, blue);
  }
  // A little hanging status lamp.
  const xx = 430;
  rect(xx, 8, 2, 44, ink);
  rect(xx - 3, 41, 8, 6, ink);
  rect(xx - 4, 47, 10, 4, blue);
  rect(xx - 3, 51, 8, 3, i >= 10 ? mint : peach);
  glow(xx, 53, 16, i >= 10 ? '#44ffbe' : '#ff8523', 0.5);
  path([0, 124, 24, 147, 24, 204], steel, 3);
  line(450, 139, 480, 107, ink, 5);
}

function rack(p, x, y, w, h, tm, stage = 0) {
  const { rect, rounded, circle } = p;
  casing(p, x, y, w, h, tm);
  rect(x + 4, y + 4, w - 10, h - 10, ink);
  for (let k = 0; k < Math.floor((h - 10) / 12); k++) {
    const v = y + 5 + k * 12;
    rect(x + 6, v, w - 14, 10, k % 2 ? '#303a58' : '#233452');
    rect(x + 8, v + 1, w - 19, 1, '#4c5e7b');
    for (let m = 0; m < 7; m++) rect(x + 9 + m * 3, v + 4, 2, 3, ink);
    rect(x + w - 19, v + 4, 4, 2, k % 3 === 0 ? peach : mint);
    rect(x + w - 13, v + 4, 2, 2, k % 3 === 0 ? peach : '#428baf');
    rect(x + 6, v + 9, w - 14, 1, '#1a1c37');
  }
  if (stage > 0) {
    rect(x + 2, y + 3, 1, h - 8, aqua);
    rect(x + w - 5, y + 3, 1, h - 8, mint);
  }
  for (let k = 0; k < 2; k++) {
    rounded(x + 4 + k * (w - 16), y + h - 6, 6, 5, 1, ink);
    circle(x + 6 + k * (w - 16), y + h - 4, 1, steel);
  }
}

function leftDeck(p, i, rand) {
  const { rect, point, line, circle, curve, glow, path } = p;
  // The left device ages from a reel reader to a bank of compute blades.
  const pos = i < 4 ? 104 : i < 8 ? 87 : 70;
  curve(33, pos + 8, -20, pos - 52, 16, pos + 92, ink, 4);
  curve(64, pos + 7, 41, pos - 25, 23, pos + 12, ink, 4);
  curve(62, pos + 5, 43, pos - 20, 25, pos + 16, '#634456', 1);
  if (i < 4) {
    casing(p, 8, 102, 79, 105, 0, 4);
    casing(p, 13, 107, 68, 49, 2, 3);
    rect(16, 109, 61, 38, '#856566');
    rect(17, 110, 59, 36, '#302a42');
    rect(18, 111, 57, 35, '#473e51');
    path([22, 128, 34, 141, 46, 143, 61, 141, 72, 128], ink, 2);
    for (const x of [30, 62]) {
      circle(x, 127, 15, black);
      circle(x, 127, 14, '#895d53');
      circle(x, 127, 13, '#e7ae77');
      circle(x, 127, 11, '#b4745a');
      circle(x, 127, 9, '#513246');
    }
    for (let x = 19; x < 75; x += 6) rect(x, 149, 3, 2, x === 31 ? peach : ink);
    rect(15, 160, 64, 2, ink);
    casing(p, 13, 164, 68, 36, 0);
    for (let m = 0; m < 2; m++) {
      rect(17 + m * 24, 169, 23, 14, ink);
      rect(18 + m * 24, 170, 21, 11, '#f0b878');
      for (let j = 0; j < 5; j++) rect(20 + m * 24 + j * 4, 171, 1, 3, '#986052');
      line(27 + m * 24, 180, 22 + m * 28, 174, '#391c36', 1);
      circle(27 + m * 24, 180, 1, '#391c36');
    }
    for (let m = 0; m < 5; m++) {
      circle(21 + m * 9, 190, 4, ink);
      circle(20 + m * 9, 189, 2, steel);
      point(20 + m * 9, 188, sun);
    }
    for (let m = 0; m < 4; m++) rect(68, 170 + m * 5, 6, 2, m % 2 ? peach : mint);
  } else {
    rack(p, 7, pos, 78, 211 - pos, 3, i >= 8);
    rect(9, pos - 4, 72, 4, ink);
    rect(15, pos - 5, 37, 1, steel);
    for (let m = 0; m < 3; m++) {
      const x = 11 + m * 5;
      line(x, pos - 5, x, pos - rand(9, 16), ink, 2);
    }
  }
  rack(p, -5, 208, 91, 44, 0, 0);
  rect(87, 175, 4, 44, ink);
  curve(12, 194, 14, 231, 4, 252, ink, 3);
  curve(8, 193, 25, 231, 2, 255, '#9a4952', 1);
  if (i > 1) glow(42, 153, 55, '#4691ed', 0.11);
}

function lampAndBooks(p, i) {
  const { rect, line, circle, ellipse, path, poly, curve, glow, fade } = p;
  const lit = i < 8 ? peach : aqua;
  curve(97, 192, 102, 201, 83, 206, ink, 2);
  path([110, 186, 92, 149, 130, 115, 144, 121], ink, 5);
  path([111, 186, 93, 149, 131, 115, 144, 121], '#994e4b', 3);
  path([111, 185, 94, 149, 131, 116, 142, 121], '#ec9462', 1);
  path([118, 186, 101, 150, 131, 123, 142, 124], ink, 2);
  for (const [x, y] of [
    [96, 150],
    [133, 118],
    [114, 185],
  ]) {
    circle(x, y, 5, ink);
    circle(x, y, 4, '#ba6651');
    circle(x - 1, y - 1, 2, '#eda86c');
    circle(x, y, 1, ink);
  }
  ellipse(112, 190, 16, 4, ink);
  ellipse(112, 188, 14, 3, '#ad584d');
  ellipse(112, 187, 11, 2, '#ec8c5e');
  // Cone of lamplight, hard-edged like a two-colour print.
  fade(0.115, () => poly([139, 137, 161, 130, 197, 192, 129, 195], lit));
  fade(0.062, () => poly([144, 134, 158, 135, 180, 191, 137, 192], lit));
  glow(157, 158, 63, i < 8 ? '#f08038' : '#278afa', 0.42);
  ellipse(151, 133, 8, 7, sun);
  ellipse(152, 134, 5, 5, '#fffada');
  poly([131, 143, 133, 126, 140, 119, 151, 119, 165, 132], ink);
  poly([133, 141, 135, 127, 141, 121, 151, 121, 163, 131], '#d86242');
  poly([135, 136, 136, 127, 142, 122, 149, 122, 157, 129], '#f28b4c');
  path([136, 130, 142, 124, 146, 124], '#ffc277', 2);
  line(131, 143, 164, 132, ink, 2);
  line(132, 142, 164, 131, peach);
  glow(152, 138, 22, '#ffb343', 0.6);
  // Hand-annotated notes, index cards and the enamel mug.
  for (let j = 0; j < 3; j++) {
    const xx = 127 + j * 2,
      yy = 188 - j * 5;
    rect(xx, yy, 34 - j * 3, 5, ink);
    rect(xx + 1, yy, 32 - j * 3, 4, ['#c06a54', '#64a19c', '#da8954'][j]);
    rect(xx + 5, yy + 1, 26 - j * 3, 2, '#f4ca8c');
    rect(xx + 2, yy + 1, 2, 2, sun);
  }
  ellipse(168, 191, 9, 2, '#62364b');
  rect(171, 181, 7, 7, ink);
  rect(172, 182, 5, 5, '#f2c098');
  rect(173, 183, 3, 3, '#534454');
  rect(161, 179, 12, 12, ink);
  rect(162, 180, 10, 10, '#d9996e');
  rect(163, 180, 7, 10, '#ffe7ae');
  rect(164, 180, 6, 2, '#663b3d');
  rect(167, 185, 4, 2, '#d16749');
}
function notebook(p, x, y) {
  const { rect, line, poly } = p;
  poly([x, y, x + 31, y, x + 34, y + 8, x - 4, y + 8], '#44293f');
  poly([x, y, x + 30, y, x + 33, y + 7, x - 3, y + 7], '#fbd89a');
  rect(x + 15, y, 1, 7, '#916250');
  for (let i = 0; i < 3; i++) {
    rect(x + 1, y + 1 + i * 2, 11 - i, 1, '#b37b60');
    rect(x + 18, y + 1 + i * 2, 10 - i * 2, 1, '#c98965');
  }
  line(x + 23, y + 7, x + 35, y - 1, '#352644', 2);
  line(x + 24, y + 6, x + 34, y - 1, '#de6349');
}

function bench(p, i, rand) {
  const { rect, grad, line, point, curve, ellipse } = p;
  const wood = i < 4;
  grad(0, 176, 480, 91, ['#251d3a', '#0a0e20']);
  grad(0, 237, 480, 30, ['#3a2c43', '#0f152e']);
  for (let k = 0; k < 10; k++) line(70 * k - 60, 266, 48 * k, 236, '#141326');
  for (let j = 238; j < 266; j += 6) rect(0, j, 480, 1, '#121328');
  // Lower desk and a nest of power cables.
  for (const x of [84, 365]) {
    rect(x, 202, 24, 52, ink);
    rect(x + 1, 211, 17, 40, wood ? '#522f40' : '#272846');
    rect(x + 5, 213, 1, 35, wood ? '#8d4746' : '#486180');
  }
  for (let j = 0; j < 13; j++) {
    const x = rand(130, 250),
      u = rand(225, 360);
    const yy = rand(221, 291);
    curve(x, 210, x + rand(0, 115), yy, u, 206, ink, 3);
    curve(x, 210, x + 50, yy, u, 206, ['#332642', '#643c50', '#223359'][j % 3]);
  }
  rect(0, 189, 480, 22, ink);
  grad(0, 190, 480, 14, wood ? ['#89504d', '#e18a61'] : ['#403961', '#5e7594']);
  for (let j = 0; j < 115; j++) {
    const x = rand(0, 480),
      y = rand(190, 204);
    rect(x, y, rand(1, 11), 1, rand() < 0.5 ? '#67414a' : wood ? '#efac77' : '#6087a0');
  }
  rect(0, 204, 480, 2, wood ? '#ffc37c' : '#80bccf');
  rect(0, 206, 480, 6, wood ? '#8a4843' : '#314265');
  rect(0, 210, 480, 2, wood ? '#553043' : '#232d47');
  rect(0, 212, 480, 2, ink);
  for (let x = 24; x < 470; x += 45) point(x, 208, sun);
  for (let k = 0; k < 2; k++) {
    const x = 110 + k * 185;
    casing(p, x, 214, 70, 34, 0);
    for (let j = 0; j < 2; j++) {
      rect(x + 5, 218 + j * 13, 58, 12, dark);
      rect(x + 6, 219 + j * 13, 56, 9, blue);
      rect(x + 25, 222 + j * 13, 18, 3, ink);
      rect(x + 27, 222 + j * 13, 14, 2, steel);
    }
    rect(x + 3, 248, 5, 4, ink);
    rect(x + 58, 248, 6, 4, ink);
  }
  // Paper labels, a stack of punch cards and a resting headset.
  rect(156, 220, 12, 15, '#544050');
  rect(155, 219, 12, 14, '#c28b6e');
  rect(159, 217, 5, 3, '#ebbe83');
  for (let y = 223; y < 231; y += 3) rect(157, y, 8, 1, '#7f4e4d');
  ellipse(237, 251, 45, 7, '#14132b');
}

function terminal(p, i) {
  const { rect, rounded, ellipse, line, poly, curve, circle, grad } = p;
  const modern = i >= 5;
  const future = i >= 16;
  const mobile = i >= 10;
  ellipse(233, 194, 60, 5, '#392039');
  curve(280, 185, 294, 172, 304, 193, ink, 2);
  curve(275, 155, 311, 159, 288, 196, ink, 2);
  if (!modern) {
    // Painted ivory cabinet with a recessed glass screen.
    casing(p, 184, 185, 101, 10, 0, 2);
    casing(p, 180, 114, 104, 74, 2, 6);
    rect(189, 113, 83, 1, '#ffeba5');
    rect(189, 117, 62, 1, '#ffe4b0');
    rounded(185, 119, 77, 61, 5, '#79515b');
    rounded(186, 120, 75, 59, 5, '#514257');
    rounded(188, 122, 72, 56, 5, ink);
    rounded(190, 124, 68, 51, 5, '#143543');
    rounded(192, 125, 64, 47, 4, '#0b2834');
    rect(192, 124, 53, 1, '#657b76');
    rect(190, 129, 1, 19, '#788174');
    for (let j = 0; j < 5; j++) rect(265, 123 + 3 * j, 10, 2, '#724c58');
    circle(270, 147, 7, '#9e6e67');
    circle(270, 147, 6, ink);
    circle(269, 146, 4, steel);
    line(269, 146, 272, 144, sun);
    circle(270, 162, 5, '#9e6e67');
    circle(270, 162, 4, ink);
    circle(269, 161, 2, steel);
    rect(265, 171, 11, 6, '#75474d');
    rect(267, 172, 7, 3, peach);
    rect(190, 182, 22, 2, '#735462');
    rect(215, 182, 6, 2, '#d48859');
    for (let j = 0; j < 8; j++) rect(235 + j * 3, 181, 2, 3, '#9a675c');
    rect(251, 111, 22, 4, '#ba7a5b');
    rect(254, 110, 16, 1, sun);
  } else if (i >= 18) {
    emitterBase(p);
  } else {
    rect(224, 165, 20, 24, ink);
    rect(226, 167, 14, 22, steel);
    rect(231, 169, 6, 18, blue);
    ellipse(234, 190, 32, 3, ink);
    ellipse(234, 189, 26, 2, steel);
    const x = mobile ? 156 : 169,
      w = mobile ? 155 : 128,
      y = future ? 111 : 103;
    casing(p, x, y, w, 76, future ? 4 : 3, 3);
    rounded(x + 3, y + 3, w - 8, 68, 2, ink);
    grad(x + 5, y + 5, w - 12, 62, ['#0f1935', '#17314b', '#12263a']);
    rect(x + 10, y + 10, w - 24, 1, '#344762');
    rect(x + 6, y + 7, 11, 2, future ? violet : mint);
    rect(x + 8, y + 72, w - 19, 1, '#679fbe');
    for (let j = 0; j < 3; j++) rect(x + w - 20 + j * 4, y + 7, 2, 1, '#8ad0dc');
    if (i >= 12) {
      rect(x + 22, y - 3, 34, 3, ink);
      rect(x + w - 65, y - 3, 32, 3, ink);
      rect(x + 25, y - 4, 28, 1, mint);
      rect(x + w - 61, y - 4, 24, 1, violet);
    }
  }
  // Low profile keyboard drawn in perspective.
  poly([191, 192, 265, 192, 271, 203, 184, 203], ink);
  poly([192, 192, 263, 192, 268, 201, 187, 201], modern ? '#5e668b' : '#efc991');
  for (let row = 0; row < 3; row++) {
    for (let j = 0; j < 14; j++) {
      const x = 193 - row + j * 5;
      rect(x, 193 + row * 3, 4, 2, !row && j === 13 ? '#e1704d' : modern ? '#1b2848' : '#795b56');
      rect(x, 193 + row * 3, 3, 1, modern ? '#78c7d4' : '#b18c73');
    }
  }
  rect(214, 199, 23, 2, modern ? '#183458' : '#9d7969');
  ellipse(280, 198, 7, 4, ink);
  ellipse(280, 197, 6, 3, modern ? '#6289ae' : '#e5be8a');
  rect(280, 194, 1, 3, ink);
}

function rightDeck(p, i, rand) {
  const { rect, line, circle, grad, curve, ellipse } = p;
  const future = i >= 12;
  const y = i < 3 ? 120 : i < 7 ? 101 : i < 12 ? 78 : 57;
  curve(405, y + 7, 435, y - 35, 457, y + 4, ink, 5);
  curve(407, y + 6, 435, y - 30, 458, y + 11, '#b96653');
  curve(430, y + 3, 448, y - 15, 493, y + 11, ink, 5);
  if (i < 4) {
    casing(p, 398, y, 77, 82, 0, 4);
    rect(405, y + 7, 61, 43, ink);
    rect(406, y + 8, 59, 41, '#372a42');
    for (let j = 0; j < 3; j++) {
      const x = 411 + j * 18;
      rect(x + 4, y + 9, 4, 9, '#6f5771');
      rect(x + 2, y + 12, 9, 30, '#66364a');
      rect(x, y + 19, 13, 22, '#b65a45');
      rect(x + 1, y + 16, 11, 24, '#8b4241');
      rect(x + 3, y + 15, 5, 2, '#f8b865');
      for (let v = 0; v < 4; v++) rect(x + 3, y + 21 + v * 4, 7, 2, peach);
      rect(x, y + 40, 13, 4, '#68647c');
      rect(x - 1, y + 44, 15, 3, ink);
    }
    rect(404, y + 54, 63, 21, ink);
    rect(405, y + 55, 61, 18, blue);
    circle(416, y + 64, 8, dark);
    circle(415, y + 63, 6, steel);
    line(414, y + 62, 415, y + 57, sun);
    for (let x = 427; x < 462; x += 4) rect(x, y + 58, 2, 10, x > 448 ? peach : mint);
  } else {
    rack(p, 399, y, 74, 206 - y, future ? 4 : 3, true);
    if (i > 10) {
      const a = 424;
      rect(a, y + 8, 23, 108, ink);
      grad(a + 2, y + 9, 19, 105, ['#5337a6', '#2081a8', '#3252a4']);
      for (let j = 0; j < 5; j++) {
        ellipse(a + 11, y + 15 + j * 22, 8, 3, ink);
        ellipse(a + 11, y + 14 + j * 22, 8, 2, mint);
      }
      rect(a + 3, y + 10, 2, 102, '#62baf0');
    }
  }
  rack(p, 389, 204, 102, 47, 0, false);
  plant(p, 383, 181, 34, rand, future);
  if (i < 4) {
    // Paper station behind the assistant.
    rect(292, 180, 23, 11, ink);
    for (let j = 0; j < 4; j++) rect(292 + (j % 2), 179 + j * 3, 24, 2, j % 2 ? light : '#dbb28e');
    for (let j = 0; j < 5; j++) rect(294 + j * 4, 179, 1, 1, ink);
    plant(p, 307, 169, 22, rand, false);
  }
  if (i >= 8) {
    rect(111, 136, 39, 49, ink);
    rect(113, 138, 35, 44, blue);
    rect(115, 140, 31, 39, black);
    for (let j = 0; j < 7; j++) {
      rect(117, 143 + j * 5, Math.floor(rand(8, 26)), 2, j === 0 ? mint : '#4a82ab');
    }
    rect(116, 181, 28, 2, steel);
    rect(110, 184, 42, 4, dark);
  }
}

function room(p, i) {
  const rand = noiseSource(761);
  windowFrame(p, i, rand);
  bench(p, i, rand);
  leftDeck(p, i, rand);
  rightDeck(p, i, rand);
  if (i < 8) lampAndBooks(p, i);
  else plant(p, 117, 182, 45, rand, i >= 14);
  notebook(p, 130, 196);
  terminal(p, i);
  // Front copper rail carries resource pulses across the visible machine.
  p.path([0, 218, 61, 218, 74, 231, 91, 231, 105, 217, 377, 217, 388, 228, 420, 228, 430, 218, 480, 218], ink, 5);
  p.path(
    [0, 220, 62, 220, 75, 233, 92, 233, 106, 219, 378, 219, 389, 230, 421, 230, 431, 220, 480, 220],
    '#79505d',
    1
  );
  p.path(
    [0, 219, 62, 219, 75, 232, 92, 232, 106, 218, 378, 218, 389, 229, 421, 229, 431, 219, 480, 219],
    '#ae6c62',
    1
  );
  for (const x of [109, 183, 286, 360]) {
    p.rect(x, 214, 7, 11, ink);
    p.rect(x + 1, 215, 5, 8, blue);
    p.rect(x + 2, 216, 2, 5, steel);
  }
  for (let j = 0; j < 3; j++) p.curve(72, 246, 165 + j * 12, 270, 172 - j * 13, 220, black, 2);
  plant(p, 462, 231, 40, rand, i >= 12);
  p.rect(0, 253, 480, 3, ink);
  p.rect(0, 256, 480, 17, dark);
  for (let j = 0; j < 36; j++) p.rect(j * 15, 258, 11, 2, blue);
  p.grad(0, 234, 480, 34, ['#080d2000', '#080d2080', '#080d20cc']);
}

export function drawScout(p, x, y, t, emotion = 0, size = 1, i = 0) {
  const { rect, rounded, line, circle, ellipse, path, glow, ctx } = p;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(size, size);
  const bob = Math.round(Math.sin(t * 2) * 1.3);
  const body = '#e6d5ba',
    lit = '#fff3ce',
    shade = '#b88f80';
  ellipse(0, 0, 22, 3, '#20193193');
  for (const side of [-1, 1]) {
    const q = side > 0 ? 3 : -13;
    rounded(q, -7, 11, 8, 2, ink);
    rounded(q + 1, -6, 9, 5, 2, shade);
    rect(q + 3, -5, 6, 3, body);
  }
  rounded(-12, -23, 24, 18, 4, ink);
  rounded(-10, -21, 20, 14, 3, body);
  rect(-6, -14, 10, 4, '#665169');
  rect(-4, -13, 5, 2, peach);
  const raised = emotion || Math.sin(t * 1.43) > 0.82;
  const armY = raised ? -26 : -10;
  line(-14, -20, -19, armY - 2, ink, 7);
  line(-13, -19, -18, armY - 1, shade, 5);
  line(-12, -19, -17, armY, body, 2);
  circle(-16, armY, 5, ink);
  circle(-16, armY, 3, body);
  rounded(9, -19, 9, 13, 3, ink);
  rounded(10, -18, 7, 11, 3, shade);
  rect(11, -18, 4, 7, body);
  const scarf =
    i < 8
      ? ['#bc4a42', '#ff8051']
      : i < 16
        ? ['#23599b', '#4cc5da']
        : i < 20
          ? ['#794986', '#c58aff']
          : ['#b6654f', '#ffd573'];
  rect(-12, -23, 24, 5, scarf[0]);
  rect(-12, -22, 22, 2, scarf[1]);
  path([11, -21, 16, -21, 21, -17, 26, -17], scarf[0], 3);
  ctx.translate(0, bob);
  path([6, -44, 7, -49, 10, -52], ink, 2);
  circle(10, -53, 4, ink);
  circle(10, -53, 3, peach);
  circle(9, -54, 1, '#fff7bf');
  glow(10, -53, 8, '#ff8226', 0.67);
  for (const sx of [-21, 15]) {
    rounded(sx, -38, 7, 12, 2, ink);
    rect(sx + 1, -36, 5, 8, '#9d5e5c');
    rect(sx + 2, -34, 3, 5, peach);
  }
  rounded(-18, -47, 36, 27, 6, ink);
  rounded(-16, -45, 32, 23, 5, shade);
  rounded(-16, -45, 29, 21, 5, body);
  rect(-11, -45, 18, 2, lit);
  rect(-14, -42, 4, 2, lit);
  rounded(-15, -40, 28, 16, 4, ink);
  rounded(-13, -39, 24, 13, 3, '#11293c');
  rect(-10, -39, 12, 1, '#35536b');
  const blink = t % 4.5 > 4.31;
  for (const a of [-8, 3]) {
    if (emotion) path([a - 1, -31, a + 1, -34, a + 3, -31], mint, 2);
    else rounded(a, -33 - (blink ? 0 : 2), 3, blink ? 1 : 6, 1, mint);
    rect(a - 2, -29, 4, 1, '#c88572');
    glow(a, -32, 6, '#49ffd3', 0.32);
  }
  if (i >= 20) {
    p.ring(0, -33, 25, 22, '#94c2ec', 0, 2.5, 6.88);
    p.ring(0, -33, 24, 21, '#e5f4ff', 0, 3.71, 4.51);
    p.ring(0, -33, 23, 20, '#6696c8', 0, 5.62, 6.48);
    p.spark(-17, -47, '#ffedba', 2);
  }
  if (emotion) {
    p.sprite(-30, -54, ['.11.11.', '1221221', '1222221', '.12221.', '..121..', '...1...'], {
      1: '#fd6383',
      2: '#ffadb0',
    });
  }
  ctx.restore();
}
function crt(p, i, t, part, ratio) {
  const { rect, line, circle, glow, ring } = p;
  const modern = i >= 5,
    late = i >= 10;
  const x = modern ? 232 : 223,
    y = modern ? (i >= 16 ? 147 : 139) : 149;
  const accent = i < 5 ? mint : i < 11 ? aqua : i < 16 ? mint : '#c299ff';
  const left = modern ? (late ? 166 : 179) : 194;
  rect(left, y - 20, 6, 1, accent);
  rect(left + 8, y - 20, 4, 1, '#479384');
  for (let j = 0; j < (modern ? 15 : 5); j++) {
    rect(
      left,
      y - 17 + j * (modern ? 2 : 3),
      Math.floor((j * 17 + 3) % 6) + 3,
      1,
      j % 4 === 1 ? accent : '#407976'
    );
  }
  if (i === 0 || i === 2) {
    const graph = [
      [x, y - 15],
      [x - 13, y - 6],
      [x + 13, y - 6],
      [x - 17, y + 7],
      [x, y + 11],
      [x + 17, y + 7],
    ];
    for (const [j, k] of [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [2, 4],
      [2, 5],
      [1, 2],
      [3, 4],
      [4, 5],
    ]) {
      const a = graph[j],
        b = graph[k];
      line(...a, ...b, '#43b594');
      const u = (t * 0.6 + j * 0.18) % 1;
      rect(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 2, 2, '#b0ffe0');
    }
    graph.forEach(([a, b], idx) => {
      circle(a, b, idx === 0 ? 4 : 3, accent);
      circle(a, b, idx === 0 ? 2 : 1, '#113c41');
      glow(a, b, 5, '#55ffab', 0.26);
    });
  } else if (i === 1) {
    for (let j = 0; j < 23; j++) {
      const xx = ((j * 17) % 39) - 19,
        yy = ((j * 11) % 30) - 15;
      rect(x + xx, y + yy, 2, 2, yy > xx * 0.62 ? mint : peach);
    }
    line(x - 21, y - 13 + 3 * Math.sin(t), x + 21, y + 13 - 3 * Math.sin(t), aqua);
  } else if (i < 5) {
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        for (let n = 0; n < 4; n++)
          if (j < 3) line(x - 18 + j * 12, y - 12 + k * 8, x - 6 + j * 12, y - 12 + n * 8, '#247569');
        circle(x - 18 + j * 12, y - 12 + k * 8, 2, accent);
      }
  } else {
    const right = late ? 298 : 284;
    for (let j = 0; j < 6; j++) {
      const a = Math.sin(t * 1.8 + j) * 0.19 + 0.58;
      rect(left + 15, y - 15 + 4 * j, 9, 1, '#395b85');
      rect(left + 15, y - 15 + 4 * j, 9 * a, 1, j % 3 ? accent : peach);
    }
    for (let j = 0; j < 13; j++) {
      const h = 1 + Math.round(13 * Math.abs(Math.sin(t * 1.2 + j * 0.3)));
      rect(right - 30 + j * 2, y + 8 - h, 1, h, j % 3 === 0 ? violet : aqua);
    }
    const rad = 20;
    for (let j = 0; j < 3; j++)
      ring(x, y - 3, rad, Math.abs(17 * Math.sin(t * 0.65 + j)), j === 0 ? peach : accent, t * 0.3 + j * 1.13);
    ring(x, y - 3, rad, rad, '#8294cc');
    circle(x, y - 3, 5, accent);
    circle(x, y - 3, 2, '#f2fff4');
    glow(x, y - 3, 25, accent, 0.31);
    for (let k = 0; k < 3; k++) rect(right - 14, y - 19 + k * 3, 7 + ((k * 6) % 8), 1, k === 0 ? mint : '#6879a7');
  }
  const len = modern ? 95 : 52;
  rect(x - len / 2, y + 17, len, 2, '#315861');
  rect(x - len / 2, y + 17, len * ratio, 2, accent);
  for (let j = 0; j < 3; j++) rect(x + len / 2 - 7 + 3 * j, y + 13, 1, 2, j === part ? peach : accent);
  rect(x - len / 2, y - 20 + ((t * 8) % 39), len, 1, '#afffea1f');
  glow(x, y, 46, accent, 0.095);
}

function effects(p, i, t, part, ratio, emotion, status) {
  const { line, rect, point, circle, glow, curve, fade } = p;
  if (i < 4) {
    for (const x of [30, 62]) {
      const spin = t * 0.8;
      for (let n = 0; n < 5; n++) {
        const a = spin + (n * 2 * Math.PI) / 5;
        line(x, 127, x + 11 * Math.cos(a), 127 + 11 * Math.sin(a), '#e7bc8b', 2);
      }
      circle(x, 127, 4, ink);
      circle(x, 127, 2, light);
      point(x, 127, sun);
    }
    for (let j = 0; j < 3; j++) {
      const g = 0.28 + 0.14 * Math.sin(t * 2 + j);
      glow(416 + j * 18, 148, 20, '#ff7022', g);
      rect(415 + j * 18, 141, 2, 14, '#ffda7d');
    }
  }
  if (i < 8) {
    for (let m = 0; m < 3; m++) {
      const dy = ((t + m * 0.8) * 8) % 20;
      fade(0.55 - dy / 42, () => curve(166, 177 - dy, 171, 172 - dy, 165, 171 - dy, '#ffebbb'));
    }
  }
  if (i === 4) deskCat(p, t);
  if (i >= 8 && i < 18) glassDisplay(p, i, t);
  if (i >= 18) stellarDisplay(p, i, t, part, ratio, status.branch);
  const leftY = i < 4 ? 107 : i < 8 ? 87 : 70;
  for (let j = 0; j < 10; j++) {
    const x = j % 2 ? 66 : 448,
      y = (j % 2 ? leftY : i < 4 ? 120 : i < 7 ? 101 : i < 12 ? 78 : 57) + 9 + Math.floor(j / 2) * 12;
    if (Math.sin(t * (3 + (j % 4)) + j * 1.8) < 0) continue;
    if (i >= 4) {
      const col = j % 3 === 1 ? peach : mint;
      rect(x, y, 4, 2, col);
      glow(x + 1, y + 1, 7, col, 0.43);
    }
  }
  if (i > 10) {
    for (let j = 0; j < 22; j++) {
      const y = 170 - ((t * 11 + j * 5) % 100);
      point(428 + ((j * 7) % 16), y, j % 3 ? mint : '#fbfaff');
    }
  }
  const x = 343;
  drawScout(p, x, 194, t, emotion, 1, i);
  for (let j = 0; j < 7; j++) {
    const v = 101 + ((t * 34 + j * 41) % 276);
    rect(v, 218, 4, 2, j % 2 ? peach : mint);
    glow(v, 219, 6, j % 2 ? '#ff9231' : '#23ffda', 0.44);
  }
  if (i < 18) crt(p, i, t, part, ratio);
  instrumentation(p, i, t, status);
  for (let j = 0; j < 19; j++) {
    const x = 42 + ((j * 43 + Math.cos(j + t * 0.25) * 6) % 405),
      y = 207 - ((j * 37 + t * 4.5) % 105);
    fade(0.4 + Math.cos(t + j * 5) * 0.3, () => point(x, y, '#ffef9a'));
  }
}

export function makeRoom(canvas) {
  const p = pen(canvas);
  let prev = -1;
  const sky = layer(VIEW_W, VIEW_H),
    fg = layer(VIEW_W, VIEW_H);
  return (i, t, part = 0, ratio = 0.34, emotion = false, status = {}) => {
    if (i !== prev) {
      const ss = pen(sky),
        ff = pen(fg);
      ss.ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ff.ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      paintSky(ss, i);
      room(ff, i);
      prev = i;
    }
    p.ctx.drawImage(sky, 0, 0);
    movingSky(p, i, t);
    p.ctx.drawImage(fg, 0, 0);
    effects(p, i, t, part, ratio, emotion, status);
  };
}

// The strip under the desk is driven by the actual six device levels.
// Running a focus burst makes the cables flash. Power pressure turns
// the right indicator amber. Reused products light three status LEDs.
function instrumentation(p, i, t, status) {
  const { rect, glow, spark, fade } = p;
  const colors = [aqua, violet, mint, '#fc8c76', sun, '#f5a663'];
  const power = status.power ?? 1;
  for (let j = 0; j < 6; j++) {
    const x = 188 + j * 16;
    const n = Math.max(1, Math.min(5, (status.levels?.[j] ?? 2 * i + 1) - 2 * i + 1));
    rect(x, 205, 16, 7, ink);
    for (let k = 0; k < 5; k++) rect(x + 1 + 3 * k, 207, 2, 3, k < n ? colors[j] : blue);
  }
  for (let j = 0; j < 3; j++) {
    const x = 314 + j * 6;
    rect(x - 1, 206, 5, 5, ink);
    rect(x, 207, 3, 3, j < (status.connected || 0) ? mint : blue);
  }
  if (power < 0.99) {
    const y = i < 4 ? 184 : 194;
    const color = Math.sin(t * 4) > 0 ? sun : '#e47954';
    rect(416, y, 7, 2, color);
    glow(419, y, 14, '#e66028', 0.44);
  }
  if (status.focus) {
    for (let j = 0; j < 17; j++) {
      const h = (t * 23 + j * 7) % 59;
      fade(1 - h / 66, () => spark(133 + ((j * 37) % 220), 189 - h, mint, j % 3 ? 1 : 2));
    }
    glow(232, 188, 56, '#30dabb', 0.32);
    for (let j = 0; j < 5; j++) rect(100 + ((t * 107 + j * 54) % 266), 218, 8, 1, mint);
  }
  if (status.burst !== undefined && t > status.burst && t < status.burst + 1.15) {
    const d = t - status.burst;
    const j = status.last;
    const [x, y] = [
      [44, 126],
      [45, 177],
      [232, 134],
      [118, 165],
      [433, 121],
      [430, 178],
    ][j];
    fade(1 - d / 1.2, () => {
      glow(x, y, 29 + d * 18, colors[j], 0.4);
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + d * 0.32,
          r = 8 + 22 * d;
        spark(x + Math.cos(a) * r, y + Math.sin(a) * r - 12 * d, colors[j], (k % 2) + 1);
      }
    });
  }
}
