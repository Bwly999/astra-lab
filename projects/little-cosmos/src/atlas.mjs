/**
 * Original, cached celestial textures. Surface coordinates come from a unit
 * sphere. The moving light/shadow, plasma and debris layers are drawn live.
 */
import { TAU, colors, clamp } from './dynamics.mjs';

export function tile(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function disk(c, x, y, radius, fill) {
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, radius, 0, TAU); c.fill();
}
function gradient(c, r, stops) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}
const lerp = (a, b, k) => a + (b - a) * k;
const fade = x => x * x * (3 - 2 * x);
const sat = a => clamp(a, 0, 1);
const randomTable = seeded(746921);
const grid = Float32Array.from({ length: 65536 }, () => randomTable() * 2 - 1);
function field(x, y) {
  const a = Math.floor(x), b = Math.floor(y);
  const f = fade(x - a), g = fade(y - b);
  const i = (a + b * 256) & 65535;
  return lerp(lerp(grid[i], grid[(i + 1) & 65535], f),
    lerp(grid[(i + 256) & 65535], grid[(i + 257) & 65535], f), g);
}
function turbulence(x, y, count = 6) {
  let total = 0, power = .59;
  for (let i = 0; i < count; ++i) {
    total += field(x, y) * power;
    const u = x * 1.75 + y * 1.06 + 13;
    y = y * 1.75 - x * 1.06 + 28;
    x = u; power *= .58;
  }
  return total;
}
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
function oceanMap(x, y, t, z) {
  const a = x + .29 * t, b = y + .4 * field(x * 1.3, y * 2);
  const elevation = turbulence(a * 1.83 + 62, b * 2.69, 7);
  const valleys = field(a * 11, 26 + b * 9);
  const depth = sat(elevation * 2.1 + .94);
  let color = mix([11, 46, 139], [12, 180, 229], depth);
  const shore = [94 + 30 * valleys, 204 + 21 * t, 166 - 20 * valleys];
  if (elevation > .083) color = mix(shore, [29, 107, 75], sat(elevation * 2.2 + t));
  const ice = sat((Math.abs(y) - .82 + .22 * t) * 12);
  const cloud = turbulence(3.8 * x + t * 1.65 + .8, y * 7 - t * 1.4, 7);
  const alpha = sat(Math.pow(Math.max(0, cloud + .21), 1.65) * 1.3);
  return mix(color, [225, 253, 255], Math.max(.94 * ice, alpha * .96, (1 - z) ** 5 * .6));
}
function gasMap(x, y, t, seed, green) {
  const storm = Math.hypot((x - .27) * .63, (y - .22) * 1.55);
  const b = y + .042 * t + .055 * Math.exp(-storm * 11) * Math.sin(storm * 65);
  const bands = .28 * Math.sin(b * 19) + .15 * Math.sin(b * 41) + .08 * Math.sin(b * 82);
  const thin = field(b * 106, seed) * .07 + field(b * 29, seed + 21) * .22;
  const k = sat(.55 + bands + thin + field(y * 8, x * 1.4) * .11);
  let color = green ? mix([14, 124, 145], [166, 255, 228], k)
    : mix([169, 84, 46], [255, 229, 177], k);
  if (storm < .106 && !green) color = mix(color, [190, 77, 41], .75 * (1 - storm * 7));
  return color;
}
function surface(style, size) {
  const c = tile(size), ctx = c.getContext('2d');
  const image = ctx.createImageData(size, size), data = image.data;
  let i = 0;
  for (let py = 0; py < size; ++py) for (let px = 0; px < size; ++px, i += 4) {
    const x = (px + .5) * 2 / size - 1, y = (py + .5) * 2 / size - 1;
    const d2 = x * x + y * y;
    if (d2 > 1) continue;
    const z = Math.sqrt(1 - d2);
    const u = Math.atan2(x, z), v = Math.asin(y);
    const t = turbulence(u * 4 + 3.1, v * 3.4 + 9);
    let color;
    if (style === 'ocean') color = oceanMap(u, v, t, z);
    else if (style === 'rust') {
      const ridge = turbulence(u * 5 + 21 + t, v * 7 + 37 + t, 7);
      const k = sat(ridge + .5 * t + .57);
      color = mix([100, 32, 43], [255, 166, 110], k);
      if (Math.abs(y) + t * .15 > .91) color = mix(color, [255, 219, 190], .76);
    } else color = gasMap(u, v, t, 91, style === 'jade');
    const falloff = (.67 + .33 * Math.sqrt(z)) * (1 + field(u * 136, v * 147) * .055);
    data[i] = color[0] * falloff; data[i + 1] = color[1] * falloff;
    data[i + 2] = color[2] * falloff; data[i + 3] = Math.min(255, (1 - d2) * size * 65);
  }
  ctx.putImageData(image, 0, 0);
  return c;
}

