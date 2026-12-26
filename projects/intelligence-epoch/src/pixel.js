// Integer grid drawing tools. Everything on the canvas is built from these
// primitives. No decoded images, web fonts or network assets are used.
export function noiseSource(seed) {
  let v = seed >>> 0;
  return (low = 0, high = 1) => {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
    return low + (v / 4294967296) * (high - low);
  };
}
export function layer(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el;
}
export function pen(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const rect = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const point = (x, y, col) => rect(x, y, 1, 1, col);
  const line = (x, y, u, v, col, width = 1) => {
    const n = Math.max(1, Math.ceil(Math.abs(u - x)), Math.ceil(Math.abs(v - y)));
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const r = i / n;
      ctx.fillRect(Math.round(x + (u - x) * r), Math.round(y + (v - y) * r), width, width);
    }
  };
  const path = (points, col, width = 1) => {
    for (let i = 2; i < points.length; i += 2)
      line(points[i - 2], points[i - 1], points[i], points[i + 1], col, width);
  };
  const ellipse = (x, y, a, b, col) => {
    if (a <= 0 || b <= 0) return;
    for (let j = -Math.floor(b); j <= Math.floor(b); j++) {
      const dx = Math.floor(a * Math.sqrt(1 - (j * j) / (b * b)));
      rect(x - dx, y + j, dx * 2 + 1, 1, col);
    }
  };
  const circle = (x, y, r, col) => ellipse(x, y, r, r, col);
  const ring = (x, y, a, b, col, theta = 0, start = 0, end = 2 * Math.PI, width = 1) => {
    const c = Math.cos(theta),
      s = Math.sin(theta);
    const n = Math.max(1, Math.ceil((end - start) * Math.max(a, b) * 1.3));
    ctx.fillStyle = col;
    for (let j = 0; j <= n; j++) {
      const f = start + (j / n) * (end - start),
        u = a * Math.cos(f),
        v = b * Math.sin(f);
      ctx.fillRect(Math.round(x + u * c - v * s), Math.round(y + v * c + u * s), width, width);
    }
  };
  const rounded = (x, y, w, h, r, col) => {
    rect(x + r, y, w - 2 * r, h, col);
    rect(x, y + r, w, h - 2 * r, col);
    for (let j = 1; j < r; j++) rect(x + r - j, y + j, w - 2 * r + 2 * j, h - 2 * j, col);
  };
  const poly = (coords, col) => {
    let top = Infinity,
      bottom = -Infinity;
    for (let i = 1; i < coords.length; i += 2) {
      top = Math.min(top, coords[i]);
      bottom = Math.max(bottom, coords[i]);
    }
    for (let y = Math.round(top); y <= Math.round(bottom); y++) {
      const xs = [];
      for (let i = 0; i < coords.length; i += 2) {
        const j = (i + 2) % coords.length,
          a = coords[i + 1],
          b = coords[j + 1];
        if (y >= Math.min(a, b) && y < Math.max(a, b))
          xs.push(coords[i] + ((coords[j] - coords[i]) * (y - a)) / (b - a));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        rect(xs[i], y, Math.round(xs[i + 1]) - Math.round(xs[i]) + 1, 1, col);
    }
  };
  const curve = (x, y, a, b, u, v, col, width = 1) => {
    let lastX = x,
      lastY = y;
    for (let i = 1; i <= 32; i++) {
      const t = i / 32,
        h = 1 - t,
        px = h * h * x + 2 * h * t * a + t * t * u,
        py = h * h * y + 2 * h * t * b + t * t * v;
      line(lastX, lastY, px, py, col, width);
      lastX = px;
      lastY = py;
    }
  };
  const grad = (x, y, w, h, colors) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    rect(x, y, w, h, g);
  };
  const glow = (x, y, r, color, opacity = 1) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= opacity;
    rect(x - r, y - r, 2 * r, 2 * r, g);
    ctx.restore();
  };
  const fade = (opacity, draw) => {
    ctx.save();
    ctx.globalAlpha *= opacity;
    draw();
    ctx.restore();
  };
  const spark = (x, y, col, n = 2) => {
    rect(x, y - n, 1, n * 2 + 1, col);
    rect(x - n, y, n * 2 + 1, 1, col);
  };
  const sprite = (x, y, rows, key, unit = 1) => {
    for (let j = 0; j < rows.length; j++)
      for (let k = 0; k < rows[j].length; k++) {
        const color = key[rows[j][k]];
        if (color) rect(x + k * unit, y + j * unit, unit, unit, color);
      }
  };
  return {
    ctx,
    rect,
    point,
    line,
    path,
    curve,
    circle,
    ellipse,
    ring,
    rounded,
    poly,
    grad,
    glow,
    spark,
    sprite,
    fade,
  };
}
