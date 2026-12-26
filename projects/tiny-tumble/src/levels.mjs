// A block is described by its horizontal centre, bottom, width and height.
// Skins are cosmetic except for stars, wafers, wheels and gum balls.
export const PALETTE = {
  coral: 'fa4b39',
  tangerine: 'ff8d17',
  sun: 'ffcd18',
  cream: 'fff1c9',
  milk: 'fffdf1',
  sky: '32c9f6',
  blue: '197be2',
  navy: '164372',
  lagoon: '15cabc',
  mint: '76e6ae',
  leaf: '8ddf39',
  pine: '32aa68',
  pink: 'ff709e',
  berry: 'df3566',
  lilac: 'ae87fb',
  grape: '834acf',
  honey: 'dd802c',
  cookie: 'f7b351',
  cocoa: '97412c',
  ink: '132f4c',
};

function scene(paint) {
  const pieces = [];
  const add = (x, bottom, w, h, color, skin = 'brick', extra = {}) => {
    pieces.push({ x, y: bottom + h / 2, w, h, color, skin, ...extra });
  };
  const bead = (x, bottom, d, color, skin = 'gum') => add(x, bottom, d, d, color, skin, { round: true });
  const sides = fn => [-1, 1].forEach(fn);
  paint(add, bead, sides);
  return pieces;
}

function clock(b, o, both) {
  both(s => {
    const x = s * 1.47;
    b(x, 0, 1.25, 1.32, s < 0 ? 'blue' : 'lagoon', s < 0 ? 'star' : 'bolt');
    b(x, 1.32, 1.25, 1.15, 'cream', 'porthole');
    const k = s * 3.66;
    b(k, 0, 2.44, 0.63, s < 0 ? 'lagoon' : 'blue', 'brick');
    b(k - 0.62, 0.63, 1.16, 1.4, 'sun', 'window');
    b(k + 0.59, 0.63, 1.25, 1.4, 'sun', 'door');
    b(k, 2.03, 2.68, 0.69, s < 0 ? 'coral' : 'lagoon', 'awning');
    b(k, 2.72, 2.36, 0.62, 'cookie', 'wafer');
    b(k + s * 0.48, 3.34, 0.91, 1.08, s < 0 ? 'blue' : 'coral', 'chimney');
    b(k - s * 0.55, 3.34, 0.97, 0.85, 'leaf', 'bush');
  });
  b(0, 2.47, 4.55, 0.77, 'coral', 'stripe');
  both(s => b(s * 1.45, 3.24, 1.04, 1.7, 'cream', 'window'));
  b(0, 3.24, 1.8, 1.7, 'lagoon', 'bell');
  b(0, 4.94, 4.36, 0.67, 'sun', 'cornice');
  b(0, 5.61, 3.42, 3.12, 'blue', 'clock');
  b(0, 8.73, 4.44, 1.53, 'coral', 'roof');
  b(0, 10.26, 0.84, 1.1, 'sun', 'flag');
}

function soda(b, o, both) {
  both(s => {
    b(1.32 * s, 0, 1.6, 0.72, 'navy', 'brick');
    b(1.32 * s, 0.72, 1.52, 1.53, 'berry', 'stripe');
    b(3.97 * s, 0, 2.26, 0.7, 'lagoon', 'cornice');
    b(3.97 * s, 0.7, 1.65, 1.25, 'lilac', 'star');
    o(3.97 * s, 1.95, 1.31, s === -1 ? 'sun' : 'pink');
  });
  b(0, 2.25, 6.31, 0.66, 'pink', 'cornice');
  both(s => {
    b(s * 2.58, 2.91, 0.9, 1.91, 'sky', 'stripe');
    b(s * 2.58, 4.82, 0.9, 1.84, 'sky', 'stripe');
    b(s * 2.58, 6.66, 0.9, 1.25, 'lagoon', 'bolt');
  });
  const colors = [
    'berry',
    'sun',
    'lagoon',
    'lilac',
    'pink',
    'sun',
    'blue',
    'coral',
    'leaf',
    'tangerine',
    'blue',
    'coral',
  ];
  for (let i = 0; i < colors.length; i++) {
    o(((i % 3) - 1) * 1.4, 2.91 + Math.floor(i / 3) * 1.25, 1.25, colors[i]);
  }
  b(0, 7.91, 6.49, 0.72, 'pink', 'awning');
  b(0, 8.63, 4.68, 1.32, 'coral', 'soda');
  o(0, 9.95, 1.19, 'sun', 'star');
}

