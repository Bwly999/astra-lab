'use strict'
const { readFileSync } = require('node:fs')
const { basename } = require('node:path')
const { createHash } = require('node:crypto')
const { Page, W, H, themes, mix, fmt, fit, ensure } = require('./scene')
const types = ['Asset', 'Compare', 'KPI', 'Trend', 'Hierarchy', 'Flow', 'Evidence', 'Decision']
const tokens = Object.fromEntries(['Deck', ...types].map(t => [t, t]))

function h(type, props, ...children) {
  if (typeof type === 'function') return type({ ...props, children: children.flat(Infinity) })
  return { type, props: props || {}, children: children.flat(Infinity) }
}

const arr = (v, min, max, key) => ensure(Array.isArray(v) && v.length >= min && v.length <= max,
  key + ' must have ' + min + '…' + max + ' items')
const str = (v, key) => ensure(typeof v === 'string' && v.trim().length > 0 &&
  !/[\u0000-\u0009\u000b-\u001f]/.test(v), 'invalid ' + key)
const nonnegative = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
const sum = xs => xs.reduce((a, b) => a + b, 0)
const avg = xs => sum(xs) / xs.length
const sign = n => n === 0 ? '' : n > 0 ? '+' : '−'
const delta = (from, to) => {
  if (from === 0) return '不可比'
  const n = Math.round(Math.abs(to - from) / from * 1000 + 1e-9) / 10
  ensure(Number.isFinite(n), 'percentage overflow')
  return (n === 0 ? '' : sign(to - from)) + n + '%'
}
const improved = (a, b, direction) => direction === 'higher' ? b >= a : b <= a
const paired = p => {
  arr(p.rows, 2, 4, 'rows')
  str(p.unit, 'unit')
  ensure(['lower','higher',undefined].includes(p.better), 'better must be lower or higher')
  ensure(new Set(p.rows.map(r => r.label)).size === p.rows.length, 'duplicate group labels')
  for (const r of p.rows) {
    str(r.label, 'label')
    ensure(nonnegative(r.before) && nonnegative(r.after), 'before and after must be finite and nonnegative')
  }
}
const label = (s, value, x, y, w, color, align = 'left') => {
  s.text('section label', value, x, y, w, 20, 11, { color, bold: true, align })
}
const titles = {
  Compare: '分组对比', KPI: '加权指标', Trend: '采样趋势', Hierarchy: '原因排查',
  Flow: '复测设计', Evidence: '评审条件', Decision: '评审决定', Asset: '技术评审'
}
const display = (s, bold = true) => ({face: s.theme.display, bold})
const number = s => ({face: s.theme.num, bold: true})

function header(s, p, dark = false, cover = false) {
  const t = s.theme
  const ink = dark ? t.bg : t.ink, hint = dark ? t.pale : t.muted
  const accent = dark ? t.active : t.accent, rule = dark ? t.dim : t.rule
  s.background = dark ? t.dark : t.bg
  const section = p.section || titles[s.type]
  if (t.alt) {
    s.rect('masthead', 46, 23, 868, 2, ink)
    s.rect('masthead hairline', 46, 27, 868, 0.5, ink)
    s.text('series', s.meta.series + '    /    ' + section, 46, 32, 500, 21, 11,
      { ...display(s), color: ink })
    s.text('folio', fmt(s.index) + '   /   ' + fmt(s.meta.count), 760, 32, 154, 21, 13,
      { ...number(s), color: ink, align: 'right' })
  } else {
    for (let j = 0; j < 3; ++j) s.rect('register', 46 + j * 5, 31 - 3 * j, 3.1, 6 + 3 * j, accent)
    label(s, s.meta.series, 70, 21, 237, ink)
    s.text('folio', fmt(s.index) + '   /   ' + fmt(s.meta.count), 764, 21, 150, 20, 10.5,
      {face: t.mono, color: hint, align: 'right', bold: true})
    label(s, section, 330, 21, 300, hint, 'center')
  }
  if (!cover) s.text('headline', p.title, 46, t.alt ? 62 : 55, 868, 52, t.alt ? 32 : 31,
    { ...display(s), color: ink, min: 22 })
  if (!cover && !t.alt) s.rect('headline rule', 46, 122, 868, 0.8, rule)
  if (!cover && t.alt) s.rect('headline rule', 46, 129, 68, 2.2, dark ? t.hot : t.alert)
  s.rect('source rule', 46, 490, 868, 0.65, rule)
  s.text('data source', s.meta.source, 46, 496, 400, 22, 10.5, { color: hint })
  s.text('report title', s.meta.title, 470, 496, 444, 22, 10.5, { color: hint, align: 'right' })
}

