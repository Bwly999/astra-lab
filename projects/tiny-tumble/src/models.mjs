/*
 * Parametric miniature kit. A Part list is local to one moving toy, so both
 * renderers, the editor and the stage picker can share exactly the same model.
 * x/y follow the game plane; +z is toward the player. All colours are sRGB.
 */
import { TAU } from './math.mjs';
import { PALETTE } from './levels.mjs';

export function rgb(tone) {
  const n = Number.parseInt(PALETTE[tone] || tone, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

class Kit {
  constructor() {
    this.parts = [];
  }
  put(shape, x, y, z, w, h, d, color, r = 0, a = 0, rate = 0) {
    if (Math.min(w, h, d) <= 0) return;
    this.parts.push({ shape, x, y, z, w, h, d, color, r: Math.min(r, w * 0.49, h * 0.49, d * 0.49), a, rate });
  }
  box(...args) {
    this.put('box', ...args);
  }
  disc(x, y, z, r, d, c, edge = 0.035) {
    this.put('disc', x, y, z, r * 2, r * 2, d, c, edge);
  }
  peg(x, y, z, r, h, c, edge = 0.035) {
    this.put('peg', x, y, z, r * 2, h, r * 2, c, edge);
  }
  ball(x, y, z, w, h, d, c, a = 0) {
    this.put('ball', x, y, z, w, h, d, c, 0, a);
  }
  star(x, y, z, size, c, a = 0) {
    this.put('star', x, y, z, size, size, 0.1, c, 0, a);
  }
  rod(x, y, z, a, len, width, c, depth = 0.07, rate = 0) {
    this.put(
      'box',
      x - (Math.sin(a) * len) / 2,
      y + (Math.cos(a) * len) / 2,
      z,
      width,
      len,
      depth,
      c,
      0.045,
      a,
      rate
    );
  }
}

export function toyModel(s) {
  const m = new Kit(),
    { w, h, skin, color } = s;
  const d = 1.29,
    z = d / 2,
    q = Math.min(w, h);
  const box = m.box.bind(m),
    disc = m.disc.bind(m),
    ball = m.ball.bind(m),
    peg = m.peg.bind(m);
  function body(c = color, depth = d) {
    box(0, 0, 0, w - 0.022, h - 0.022, depth, c, Math.min(0.135, q * 0.142));
  }
  function studs() {
    const cols = Math.max(1, Math.round(w));
    for (let i = 0; i < cols; i++) {
      const x = ((i + 0.5) / cols - 0.5) * w;
      const r = Math.min(0.225, (w / cols) * 0.32);
      peg(x, h / 2 + 0.04, 0, r, 0.19, color, 0.036);
    }
  }
  const glass = (x, y, width, height) => {
    box(x, y, z + 0.018, width + 0.115, height + 0.125, 0.118, 'cream', 0.055);
    box(x, y, z + 0.084, width, height, 0.101, '164971', 0.047);
    box(x, y - 0.031, z + 0.136, width - 0.107, height - 0.129, 0.048, '218adc', 0.022);
    box(x - width * 0.22, y + height * 0.136, z + 0.165, 0.085, height * 0.41, 0.024, 'a4f5fe', 0.011, -0.49);
  };
  function badge(size, base = z) {
    disc(0, 0, base + 0.027, size * 0.463, 0.115, 'ee7a14');
    disc(0, 0, base + 0.096, size * 0.433, 0.093, 'sun');
    disc(0, 0, base + 0.15, size * 0.338, 0.075, 'tangerine');
    m.star(0, 0.01, base + 0.226, size * 0.688, 'milk', -0.105);
  }

  if (s.round) {
    const radius = w / 2 - 0.009;
    if (skin === 'wheel') {
      disc(0, 0, 0, radius, d, 'ink', 0.132);
      disc(0, 0, z - 0.015, radius * 0.792, 0.166, 'navy', 0.055);
      disc(0, 0, z + 0.07, radius * 0.63, 0.147, 'sun');
      disc(0, 0, z + 0.16, radius * 0.305, 0.103, 'coral');
      for (let i = 0; i < 4; i++) {
        const a = (TAU * i) / 4;
        disc(radius * 0.454 * Math.cos(a), radius * 0.454 * Math.sin(a), z + 0.148, 0.048, 0.039, 'honey');
      }
    } else {
      ball(0, 0, 0, w - 0.019, w - 0.019, w - 0.019, color);
      if (skin === 'star') badge(w * 0.808, radius * 0.858);
      if (skin === 'apple') {
        box(0, radius, 0, 0.109, 0.32, 0.11, 'cocoa', 0.054, -0.21);
        ball(0.19, radius + 0.014, 0.01, 0.46, 0.21, 0.18, 'pine', 0.51);
      }
    }
    return m.parts;
  }

  switch (skin) {
    case 'roof': {
      m.put('roof', 0, 0, 0, w - 0.028, h - 0.029, d + 0.61, color);
      const angle = Math.atan2(h, w / 2),
        length = Math.hypot(h, w / 2);
      for (const v of [-1, 1]) {
        box((v * w) / 4, 0, 0, length + 0.04, 0.19, d + 0.69, color, 0.082, -v * angle);
        box((v * w) / 4, -0.078, z + 0.351, length - 0.08, 0.113, 0.082, 'cream', 0.041, -v * angle);
      }
      box(0, -h / 2 + 0.034, 0, w + 0.117, 0.205, d + 0.71, color, 0.09);
      disc(0, -h * 0.115, z + 0.358, 0.322, 0.08, 'berry');
      disc(0, -h * 0.115, z + 0.413, 0.274, 0.07, 'sun');
      disc(0, -h * 0.115, z + 0.453, 0.139, 0.052, 'coral');
      break;
    }
    case 'cone':
      m.put('cone', 0, 0, 0, w - 0.032, h - 0.023, Math.min(d + 0.3, w), color);
      peg(0, -h * 0.41, 0, w * 0.496, h * 0.163, color, 0.08);
      ball(0, h * 0.445, 0, 0.288, 0.29, 0.288, 'sun');
      break;
    case 'flag': {
      peg(0, -h * 0.37, 0, 0.237, 0.262, 'sun');
      peg(0, 0, 0, 0.073, h, 'cream');
      ball(0, h * 0.487, 0, 0.208, 0.208, 0.208, 'sun');
      box(0.44, h * 0.17, 0, 0.851, h * 0.501, 0.131, 'coral', 0.064, -0.05);
      m.star(0.432, h * 0.161, 0.066, 0.379, 'sun');
      break;
    }
    case 'bush':
      peg(0, -h * 0.32, 0, w * 0.403, 0.3, 'honey');
      for (const v of [-1, 1, 0])
        ball(
          0.235 * v * w,
          (v === 0 ? 0.118 : -0.027) * h,
          0,
          w * 0.513,
          h * (v === 0 ? 0.86 : 0.67),
          0.797,
          v ? 'leaf' : 'pine'
        );
      ball(0.144, 0.098, 0.368, 0.263, 0.264, 0.26, 'sun');
      break;
    case 'chimney':
      box(0, -0.039, 0, w * 0.762, h - 0.112, 1.01, color, 0.107);
      box(0, h * 0.312, 0, w, h * 0.316, 1.19, color, 0.084);
      box(0, h * 0.012, 0, w * 0.776, h * 0.171, 1.03, 'cream', 0.071);
      peg(0, h * 0.45, 0, w * 0.311, 0.128, 'ink');
      break;
    case 'clock': {
      body();
      studs();
      const r = q * 0.472;
      box(0, 0, 0, w + 0.042, 0.194, d + 0.16, 'navy', 0.08);
      disc(0, 0, z - 0.053, r + 0.106, 0.268, 'navy', 0.102);
      disc(0, 0, z + 0.075, r, 0.263, 'tangerine', 0.082);
      disc(0, 0, z + 0.154, r * 0.971, 0.246, 'sun', 0.08);
      disc(0, 0, z + 0.259, r * 0.856, 0.126, 'honey', 0.055);
      disc(0, 0, z + 0.302, r * 0.811, 0.091, 'milk', 0.036);
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12,
          large = i % 3 === 0;
        box(
          -Math.sin(a) * r * 0.669,
          Math.cos(a) * r * 0.669,
          z + 0.358,
          large ? 0.114 : 0.081,
          large ? 0.251 : 0.17,
          0.062,
          large ? 'coral' : 'navy',
          0.03,
          a
        );
      }
      m.rod(0, 0, z + 0.401, 1.008, r * 0.468, 0.175, 'navy', 0.103);
      m.rod(0, 0, z + 0.472, -0.932, r * 0.586, 0.117, 'navy', 0.086);
      m.rod(0, 0, z + 0.518, -2.35, r * 0.632, 0.045, 'coral', 0.056, -0.42);
      disc(0, 0, z + 0.561, 0.155, 0.128, 'coral');
      disc(0, 0, z + 0.636, 0.071, 0.045, 'sun');
      for (const a of [-1, 1])
        for (const b of [-1, 1]) disc(a * (w * 0.5 - 0.247), b * (h * 0.5 - 0.239), z, 0.092, 0.098, 'sky');
      break;
    }
    case 'window':
    case 'door': {
      body();
      studs();
      if (skin === 'door') {
        box(0, -h * 0.058, z + 0.014, w * 0.735, h * 0.84, 0.161, 'cream', 0.078);
        box(0, -h * 0.082, z + 0.089, w * 0.611, h * 0.786, 0.133, 'blue', 0.066);
        box(0, h * 0.098, z + 0.149, w * 0.431, h * 0.292, 0.073, 'sky', 0.036);
        disc(w * 0.184, -h * 0.209, z + 0.185, 0.069, 0.085, 'sun');
      } else {
        const count = w > 2 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const cx = (w * (i + 0.5)) / count - w / 2;
          const f = (w / count) * 0.614,
            g = h * 0.619;
          glass(cx, 0.027, f, g);
          box(cx, 0.02, z + 0.183, 0.077, g + 0.075, 0.079, 'cream', 0.027);
          box(cx, g * 0.06, z + 0.185, f + 0.08, 0.066, 0.081, 'cream', 0.027);
          box(cx, -g * 0.511, z + 0.145, f + 0.258, 0.116, 0.282, 'milk', 0.052);
        }
      }
      break;
    }
    case 'porthole':
    case 'space': {
      body();
      studs();
      const r = q * 0.396;
      disc(0, 0, z, r, 0.191, 'navy', 0.075);
      disc(0, 0, z + 0.086, r * 0.898, 0.131, 'sun');
      disc(0, 0, z + 0.157, r * 0.76, 0.095, 'blue');
      ball(0, -0.036, z + 0.186, r * 1.39, r * 1.269, 0.17, 'sky');
      ball(-r * 0.198, r * 0.208, z + 0.264, r * 0.581, r * 0.205, 0.036, 'milk', 0.649);
      if (skin === 'space') {
        for (const k of [-1, 1]) m.star(k * w * 0.384, 0.31, z + 0.036, 0.415, 'coral', k * 0.24);
      }
      break;
    }
    case 'bell':
      body();
      studs();
      box(0, 0, z + 0.035, w * 0.795, h * 0.81, 0.16, 'navy', 0.079);
      box(0, 0.013, z + 0.122, w * 0.666, h * 0.69, 0.047, 'ink', 0.021);
      ball(0, -0.402, z + 0.289, 0.283, 0.302, 0.28, 'tangerine');
      ball(0, 0.074, z + 0.19, 0.807, 0.875, 0.761, 'sun');
      peg(0, -0.232, z + 0.235, 0.485, 0.166, 'tangerine', 0.066);
      peg(0, -0.164, z + 0.235, 0.478, 0.106, 'sun');
      box(0, 0.48, z + 0.237, 0.127, 0.15, 0.137, 'tangerine', 0.049);
      break;
    case 'star':
      body();
      studs();
      badge(q);
      break;
    case 'awning': {
      body();
      const n = Math.max(5, Math.round(w / 0.55) | 1);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w,
          c = i % 2 ? 'cream' : color;
        box(x, 0.021, z + 0.116, w / n + 0.009, h - 0.076, 0.601, c, 0.129);
        disc(x, -h * 0.165, z + 0.332, Math.min(0.289, (w / n) * 0.501), 0.174, c, 0.063);
      }
      break;
    }
    case 'stripe':
      body();
      studs();
      if (w / h > 2.9) {
        const n = Math.round(w / 0.677);
        for (let i = 0; i < n; i++)
          box(((i + 0.5) * w) / n - w / 2, 0, z + 0.002, 0.266, h * 0.823, 0.069, 'cream', 0.031, -0.44);
      } else {
        for (let i = 0; i < 2; i++)
          box(
            0,
            (i - 0.5) * h * 0.305,
            z + 0.007,
            w * 0.723,
            0.124,
            0.08,
            color === 'milk' || color === 'cream' ? 'coral' : 'cream',
            0.039
          );
      }
      break;
    case 'rail':
    case 'cornice':
      body(color, d + 0.251);
      box(0, h * 0.151, z + 0.121, w - 0.159, 0.103, 0.086, 'cream', 0.041);
      for (let i = 0; i < (skin === 'rail' ? 5 : 2); i++) {
        const x = (i / (skin === 'rail' ? 4 : 1) - 0.5) * (w - 0.486);
        disc(x, -0.064, z + 0.137, 0.079, 0.08, skin === 'rail' ? 'navy' : 'milk');
      }
      break;
    case 'bolt':
      body();
      studs();
      for (const k of [-1, 1]) {
        disc(k * w * 0.246, 0, z, 0.161, 0.167, 'navy');
        disc(k * w * 0.246, 0, z + 0.089, 0.11, 0.083, 'sky');
      }
      break;
    case 'wafer': {
      body();
      const n = Math.max(2, Math.floor(w / 0.462)),
        t = Math.max(1, Math.floor(h / 0.47));
      for (let i = 0; i < n; i++)
        for (let j = 0; j < t; j++) {
          box(
            ((i + 0.5) * w) / n - w / 2,
            ((j + 0.5) * h) / t - h / 2,
            z - 0.009,
            (w / n) * 0.687,
            (h / t) * 0.574,
            0.068,
            'e48c35',
            0.033
          );
        }
      box(0, 0, -0.106, w + 0.029, h * 0.192, d - 0.143, 'cream', 0.046);
      break;
    }
    case 'parcel':
      body();
      studs();
      box(0, 0, 0, w * 0.211, h + 0.019, d + 0.072, 'coral', 0.061);
      box(0, 0, 0, w + 0.018, h * 0.191, d + 0.079, 'coral', 0.061);
      disc(0, 0, z + 0.08, q * 0.166, 0.121, 'sun');
      break;
    case 'domino':
      body();
      box(0, 0, z, w * 0.689, 0.077, 0.056, 'cream', 0.025);
      for (const k of [-1, 1])
        for (let i = 0; i < 2; i++) disc(0, k * (0.371 + 0.437 * i), z, 0.083, 0.093, 'milk');
      break;
    case 'mill':
      body();
      studs();
      box(0, -0.226, z, 0.748, 1.177, 0.121, 'honey', 0.06);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.493,
          rate = 0.49 * s.direction;
        m.rod(0, 0, z + 0.206, a, 1.887, 0.19, 'honey', 0.134, rate);
        m.put(
          'box',
          -Math.sin(a) * 1.376,
          Math.cos(a) * 1.376,
          z + 0.293,
          0.469,
          1.076,
          0.146,
          'milk',
          0.061,
          a,
          rate
        );
        m.put(
          'box',
          -Math.sin(a) * 1.693,
          Math.cos(a) * 1.693,
          z + 0.368,
          0.475,
          0.226,
          0.076,
          'coral',
          0.034,
          a,
          rate
        );
      }
      disc(0, 0, z + 0.352, 0.31, 0.262, 'coral');
      disc(0, 0, z + 0.502, 0.147, 0.141, 'sun');
      break;
    case 'soda':
      body();
      studs();
      box(0, 0, z, w * 0.874, h * 0.77, 0.139, 'cream', 0.064);
      for (let i = -2; i <= 2; i++) {
        const c = ['lagoon', 'pink', 'sun', 'blue', 'berry'][i + 2],
          size = i === 0 ? 0.817 : 0.62;
        if (i === 0) m.star(0, 0, z + 0.197, size, c);
        else ball(i * 0.763, 0, z + 0.1, size, size, 0.311, c);
      }
      break;
    case 'light':
      body();
      for (const k of [-1, 1]) {
        box(0, k * h * 0.399, 0, w + 0.087, h * 0.219, d + 0.095, 'navy', 0.096);
        for (const f of [-1, 1]) box(k * w * 0.412, 0, f * 0.556, 0.163, h, 0.158, 'navy', 0.077);
      }
      m.star(0, 0, z + 0.026, 0.94, 'milk');
      break;
    case 'rocket':
      body();
      studs();
      m.star(0, 0, z + 0.035, 1.28, 'coral');
      for (const k of [-1, 1]) {
        for (let i = -1; i <= 1; i++) box(k * 1.067, i * 0.248, z + 0.013, 0.728, 0.133, 0.075, 'blue', 0.037);
      }
      break;
    case 'cake':
      body();
      box(0, h * 0.329, 0, w + 0.048, h * 0.312, d + 0.096, 'milk', 0.13);
      for (let i = 0; i < 6; i++) {
        const x = ((i + 0.5) * w) / 6 - w / 2;
        ball(x, h * 0.169, z, w * 0.184, i % 2 ? 0.424 : 0.715, 0.194, 'milk');
        box(
          x,
          -h * 0.207,
          z + 0.008,
          0.162,
          0.08,
          0.084,
          ['berry', 'lagoon', 'sun'][i % 3],
          0.039,
          i % 2 ? 0.733 : -0.582
        );
      }
      break;
    default:
      body();
      studs();
      if (w >= 1.4)
        for (const k of [-1, 1])
          disc(k * (w / 2 - 0.227), 0, z - 0.019, 0.097, 0.098, color === 'cream' ? 'sun' : 'milk');
  }
  return m.parts;
}

