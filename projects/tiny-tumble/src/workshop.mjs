import { LIMIT } from './physics.mjs';
import { clamp } from './math.mjs';
import { PALETTE } from './levels.mjs';

export const BRUSHES = [
  ['brick', 1, 1, '方块'],
  ['brick', 2, 1, '双格'],
  ['brick', 3, 1, '长条'],
  ['star', 1, 1, '跳跳星'],
  ['gum', 1, 1, '弹力球'],
  ['window', 1, 2, '窗户'],
  ['door', 1, 2, '小门'],
  ['wafer', 2, 1, '华夫饼'],
  ['roof', 3, 1, '斜屋顶'],
  ['clock', 2, 2, '时钟'],
  ['cone', 2, 2, '尖顶'],
  ['parcel', 1, 1, '礼物'],
  ['porthole', 2, 2, '舷窗'],
  ['awning', 3, 1, '条纹篷'],
  ['wheel', 1, 1, '车轮'],
  ['cake', 2, 1, '蛋糕'],
];
export const SWATCHES = [
  'coral',
  'tangerine',
  'sun',
  'leaf',
  'lagoon',
  'sky',
  'blue',
  'lilac',
  'pink',
  'cream',
  'navy',
];
export const GRID_W = 12,
  GRID_H = 14;

export function dimensions(p) {
  const swap = Math.abs(Math.sin(p.angle || 0)) > 0.5;
  return swap ? [p.h, p.w] : [p.w, p.h];
}

function craft(index, color, turns) {
  const [skin, w, h] = BRUSHES[index];
  return { skin, w, h, color, angle: (turns * Math.PI) / 2, round: skin === 'gum' || skin === 'wheel' };
}

export class Workshop {
  constructor(saved = []) {
    this.blocks = [];
    this.undoList = [];
    this.redoList = [];
    this.brush = 1;
    this.color = 'coral';
    this.turns = 0;
    this.erasing = false;
    this.ghost = null;
    if (!Array.isArray(saved)) return;
    for (const data of saved.slice(0, LIMIT)) {
      if (!Array.isArray(data)) continue;
      const [i, c, r, x, y] = data;
      if (!Number.isInteger(i) || !BRUSHES[i] || !SWATCHES.includes(c) || !PALETTE[c]) continue;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (!Number.isInteger(r) || r < 0 || r > 3 || !Number.isInteger(x * 2) || !Number.isInteger(y * 2))
        continue;
      const piece = { ...craft(i, c, r), x, y };
      if (this.valid(piece)) this.blocks.push(piece);
    }
  }
  serialize() {
    return this.blocks.map(p => [
      BRUSHES.findIndex(([skin, w, h]) => p.skin === skin && p.w === w && p.h === h),
      p.color,
      Math.round((p.angle * 2) / Math.PI) % 4,
      p.x,
      p.y,
    ]);
  }
  valid(piece, skip = -1) {
    if (skip < 0 && this.blocks.length >= LIMIT) return false;
    const [w, h] = dimensions(piece);
    if (Math.abs(piece.x) + w / 2 > GRID_W / 2 || piece.y - h / 2 < 0 || piece.y + h / 2 > GRID_H) return false;
    return this.blocks.every((q, i) => {
      const [a, b] = dimensions(q);
      return i === skip || Math.abs(q.x - piece.x) >= (a + w) / 2 || Math.abs(q.y - piece.y) >= (b + h) / 2;
    });
  }
  hit(x, y) {
    return this.blocks.findIndex(q => {
      const [w, h] = dimensions(q);
      return Math.abs(q.x - x) <= w / 2 && Math.abs(q.y - y) <= h / 2;
    });
  }
  start(x, y) {
    const index = this.hit(x, y);
    const chosen = this.blocks[index];
    if (!chosen && (this.erasing || Math.abs(x) > GRID_W / 2 + 0.2 || y < -0.2 || y > GRID_H + 0.2))
      return false;
    this.ghost = {
      index,
      piece: chosen ? { ...chosen } : craft(this.brush, this.color, this.turns),
      ox: chosen ? x - chosen.x : 0,
      oy: chosen ? y - chosen.y : 0,
    };
    this.move(x, y);
    return true;
  }
  move(x, y) {
    const g = this.ghost;
    if (!g || this.erasing) return;
    const p = g.piece,
      [w, h] = dimensions(p);
    // Half-cell snapping supports centred roofs over even-width bricks.
    p.x = clamp(Math.round((x - g.ox) * 2) / 2, (-GRID_W + w) / 2, (GRID_W - w) / 2);
    p.y = clamp(Math.round((y - g.oy) * 2) / 2, h / 2, GRID_H - h / 2);
    g.ok = this.valid(p, g.index);
  }
  commit(blocks) {
    this.undoList.push(this.blocks);
    if (this.undoList.length > 50) this.undoList.shift();
    this.redoList.length = 0;
    this.blocks = blocks;
    this.ghost = null;
  }
  put() {
    const g = this.ghost;
    if (!g) return 'none';
    this.ghost = null;
    const next = this.blocks.slice();
    if (this.erasing) next.splice(g.index, 1);
    else if (!g.ok) return next.length >= LIMIT && g.index < 0 ? 'full' : 'occupied';
    else if (g.index < 0) next.push(g.piece);
    else {
      const old = next[g.index];
      if (old.x === g.piece.x && old.y === g.piece.y) {
        if (old.color === this.color) return 'still';
        g.piece.color = this.color;
      }
      next[g.index] = g.piece;
    }
    this.commit(next);
    return 'changed';
  }
  swap(redo = false) {
    const from = redo ? this.redoList : this.undoList,
      to = redo ? this.undoList : this.redoList;
    if (!from.length) return false;
    to.push(this.blocks);
    this.blocks = from.pop();
    this.ghost = null;
    return true;
  }
}