// A single lighting plate per hue rotates toward the brightest source.
function terminator(style, size) {
  const c = tile(size), ctx = c.getContext('2d');
  const image = ctx.createImageData(size, size), data = image.data;
  const hue = style === 'rust' || style === 'amber' ? [255, 206, 141]
    : style === 'ocean' ? [56, 181, 255] : [60, 249, 222];
  let i = 0;
  for (let py = 0; py < size; ++py) for (let px = 0; px < size; ++px, i += 4) {
    const x = ((px + .5) * 2 / size - 1) * 1.24;
    const y = ((py + .5) * 2 / size - 1) * 1.24;
    const r = Math.hypot(x, y);
    const z = Math.sqrt(Math.max(0, 1 - r * r));
    const lit = x * .83 + z * .56;
    const outer = Math.max(0, r - 1);
    const shade = r > 1 ? 0 : .96 * (1 - sat((lit + .085) * 1.13) ** .52);
    const rim = Math.exp(-Math.abs(r - 1) * (r > 1 ? 31 : 13)) * sat(.54 + x * .55);
    const shine = style !== 'ocean' ? 0 : .54 * Math.exp(-((x - .48) ** 2 + y * y) * 42);
    const glow = Math.min(1, rim * .88 + shine + sat(lit) * .13 * Math.exp(-outer * 15));
    const alpha = glow + shade * (1 - glow);
    if (alpha < .001) continue;
    for (let k = 0; k < 3; ++k) {
      const value = lerp(hue[k], 255, sat(shine * 2 + rim * rim));
      data[i + k] = (value * glow + [3, 7, 24][k] * shade * (1 - glow)) / alpha;
    }
    data[i + 3] = alpha * 255;
  }
  ctx.putImageData(image, 0, 0);
  return c;
}
function ring(near) {
  const layer = tile(620, 256), c = layer.getContext('2d');
  c.translate(310, 128);
  const rng = seeded(2078);
  for (let i = 0; i < 180; ++i) {
    const r = 163 + i * .75;
    const strength = (i < 77 ? .38 : i < 117 ? .58 : i < 128 ? .03 : i < 165 ? .25 : .16);
    c.globalAlpha = strength * (.6 + rng() * .9);
    c.strokeStyle = i % 7 === 0 ? '#edc58f' : i < 80 ? '#c19d7d' : '#ffe1ad';
    c.lineWidth = .4 + rng() * 1.5;
    c.beginPath();
    const start = near ? 0 : Math.PI;
    c.ellipse(0, 0, r, r * .315, 0, start, start + Math.PI);
    c.stroke();
  }
  return layer;
}
function solarDisk(style, size) {
  const c = tile(size), ctx = c.getContext('2d');
  const image = ctx.createImageData(size, size), data = image.data;
  const hot = style === 'blue', red = style === 'rose';
  const flame = hot ? [50, 154, 255] : red ? [255, 58, 54] : [255, 105, 13];
  const middle = hot ? [190, 238, 255] : red ? [255, 166, 105] : [255, 210, 89];
  const light = hot ? [242, 254, 255] : red ? [255, 231, 178] : [255, 254, 205];
  let i = 0;
  for (let py = 0; py < size; ++py) for (let px = 0; px < size; ++px, i += 4) {
    const x = ((px + .5) * 2 / size - 1) * 1.38, y = ((py + .5) * 2 / size - 1) * 1.38;
    const r = Math.hypot(x, y);
    if (r > 1.36) continue;
    const t = turbulence(x * 4 + 8, y * 4 - 11);
    const v = turbulence(x * 11 + t * 1.35, y * 11 - t, 5);
    const f = field(x * 94 + t, y * 94);
    let color, alpha;
    if (r < 1) {
      const strength = sat(.99 - .68 * r ** 3 + .23 * t + .34 * v + .082 * f);
      color = strength > .55 ? mix(middle, light, (strength - .55) / .45)
        : mix(flame, middle, strength / .55);
      if (r > .985) color = mix(color, light, (r - .985) * 40);
      alpha = 1;
    } else {
      const a = Math.atan2(y, x);
      const wave = field(39 * a + .65 * v, 31 + 5 * r);
      const factor = sat(.52 + t * .32 + .39 * v + .31 * wave);
      alpha = Math.exp(-(r - 1) * (36 - 26 * factor)) * factor;
      color = mix(flame, light, sat(alpha * 1.21));
    }
    data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255 * alpha;
  }
  ctx.putImageData(image, 0, 0);
  return c;
}