// An original, decorative topographic surface. Parallel sections are PowerPoint freeforms.
function surface(s, x, y, w, h) {
  const t = s.theme, alt = t.alt
  const axes = alt ? t.rule : t.dim
  const cross = (cx, cy) => {
    s.rect('registration', cx - 4, cy, 8, 0.65, axes)
    s.rect('registration', cx, cy - 4, 0.65, 8, axes)
  }
  for (const dx of [0, w]) for (const dy of [0, h]) cross(x + dx, y + dy)
  const layerCount = alt ? 35 : 43
  const grid = []
  const gauss = (d, k) => Math.exp(-d * d / k)
  for (let i = 0; i <= layerCount; ++i) {
    const v = i / layerCount
    const points = []
    for (let j = 0; j <= 92; ++j) {
      const u = j / 92
      const ridge = 0.545 * gauss(u - 0.62 + 0.10 * v, 0.019) * gauss(v - 0.34, 0.071) +
        0.255 * gauss(u - 0.29, 0.009) * gauss(v - 0.63, 0.050) +
        0.225 * gauss(u - 0.88, 0.006) * gauss(v - 0.63, 0.052) +
        0.033 * Math.sin(u * 13 + v * 8) * Math.sin(Math.PI * u)
      const xx = x + (0.015 + 0.765 * u + (1 - v) * 0.21) * w
      const yy = y + (0.385 + v * 0.35 + u * 0.222 - ridge) * h
      points.push([xx, yy])
    }
    grid.push(points)
  }
  const dark = alt ? t.bg : t.dark
  const green = alt ? t.accent : t.active
  for (let i = 0; i <= layerCount; ++i) {
    const f = i / layerCount
    const points = grid[i]
    const fill = alt ? mix(dark, t.rule, (1 - f) * 0.4) : mix(dark, '04645E', (1 - f) * 0.6)
    const stroke = mix(axes, green, 0.32 + Math.sin(f * Math.PI) * 0.67)
    if (i) s.path('surface ribbon', [...points, ...grid[i-1].slice().reverse()], null, 0, fill, true)
    s.path('surface section', points, stroke, alt ? 0.9 : 0.95)
  }
  // Repaint the outlines after solid ribbons to keep a consistent stroke on the crest.
  for (let i = 0; i <= layerCount; i++) {
    const f = i / layerCount
    s.path('surface contour', grid[i], mix(axes, green, 0.22 + Math.sin(f * Math.PI) * 0.73), 0.66)
  }
  if (!alt) for (let j = 0; j <= 92; j += 4) {
    s.path('surface longitude', grid.map(row => row[j]), '389D99', 0.38)
  }
  const row = grid[Math.round(layerCount * 0.34)]
  const peak = row.reduce((a, b) => a[1] < b[1] ? a : b)
  const hot = alt ? t.alert : t.hot
  s.path('highlight section', row, hot, 2)
  s.circle('peak marker', peak[0], peak[1], 5, hot, dark, 1.4)
}

function asset(s, p) {
  const t = s.theme, alt = t.alt
  const slot = p.slot || 'hero'
  str(slot, 'slot')
  const src = Object.hasOwn(s.options.assets || {}, slot) && s.options.assets[slot]
  header(s, p, !alt, true)
  const tx = alt ? 546 : 46, gx = alt ? 46 : 428, gw = alt ? 461 : 486
  if (src) {
    const bytes = readFileSync(src)
    ensure(bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a','hex')) &&
      bytes.length >= 33 && bytes.toString('ascii',12,16)==='IHDR', 'expected a PNG for ' + slot)
    const iw = bytes.readUInt32BE(16), ih = bytes.readUInt32BE(20)
    ensure(iw > 0 && ih > 0, 'empty PNG')
    const scale = Math.min(gw / iw, 398 / ih)
    const n = s.add('image', 'asset ' + slot, gx + (gw - iw * scale) / 2, 265 - ih * scale / 2,
      iw * scale, ih * scale, { slot, file: basename(src), sha256: createHash('sha256').update(bytes).digest('hex'),
        alt: p.alt || slot })
    Object.defineProperty(n, 'bytes', {value: bytes})
  } else {
    ensure(!p.required, 'missing required asset: ' + slot)
    surface(s, gx, 84, gw, 358)
  }
  s.asset = { slot, mode: src ? 'png' : 'editable surface' }
  s.text('cover title', p.title, tx, 105, 365, 181, 68,
    { ...display(s), maxLines: 2, min: 34, leading: 1.19, color: alt ? t.ink : t.bg })
  s.text('cover subtitle', p.subtitle, tx, 296, 365, 61, 18,
    { color: alt ? t.muted : t.pale, maxLines: 2 })
  const c = alt ? t.alert : t.hot
  s.rect('verdict indicator', tx, 402, 9, 9, c)
  s.text('cover verdict', p.verdict, tx + 19, 385, 344, 42, 16, { color: c, bold: true, maxLines: 2 })
}

