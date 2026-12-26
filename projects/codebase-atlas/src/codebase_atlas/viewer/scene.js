/* Orthographic 3D scene. World units are independent of pixels and device scale. */
const MAP_COLORS = ['#5bd4f5', '#a78bff', '#f1ad64', '#ec849d', '#65e1b2', '#779bff', '#eda6fa', '#cdde74'];
const fitRange = (n, low, high) => Math.max(low, Math.min(high, n));
const shortName = (p) => p?.split('/').pop() || p;
const tint = (hex, amount) => {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (
    'rgb(' +
    rgb.map((v) => Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)).join(',') +
    ')'
  );
};
const alpha = (hex, n) =>
  hex +
  Math.round(n * 255)
    .toString(16)
    .padStart(2, '0');
const equal = (a, b) => a.x === b.x && a.y === b.y;

class AtlasScene {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;
    this.w = this.h = 0;
    this.z = 1;
    this.yaw = 0.565;
    this.pitch = 0.735;
    this.portrait = false;
    this.pan = { x: 0, y: 0 };
    this.hits = [];
    this.points = new Map();
    this.model = null;
    this.bind();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  resize() {
    const width = this.canvas.clientWidth,
      height = this.canvas.clientHeight;
    if (!width || !height) return;
    const portrait = width / height < 0.78;
    if (portrait !== this.portrait) {
      this.portrait = portrait;
      this.setDefaultAngles();
    }
    this.w = width;
    this.h = height;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.model) this.layout();
    this.schedule();
  }

  update(model, reset = false) {
    const orig = this.model;
    this.model = model;
    const relayout = !orig || this.w === 0 || orig.key !== model.key;
    if (relayout) this.layout();
    if (reset || relayout) {
      this.fit();
      if (model.dim === 2 && this.unit < 0.33) this.focus(model.selected, 0.8);
    }
    this.schedule();
  }

  layout() {
    const { graph, visible, dim, modules, colors } = this.model;
    const { groups, connections } = AtlasGraph.moduleGraph(graph, visible);
    this.nodes = new Map();
    this.bases = [];
    this.edges = [...(modules ? connections : graph.edges).values()].filter(
      (e) => modules || (visible.has(e.from) && visible.has(e.to)),
    );
    const rows = [];
    for (const [dir, paths] of groups) {
      const pathsWithSizes = paths.map((p) => graph.files.get(p));
      const lines = pathsWithSizes.reduce((sum, f) => sum + (f.lines || 0), 0);
      const members = modules ? [dir] : paths;
      const cols = Math.ceil(Math.sqrt(members.length));
      const count = Math.ceil(members.length / cols);
      const base = {
        id: dir,
        color: colors.get(dir),
        members,
        files: paths,
        lines,
        w: modules ? 128 : Math.max(144, cols * 77 + 28),
        d: modules ? 112 : Math.max(115, count * 75 + 26),
        cols,
        count,
      };
      this.bases.push(base);
      for (const key of members) {
        const file = graph.files.get(key);
        const size = modules ? lines : file.lines;
        const label = modules ? dir : shortName(key);
        const node = {
          id: key,
          dir,
          size,
          label,
          color: base.color,
          count: paths.length,
          height: modules
            ? 25 + Math.log2(1 + lines) * 7
            : size === null
              ? 12
              : 13 + Math.log2(size + 1) * 8,
          width: modules ? 73 : 45,
        };
        rows.push(node);
        this.nodes.set(key, node);
      }
    }
    if (dim === 2) this.layout2D(rows, connections);
    else this.layout3D(connections);
    this.measure();
  }

  layout3D(connections) {
    if (!this.bases.length) return;
    const count = this.bases.length;
    const aspect = this.w / Math.max(1, this.h);
    const cols = Math.max(1, Math.min(count, Math.round(Math.sqrt(count * fitRange(aspect, 0.62, 1.65)))));
    const rows = Math.ceil(count / cols);
    const width = Math.max(...this.bases.map((b) => b.w)) + 65;
    const depth = Math.max(...this.bases.map((b) => b.d)) + 78;
    const slots = Array.from({ length: count }, (_, i) => {
      const r = Math.floor(i / cols),
        c = i % cols,
        columns = Math.min(cols, count - r * cols);
      return { x: (c - (columns - 1) / 2) * width, z: (r - (rows - 1) / 2) * depth };
    });
    const cost = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    slots.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    // Give most connected folders central slots and group their neighbors.
    const order = new Map(this.bases.map((b) => [b.id, []]));
    for (const edge of connections.values()) {
      order.get(edge.from).push({ dir: edge.to, weight: edge.edges.length });
      order.get(edge.to).push({ dir: edge.from, weight: edge.edges.length });
    }
    const weight = new Map([...order].map(([dir, list]) => [dir, list.reduce((n, x) => n + x.weight, 0)]));
    this.bases.sort((a, b) => weight.get(b.id) - weight.get(a.id) || AtlasGraph.order(a.id, b.id));
    const placed = new Map();
    for (const base of this.bases) {
      const neighbors = order.get(base.id).filter((n) => placed.has(n.dir));
      const score = (point) =>
        neighbors.reduce(
          (s, n) => s + cost(point, placed.get(n.dir)) * n.weight,
          Math.hypot(point.x, point.z) * 0.45,
        );
      let best = 0;
      for (let i = 1; i < slots.length; i++) if (score(slots[i]) < score(slots[best])) best = i;
      const slot = slots.splice(best, 1)[0];
      Object.assign(base, slot);
      placed.set(base.id, slot);
      base.members.forEach((id, i) => {
        const node = this.nodes.get(id),
          row = Math.floor(i / base.cols);
        const cols = Math.min(base.cols, base.members.length - row * base.cols);
        node.x = base.x + ((i % base.cols) - (cols - 1) / 2) * 77;
        node.z = base.z + (row - (base.count - 1) / 2) * 75;
      });
    }
  }

  layout2D(nodes, connections) {
    let ranks;
    if (this.model.modules) {
      const files = this.bases.map((b) => ({
        path: b.id,
        module: b.id,
        status: 'ok',
        calls: [],
        imports: [],
      }));
      const index = new Map(files.map((f) => [f.path, f]));
      for (const { from, to } of connections.values())
        index.get(from).imports.push({ target: to, resolution: 'local' });
      ranks = AtlasGraph.ranks(AtlasGraph.index({ files }));
    } else ranks = AtlasGraph.ranks(this.model.graph);
    const columns = new Map();
    for (const node of nodes) {
      const rank = ranks.get(node.id);
      if (!columns.has(rank)) columns.set(rank, []);
      columns.get(rank).push(node);
    }
    const sorted = [...columns].sort(([a], [b]) => a - b);
    sorted.forEach(([, col], i) => {
      col.sort((a, b) => AtlasGraph.order(a.id, b.id));
      col.forEach((node, j) => {
        node.x = 210 * (i - (columns.size - 1) / 2);
        node.z = 72 * (j - (col.length - 1) / 2);
      });
    });
  }

  raw(x, z, h = 0) {
    if (this.model.dim === 2) return { x, y: z, depth: z };
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const depth = x * s + z * c;
    return { x: x * c - z * s, y: depth * Math.sin(this.pitch) - h * Math.cos(this.pitch), depth };
  }

  project(x, z, h = 0) {
    const p = this.raw(x, z, h),
      scale = this.scale;
    return {
      x: this.w / 2 + this.pan.x + (p.x - this.midX) * scale,
      y: this.h / 2 + this.pan.y + (p.y - this.midY) * scale,
      depth: p.depth,
    };
  }

  measure() {
    if (!this.nodes.size) {
      this.midX = this.midY = 0;
      this.unit = 1;
      return;
    }
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    const include = (x, z, h) => {
      const p = this.raw(x, z, h);
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    };
    if (this.model.dim === 3) {
      for (const b of this.bases)
        for (const x of [-1, 1])
          for (const z of [-1, 1]) {
            include(b.x + (x * b.w) / 2, b.z + (z * b.d) / 2, -10);
          }
      for (const n of this.nodes.values()) include(n.x, n.z, n.height + 48);
    } else {
      for (const n of this.nodes.values()) {
        include(n.x - 82, n.z - 22, 0);
        include(n.x + 82, n.z + 22, 0);
      }
    }
    this.midX = (left + right) * 0.5;
    this.midY = (top + bottom) * 0.5;
    const freeW = this.w - Math.min(90, this.w * 0.14);
    const freeH = this.h - (this.w < 620 ? 168 : 132);
    this.unit = Math.max(
      0.006,
      Math.min(1.55, freeW / (right - left), Math.max(80, freeH) / (bottom - top)),
    );
  }

  get scale() {
    return this.unit * this.z;
  }
  setDefaultAngles() {
    this.yaw = this.portrait ? 0.205 : 0.565;
    this.pitch = this.portrait ? 0.91 : 0.735;
  }

  fit(home = false) {
    if (home) this.setDefaultAngles();
    this.measure();
    this.pan = { x: 0, y: this.w < 620 ? -7 : 3 };
    this.z = 1;
    this.schedule();
  }

  zoom(factor, x = this.w / 2, y = this.h / 2) {
    const z = fitRange(this.z * factor, 0.25, Math.max(12, 3 / this.unit));
    const ratio = z / this.z;
    this.pan.x = (this.pan.x + x * -1 + this.w / 2) * ratio + x - this.w / 2;
    this.pan.y = (this.pan.y - y + this.h / 2) * ratio + y - this.h / 2;
    this.z = z;
    this.hideHover();
    this.schedule();
  }

  focus(id, minimum = 1) {
    const node = this.nodes.get(id);
    if (!node) return;
    this.z = Math.max(this.z, minimum / this.unit);
    const p = this.raw(node.x, node.z, node.height / 2);
    this.pan = { x: (this.midX - p.x) * this.scale, y: (this.midY - p.y) * this.scale };
    this.schedule();
  }

  schedule() {
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
  }

  polygon(points, fill, stroke = null, width = 1) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  line(a, b, color, width = 1) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }

  circle(x, y, r, fill, stroke = null, width = 1) {
    const c = this.ctx;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  rect(x, y, w, h, r, fill, stroke = null, width = 1) {
    const c = this.ctx;
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }

  grid() {
    const c = this.ctx;
    if (this.model.dim === 2) {
      const step = 22 * fitRange(this.scale, 0.72, 1.7);
      c.fillStyle = '#42536e66';
      for (let x = this.pan.x % step; x < this.w; x += step)
        for (let y = this.pan.y % step; y < this.h; y += step) c.fillRect(x, y, 1.3, 1.3);
      return;
    }
    const center = this.project(0, 0, -20);
    let gap = 42;
    while (gap * this.scale < 25) gap *= 2;
    while (gap * this.scale > 68) gap /= 2;
    const cx = (this.w / 2 - center.x) / this.scale,
      cy = (this.h / 2 - center.y) / (this.scale * Math.sin(this.pitch));
    const x0 = Math.round((cx * Math.cos(this.yaw) + cy * Math.sin(this.yaw)) / gap);
    const z0 = Math.round((-cx * Math.sin(this.yaw) + cy * Math.cos(this.yaw)) / gap);
    const span = Math.ceil((this.w + this.h) / (2 * gap * this.scale * Math.sin(this.pitch))) + 2;
    c.save();
    for (let i = -span; i <= span; i++) {
      const x = (x0 + i) * gap,
        z = (z0 + i) * gap;
      this.line(
        this.project(x, (z0 - span) * gap, -20),
        this.project(x, (z0 + span) * gap, -20),
        (i + x0) % 5 ? '#36496548' : '#40577360',
        0.65,
      );
      this.line(
        this.project((x0 - span) * gap, z, -20),
        this.project((x0 + span) * gap, z, -20),
        (i + z0) % 5 ? '#36496548' : '#40577360',
        0.65,
      );
    }
    for (let i = -span; i <= span; i++) {
      if ((i + x0) % 3) continue;
      for (let j = -span; j <= span; j++) {
        if ((j + z0) % 3) continue;
        const p = this.project((x0 + i) * gap, (z0 + j) * gap, -20);
        if (p.x >= 0 && p.x <= this.w && p.y >= 0 && p.y <= this.h) {
          this.line({ x: p.x - 2, y: p.y }, { x: p.x + 2, y: p.y }, '#62779785', 0.85);
          this.line({ x: p.x, y: p.y - 2 }, { x: p.x, y: p.y + 2 }, '#62779785', 0.85);
        }
      }
    }
    const shade = c.createRadialGradient(
      this.w * 0.5,
      this.h * 0.5,
      0,
      this.w * 0.5,
      this.h * 0.5,
      Math.hypot(this.w, this.h) * 0.58,
    );
    shade.addColorStop(0, '#060a1000');
    shade.addColorStop(0.55, '#060a1012');
    shade.addColorStop(1, '#070c14c9');
    c.fillStyle = shade;
    c.fillRect(0, 0, this.w, this.h);
    c.restore();
  }

  corners(obj, h, w, d, cut = 0) {
    const a = w / 2,
      b = d / 2;
    const offsets = cut
      ? [
          [-a + cut, -b],
          [a - cut, -b],
          [a, -b + cut],
          [a, b - cut],
          [a - cut, b],
          [-a + cut, b],
          [-a, b - cut],
          [-a, -b + cut],
        ]
      : [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ];
    return offsets.map(([x, z]) => this.project(obj.x + x, obj.z + z, h));
  }

  platform(b) {
    const c = this.ctx,
      color = b.color;
    const top = this.corners(b, 0, b.w, b.d, 12),
      bottom = this.corners(b, -10, b.w, b.d, 12);
    c.save();
    c.shadowBlur = 20 * this.scale;
    c.shadowColor = '#02050bed';
    c.shadowOffsetY = 13 * this.scale;
    this.polygon(bottom, '#0b111d', alpha(color, 0.38), 1);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      if (top[i].x < top[j].x) continue;
      this.polygon([top[i], top[j], bottom[j], bottom[i]], tint(color, -0.79), alpha(color, 0.27), 0.8);
    }
    this.polygon(top, '#101c2a');
    this.polygon(top, alpha(color, 0.12), alpha(color, 0.63), 1.2);
    this.polygon(this.corners(b, 0.5, b.w - 10, b.d - 10, 10), null, alpha(color, 0.22), 0.8);
    if (this.scale > 0.28) {
      for (let x = -b.w / 2 + 19; x < b.w / 2 - 10; x += 18)
        for (let z = -b.d / 2 + 19; z < b.d / 2 - 10; z += 18) {
          const p = this.project(b.x + x, b.z + z, 0.5);
          this.circle(p.x, p.y, 0.75 * this.scale, alpha(color, 0.34));
        }
      for (const i of [0, 2, 4, 6]) {
        const p = top[i],
          q = top[(i + 1) % 8];
        this.line(
          p,
          { x: p.x + (q.x - p.x) * 0.12, y: p.y + (q.y - p.y) * 0.12 },
          alpha(color, 0.94),
          1.65,
        );
      }
    }
    if (!this.model.modules) this.hits.push({ type: 'group', id: b.id, poly: top });
    c.restore();
  }

  tower(n) {
    const c = this.ctx,
      selected = this.selected(n.id),
      hover = this.hover === n.id;
    const high = this.highlight(n.id),
      weak = this.faded(n.id);
    const color = n.size === null ? '#788394' : n.color;
    const w = n.width,
      h = n.height,
      s = this.scale;
    const cap = this.corners(n, h, w, w),
      foot = this.corners(n, 2, w, w);
    c.save();
    if (weak) c.globalAlpha = 0.36;
    if (high || selected || hover) {
      c.shadowColor = selected ? '#78ffdc' : color;
      c.shadowBlur = selected ? 16 : 8;
      this.polygon(
        this.corners(n, 1, w + 13, w + 13),
        alpha(selected ? '#75f2d1' : color, 0.18),
        selected ? '#84ffdb' : alpha(color, 0.93),
        selected ? 2 : 1.2,
      );
      c.shadowBlur = 0;
    }
    this.polygon(foot, '#111f2f', '#0d1422', 2);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (cap[i].x < cap[j].x) continue;
      const a = cap[i],
        b = cap[j],
        d = foot[i],
        e = foot[j];
      const surface = [a, b, e, d],
        shadow = !!(i % 2);
      const gradient = c.createLinearGradient(a.x, a.y, d.x, d.y);
      gradient.addColorStop(0, tint(color, shadow ? -0.49 : -0.24));
      gradient.addColorStop(1, tint(color, shadow ? -0.78 : -0.63));
      this.polygon(surface, gradient, alpha(color, 0.58), 0.85);
      this.hits.push({ type: 'node', id: n.id, poly: surface });
      if (s > 0.28) {
        for (let y = 9; y < h - 4; y += 10) {
          const t = y / (h - 2);
          const left = { x: a.x, y: a.y + (d.y - a.y) * t },
            right = { x: b.x, y: b.y + (e.y - b.y) * t };
          this.line(left, right, '#07101f80', Math.max(0.7, s * 1.7));
          if (s > 0.5)
            this.line(
              { x: left.x, y: left.y - 1 },
              { x: right.x, y: right.y - 1 },
              alpha(color, 0.52),
              0.6,
            );
        }
        this.line(a, d, alpha(tint(color, 0.22), 0.62), 0.95);
      }
    }
    const p = n.point;
    const light = c.createLinearGradient(
      p.x - (w * s) / 2,
      p.y - (w * s) / 2,
      p.x + (w * s) / 2,
      p.y + (w * s) / 2,
    );
    light.addColorStop(0, tint(color, selected || hover ? 0.58 : 0.27));
    light.addColorStop(1, tint(color, selected ? 0.04 : -0.18));
    this.polygon(cap, light, selected ? '#edfff9' : tint(color, 0.42), selected ? 1.8 : 1.05);
    if (s > 0.31 && n.size !== null) {
      const bars = this.model.modules ? Math.min(5, n.count) : 3;
      for (let i = 0; i < bars; i++) {
        const z = n.z - w * 0.19 + i * w * 0.13,
          x = n.x - w * 0.24;
        const len = w * [0.42, 0.28, 0.51, 0.38, 0.33][i];
        this.line(
          this.project(x, z, h + 0.2),
          this.project(x + len, z, h + 0.2),
          alpha(tint(color, -0.67), 0.61),
          Math.max(1.1, s * 2.8),
        );
      }
    }
    if (selected) this.polygon(this.corners(n, h + 1, w + 7, w + 7), null, '#9affdd', 1.35);
    this.hits.push({ type: 'node', id: n.id, poly: cap });
    if (!this.model.modules && this.model.changes.has(n.id) && s > 0.23) {
      const dot = cap.reduce((prev, cur) => (cur.x > prev.x ? cur : prev));
      const state = this.model.changes.get(n.id);
      this.circle(
        dot.x,
        dot.y,
        fitRange(s * 4, 3, 5.5),
        state === 'modified' ? '#ffbd76' : state === 'deleted' ? '#ff8e99' : '#67f6be',
        '#0c131c',
        1.6,
      );
    }
    c.restore();
  }

  selected(id) {
    return this.model.selected === id;
  }
  highlight(id) {
    return this.model.marked.has(id) || this.hover === id || this.selected(id);
  }
  faded(id) {
    return this.model.dimOthers && !this.highlight(id);
  }

  labelWidth(text, size = 12) {
    this.ctx.font = '550 ' + size + 'px Arial, sans-serif';
    return this.ctx.measureText(text).width;
  }

  trim(text, limit, size) {
    if (this.labelWidth(text, size) <= limit) return text;
    let end = text.length;
    while (end > 2 && this.labelWidth('…' + text.slice(-end), size) > limit) end--;
    return '…' + text.slice(-end);
  }

  placeLabel(id, type, text, x, y, color, priority = false, count = null) {
    const c = this.ctx;
    const group = type === 'group',
      active = type === 'node' && this.selected(id);
    if (this.portrait && group) count = null;
    const size = group ? (this.portrait ? 11 : 12) : active ? 12 : 11;
    const title = this.trim(text, Math.min(144, this.w * 0.39), size);
    const number = count === null ? '' : '  ' + count;
    const width = this.labelWidth(title, size) + this.labelWidth(number, 10) + (group ? 32 : 18);
    const height = group ? 24 : 23;
    const left = fitRange(x - width / 2, 4, this.w - width - 4),
      center = left + width / 2;
    if (x < -20 || x > this.w + 20 || y < -25 || y > this.h + 25) return;
    const candidates = [0, -height - 3, height + 3, -height * 2 - 6];
    let chosen = null;
    for (const dy of candidates) {
      const top = y - height / 2 + dy;
      const rect = { x: left, y: top, w: width, h: height };
      if (top < 1 || top + height > this.h - 2) continue;
      if (
        !this.taken.some(
          (r) =>
            r.x < rect.x + width + 3 &&
            r.x + r.w > rect.x - 3 &&
            r.y < rect.y + height + 2 &&
            r.y + r.h > rect.y - 2,
        )
      ) {
        chosen = rect;
        break;
      }
    }
    if (!chosen && !priority) return;
    const rect = chosen || {
      x: left,
      y: fitRange(y - height / 2, 1, this.h - height - 2),
      w: width,
      h: height,
    };
    const top = rect.y;
    this.taken.push(rect);
    c.save();
    c.shadowColor = '#02071099';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    this.rect(
      left,
      top,
      width,
      height,
      6,
      active ? '#162f31' : '#0f1926f5',
      active ? '#83efd0' : alpha(color, group ? 0.58 : 0.48),
      1,
    );
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.textBaseline = 'middle';
    if (group) {
      this.rect(left + 9, top + 9, 7, 7, 2, color);
      c.fillStyle = '#e3ebf6';
    } else c.fillStyle = active ? '#97ffdf' : '#e9eff8';
    c.font = (group || active ? '600 ' : '500 ') + size + 'px Arial, sans-serif';
    c.fillText(title, left + (group ? 21 : 9), top + height / 2 + 0.7);
    if (number) {
      c.fillStyle = color;
      c.font = '10px monospace';
      c.textAlign = 'right';
      c.fillText(number.trim(), center + width / 2 - 8, top + height / 2 + 0.5);
    }
    this.hits.push({ type, id, rect });
    c.restore();
  }

  labels(nodes) {
    const m = this.model,
      s = this.scale;
    this.taken = [
      { x: 0, y: 0, w: 180, h: 58 },
      { x: this.w - 112, y: 0, w: 112, h: 58 },
      { x: this.w - 62, y: this.h - 172, w: 62, h: 172 },
    ];
    const visible = nodes.filter((n) => this.onScreen(n.point, 60));
    const dense = visible.length > Math.max(10, (this.w * this.h) / 15300);
    const tag = (n) => {
      const p = n.point,
        offset = Math.max(18, n.width * 0.41 * s + 13);
      if (p.y > offset + 10) {
        this.line({ x: p.x, y: p.y - offset + 10 }, { x: p.x, y: p.y }, '#b3d4e6b0', 1);
        this.circle(p.x, p.y, 2.6, '#bbffe8', '#0c181f', 1);
      }
      this.placeLabel(
        n.id,
        'node',
        n.label,
        p.x,
        p.y - offset,
        n.color,
        this.selected(n.id) || this.hover === n.id,
        m.modules ? n.count : null,
      );
    };
    for (const n of visible) if (this.selected(n.id) || n.id === this.hover) tag(n);
    if (!m.modules) {
      for (const b of this.bases) {
        const p = this.project(b.x, b.z, -10);
        const front = this.corners(b, -10, b.w, b.d).reduce((u, v) => (v.y > u.y ? v : u));
        const x = p.x * 0.36 + front.x * 0.64;
        if ((s > 0.18 || b.members.includes(m.selected)) && this.onScreen(front, 35))
          this.placeLabel(b.id, 'group', b.id, x, front.y + 10, b.color, false, b.files.length);
      }
    }
    for (const n of visible) {
      if (this.selected(n.id) || this.hover === n.id) continue;
      if (
        (m.modules && (!dense || m.marked.has(n.id))) ||
        m.labels ||
        s > 1.37 ||
        (m.dimOthers && this.highlight(n.id) && (!dense || m.routeNodes.has(n.id))) ||
        visible.length < 7
      )
        tag(n);
    }
  }

  node2D(n) {
    const c = this.ctx,
      s = this.scale,
      p = n.point;
    const w = 153 * s,
      h = 43 * s,
      x = p.x - w / 2,
      y = p.y - h / 2;
    const active = this.selected(n.id),
      high = this.highlight(n.id);
    const color = n.color;
    c.save();
    c.globalAlpha = this.faded(n.id) ? 0.38 : 1;
    if (active) {
      c.shadowColor = '#6affce55';
      c.shadowBlur = 17;
    }
    this.rect(
      x,
      y,
      w,
      h,
      7 * s,
      active ? '#173b37' : '#15202f',
      active ? '#83ffe0' : alpha(color, high ? 0.9 : 0.5),
      active ? 1.8 : 1,
    );
    c.shadowBlur = 0;
    this.rect(x + 6 * s, y + 7 * s, 3 * s, h - 14 * s, s, color);
    if (s > 0.39) {
      c.fillStyle = active ? '#b5ffe8' : '#e5edf9';
      c.textBaseline = 'middle';
      const titleSize = Math.max(9, 13 * s);
      const title = this.trim(n.label, 124 * s, titleSize);
      c.font = '600 ' + titleSize + 'px Arial,sans-serif';
      c.fillText(title, x + 16 * s, y + 15 * s);
      c.fillStyle = '#a1b2ca';
      const detail = this.model.modules ? n.count + ' ' + tr('files') : n.dir;
      const subSize = Math.max(8, 11 * s);
      const sub = this.trim(detail, 123 * s, subSize);
      c.font = subSize + 'px Arial,sans-serif';
      c.fillText(sub, x + 16 * s, y + 30 * s);
      if (!this.model.modules && this.model.changes.has(n.id)) {
        const change = this.model.changes.get(n.id);
        this.circle(
          x + w - 9 * s,
          y + 10 * s,
          3 * s,
          change === 'modified' ? '#ffbd76' : change === 'deleted' ? '#ff8e99' : '#7aeecd',
        );
      }
    }
    this.hits.push({ type: 'node', id: n.id, rect: { x, y, w, h } });
    c.restore();
  }

  edge(edge, call = false) {
    const m = this.model,
      c = this.ctx,
      s = this.scale;
    const source = this.nodes.get(edge.from),
      target = this.nodes.get(edge.to);
    if (!source || !target) return;
    const a = { ...source.point },
      b = { ...target.point };
    const id = AtlasGraph.key(edge.from, edge.to);
    const proof = m.proof.has(id),
      attached = this.selected(edge.from) || this.selected(edge.to);
    const hover = edge.from === this.hover || edge.to === this.hover;
    const focused = proof || hover || attached;
    const muted = m.dimOthers && !proof;
    const color = call
      ? '#ffbc70'
      : proof
        ? m.removed
          ? '#ff93aa'
          : '#95ffda'
        : focused
          ? '#73efd1'
          : '#8eadd1';
    const strong = call || focused;
    const opacity = muted ? 0.075 : proof ? 0.99 : focused ? 0.94 : call ? 0.75 : 0.37;
    const size = fitRange(s, 0.6, 1.6);
    const weight = (strong ? 1.9 : 1.1) * size;
    let u, v;
    if (edge.from === edge.to) {
      if (m.dim === 2) {
        a.x += 55 * s;
        b.x += 70 * s;
      }
      u = { x: a.x - 40 * s, y: a.y - 80 * s };
      v = { x: b.x + 59 * s, y: b.y - 80 * s };
    } else if (m.dim === 2) {
      const dir = Math.sign(b.x - a.x);
      if (!dir) {
        a.x += 76 * s;
        b.x += 76 * s;
        u = { x: a.x + 36 * s, y: a.y };
        v = { x: b.x + 36 * s, y: b.y };
      } else {
        a.x += dir * 76 * s;
        b.x -= dir * 76 * s;
        const offset = call ? 12 * s : 0;
        u = { x: (a.x + b.x) / 2, y: a.y - offset };
        v = { x: u.x, y: b.y - offset };
      }
    } else {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dist = Math.max(1, Math.hypot(dx, dy));
      const lift = fitRange(dist * 0.34, 20 * s, 108 * s) + (call ? 28 * s : 0);
      const bend = (edge.from < edge.to ? 1 : -1) * 12 * s;
      u = { x: a.x + dx * 0.26 + bend, y: a.y - lift };
      v = { x: a.x + dx * 0.74 + bend, y: b.y - lift };
    }
    if (
      Math.max(a.x, b.x, u.x, v.x) < 0 ||
      Math.min(a.x, b.x, u.x, v.x) > this.w ||
      Math.max(a.y, b.y, u.y, v.y) < 0 ||
      Math.min(a.y, b.y, u.y, v.y) > this.h
    )
      return;
    c.save();
    c.globalAlpha = opacity;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.bezierCurveTo(u.x, u.y, v.x, v.y, b.x, b.y);
    if (strong) {
      c.strokeStyle = '#09121ccc';
      c.lineWidth = weight + 2.3;
      c.stroke();
    }
    c.strokeStyle = color;
    c.lineWidth = weight;
    if (call) c.setLineDash([6 * size, 5 * size]);
    else if (edge.typeOnly) c.setLineDash([1.3 * size, 4 * size]);
    if (strong && m.dim === 3) {
      c.shadowColor = alpha(color, 0.7);
      c.shadowBlur = 5;
    }
    c.stroke();
    c.setLineDash([]);
    c.shadowBlur = 0;
    const at = (t) => {
      const k = 1 - t;
      return {
        x: k * k * k * a.x + 3 * k * k * t * u.x + 3 * k * t * t * v.x + t * t * t * b.x,
        y: k * k * k * a.y + 3 * k * k * t * u.y + 3 * k * t * t * v.y + t * t * t * b.y,
      };
    };
    const t = m.dim === 2 ? 0.89 : 0.64,
      tip = at(t),
      tail = at(t - 0.035);
    const angle = Math.atan2(tip.y - tail.y, tip.x - tail.x),
      arrow = (strong ? 8 : 6) * size;
    const side = (sign) => ({
      x: tip.x - arrow * Math.cos(angle + 0.42 * sign),
      y: tip.y - arrow * Math.sin(angle + 0.42 * sign),
    });
    this.polygon([tip, side(1), side(-1)], color);
    if (strong && m.dim === 3) {
      this.circle(a.x, a.y, 2.8 * size, '#123647', color, 1.4);
      this.circle(b.x, b.y, 3 * size, color, '#11202c', 1.2);
    }
    c.restore();
  }

  onScreen(p, pad) {
    return p.x > -pad && p.x < this.w + pad && p.y > -pad && p.y < this.h + pad;
  }

  draw() {
    if (!this.model || !this.w || !this.h) return;
    const c = this.ctx,
      m = this.model;
    c.clearRect(0, 0, this.w, this.h);
    this.hits = [];
    this.grid();
    this.callbacks.zoom(Math.round(this.z * 100));
    if (!this.nodes.size) return;
    const list = [...this.nodes.values()];
    for (const node of list) node.point = this.project(node.x, node.z, node.height);
    list.sort((a, b) => a.point.depth - b.point.depth);
    if (m.dim === 3) {
      for (const b of this.bases) {
        if (this.onScreen(this.project(b.x, b.z), Math.hypot(b.w, b.d) * this.scale)) this.platform(b);
      }
      for (const n of list) if (this.onScreen(n.point, (n.height + n.width) * this.scale)) this.tower(n);
    }
    if (m.imports) {
      const priority = [];
      let shown = 0;
      for (const edge of this.edges) {
        if (
          m.proof.has(AtlasGraph.key(edge.from, edge.to)) ||
          this.selected(edge.from) ||
          this.selected(edge.to) ||
          this.hover === edge.from ||
          this.hover === edge.to
        )
          priority.push(edge);
        else if (shown++ < 1000) this.edge(edge);
      }
      for (const edge of priority) this.edge(edge);
    }
    if (m.calls) for (const edge of m.callEdges) this.edge(edge, true);
    if (m.dim === 2) {
      for (const n of list) if (this.onScreen(n.point, 95 * this.scale)) this.node2D(n);
    } else this.labels(list);
  }

  hit(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const hit = this.hits[i],
        r = hit.rect;
      if (r) {
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return hit;
        continue;
      }
      let inside = false;
      const ps = hit.poly;
      for (let j = 0, k = ps.length - 1; j < ps.length; k = j++) {
        const a = ps[j],
          b = ps[k];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      if (inside) return hit;
    }
    return null;
  }

  hideHover() {
    if (this.hover) {
      this.hover = null;
      this.schedule();
    }
    this.canvas.style.cursor = 'grab';
    this.callbacks.hover(null);
  }

  bind() {
    const el = this.canvas;
    const position = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const fingers = () => {
      const [a, b] = this.points.values();
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      };
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 1) return;
      this.hideHover();
      el.setPointerCapture(e.pointerId);
      const point = position(e);
      this.points.set(e.pointerId, point);
      if (this.points.size === 1) {
        this.start = point;
        this.dragged = false;
        this.panMode = e.shiftKey || e.button === 1 || this.model.dim === 2;
      } else this.dragged = true;
      el.style.cursor = 'grabbing';
    });
    el.addEventListener('pointermove', (e) => {
      const point = position(e);
      if (!this.points.has(e.pointerId)) {
        if (this.points.size || e.pointerType === 'touch') return;
        const hit = this.hit(point.x, point.y);
        if (this.hover !== hit?.id) {
          this.hover = hit?.id;
          this.schedule();
        }
        el.style.cursor = hit ? 'pointer' : 'grab';
        this.callbacks.hover(hit, point);
        return;
      }
      const prev = this.points.get(e.pointerId);
      if (equal(prev, point)) return;
      if (this.points.size > 1) {
        const before = fingers();
        this.points.set(e.pointerId, point);
        const now = fingers();
        this.zoom(now.dist / before.dist, before.x, before.y);
        this.pan.x += now.x - before.x;
        this.pan.y += now.y - before.y;
      } else {
        if (!this.dragged && Math.hypot(point.x - this.start.x, point.y - this.start.y) < 4) return;
        this.dragged = true;
        this.points.set(e.pointerId, point);
        const dx = point.x - prev.x,
          dy = point.y - prev.y;
        if (this.panMode) {
          this.pan.x += dx;
          this.pan.y += dy;
        } else {
          this.yaw += dx * 0.006;
          this.pitch = fitRange(this.pitch + dy * 0.004, 0.28, 1.45);
          this.measure();
        }
      }
      this.schedule();
    });
    el.addEventListener('pointerup', (e) => {
      if (!this.points.delete(e.pointerId)) return;
      el.style.cursor = 'grab';
      const p = position(e),
        hit = this.hit(p.x, p.y);
      if (!this.dragged && !this.points.size && hit) this.callbacks.select(hit);
    });
    el.addEventListener('pointercancel', (e) => {
      this.points.delete(e.pointerId);
      this.dragged = true;
      this.hideHover();
    });
    el.addEventListener('pointerleave', () => this.hideHover());
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const p = position(e);
        this.zoom(Math.exp(-fitRange(e.deltaY * (e.deltaMode ? 16 : 1) * 0.00135, -0.42, 0.42)), p.x, p.y);
      },
      { passive: false },
    );
    el.addEventListener('keydown', (e) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (e.shiftKey && this.model.dim === 3) {
        this.yaw += dx * 0.12;
        this.pitch = fitRange(this.pitch + dy * 0.08, 0.28, 1.45);
        this.measure();
      } else {
        this.pan.x += dx * 35;
        this.pan.y += dy * 35;
      }
      this.schedule();
    });
  }
}
