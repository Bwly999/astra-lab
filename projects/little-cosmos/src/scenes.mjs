import { TAU, World, STEP, circleSpeed, traceAdd, traceClear, barycenter } from './dynamics.mjs';

export const scenes = [
  { id: 'garden', name: '星环花园', note: '一颗太阳、四颗行星与一道彗尾', scale: 285, art: 'amber' },
  { id: 'binary', name: '双星潮汐', note: '两颗恒星围绕共同质心起舞', scale: 265, art: 'blue' },
  { id: 'abyss', name: '深渊之眼', note: '看黑洞把星尘扯成长弧', scale: 244, art: 'violet' },
  { id: 'crash', name: '星球对撞', note: '观赏撞击与合并，试试改变速度', scale: 244, art: 'rust' },
  { id: 'wander', name: '流浪来客', note: '双星给高速来客减速，暂时俘获它', scale: 300, art: 'ice' },
  { id: 'braid', name: '三星织锦', note: '三颗恒星共用一条 8 字形轨道', scale: 258, art: 'braid' },
  { id: 'moons', name: '月影相随', note: '在环形巨行星旁添一颗小月亮', scale: 266, art: 'moons' },
  { id: 'blank', name: '空白宇宙', note: '清空星空，亲手点亮第一颗太阳', scale: 268, art: 'empty' }
];

export function binary(w, m = 700, sep = 114, angle = 0) {
  const dx = Math.cos(angle) * sep, dy = Math.sin(angle) * sep;
  const f = m / (1000 + m);
  const a = w.add({ type: 'sun', x: -dx * f, y: -dy * f, name: '曦和', role: 'primary' });
  const b = w.launch({ type: 'sun', x: dx * (1 - f), y: dy * (1 - f),
    m, style: 'blue', name: '望舒', role: 'secondary' });
  return [a, b];
}

export function makeBelt(w, count, radius, width, style, multiplier = 1) {
  const c = barycenter(w.bodies);
  for (let i = 0; i < count; ++i) {
    const a = w.random() * TAU;
    const r = radius + (w.random() + w.random() - 1) * width;
    const x = Math.cos(a), y = Math.sin(a);
    const v = circleSpeed(c.m, r) * (multiplier + (w.random() - .5) * .035);
    const px = c.x + x * r, py = c.y + y * r;
    w.dust.push({ x: px, y: py, ox: px, oy: py, vx: c.vx - v * y, vy: c.vy + v * x,
      source: 'belt', life: -1, size: .4 + w.random() ** 4 * 1.35, style: i % 4 ? style : 'ice' });
  }
}

// Populate historical trails by actually integrating a time-reversed copy.
// Stop at first contact, because a merger does not have a unique inverse.
export function backfill(w, seconds) {
  const past = w.clone(true);
  for (const b of past.bodies) { b.vx *= -1; b.vy *= -1; }
  const paths = past.bodies.map(() => []);
  for (let k = 0; k < seconds / STEP; k += 7) {
    past.integrate(STEP * 3.5);
    past.integrate(STEP * 3.5);
    if (past.events.length) break;
    for (let i = 0; i < past.bodies.length; ++i) {
      const b = past.bodies[i];
      paths[i].push(b.x, b.y);
    }
  }
  w.bodies.forEach((b, i) => {
    const { x, y } = b, path = paths[i];
    traceClear(b);
    for (let j = path.length - 2; j >= 0; j -= 2) {
      b.x = path[j]; b.y = path[j + 1]; traceAdd(b);
    }
    b.x = x; b.y = y; traceAdd(b);
  });
}

export function makeScene(id) {
  const w = new World(3795673);
  if (id === 'garden') {
    w.add({ type: 'sun', x: 0, y: 0, name: '曦和' });
    w.launch({ type: 'planet', x: 13, y: -70, m: .075, style: 'rust', name: '赤砾' });
    w.launch({ type: 'planet', x: -97, y: 59, m: .21, style: 'ocean', name: '沧澜' });
    w.launch({ type: 'planet', x: 156, y: -66, m: .76, style: 'amber', name: '琥珀' });
    w.launch({ type: 'planet', x: -135, y: -198, m: .285, style: 'jade', name: '薄荷' });
    w.launch({ type: 'comet', x: 110, y: 260, name: '长夜' });
    makeBelt(w, 210, 211, 13, 'blue');
    backfill(w, 27);
  } else if (id === 'binary') {
    binary(w, 740, 98, -.22);
    w.launch({ type: 'planet', x: -143, y: 198, style: 'jade', m: .4, name: '翡翠' });
    makeBelt(w, 265, 222, 14, 'gold');
    backfill(w, 21);
  } else if (id === 'abyss') {
    w.add({ type: 'hole', x: 0, y: 0, m: 3520, name: '无昼' });
    w.launch({ type: 'planet', x: -147, y: 65, m: .6, style: 'ocean', name: '流萤' });
    w.add({ type: 'comet', x: 207, y: -43, vx: -28, vy: -23, name: '流火' });
    w.add({ type: 'comet', x: -190, y: -92, vx: 8, vy: 59, name: '暮雪' });
    makeBelt(w, 260, 116, 42, 'violet', .78);
    makeBelt(w, 130, 206, 30, 'rose', .91);
    backfill(w, 9);
  } else if (id === 'crash') {
    w.add({ type: 'planet', x: -152, y: 50, m: 1.4, style: 'ocean', vx: 29, vy: -8, name: '沧澜' });
    w.add({ type: 'planet', x: 152, y: -50, m: 1.4, style: 'rust', vx: -29, vy: 8, name: '烬土' });
    makeBelt(w, 98, 200, 32, 'ice');
    backfill(w, 3.2);
  } else if (id === 'braid') {
    // Numerical shooting solution. See scripts/find-eight.mjs.
    const x = 183.8192120203898, u = 18.688618001741716, v = 28.67624816850639;
    const a = .28, c = Math.cos(a), s = Math.sin(a);
    for (const [sign, name, style] of [[-1, '流焰', 'gold'], [1, '苍蓝', 'blue'], [0, '绯音', 'rose']]) {
      const k = sign ? 1 : -2;
      w.add({ type: 'sun', m: 740, name, style, role: 'choreography',
        x: sign * x * c, y: sign * x * s, vx: k * (c * u - s * v), vy: k * (s * u + c * v) });
    }
    backfill(w, 8.7);
  } else if (id === 'moons') {
    w.add({ type: 'planet', x: 0, y: 0, m: 48, style: 'amber', name: '望海' });
    w.launch({ type: 'planet', x: 32, y: 94, m: .018, style: 'rust', name: '赤月' });
    w.launch({ type: 'planet', x: 123, y: -91, m: .04, style: 'jade', name: '青月' });
    w.launch({ type: 'planet', x: -221, y: 23, m: .065, style: 'ocean', name: '蓝月' });
    makeBelt(w, 390, 183, 19, 'gold');
    backfill(w, 30);
  } else if (id === 'wander') {
    capturePair(w);
    w.add({ type: 'comet', x: -208, y: 0, vx: CAPTURE_V.x, vy: CAPTURE_V.y, name: '远客' });
    backfill(w, 3);
  }
  return w;
}

export const CAPTURE_V = { x: 80, y: -105 };
export function capturePair(w) { return binary(w, 1000, 140, 2.34); }