function compare(s, p) {
  paired(p)
  const t = s.theme
  header(s, p)
  const max = Math.max(1e-9, ...p.rows.flatMap(r => [r.before, r.after]))
  const span = t.alt ? 360 : 364, x = t.alt ? 302 : 310
  label(s, p.groupLabel || '请求分组', 46, 142, 207, t.muted)
  for (const [j, v] of ['基线', '候选'].entries()) {
    s.rect('bar legend', x + j * 90, 148, 15, 7, j ? t.accent : t.baseline)
    label(s, v, x + j * 90 + 21, 142, 60, t.muted)
  }
  label(s, '变化率', 700, 142, 214, t.muted, 'right')
  const step = 236 / p.rows.length
  for (const [i, r] of p.rows.entries()) {
    const cy = 172 + (i + 0.5) * step, good = improved(r.before, r.after, p.better)
    const color = good ? t.accent : t.alert
    if (i) s.rect('row divider', 46, cy - step * 0.5, 232, 0.55, t.rule)
    s.text('group', r.label, 46, cy - 27, 238, 27, 19, { ...display(s) })
    const decimals = Math.max(...[r.before, r.after].map(v => {
      for (let k = 2; k <= 8; k++) if (Number(v.toFixed(k)) === v) return k
      throw Error('use a unit that represents the value with at most 8 decimal places')
    }))
    s.text('group values', r.before.toFixed(decimals) + ' → ' + r.after.toFixed(decimals) + ' ' + p.unit,
      46, cy + 2, 238, 25, 15, { color: t.muted, bold: true })
    const rate = delta(r.before, r.after)
    s.text('relative change', rate, 688, cy - 29, 226, 58, Math.min(47, step * 0.58),
      { ...number(s), align: 'right', color: r.before ? color : t.muted, face: r.before ? t.num : t.body })
  }
  s.add('chart', 'group comparison', x, 172, span, 236, {
    chartType: 'bar', labels: p.rows.map(r => r.label), colors: [t.baseline, t.accent],
    series: [{name:'基线', values: p.rows.map(r => r.before)}, {name:'候选', values: p.rows.map(r => r.after)}],
    min: 0, max
  })
  if (t.alt) s.rect('verdict hairline', 46, 414, 868, 1.1, t.ink)
  else s.rect('verdict ground', 46, 420, 868, 54, t.dark)
  const pad = t.alt ? 0 : 18
  label(s, '评审决定', 46 + pad, 437, 95, t.alt ? t.alert : t.hot)
  s.text('decision', p.verdict, 168, 428, 723, 38, 19, { ...display(s), color: t.alt ? t.ink : t.bg })
  s.facts = { groups: p.rows.map(r => ({ ...r, rate: delta(r.before, r.after) })), unit: p.unit, verdict: p.verdict }
}