// Portable plain-text drawings. A four-digit base-36 record stores a palette
// index, shape, quarter turn and two half-cell positions. The version prefix
// freezes palette order; a future format can coexist with old drawings.
export function drawingCode(work) {
  if (!work.blocks.length) return '';
  return (
    'TOY1-' +
    work
      .serialize()
      .map(([i, c, r, x, y]) => {
        const v = (((i * 11 + SWATCHES.indexOf(c)) * 4 + r) * 25 + (x + 6) * 2) * 29 + y * 2;
        return v.toString(36).toUpperCase().padStart(4, '0');
      })
      .join('')
  );
}

export function readDrawing(text) {
  if (typeof text !== 'string' || text.length > 550) return null;
  const clean = text.trim().replace(/\s/g, '').toUpperCase();
  if (!/^TOY1-(?:[A-Z0-9]{4})+$/.test(clean) || clean.length > LIMIT * 4 + 5) return null;
  const rows = [];
  for (let start = 5; start < clean.length; start += 4) {
    let v = parseInt(clean.slice(start, start + 4), 36);
    const y = (v % 29) / 2;
    v = Math.floor(v / 29);
    const x = (v % 25) / 2 - 6;
    v = Math.floor(v / 25);
    const turn = v % 4;
    v = Math.floor(v / 4);
    rows.push([Math.floor(v / 11), SWATCHES[v % 11], turn, x, y]);
  }
  const decoded = new Workshop(rows);
  if (decoded.blocks.length !== rows.length || drawingCode(decoded) !== clean) return null;
  return decoded.blocks;
}

export function sampleDrawing() {
  const rows = [
    [9, 'blue', 0, 0, 3],
    [15, 'pink', 0, 0, 5.5],
    [8, 'coral', 0, 0, 6.5],
    [4, 'sun', 0, 0, 7.5],
  ];
  for (const side of [-1, 1]) {
    rows.push(
      [14, 'navy', 0, 1.5 * side, 0.5],
      [2, 'sun', 0, 1.5 * side, 1.5],
      [3, 'lagoon', 0, 1.5 * side, 2.5],
      [5, 'cream', 0, 2.5 * side, 3],
      [4, side === 1 ? 'coral' : 'leaf', 0, 1.5 * side, 3.5],
      [13, side === 1 ? 'coral' : 'lagoon', 0, 1.5 * side, 4.5]
    );
  }
  return new Workshop(rows).blocks;
}
