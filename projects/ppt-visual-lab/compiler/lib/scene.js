'use strict'
const { createCanvas } = require('@napi-rs/canvas')
const ctx = createCanvas(1, 1).getContext('2d')
const W = 960, H = 540
const sans = 'Noto Sans CJK SC'
const themes = {
  signal: {
    ink: '0C2132', bg: 'F6F8F8', muted: '486275', rule: 'C5D4DA', faint: 'E0E9EC',
    accent: '00796F', alert: 'BF4423', baseline: '728DA3', active: '2BFFD1', hot: 'FF8659',
    dark: '091D2C', pale: 'ACC7D5', dim: '295063', display: sans, body: sans, num: 'Inter',
    mono: 'DejaVu Sans Mono', alt: false
  },
  paper: {
    ink: '222820', bg: 'FAF6EB', muted: '656150', rule: 'CBC2AB', faint: 'E9E2D1',
    accent: '1F5A47', alert: 'A43720', baseline: '9B8964', active: 'FFE799', hot: 'FFAC76',
    dark: '233B32', pale: 'E5DACA', dim: '557061', display: 'Noto Serif CJK SC', body: sans,
    num: 'Liberation Serif', mono: 'Liberation Serif', alt: true
  }
}
const round = n => Math.round(n * 1000) / 1000
const ensure = (truth, message) => { if (!truth) throw Error(message) }
const fmt = (i) => String(i).padStart(2, '0')
const mix = (a, b, f) => [0, 2, 4].map(i => {
  const start = parseInt(a.slice(i, i + 2), 16), end = parseInt(b.slice(i, i + 2), 16)
  return Math.round(start + f * (end - start)).toString(16).padStart(2, '0')
}).join('').toUpperCase()

function measure(str, size, face, bold) {
  ctx.font = (bold ? 'bold ' : '') + (size * 4) + 'px "' + face + '"'
  return ctx.measureText(str).width / 4
}

// Mandatory line breaks are preserved. A number, unit token or Latin word never breaks mid-token.
function splitLines(str, capacity, size, face, bold) {
  const lines = []
  const width = s => measure(s, size, face, bold)
  for (const para of str.split('\n')) {
    let line = ''
    for (const word of para.match(/[+\-−]?[\d.]+[%％]?|[A-Za-z][A-Za-z0-9_-]*|./gu) || []) {
      if (line && width(line + word) > capacity) {
        // Avoid starting a line with closing punctuation.
        let carry = ''
        if (/^[，。？！、：；）》】]/u.test(word) || /[（《【]$/u.test(line)) {
          carry = line.match(/(?:[+\-−]?[\d.]+[%％]?|[A-Za-z][A-Za-z0-9_-]*|.)$/u)?.[0] || ''
          line = line.slice(0, -carry.length)
        }
        if (line.trim()) lines.push(line.trimEnd())
        line = carry
      }
      if (line || word.trim()) line += word
    }
    lines.push(line.trimEnd())
  }
  return lines
}

const segmenter = new Intl.Segmenter('zh-CN', { granularity:'word' })
// Balance short final lines without increasing the number of lines or removing explicit breaks.
function wrap(str, capacity, size, face, bold) {
  return str.split('\n').flatMap(para => {
    let result = splitLines(para, capacity, size, face, bold)
    if (result.length < 2 || result.length > 8) return result
    const count = result.length
    const boundaries = new Set([...segmenter.segment(para.replace(/\s+/gu,''))].map(v => v.index))
    const width = line => measure(line, size, face, bold)
    const score = lines => {
      const widths = lines.map(width)
      let k = 0, penalty = 0
      for (const line of lines.slice(0,-1)) {
        k += line.replace(/\s+/gu,'').length
        if (!boundaries.has(k)) penalty += 5
        if (!/[。，、；？！]$/u.test(line)) penalty += 2.5
      }
      return Math.max(...widths) - Math.min(...widths) + penalty * size
    }
    for (const fraction of [0.93, 0.85, 0.76, 0.68, 0.60, 0.53]) {
      const test = splitLines(para, capacity * fraction, size, face, bold)
      if (test.length === count && score(test) < score(result)) result = test
    }
    // Move a break toward natural word or sentence boundaries if both lines still fit.
    const chars = Array.from(para.matchAll(/\S/gu), m => m.index)
    const length = s => [...s.replace(/\s+/gu,'')].length
    for (let i = 1; i < count; i++) {
      const start = length(result.slice(0,i-1).join(''))
      const cur = start + length(result[i-1])
      const end = cur + length(result[i])
      for (let k = Math.max(start+1,cur-6); k < Math.min(end,cur+7); k++) {
        const left = para.slice(chars[start],chars[k]).trim()
        const right = para.slice(chars[k],chars[end]).trim()
        if (/^[，。？！、：；）》】%％]/u.test(right) || /[（《【+−]$/u.test(left) ||
          /[a-zA-Z0-9_.]$/.test(left) && /^[\d.a-zA-Z_]/.test(right)) continue
        if (Math.max(width(left),width(right)) > capacity) continue
        const candidate = result.slice()
        candidate.splice(i-1,2,left,right)
        if (score(candidate) < score(result)) result = candidate
      }
    }
    return result
  })
}