function train(b, o, both) {
  // Three separable carriages ride on six loose rubber wheels.
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.7;
    const hue = ['lagoon', 'sun', 'coral'][i + 1];
    b(x, 0, 1.67, 1.3, 'cream', i === 0 ? 'star' : 'porthole');
    b(x, 1.3, 1.67, 1.13, i === 0 ? 'coral' : 'sky', 'brick');
    b(x, 2.43, 3.69, 0.66, 'honey', 'rail');
    both(s => o(x + s * 1.03, 3.09, 1.26, 'navy', 'wheel'));
    b(x, 4.35, 3.6, 0.62, hue, 'cornice');
    if (i < 1) {
      both(s => b(x + s * 0.828, 4.97, 1.65, 1.53, hue, 'window'));
      b(x, 6.5, 3.53, 0.56, i === 0 ? 'coral' : 'blue', 'brick');
      if (i === 0) b(x, 7.06, 1.7, 1.44, 'cream', 'parcel');
    } else {
      b(x - 0.78, 4.97, 1.65, 1.81, 'blue', 'window');
      b(x - 0.78, 6.78, 1.92, 0.5, 'coral', 'brick');
      b(x + 0.9, 4.97, 1.65, 1.16, 'sun', 'stripe');
      b(x + 1.02, 6.13, 0.95, 1.18, 'navy', 'chimney');
      o(x + 1.02, 7.31, 0.86, 'milk');
    }
  }
}

function orchard(b, o, both) {
  // Colour order makes the two domino runs readable even when zoomed out.
  both(s => {
    b(s * 2.81, 0, 4.62, 0.65, 'pine', 'cornice');
    ['sun', 'coral', 'sky', 'leaf', 'lilac'].forEach((c, i) => {
      b(s * (4.69 - i * 0.81), 0.65, 0.49, 2.62, c, 'domino');
    });
    b(s * 3.05, 3.27, 4.02, 0.6, 'honey', 'rail');
    b(s * 3.03, 3.87, 2.86, 1.39, 'cream', 'window');
    b(s * 3.03, 5.26, 2.53, 1.67, 'sun', 'mill', { direction: s });
    b(s * 3.03, 6.93, 3.21, 1.42, s === -1 ? 'coral' : 'lagoon', 'roof');
  });
  b(0, 0, 0.99, 1.22, 'pink', 'star');
  b(0, 1.22, 1.44, 1.55, 'cookie', 'wafer');
  b(0, 2.77, 1.68, 1.67, 'mint', 'parcel');
  o(0, 4.44, 1.41, 'coral', 'apple');
  o(0, 5.85, 1.15, 'leaf', 'apple');
}

function harbor(b, o, both) {
  const x = -2.35;
  b(x, 0, 4.73, 0.78, 'navy', 'cornice');
  both(s => b(x + 1.1 * s, 0.78, 1.53, 1.48, 'coral', s < 0 ? 'porthole' : 'star'));
  b(x, 2.26, 3.89, 1.22, 'milk', 'stripe');
  b(x, 3.48, 3.4, 1.16, 'coral', 'porthole');
  b(x, 4.64, 2.96, 1.12, 'milk', 'stripe');
  b(x, 5.76, 2.64, 1.1, 'coral', 'porthole');
  b(x, 6.86, 2.5, 1.03, 'milk', 'stripe');
  b(x, 7.89, 3.36, 0.6, 'blue', 'rail');
  b(x, 8.49, 2.32, 1.61, 'sun', 'light');
  b(x, 10.1, 3.05, 1.14, 'coral', 'roof');
  b(x, 11.24, 0.86, 1.01, 'sun', 'flag');
  const k = 2.93;
  both(s => {
    o(k + 1.38 * s, 0, 1.44, 'sky');
    b(k + 1.22 * s, 1.44, 2.42, 1.2, 'blue', 'porthole');
  });
  b(k, 2.64, 5.17, 0.6, 'coral', 'cornice');
  b(k - 1.47, 3.24, 1.65, 1.35, 'cookie', 'wafer');
  b(k + 0.7, 3.24, 2.41, 1.65, 'milk', 'window');
  b(k + 0.7, 4.89, 2.68, 0.64, 'lagoon', 'rail');
  b(k + 1.16, 5.53, 1, 1.21, 'coral', 'chimney');
  o(k + 1.16, 6.74, 0.82, 'cream');
  b(k - 1.47, 4.59, 1.51, 1.24, 'sun', 'flag');
}