export function trayModel() {
  const m = new Kit();
  m.box(0, -0.953, 0, 15.72, 0.48, 4.86, '185ca0', 0.221);
  m.box(0, -0.676, 0, 16.14, 0.677, 5.13, '149cca', 0.284);
  m.box(0, -0.572, 0, 16.196, 0.182, 5.137, '5fe2db', 0.087);
  m.box(0, -0.283, 0, 16.274, 0.524, 5.234, 'e98426', 0.201);
  m.box(0, -0.17, 0, 16.336, 0.351, 5.278, 'ffcb53', 0.16);
  m.box(0, -0.063, 0, 15.834, 0.135, 4.841, 'ffe398', 0.063);
  for (const side of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      const x = i * 0.867;
      m.peg(x, 0.035, side * 1.742, 0.196, 0.115, 'f7bc50');
    }
    for (let i = 0; i < 3; i++) {
      const x = side * (7.57 - i * 0.409);
      m.box(x, -0.338, 2.648, 0.179, 0.336, 0.041, 'cream', 0.018, -0.37);
    }
    for (let j = 0; j < 3; j++) {
      const x = side * 7.655;
      m.peg(x, 0.067, (j - 1) * 0.807, 0.282, 0.214, 'coral');
    }
    for (const x of [2.92, 5.618]) m.disc(side * x, -0.729, 2.53, 0.119, 0.122, 'cream');
  }
  m.box(0, -0.637, 2.541, 2.421, 0.58, 0.207, '175aa2', 0.101);
  for (let i = -1; i <= 1; i++) {
    m.box(i * 0.64, -0.637, 2.638, 0.457, 0.157, 0.092, i === 0 ? 'sun' : 'sky', 0.045);
  }
  return m.parts;
}