function kpi(s, p) {
  paired(p)
  const t = s.theme, dark = !t.alt
  header(s, p, dark)
  ensure(p.rows.every(r => nonnegative(r.weight)) && Math.abs(sum(p.rows.map(r => r.weight)) - 100) < 1e-8,
    'weights must be nonnegative percentages summing to 100')
  const calc = key => sum(p.rows.map(r => r.weight * r[key])) / 100
  const a = calc('before'), b = calc('after')
  const ink = dark ? t.bg : t.ink, muted = dark ? t.pale : t.muted
  const accent = dark ? t.active : t.accent, hot = dark ? t.hot : t.alert
  const rule = dark ? t.dim : t.rule
  const left = dark ? 46 : 445, right = dark ? 552 : 46
  label(s, p.metricLabel || '加权平均耗时变化', left, 150, 415, muted)
  s.text('weighted delta', delta(a, b), left - 3, 172, 461, 128, 100,
    { ...number(s), face: a ? t.num : t.body, color: improved(a, b, p.better) ? accent : hot })
  s.text('weighted change', a.toFixed(3) + ' → ' + b.toFixed(3) + ' ' + p.unit, left, 302,
    455, 38, 23, { color: ink, bold: true })
  label(s, '分组权重', right, 150, 360, muted)
  let off = right
  const colors = [accent, hot, dark ? t.pale : t.baseline, dark ? 'A4CE6A' : '7B5C91']
  for (const [i, r] of p.rows.entries()) {
    const len = 360 * r.weight / 100
    if (len) s.rect('weight ' + r.label, off, 185, len, 30, colors[i])
    off += len
    const cy = 229 + (i + 0.5) * 116 / p.rows.length
    s.rect('weight key', right, cy - 4, 8, 8, colors[i])
    s.text('weight group', r.label, right + 20, cy - 13, 230, 26, 16, { color: ink })
    s.text('share', r.weight + '%', right + 238, cy - 14, 122, 28, 21,
      { ...number(s), align: 'right', color: colors[i] })
  }
  s.rect('note rule', 46, 378, 868, 0.8, rule)
  s.text('interpretation', p.note, 46, 390, 858, 78, 18, { color: ink, maxLines: 3, leading: 1.44 })
  s.facts = { before: a, after: b, unit: p.unit, rate: delta(a, b), weights: p.rows.map(r => r.weight) }
}

function trend(s, p) {
  const t = s.theme
  arr(p.labels, 2, 12, 'labels')
  p.labels.forEach(v => { str(v, 'axis label'); ensure(v.length <= 10, 'axis label too long') })
  for (const key of ['before', 'after']) ensure(Array.isArray(p[key]) &&
    p[key].length === p.labels.length && p[key].every(nonnegative), 'series and labels must match: ' + key)
  str(p.unit, 'unit')
  header(s, p)
  const a = avg(p.before), b = avg(p.after)
  const color = improved(a,b,p.better) ? t.accent : t.alert
  const plot = t.alt ? 370 : 46, detail = t.alt ? 46 : 654
  ensure(['lower','higher',undefined].includes(p.better), 'better must be lower or higher')
  const cap = Math.max(...p.before, ...p.after) || 1
  const power = 10 ** Math.floor(Math.log10(cap / 4))
  const major = [1, 2, 2.5, 4, 5, 10].map(m => m * power).find(m => m * 4 >= cap) || cap / 4
  const bottom = Math.max(0, Math.floor(Math.min(...p.before, ...p.after) / major - 0.5) * major)
  const top = Math.ceil(cap / major + 0.1) * major
  s.text('axis title', p.axisTitle || '各段平均耗时（' + p.unit + '）', plot, 146, 305, 25, 13,
    { bold: true, color: t.muted })
  for (const [i, v] of ['基线','候选'].entries()) {
    const x = plot + 376 + 83 * i
    s.rect('legend line', x, 157, 19, 2, i ? color : t.baseline)
    s.circle('legend symbol', x + 9.5, 158, 3.2, i ? color : t.baseline)
    label(s, v, x + 24, 148, 50, t.muted)
  }
  s.add('chart', 'paired series', plot, 184, 544, 270,
    { labels: p.labels, series: [{name: '基线', values: p.before}, {name: '候选', values: p.after}],
      colors: [t.baseline, color], min: bottom, max: top, major })
  s.rect('chart divider', t.alt ? 333 : 617, 154, 0.8, 306, t.rule)
  label(s, '两组均值之差（' + p.unit + '）', detail, 166, 260, t.muted)
  const difference = Math.round((b - a) * 100) / 100
  s.text('absolute delta', sign(difference) + Math.abs(difference).toFixed(2), detail - 2, 191, 262, 83, 65,
    { ...number(s), color })
  s.text('interpretation', p.note, detail, 299, 260, 158, 16, { maxLines: 6, leading: 1.53, anchor: 'top' })
  s.facts = { before: a, after: b, unit: p.unit, difference }
}