function corona(style) {
  const layer = tile(800), c = layer.getContext('2d');
  const hue = style === 'blue' ? '#458cff' : style === 'rose' ? '#ff3420' : '#ff6b15';
  c.translate(400, 400);
  disk(c, 0, 0, 400, gradient(c, 400, [[0, hue + 'ff'], [.165, hue + 'e6'],
    [.205, hue + '97'], [.29, hue + '4a'], [.48, hue + '1e'], [.72, hue + '0a'], [1, hue + '00']]));
  c.globalCompositeOperation = 'lighter';
  const rng = seeded(84683);
  for (let i = 0; i < 520; ++i) {
    const length = 79 + rng() ** 3 * 159;
    c.rotate(rng() * TAU);
    const g = c.createLinearGradient(59, 0, length, 0);
    g.addColorStop(0, hue + '0a'); g.addColorStop(1, hue + '00');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(59, rng() * 8 - 9); c.lineTo(length, 0);
    c.lineTo(59, rng() * 8); c.fill();
  }
  for (let i = 0; i < 44; ++i) {
    c.rotate(rng() * TAU);
    c.lineWidth = .32 + rng() * .7;
    const length = 68 + rng() ** 3 * 16;
    c.strokeStyle = hue + (i % 2 ? '73' : 'a1');
    c.beginPath(); c.moveTo(63, -4);
    c.bezierCurveTo(length, -1 - rng() * 20, length, rng() * 19, 62, rng() * 23);
    c.stroke();
  }
  return layer;
}

function abyssPlate(size) {
  const plate = tile(size), c = plate.getContext('2d');
  const data = c.createImageData(size, size), d = data.data;
  const tone = [[70, 23, 193], [167, 77, 255], [248, 129, 188], [255, 205, 153], [255, 253, 233]];
  const glow = (x, sigma) => Math.exp(-x * x / (2 * sigma * sigma));
  let i = 0;
  for (let py = 0; py < size; ++py) for (let px = 0; px < size; ++px, i += 4) {
    const x = ((px + .5) * 2 / size - 1) * 4.9;
    const y = ((py + .5) * 2 / size - 1) * 4.9;
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const dist = Math.hypot(x, (y - .03) * 4.6);
    const beltRadius = Math.hypot(x * .68, y * (y < 0 ? .94 : 1.19));
    const lane = Math.max(.01, dist);
    const grain = field(x * 39, y * 62);
    const bands = Math.max(0, .69 + .31 * field(lane * 11, 3 + Math.sin(a) * 2)
      + .22 * field(lane * 31, 5 + a) + .15 * grain);
    const disk = sat((dist - 1.1) * 2.1) * Math.exp(-Math.max(0, dist - 1.5) * 1.19) * bands;
    const arc = (y < 0 ? .72 : .28) * glow(beltRadius - 1.01, .094) * (1 + .14 * grain);
    const stripe = glow(y - .158, .046 + .02 * Math.abs(x)) * glow(x, 2.08);
    const asym = clamp(1.12 - x * .15, .6, 1.52);
    let value = (disk * (y < 0 ? .41 : .79) + stripe * .84 + arc) * asym;
    if (r < 1.005 && y < .1) value *= sat((y - .02) * 12.5);
    if (r < .98 && y > .13) value = value * sat(1.62 - y * 3.5);
    const rim = glow(r - 1, .025) * .84 + glow(r - 1, .105) * .41;
    const alpha = sat(value * 2.2 + rim * 2.2 + glow(r - 1.32, .64) * .48);
    const exposure = sat((value + rim) * .94);
    const index = Math.min(3, Math.floor(exposure * 4));
    const color = mix(tone[index], tone[index + 1], exposure * 4 - index);
    const luminance = r < .997 ? sat((value * 1.1 + rim) * 1.6) : sat(.46 + exposure * 1.3);
    d[i] = color[0] * luminance + 2;
    d[i + 1] = color[1] * luminance + 1;
    d[i + 2] = color[2] * luminance + 9;
    d[i + 3] = 255 * (r < .999 ? 1 : alpha * sat((4.86 - r) * 1.4));
  }
  c.putImageData(data, 0, 0);
  return plate;
}