function rocket(b, o, both) {
  b(0, 0, 2.89, 0.71, 'blue', 'rail');
  both(s => {
    b(s * 0.84, 0.71, 1.08, 1.43, 'tangerine', 'star');
    const x = 3.01 * s;
    b(x, 0, 2.44, 0.67, 'navy', 'cornice');
    b(x, 0.67, 1.6, 1.16, 'tangerine', 'stripe');
    b(x, 1.83, 1.79, 2.13, 'coral', 'bolt');
    b(x, 3.96, 1.79, 1.78, 'cream', 'porthole');
    b(x, 5.74, 1.9, 1.52, 'coral', 'cone');
    b(x + s * 1.89, 0, 1.22, 1.31, 'lagoon', 'parcel');
    o(x + s * 1.89, 1.31, 1.14, 'lilac', 'star');
  });
  b(0, 2.14, 3.96, 0.79, 'berry', 'cornice');
  b(0, 2.93, 3.38, 1.56, 'milk', 'rocket');
  b(0, 4.49, 3.38, 1.62, 'sky', 'stripe');
  b(0, 6.11, 3.38, 2.53, 'cream', 'space');
  b(0, 8.64, 3.38, 0.59, 'blue', 'cornice');
  b(0, 9.23, 3.36, 2.87, 'coral', 'cone');
}

function sugar(b, o, both) {
  both(s => {
    const x = s * 3.76;
    b(x, 0, 2.28, 0.68, 'lilac', 'cornice');
    b(x, 0.68, 1.44, 1.57, 'cream', 'star');
    b(x, 2.25, 2.08, 1.46, 'pink', 'stripe');
    b(x, 3.71, 1.89, 1.51, 'cookie', 'wafer');
    b(x, 5.22, 2.52, 0.67, 'berry', 'awning');
    b(x, 5.89, 2.04, 1.72, 'mint', 'window');
    b(x, 7.61, 2.46, 1.85, 'lilac', 'cone');
    o(x, 9.46, 0.76, 'berry', 'apple');
    b(1.35 * s, 0, 1.54, 1.33, 'mint', 'bolt');
    b(1.35 * s, 1.33, 1.54, 1.42, 'cookie', 'wafer');
    b(1.44 * s, 3.44, 1.38, 1.54, 'pink', 'window');
    b(1.44 * s, 4.98, 1.36, 1.57, 'cream', 'stripe');
  });
  b(0, 2.75, 4.57, 0.69, 'pink', 'awning');
  o(0, 3.44, 1.42, 'sun', 'gum');
  b(0, 6.55, 4.62, 0.64, 'lagoon', 'cornice');
  b(0, 7.19, 3.53, 1.13, 'cookie', 'wafer');
  b(0, 8.32, 3.18, 1.31, 'pink', 'cake');
  b(0, 9.63, 2.56, 1.18, 'cream', 'cake');
  o(0, 10.81, 1.07, 'berry', 'apple');
}

export const LEVELS = [
  ['咕咕钟楼', clock, 14, 2, 5, 'sun', '轻点取走积木，拖住就能甩出去。'],
  ['汽水弹珠机', soda, 20, 2, 5, '橡皮糖球一碰就跳，试试放它们出来。'],
  ['云朵快车', train, 18, 2, 4, '车轮也能滚。拖动一节车厢试试看。'],
  ['风车果园', orchard, 19, 3, 6, '轻轻拨一下，看看多米诺会滑向哪边。'],
  ['布丁灯塔', harbor, 17, 2, 5, '小船漂在两颗糖球上，左右都能晃。'],
  ['星球快递', rocket, 15, 2, 4, '星星积木被取走时，周围的玩具会跳起来。'],
  ['糖霜王国', sugar, 23, 3, 6, '华夫饼碰得够响，就会碎成小糖粒。'],
].map(([name, paint, target, gold, silver, tint, tip], id) => ({
  id,
  name,
  target,
  gold,
  silver,
  tint,
  tip,
  pieces: scene(paint),
}));

export function bounds(pieces) {
  let top = 0,
    side = 0;
  for (const p of pieces) {
    const a = p.angle || 0,
      c = Math.abs(Math.cos(a)),
      s = Math.abs(Math.sin(a));
    top = Math.max(top, p.y + (p.w * s + p.h * c) / 2);
    side = Math.max(side, Math.abs(p.x) + (p.w * c + p.h * s) / 2);
  }
  return { top, side };
}