function hierarchy(s, p) {
  const t = s.theme
  arr(p.branches, 2, 4, 'branches')
  header(s, p)
  const center = 308, rowH = 296 / p.branches.length
  const pin = t.alt ? t.alert : t.accent
  const lo = center - rowH * (p.branches.length - 1) / 2
  const hi = center + rowH * (p.branches.length - 1) / 2
  s.rect('trunk', 266, lo, 1.55, hi - lo, pin)
  s.rect('root connector', 217, center - 0.75, 50, 1.55, pin)
  if (t.alt) {
    s.rect('root cap', 46, center-59, 171, 2, t.ink)
    s.rect('root baseline', 46, center+59, 171, 2, t.ink)
  } else s.circle('root ground', 132, center, 86, t.dark)
  label(s, p.label, 61, center - 34, 142, t.alt ? t.alert : t.active, 'center')
  s.text('root', p.root, 57, center - 12, 150, 50, 18,
    { ...display(s), color: t.alt ? t.ink : t.bg, align: 'center', maxLines: 2 })
  for (const [i, branch] of p.branches.entries()) {
    arr(branch, 3, 3, 'branch')
    const cy = lo + rowH * i
    s.rect('branch', 266, cy - 0.75, 51, 1.55, pin)
    s.circle('branch node', 317, cy, 4.2, pin)
    s.text('branch name', branch[0], 337, cy - 25, 160, 50, 20, { ...display(s), color: pin, maxLines: 2 })
    s.text('hypothesis', branch[1], 523, cy - 30, 391, 28, 17, { bold: true })
    s.text('measurement', branch[2], 523, cy + 3, 391, 25, 14.5, { color: t.muted })
    if (i) s.rect('branch divider', 337, cy - rowH/2, 577, 0.6, t.rule)
  }
}

// Each miniature diagram uses editable geometry instead of icon fonts or flattened images.
function mark(s, index, x, y, c, pale) {
  if (index === 0) {
    for (let i = 0; i < 4; ++i) {
      s.rect('input bar', x + 5, y + 12 * i, 50 - (i % 2) * 16, 6, i === 1 ? c : pale)
    }
  } else if (index === 1) {
    for (let i = 0; i < 2; ++i) {
      const start = i ? 56 : 3, end = i ? 3 : 56, a = i ? 10 : -10, yy = y + 10 + 22 * i
      s.path('sequence', [[x + start, yy], [x + end, yy]], i ? pale : c, 3.2)
      s.path('sequence end', [[x + end + a, yy - 9], [x + end, yy], [x + end + a, yy + 9]], i ? pale : c, 3.2)
    }
  } else if (index === 2) {
    for (const [j, h] of [21, 32, 42, 28, 14].entries()) s.rect('distribution', x + 4 + j * 11, y + 42 - h, 7, h, j === 2 ? c : pale)
  } else {
    s.circle('lens', x + 25, y + 18, 17, null, c, 3.1)
    s.path('handle', [[x + 37, y + 30],[x + 52, y + 45]], c, 3.1)
    s.path('point of interest', [[x + 16, y + 19],[x + 22, y + 24],[x + 33, y + 12]], pale, 3)
  }
}
function flow(s, p) {
  const t = s.theme
  arr(p.steps, 2, 5, 'steps')
  header(s, p)
  const stride = (868 + 25) / p.steps.length, accent = t.alt ? t.alert : t.accent
  const end = 46 + (p.steps.length - 1) * stride + 20
  s.rect('flow axis', 60, 249, end - 60, 1.55, t.rule)
  for (const [i, step] of p.steps.entries()) {
    arr(step, 2, 2, 'step')
    const x = 46 + stride * i
    mark(s, i % 4, x - 2, 162, accent, t.baseline)
    if (i) s.path('progress', [[x - 39, 244], [x - 32, 250], [x - 39, 256]], t.baseline, 1.5)
    s.circle('step marker', x + 17, 250, 17, t.alt ? t.bg : t.dark, t.alt ? t.ink : null, 1.5)
    s.text('ordinal', fmt(i + 1), x, 236, 34, 28, 12,
      { face: t.mono, bold: true, color: t.alt ? t.ink : t.bg, align: 'center' })
    s.text('action', step[0], x, 282, stride - 25, 35, 20, { ...display(s) })
    s.text('method', step[1], x, 326, stride - 25, 91, 15, { maxLines: 4, leading: 1.46, anchor:'top', color: t.muted })
  }
  s.rect('protocol rule', 46, 427, 868, 0.75, t.rule)
  s.text('protocol', p.note, 46, 435, 868, 45, 14, { maxLines: 2, color: t.ink })
}