function tailLayer() {
  const layer = tile(420, 130), c = layer.getContext('2d');
  const rng = seeded(1346472);
  c.translate(12, 65);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 115; ++i) {
    const second = i % 4 === 1;
    const end = second ? 126 + rng() * 120 : 160 + rng() * 233;
    const k = (rng() - .5);
    const endY = second ? -44 + k * 37 : 23 + k * 59;
    const g = c.createLinearGradient(0, 0, end, 0);
    g.addColorStop(0, second ? '#989aff2a' : '#69e2ff16');
    g.addColorStop(.25, second ? '#479cff12' : '#77ceff08');
    g.addColorStop(1, '#376fea00');
    c.strokeStyle = g; c.lineWidth = 1.7 + rng() * 6;
    c.beginPath(); c.moveTo(0, k * 15);
    c.quadraticCurveTo(end * .37, k * 31, end, endY); c.stroke();
  }
  return layer;
}

const cached = new Map();
function sprite(key, factory, style) {
  let item = cached.get(key);
  if (!item) {
    item = factory(style);
    cached.set(key, item);
  }
  return item;
}
function stamp(c, img, r) { c.drawImage(img, -r, -r, r * 2, r * 2); }
export function halo(c, x, y, radius, hex, alpha = 1) {
  const img = sprite('h' + hex, () => {
    const layer = tile(150), ctx = layer.getContext('2d'); ctx.translate(75, 75);
    disk(ctx, 0, 0, 75, gradient(ctx, 75, [[0, hex], [.15, hex + '97'],
      [.4, hex + '3a'], [.75, hex + '0e'], [1, hex + '00']]));
    return layer;
  });
  const old = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.drawImage(img, x - radius, y - radius, radius * 2, radius * 2);
  c.globalAlpha = old;
}
function flare(c, style) {
  const hue = colors[style];
  const layer = sprite('flare' + style, () => {
    const img = tile(800, 48), g = img.getContext('2d');
    g.translate(400, 24);
    g.scale(1, .06);
    disk(g, 0, 0, 400, gradient(g, 400, [[0, '#fff8d9'], [.2, hue + '9b'],
      [.48, hue + '30'], [.75, hue + '0e'], [1, hue + '00']]));
    g.scale(1, .16);
    disk(g, 0, 0, 400, gradient(g, 400, [[0, '#fffae4'], [.34, hue + '96'], [1, hue + '00']]));
    return img;
  });
  c.drawImage(layer, -6.9, -.414, 13.8, .828);
}