function fit(str, w, h, spec) {
  const { size, min = size * 0.8, face, bold, maxLines = 1, leading = 1.32, safety = 0.955 } = spec
  const capacity = w * safety
  for (let pt = size; pt >= min - 0.001; pt -= 0.5) {
    const lines = maxLines === 1 ? str.split('\n') : wrap(str, capacity, pt, face, bold)
    if (lines.length > maxLines || (1.15 + (lines.length - 1) * leading) * pt > h + 0.01) continue
    const widths = lines.map(line => measure(line, pt, face, bold))
    if (Math.max(...widths) <= capacity) return { lines, pt, widths, step: pt * leading }
  }
  throw Error('text overflow (' + w + ' × ' + h + ' pt, minimum ' + min + ' pt): ' + str.slice(0, 70))
}

class Page {
  constructor(type, props, index, meta, theme, options) {
    this.type = type
    this.index = index
    this.title = props.title
    this.theme = theme
    this.background = theme.bg
    this.nodes = []
    this.adjustments = []
    Object.defineProperties(this, { meta: { value: meta }, options: { value: options } })
  }
  add(kind, name, x, y, w, h, extra) {
    ensure([x, y, w, h].every(Number.isFinite) && Math.min(x, y, w, h) >= -0.001 &&
      x + w <= W + 0.01 && y + h <= H + 0.01, 'off slide: ' + name + ' ' + [x, y, w, h])
    const node = { kind, name: fmt(this.index) + '.' + String(this.nodes.length + 1).padStart(3, '0') +
      ' ' + name, x: round(x), y: round(y), w: round(w), h: round(h), ...extra }
    this.nodes.push(node)
    return node
  }
  rect(name, x, y, w, h, fill) { return this.add('rect', name, x, y, w, h, { fill }) }
  circle(name, x, y, r, fill, stroke, sw = 1) {
    return this.add('ellipse', name, x - r, y - r, r * 2, r * 2, { fill, stroke, sw })
  }
  path(name, pts, stroke, sw = 1, fill = null, close = false) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
    const x = Math.min(...xs), y = Math.min(...ys)
    const w = Math.max(Math.max(...xs) - x, 0.02), h = Math.max(Math.max(...ys) - y, 0.02)
    return this.add('path', name, x, y, w, h, { pts: pts.map(p => [round(p[0] - x), round(p[1] - y)]),
      close, stroke, sw, fill })
  }
  text(name, value, x, y, w, h, size, opts = {}) {
    ensure(typeof value === 'string' && value.trim(), 'missing text: ' + name)
    const { face = this.theme.body, color = this.theme.ink, bold = false, align = 'left',
      anchor = 'middle', min = Math.max(9, size * 0.78), maxLines = 1, leading = 1.32 } = opts
    const safety = this.options.safety || 0.955
    let result
    try { result = fit(value, w, h, { size, min, maxLines, face, bold, leading, safety }) }
    catch (e) { throw Error(name + ' ' + e.message) }
    const { lines, pt, widths, step } = result
    if (pt < size || lines.length > value.split('\n').length) {
      this.adjustments.push({ name, preferred: size, actual: pt, lines: lines.length })
    }
    const height = 1.16 * pt
    const y0 = y + (anchor === 'top' ? 0 : (h - (lines.length - 1) * step - height) * 0.5)
    lines.forEach((line, i) => {
      if (!line) return
      this.add('text', name, x, y0 + i * step, w, height, { value: line, face, size: pt, color, bold,
        align, inkW: round(widths[i]) })
    })
  }
  check() {
    // Compare actual typographic bounds, not the deliberately generous alignment boxes.
    const objects = this.nodes.filter(n => ['text','chart','image','table'].includes(n.kind))
    const box = n => {
      if (n.kind !== 'text') return n
      const offset = { left: 0, center: 0.5, right: 1 }[n.align] * (n.w - n.inkW)
      return { x: n.x + offset, y: n.y + 0.08 * n.size, w: n.inkW, h: n.size }
    }
    for (const [i, a] of objects.entries()) {
      const A = box(a)
      for (const b of objects.slice(i + 1)) {
        const B = box(b)
        const dx = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x)
        const dy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y)
        ensure(dx < 0.5 || dy < 0.5, 'overlap: ' + a.name + ' / ' + b.name)
      }
    }
  }
}

module.exports = { Page, W, H, themes, mix, round, ensure, fmt, fit, measure }
