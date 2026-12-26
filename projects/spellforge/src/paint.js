// Painters for the sky, stone inlay and luminous masks. No external images.
import { random } from './levels.js'

export const TAU = Math.PI * 2
export const PALETTE = { r: '#ff6278', b: '#59d9ff', g: '#ffca53', s: '#cc91ff' }
export const BRIGHT = { r: '#ffb79b', b: '#b0fbff', g: '#fff0a3', s: '#edd0ff' }
export const SYMBOL = { r: '♢', b: '◊', g: '✦', s: '☾' }
export const SKY_INKS = [
  ['#071739', '#144370', '#367da3', '#91cbcf', '#ffdda1', '#5683ad', '#234674', '#11274b'],
  ['#241642', '#653571', '#bc6184', '#f6a272', '#ffe295', '#b76376', '#582f5e', '#211c42'],
  ['#080c2d', '#1f215e', '#544698', '#9d75c7', '#ffbdab', '#585593', '#2d2869', '#111331'],
]
export function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function disk(c, x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}
export function halo(c, x, y, r, color, alpha = 1) {
  c.save()
  c.globalAlpha *= alpha
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.23, color + '74')
  g.addColorStop(0.6, color + '21')
  g.addColorStop(1, color + '00')
  disk(c, x, y, r, g)
  c.restore()
}
export function sparkle(c, x, y, r, color = '#fff9de', width = 0.52) {
  c.save()
  c.translate(x, y)
  c.scale(width, 1)
  c.beginPath()
  c.moveTo(0, -r)
  for (let i = 0; i < 4; i++) {
    c.bezierCurveTo(0.07 * r, -0.2 * r, 0.2 * r, -0.07 * r, r, 0)
    c.rotate(Math.PI / 2)
  }
  c.fillStyle = color
  c.fill()
  c.restore()
}
export function path(c, points, stroke, width = 1, fill = null, loop = false) {
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  if (loop) c.closePath()
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
export function arc(c, x, y, r, color, w = 1, start = 0, end = TAU) {
  c.beginPath()
  c.arc(x, y, r, start, end)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function cloudBank(c, w, h, y, opacity, scale, cols, rng, dir) {
  // A bank of overlapping billows with a painted rim at the illuminated edge.
  for (let j = 0; j < 14; j++) {
    const nx = (dir === 1 ? j : 13 - j) / 13
    const x = nx * w
    const v = h * (y - 0.135 * (Math.abs(nx - 0.52) * 2) ** 3 + (rng() - 0.5) * 0.055 * scale)
    const r = w * (0.085 + 0.08 * rng()) * scale
    const height = Math.min(r, h * 0.21 * scale)
    c.save()
    c.globalAlpha = opacity
    c.translate(x, v)
    c.scale(r, height)
    const bumps = []
    for (let i = 0; i < 13; i++) {
      const k = (i - 6) / 6
      bumps.push([
        k * 1.13,
        Math.abs(k) ** 1.5 * 0.23 + 0.26 * rng(),
        0.14 + (1 - Math.abs(k)) * (0.36 + rng() * 0.48),
      ])
    }
    function outline(off) {
      c.beginPath()
      c.ellipse(0, 2.08 + off, 1.36, 2.04, 0, 0, TAU)
      for (const [u, v, s] of bumps) {
        c.moveTo(u + s, v + off)
        c.arc(u, v + off, s, 0, TAU)
      }
    }
    const g = c.createLinearGradient(0, -0.73, 0, 1.18)
    g.addColorStop(0, cols[0])
    g.addColorStop(0.13, cols[1])
    g.addColorStop(0.44, cols[2])
    g.addColorStop(1, cols[3])
    outline(0)
    c.fillStyle = g
    c.fill()
    c.restore()
  }
}
export function sky(target, theme, seed, full = true) {
  const w = target.width,
    h = target.height
  const c = target.getContext('2d', { alpha: false, willReadFrequently: true })
  const state = { rng: seed + 85041 },
    rng = () => random(state)
  const colors = SKY_INKS[theme]
  const g = c.createLinearGradient(0, 0, 0, h)
  ;[0, 0.17, 0.34, 0.48, 0.56, 0.64, 0.78, 1].forEach((k, i) => g.addColorStop(k, colors[i]))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  const compact = w / h < 1.1
  const m = Math.min(w, h)
  halo(c, 0.22 * w, 0.52 * h, w * 0.49, theme === 2 ? '#ec83cb' : '#ffb984', 0.58)
  halo(c, 0.78 * w, 0.32 * h, w * 0.38, theme === 1 ? '#f194b8' : '#43d8e2', 0.3)
  c.save()
  c.globalCompositeOperation = 'screen'
  // Swept curtains of light, with a quieter corridor through the centre.
  for (let k = 0; k < 3; k++) {
    const y0 = 0.2 + 0.073 * k
    const a = theme === 1 ? '#fb9987' : theme === 2 ? '#7a9df9' : '#6aded2'
    const q = c.createLinearGradient(0, h * y0, 0, h * (y0 - 0.19))
    q.addColorStop(0, a + '00')
    q.addColorStop(0.31, a + '2a')
    q.addColorStop(1, a + '00')
    c.beginPath()
    c.moveTo(0, h * (y0 + 0.03))
    c.bezierCurveTo(w * 0.47, h * (y0 - 0.23), w * 0.69, h * (y0 + 0.11), w, h * (y0 - 0.14))
    c.lineTo(w, 0)
    c.lineTo(0, 0)
    c.fillStyle = q
    c.fill()
  }
  for (let j = 0; j < Math.round((w * h) / 2250) + 80; j++) {
    const x = w * rng(),
      y = h * Math.pow(rng(), 1.5) * 0.59
    const r = (0.26 + rng() ** 5 * 1.3) * Math.max(0.7, m / 765)
    c.globalAlpha = (0.38 + rng() * 0.62) * (1 - y / h)
    disk(c, x, y, r, '#f8efcd')
    if (r > 1.07) {
      halo(c, x, y, r * 7, '#f9e5bb', 0.42)
      sparkle(c, x, y, r * 3.7)
    }
  }
  c.restore()
  // A broken moon with fine astrolabe orbits.
  const mx = w * (compact ? (w / h > 0.61 ? 0.871 : 0.804) : 0.789),
    my = h * (compact ? (h < 1120 ? 0.246 : 0.211) : 0.24),
    mr = Math.max(25, m * (compact ? 0.098 : 0.076))
  const moon = theme === 2 ? '#ffbfdf' : '#ffebb6'
  halo(c, mx, my, mr * 3.9, moon, 0.44)
  c.save()
  c.translate(mx, my)
  c.rotate(-0.44)
  for (const [r, dy] of [
    [2.06, 0.47],
    [2.17, 0.48],
    [1.33, 1.33],
  ]) {
    c.beginPath()
    c.ellipse(0, 0, mr * r, mr * dy, 0, 0, TAU)
    c.strokeStyle = moon + '72'
    c.lineWidth = m / 1240
    c.stroke()
  }
  disk(c, 0, 0, mr, moon + '38')
  const grad = c.createLinearGradient(0, -mr, 0, mr)
  grad.addColorStop(0, '#fffadb')
  grad.addColorStop(1, theme === 2 ? '#ff92b9' : '#ffce7c')
  if (theme === 0) {
    c.beginPath()
    c.arc(0, 0, mr, -0.84, 3.98)
    c.bezierCurveTo(
      -mr * 0.55,
      mr * 0.42,
      mr * 0.55,
      mr * 0.42,
      mr * Math.cos(-0.84),
      mr * Math.sin(-0.84),
    )
    c.fillStyle = grad
    c.fill()
  } else if (theme === 1) {
    disk(c, 0, 0, mr, grad)
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16
      path(
        c,
        [
          [Math.cos(a) * mr * 1.06, Math.sin(a) * mr * 1.06],
          [Math.cos(a) * mr * (i % 2 ? 1.17 : 1.41), Math.sin(a) * mr * (i % 2 ? 1.17 : 1.41)],
        ],
        moon + 'aa',
        1.25,
      )
    }
  } else {
    disk(c, 0, 0, mr, '#ffd4cd')
    disk(c, -mr * 0.11, -mr * 0.055, mr * 0.953, '#3b3169')
    halo(c, mr * 0.89, 0, mr * 0.86, '#ff8fce', 0.8)
    sparkle(c, mr * 0.92, 0, mr * 0.35, moon)
  }
  c.save()
  c.beginPath()
  c.arc(0, 0, mr, 0, TAU)
  c.clip()
  for (let k = 0; k < 32; k++) {
    const x = mr * (rng() - 0.5) * 2,
      y = mr * (rng() - 0.5) * 2
    disk(c, x, y, mr * (0.014 + rng() * 0.14), '#ffdea128')
  }
  c.restore()
  arc(c, 0, 0, mr, moon, 0.9)
  sparkle(c, 0, -mr * 0.33, mr * 0.32, '#fffae2')
  disk(c, -mr * 2.06, 0, mr * 0.05, moon)
  disk(c, mr * 1.33, 0, mr * 0.037, moon)
  c.restore()

  // Constellation paths with alternating short and long starlight.
  for (let k = 0; k < 4; k++) {
    let x = (0.04 + 0.245 * k + rng() * 0.09) * w,
      y = (0.105 + 0.14 * rng()) * h
    const pts = []
    for (let i = 0; i < 6; i++) {
      x += rng() * m * 0.06
      y += (rng() - 0.5) * m * 0.135
      pts.push([x, y])
      disk(c, x, y, m / 670, '#fff9d99f')
    }
    path(c, pts, '#ffeca93a', 0.8)
    sparkle(c, ...pts[2], m * 0.008)
  }
  // Drifting high ribbons.
  c.save()
  for (let k = 0; k < 54; k++) {
    const x = rng() * w,
      y = (0.24 + rng() * 0.39) * h,
      len = m * (0.043 + rng() * 0.34)
    const g = c.createLinearGradient(x, y, x + len, y)
    g.addColorStop(0, '#fff3ce00')
    g.addColorStop(0.66, '#fff0db5a')
    g.addColorStop(1, '#fff3ce00')
    c.beginPath()
    c.ellipse(x, y, len, m * (0.001 + rng() * 0.006), -0.027, 0, TAU)
    c.fillStyle = g
    c.fill()
  }
  c.restore()
  const inks = [
    ['#ffefd1', '#ffd1ad', '#8aafca', '#5276a7'],
    ['#ffedb2', '#ffb783', '#c06279', '#8c517e'],
    ['#fed1dd', '#ea99c9', '#a079c6', '#5c4b99'],
  ][theme]
  const scale = compact ? 1.34 : 0.93
  cloudBank(c, w, h, 0.59, 0.32, scale * 0.55, inks, rng, -1)
  cloudBank(c, w, h, 0.649, 0.65, scale * 0.94, inks, rng, 1)
  cloudBank(c, w, h, 0.73, 0.85, scale, [inks[1], inks[2], inks[3], colors[6]], rng, -1)
  cloudBank(c, w, h, 0.841, 1, scale * 1.36, [inks[2], inks[3], colors[6], colors[7]], rng, 1)
  const lower = c.createLinearGradient(0, h * 0.57, 0, h)
  lower.addColorStop(0, colors[7] + '00')
  lower.addColorStop(0.62, colors[7] + '7c')
  lower.addColorStop(1, '#080e24')
  c.fillStyle = lower
  c.fillRect(0, 0, w, h)
  if (full) {
    // A small repeating paper grain avoids reading back the whole sky.
    const tile = canvas(96),
      g = tile.getContext('2d'),
      data = g.createImageData(96, 96)
    for (let i = 0; i < data.data.length; i += 4) {
      const color = rng() < 0.5 ? 0 : 255
      data.data[i] = data.data[i + 1] = data.data[i + 2] = color
      data.data[i + 3] = rng() * 4
    }
    g.putImageData(data, 0, 0)
    c.fillStyle = c.createPattern(tile, 'repeat')
    c.fillRect(0, 0, w, h)
  }
  const vignette = c.createRadialGradient(
    w * 0.5,
    h * 0.42,
    m * 0.26,
    w * 0.5,
    h * 0.42,
    Math.hypot(w, h) * 0.58,
  )
  vignette.addColorStop(0, '#060e2200')
  vignette.addColorStop(1, '#06072571')
  c.fillStyle = vignette
  c.fillRect(0, 0, w, h)
}

export function floorTile(theme, size = 1024) {
  const im = canvas(size),
    c = im.getContext('2d', { willReadFrequently: true })
  c.scale(size / 1024, size / 1024)
  const state = { rng: 81276 },
    rng = () => random(state)
  const grad = c.createRadialGradient(358, 323, 20, 512, 512, 538)
  const ink = [
    ['#5cb2ac', '#327f88', '#225a72', '#153751'],
    ['#9284a0', '#686590', '#40476f', '#272945'],
    ['#5876a5', '#384b88', '#313466', '#20234f'],
  ][theme]
  ;[0, 0.47, 0.84, 1].forEach((p, i) => grad.addColorStop(p, ink[i]))
  c.fillStyle = grad
  c.fillRect(0, 0, 1024, 1024)
  c.translate(512, 512)
  // Twenty-four glazed slabs and radial ticks.
  function pt(a, r) {
    return [Math.cos(a) * r, Math.sin(a) * r]
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    const b = a + TAU / 24
    c.beginPath()
    c.arc(0, 0, 495, a, b)
    c.arc(0, 0, 371, b, a, true)
    c.closePath()
    c.fillStyle = i % 2 ? '#76e3e416' : '#26517536'
    c.fill()
    c.strokeStyle = '#132f4c94'
    c.lineWidth = 2
    c.stroke()
    const k = (a + b) * 0.5
    c.rotate(k)
    path(
      c,
      [
        [386, 0],
        [404, 6],
        [432, 0],
        [404, -6],
      ],
      '#f5d59096',
      1.45,
      '#fbd79953',
      true,
    )
    if (i % 3 === 1) sparkle(c, 451, 0, 9, '#ffdf93', 0.9)
    c.rotate(-k)
  }
  for (let i = 0; i < 120; i++) {
    const a = (i * TAU) / 120
    path(c, [pt(a, i % 5 ? 475 : 464), pt(a, 485)], '#ffe2a4b3', i % 5 ? 1.8 : 3.4)
  }
  for (const [r, w, alpha] of [
    [502, 5, 'c3'],
    [489, 1.8, 'ae'],
    [465, 2, '52'],
    [444, 1.7, '57'],
    [374, 3, 'a1'],
    [366, 1.4, '87'],
    [344, 1.3, '73'],
    [305, 2, '51'],
    [180, 1.7, '70'],
    [149, 3, '71'],
    [141, 1, '81'],
    [64, 3, '86'],
    [54, 1.5, 'a9'],
  ]) {
    arc(c, 0, 0, r, '#ffe59e' + alpha, w)
  }
  // Fine engraved orbital petals.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    c.rotate(a)
    c.beginPath()
    c.ellipse(148, 0, 191, 73, 0, 0, TAU)
    c.strokeStyle = '#aefbd550'
    c.lineWidth = 1.67
    c.stroke()
    path(
      c,
      [
        [58, 0],
        [207, 14],
        [364, 0],
        [207, -14],
      ],
      '#ffe4a652',
      1.72,
      '#c3f1db10',
      true,
    )
    path(
      c,
      [
        [170, 0],
        [225, 8],
        [347, 0],
        [225, -8],
      ],
      null,
      0,
      '#fee69a3a',
      true,
    )
    if (i % 2 === 0) {
      c.save()
      c.translate(407, 0)
      c.rotate(Math.PI / 2)
      disk(c, 0, 0, 24, ink[3])
      arc(c, 0, 0, 24, '#ffe7a0bc', 2)
      c.fillStyle = '#ffe7a0'
      c.font = 'bold 25px serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(['E', 'S', 'W', 'N'][i / 2], 0, 2)
      c.restore()
    }
    arc(c, 306, 0, 10, '#ffe5a28a', 1.6)
    sparkle(c, 306, 0, 7, '#ffde82', 0.7)
    c.rotate(-a)
  }
  sparkle(c, 0, 0, 50, '#fff1b8a8', 0.87)
  for (let k = 0; k < 510; k++) {
    const x = (rng() - 0.5) * 1024,
      y = (rng() - 0.5) * 1024
    disk(c, x, y, rng() * 1.8, '#f6fac752')
  }
  for (let k = 0; k < 17; k++) {
    const [x, y] = pt(rng() * TAU, 518)
    halo(c, x, y, 110 + rng() * 80, '#0b1c37', 0.4)
  }
  return im
}
export function glyph(c, key, x, y, r, fill) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  if (key === 'g') sparkle(c, 0, 0, 1, fill, 0.83)
  if (key === 'r')
    path(
      c,
      [
        [0, -1],
        [0.7, 0],
        [0, 1],
        [-0.7, 0],
      ],
      null,
      0,
      fill,
      true,
    )
  if (key === 'b') {
    c.beginPath()
    c.moveTo(0, -1)
    c.bezierCurveTo(0.18, -0.53, 0.69, -0.12, 0.69, 0.22)
    c.bezierCurveTo(0.69, 1.17, -0.69, 1.17, -0.69, 0.22)
    c.bezierCurveTo(-0.69, -0.12, -0.18, -0.53, 0, -1)
    c.fillStyle = fill
    c.fill()
  }
  if (key === 's') {
    c.beginPath()
    c.arc(0, 0, 0.87, -1.42, 1.07, true)
    c.bezierCurveTo(-0.39, 0.76, -0.62, -0.41, 0.13, -0.86)
    c.fillStyle = fill
    c.fill()
    sparkle(c, 0.35, -0.07, 0.3, fill)
  }
  c.restore()
}
export function mask(kind, key) {
  const s = kind === 'gate' ? 512 : 128,
    im = canvas(s),
    c = im.getContext('2d')
  c.translate(s / 2, s / 2)
  if (kind === 'glow') halo(c, 0, 0, 63, '#ffffff')
  if (kind === 'flare') sparkle(c, 0, 0, 63, '#ffffff')
  if (kind === 'dot') disk(c, 0, 0, 52, '#ffffff')
  if (kind === 'shadow') {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 64)
    g.addColorStop(0, '#0b0c33bf')
    g.addColorStop(0.46, '#0b0e33a6')
    g.addColorStop(1, '#0e123500')
    disk(c, 0, 0, 64, g)
  }
  if (kind === 'gate') {
    const col = PALETTE[key],
      bright = BRIGHT[key]
    halo(c, 0, 0, 246, col, 0.84)
    disk(c, 0, 0, 139, '#13244c54')
    halo(c, 0, 0, 171, col, 0.83)
    arc(c, 0, 0, 150, '#682e43b9', 20)
    arc(c, 0, 0, 150, '#ffcf71', 14)
    arc(c, 0, 0, 154, '#fff7c8', 4)
    arc(c, 0, 0, 137, bright, 7)
    for (let i = 0; i < 48; i++) {
      c.rotate(TAU / 48)
      if (i % 6 === 0) {
        path(
          c,
          [
            [-19, -156],
            [0, -220],
            [19, -156],
            [0, -131],
          ],
          '#fff7bd',
          3,
          '#dc8a4b',
          true,
        )
        path(
          c,
          [
            [-10, -160],
            [0, -201],
            [10, -160],
            [0, -142],
          ],
          null,
          0,
          bright,
          true,
        )
        sparkle(c, 0, -165, 23, '#fffee3')
      } else {
        path(
          c,
          [
            [0, -164],
            [0, -(i % 3 ? 175 : 188)],
          ],
          bright,
          3,
        )
      }
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      arc(c, 0, 0, 182, '#fff5afc9', 2.3, 0.15, 1.41)
      arc(c, 0, 0, 112, bright, 3, 0.11, 1.33)
    }
    c.shadowColor = col
    c.shadowBlur = 26
    glyph(c, key, 0, 0, 83, '#fffadf')
    c.shadowBlur = 0
    if (key === 'r' || key === 'b') glyph(c, key, 0, 0, 54, col)
    if (key !== 's') sparkle(c, 0, 0, 26, '#fffaf1')
  }
  return im
}