export function drawSun(c, r, style, t, simple = false) {
  c.save();
  c.scale(r, r);
  c.globalCompositeOperation = 'lighter';
  c.save();
  c.rotate(t * .038);
  stamp(c, sprite('cor' + style, corona, style), 6.25 + .1 * Math.sin(t * 1.7));
  c.restore();
  if (!simple) {
    c.save(); c.rotate(-.066);
    flare(c, style); c.restore();
  }
  c.globalCompositeOperation = 'source-over';
  c.rotate(.041 * t);
  // A compact plate keeps cold starts cheap. Generate the close-up version
  // only once the actual screen footprint warrants it.
  const size = r < 53 ? 256 : 432;
  stamp(c, sprite('sun' + style + size, () => solarDisk(style, size)), 1.38);
  if (!simple) {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; ++i) {
      const a = i * 2.4 + .03 * t;
      const intensity = .5 + .5 * Math.sin(i * 9.1 + t * .76);
      halo(c, Math.cos(a), Math.sin(a), .3 + .25 * intensity, colors[style], .53 * intensity);
    }
  }
  c.restore();
}
export function drawPlanet(c, r, style, angle, t, seed = 0) {
  c.save(); c.scale(r, r);
  const size = r < 49 ? 128 : 240;
  const tilt = style === 'amber' ? -.39 : -.28 + .14 * Math.sin(seed);
  c.rotate(tilt);
  halo(c, 0, 0, 2, colors[style], .37);
  if (style === 'amber') {
    c.drawImage(sprite('ringBack', () => ring(false)), -2.42, -1, 4.84, 2);
  }
  c.save();
  if (style === 'ocean' || style === 'rust') c.rotate(t * .035 + seed * 2.1);
  stamp(c, sprite('surface' + style + size, () => surface(style, size)), 1);
  c.restore();
  c.save(); c.rotate(angle - tilt);
  stamp(c, sprite('lit' + style + size, () => terminator(style, size)), 1.24);
  c.restore();
  if (style === 'amber') {
    c.drawImage(sprite('ringFront', () => ring(true)), -2.42, -1, 4.84, 2);
  }
  c.restore();
}
export function drawHole(c, r, t) {
  c.save(); c.scale(r, r); c.rotate(-.23);
  c.globalCompositeOperation = 'lighter';
  halo(c, 0, 0, 6.4, '#843df9', .52);
  c.globalCompositeOperation = 'source-over';
  const size = r < 33 ? 340 : 700;
  stamp(c, sprite('abyss' + size, () => abyssPlate(size)), 4.9);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 32; ++i) {
    const dist = 1.58 + (i * 13 % 29) / 13;
    const a = t * 3.7 / (dist ** 1.5) + i * 4.389;
    const x = Math.cos(a) * dist, y = Math.sin(a) * dist * .20;
    if (y < 0 && Math.abs(x) < 1) continue;
    c.globalAlpha = .07 + .14 * Math.max(0, Math.sin(a));
    c.beginPath(); c.ellipse(0, 0, dist, dist * .2, 0, a, a + .12);
    c.strokeStyle = i % 3 ? '#ac7bff' : '#ffd3a9'; c.lineWidth = .011; c.stroke();
  }
  c.restore();
}
export function drawComet(c, r, angle, t, length, nucleus) {
  c.save();
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(sprite('tail', tailLayer), -.03 * length, -.155 * length, length, .31 * length);
  halo(c, 0, 0, r * 4.9, '#56c8ff', .9);
  c.globalCompositeOperation = 'source-over';
  c.rotate(.24 * t);
  if (nucleus.naturalWidth) stamp(c, nucleus, r * 1.26);
  else disk(c, 0, 0, r, '#c1e8ff');
  c.globalCompositeOperation = 'lighter';
  halo(c, -r * .25, -r * .27, r * 1.51, '#bcf7ff', .55);
  c.restore();
}
export function starGlint(c, x, y, r, color) {
  c.save(); c.translate(x, y);
  halo(c, 0, 0, r * 1.16, color, .65);
  c.fillStyle = color; c.beginPath();
  c.moveTo(0, -r);
  for (let i = 0; i < 4; ++i) {
    c.quadraticCurveTo(0, 0, r, 0);
    c.rotate(Math.PI / 2);
  }
  c.fill(); c.restore();
}
export function dustIcon(c, r) {
  const rng = seeded(872);
  c.save(); c.rotate(-.56);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 145; ++i) {
    const angle = rng() * TAU;
    const ratio = (.65 + rng() * .6) * r;
    const x = ratio * Math.cos(angle), y = .45 * ratio * Math.sin(angle);
    const radius = (rng() ** 5 * .078 + .016) * r;
    disk(c, x, y, radius, ['#87fbfa', '#8bbaff', '#ffe1aa'][i % 3]);
  }
  starGlint(c, -.6 * r, -.46 * r, r * .33, '#fff8d4');
  starGlint(c, .43 * r, .45 * r, r * .28, '#aeffff');
  starGlint(c, r * .1, -.1 * r, r * .25, '#edc1ff');
  c.restore();
}