function evidence(s, p) {
  const t = s.theme
  arr(p.columns, 2, 5, 'columns')
  arr(p.rows, 1, 6, 'rows')
  const count = p.columns.length
  ensure(p.emphasis === undefined || (Number.isInteger(p.emphasis) && p.rows[p.emphasis]), 'invalid emphasis')
  header(s, p)
  const widths = ({ 2: [320,548], 3: [225,408,235], 4: [175,315,196,182], 5: [144,247,177,150,150] })[count]
  const rh = Math.min(88, 218/p.rows.length)
  const heights = [45, ...p.rows.map(() => rh)]
  const cells = [p.columns, ...p.rows].map((row, i) => {
    arr(row, count, count, 'table row')
    return row.map((text, j) => {
      str(text, 'table cell')
      const bold = !i || !j || j === count - 1
      const size = i ? Math.min(18, rh * 0.29) : 13
      const m = fit(text, widths[j]-26, heights[i]-7, { size, bold, face: t.body,
        maxLines: 2, min: 10, safety: s.options.safety || 0.93 })
      return { text: m.lines.join('\n'), size: m.pt, bold }
    })
  })
  const height = sum(heights)
  s.add('table','criteria table',46,150 + (263-height)*0.5,868,height, { cells, heights, widths, emphasis: p.emphasis })
  s.text('evidence note', p.note, 46, 425, 868, 47, 14, { color: t.muted, maxLines: 2 })
}

function decision(s, p) {
  arr(p.actions, 2, 4, 'actions')
  const t = s.theme, dark = true
  header(s, p, dark, true)
  const x = t.alt ? 525 : 46, list = t.alt ? 46 : 515
  const color = t.alt ? t.active : t.hot
  s.rect('status rule', x, 133, 57, 4, color)
  s.text('decision', p.title, x-2, 155, 386, 105, 67, { ...display(s), color: t.bg, min: 25 })
  s.text('reason', p.reason, x, 286, 389, 115, 20, { maxLines: 3, leading: 1.5, color: t.pale, anchor: 'top' })
  const stride = 324/p.actions.length
  for (const [i, action] of p.actions.entries()) {
    arr(action, 2, 2, 'action')
    const top = 108 + stride * i
    s.rect('action divider', list, top, 399, 0.8, t.dim)
    s.text('owner', action[0], list, top + 9, 333, 28, 16, { color: t.alt ? t.hot : t.active, bold: true })
    s.text('ordinal', fmt(i+1), list + 334, top + 9, 64, 28, 12, { face:t.mono, align:'right', color:t.pale })
    s.text('next step', action[1], list, top + 40, 398, stride - 45, 15,
      { maxLines: 2, color:t.bg, anchor:'top', leading:1.37 })
  }
}

const render = { Asset: asset, Compare: compare, KPI: kpi, Trend: trend, Hierarchy: hierarchy, Flow: flow,
  Evidence: evidence, Decision: decision }
function layout(input, options = {}) {
  ensure(input?.type === 'Deck', 'root must be a Deck')
  arr(input.children, 1, 100, 'slides')
  const meta = { series: '技术评审', ...input.props, count: input.children.length }
  for (const k of ['title','source','series']) str(meta[k], k)
  const theme = options.theme || meta.theme || 'signal'
  ensure(Object.hasOwn(themes, theme), 'unknown theme: ' + theme)
  const slides = input.children.map(({ type, props, children }, i) => {
    ensure(types.includes(type), 'unknown component: ' + type)
    ensure(!children?.length, 'unexpected children of ' + type)
    str(props?.title, 'title')
    const s = new Page(type, props, i+1, meta, themes[theme], options)
    try {
      render[type](s, props)
      s.check()
    } catch (err) { throw Error('slide ' + (i+1) + ' ' + type + ' / ' + err.message, {cause: err}) }
    return s
  })
  const used = slides.map(s => s.asset?.slot).filter(Boolean)
  for (const slot of Object.keys(options.assets || {})) ensure(used.includes(slot), 'unknown asset slot: ' + slot)
  return { version: 1, unit: 'pt', width: W, height: H, theme, meta, slides }
}
module.exports = { h, ...tokens, layout, delta }