export function drawIcon(canvas, key, nucleus) {
  canvas.width = canvas.height = 156;
  const c = canvas.getContext('2d');
  c.translate(78, 78);
  if (key.startsWith('scene/')) miniature(c, key.slice(6), nucleus);
  else if (key === 'empty') {
    c.strokeStyle = '#b0bcf0'; c.lineWidth = 4;
    c.setLineDash([6, 8]); c.beginPath(); c.arc(0, 0, 45, 0, TAU); c.stroke();
    starGlint(c, 0, 0, 25, '#f8f5ff');
  } else if (key === 'violet') drawHole(c, 22, .7);
  else if (key === 'ice') {
    c.translate(-24, 19);
    drawComet(c, 27, -.754, .2, 149, nucleus);
  } else if (key === 'dust') dustIcon(c, 60);
  else if (['blue', 'gold', 'rose'].includes(key)) drawSun(c, 35, key, 1, true);
  else drawPlanet(c, key === 'amber' ? 35 : 47, key, -2.25, 0, 1);
  // The halo must die out before the square bounds of a UI thumbnail.
  c.resetTransform();
  c.globalCompositeOperation = 'destination-in';
  c.translate(78, 78);
  c.fillStyle = gradient(c, 78, [[0, '#fff'], [.64, '#fff'], [.89, '#ffffff4d'], [1, '#ffffff00']]);
  c.fillRect(-78, -78, 156, 156);
}
/** Small scene-specific illustrations in the universe and challenge selectors. */
function miniature(c, id, nucleus) {
  const moon = (style, x, y, r, a = -2.3) => {
    c.save(); c.translate(x, y); drawPlanet(c, r, style, a, 0, 1); c.restore();
  };
  const star = (style, x, y, r) => {
    c.save(); c.translate(x, y); drawSun(c, r, style, 0, true); c.restore();
  };
  const meteor = (x, y, r, angle) => {
    c.save(); c.translate(x, y); drawComet(c, r, angle, 1, 82, nucleus); c.restore();
  };
  const track = (radius, angle, color = '#a9caff88') => {
    c.strokeStyle = color; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, radius, .56 * radius, angle, 0, TAU); c.stroke();
  };
  switch (id) {
    case 'garden':
    case 'orbit':
      track(64, -.52); star('gold', 0, 0, 25); moon('ocean', -44, 28, 16, -.58);
      if (id === 'garden') moon('amber', 44, -28, 12, 2.63);
      break;
    case 'binary':
    case 'wander':
    case 'capture':
      track(51, -.62, '#ffdfbb88'); star('gold', -28, 18, 23); star('blue', 28, -18, 21);
      if (id !== 'binary') meteor(-29, -29, 7, -.42);
      break;
    case 'trio':
      track(36, -.42); track(63, -.42); star('gold', 0, 0, 13);
      moon('ocean', -32, 14, 13); moon('rust', 26, -31, 12); moon('jade', 43, 12, 16);
      break;
    case 'braid':
      c.strokeStyle = '#eabffd94'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(50, -90, 94, 0, 0, 0); c.bezierCurveTo(-50, 90, -94, 0, 0, 0); c.stroke();
      star('gold', -43, 22, 17); star('blue', 43, -22, 18); star('rose', 0, 0, 15);
      break;
    case 'moons':
      moon('amber', 0, 0, 30); moon('jade', -34, -30, 12); moon('ocean', 29, 38, 14);
      break;
    case 'hit':
    case 'crash':
      moon('rust', -19, 12, 32, -.48);
      if (id === 'hit') meteor(24, -10, 14, -.73);
      else moon('ocean', 34, -14, 26, 2.55);
      starGlint(c, 7, -8, 19, '#fff5d1');
      break;
    case 'sling':
    case 'feast':
    case 'abyss':
      drawHole(c, 17, .78);
      if (id === 'feast') {
        meteor(32, 30, 7, .7); meteor(-30, -33, 7, -2.3); meteor(27, -37, 7, -.7);
      } else if (id === 'sling') {
        track(62, .79, '#73e0f8ae'); meteor(34, 46, 9, -.3);
      } else {
        moon('ocean', -28, -38, 12); starGlint(c, 30, 41, 15, '#ffe8c1');
      }
      break;
    default: dustIcon(c, 57);
  }
}

