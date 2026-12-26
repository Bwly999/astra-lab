import { parse, TYPES, SpellError, RULE_CAP } from './spells.js'
import { R, H, ORB, LEVELS, FREE, garden, customGarden, random } from './levels.js'

export const HZ = 90,
  DT = 1 / HZ,
  MAX_BODIES = 24
const BOUNCE = 0.29,
  GRAVITY = 14.65
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const defaults = () => ({ speed: 1, gravity: -1, shadows: false, magnet: 0, rules: [] })
const physical = () => ({
  radius: ORB,
  lift: null,
  bounce: BOUNCE,
  phase: false,
  wind: '',
  locked: false,
})
function body(id, color, x, z, y = ORB) {
  return { id, color, original: color, x, y, z, vx: 0, vy: 0, vz: 0, copy: false, ...physical() }
}
export function create(level = 0, seed = 83761, design = null) {
  if (
    !Number.isInteger(level) ||
    level < 0 ||
    level > FREE ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295
  )
    throw new SpellError('星庭编号或种子无效')
  if (design !== null && level !== FREE) throw new SpellError('故事星庭不能套用自制布局')
  const l = design !== null ? customGarden(seed, design) : level === FREE ? garden(seed) : LEVELS[level]
  return {
    level,
    seed,
    design: design === null ? null : JSON.parse(JSON.stringify(design)),
    sky: l.sky,
    rng: seed,
    tick: 0,
    strokes: 0,
    won: false,
    winTick: null,
    score: 0,
    ...defaults(),
    orbs: l.orbs.map((o, i) => body(i + 1, ...o)),
    gates: l.gates.map(([color, x, y, z], i) => ({ id: i, color, x, y, z, lit: false, near: false })),
    blocks: (l.blocks || []).map(([x, y, z, w, h, d]) => ({ x, y, z, w, h, d })),
    sync: !!l.sync,
    ordered: !!l.ordered,
    events: [],
  }
}
export function shade(b) {
  const d = Math.max(0, b.y - b.radius)
  let x = b.x + 0.6 * d,
    z = b.z + 0.2 * d
  const radius = 0.87 * b.radius,
    dist = Math.hypot(x, z),
    max = R - radius
  if (dist > max) {
    x *= max / dist
    z *= max / dist
  }
  return {
    id: b.id,
    x,
    y: radius,
    z,
    radius,
    vx: b.vx + 0.6 * b.vy,
    vy: 0,
    vz: b.vz + 0.2 * b.vy,
    color: 's',
    locked: true,
  }
}
function notify(s, type, o, extra) {
  if (s.events.length >= 128) {
    if (!['won', 'gate', 'cast', 'trigger'].includes(type)) return
    const index = s.events.findIndex((e) => ['impact', 'change', 'birth'].includes(e.type))
    if (index >= 0) s.events.splice(index, 1)
    else if (type !== 'won') return
  }
  s.events.push({ type, tick: s.tick, id: o?.id, x: o?.x, y: o?.y, z: o?.z, color: o?.color, ...extra })
}
function freeId(s) {
  for (let i = 1; i <= MAX_BODIES; i++) if (!s.orbs.some((b) => b.id === i)) return i
  return null
}
function stop(b) {
  b.vx = b.vy = b.vz = 0
}
function removeCopies(s) {
  s.orbs = s.orbs.filter((o) => !o.copy)
}
function subjects(s, who, ids = []) {
  if (who === 'all') return s.orbs.slice()
  if (who === 'self') return s.orbs.filter((b) => ids.includes(b.id))
  if (who[0] === '#') return s.orbs.filter((b) => b.id === Number(who.slice(1)))
  return s.orbs.filter((b) => b.color === who)
}
function perform(s, c, ids) {
  const { op, v, who } = c
  if (op === 'gravity' || op === 'flip') {
    s.gravity = op === 'gravity' ? v : s.gravity === 1 ? -1 : 1
    for (const b of s.orbs) b.lift = null
    notify(s, 'gravity', null, { dir: s.gravity })
  } else if (op === 'magnet' || op === 'shadows') s[op] = v
  else if (op === 'time') s.speed = v
  else if (op === 'clear') s.rules = []
  else if (op === 'restore') {
    Object.assign(s, defaults())
    removeCopies(s)
    for (const b of s.orbs) Object.assign(b, physical(), { color: b.original })
  } else if (op === 'unmirror') removeCopies(s)
  else if (op === 'spawn') {
    const i = freeId(s)
    if (i === null) {
      notify(s, 'limit')
      return
    }
    const a = random(s) * Math.PI * 2,
      r = 0.67 + random(s) * 2.7
    const o = body(i, v, Math.cos(a) * r, Math.sin(a) * r, 2.4 + random(s) * 1.7)
    o.vx = Math.sin(a) * 1.5
    o.vz = Math.cos(a) * 1.5
    s.orbs.push(o)
    notify(s, 'birth', o)
  } else {
    const targets = subjects(s, who, ids)
    if (!targets.length && !c.when) notify(s, 'missing', null, { who })
    for (const b of targets) {
      switch (op) {
        case 'wind':
        case 'phase':
        case 'bounce':
        case 'lift':
          b[op] = v
          break
        case 'jump':
          b.locked = false
          b.vy = 12.75
          break
        case 'lock':
          b.locked = v
          if (v) stop(b)
          break
        case 'brake':
          stop(b)
          break
        case 'color':
          b.color = v
          break
        case 'cycle':
          b.color = TYPES[(TYPES.indexOf(b.color) + 1) % 3]
          break
        case 'size':
          b.radius = ORB * v
          break
        case 'blink': {
          const p = shade(b)
          notify(s, 'warp', b)
          b.x = p.x
          b.z = p.z
          b.y = b.radius
          stop(b)
          clampInside(b)
          notify(s, 'warp', b)
          break
        }
        case 'veer': {
          const x = b.vx
          b.vx = -b.vz
          b.vz = x
          b.wind = { E: 'S', S: 'W', W: 'N', N: 'E' }[b.wind] || b.wind
          break
        }
        case 'mirror': {
          const i = freeId(s)
          if (i === null) {
            notify(s, 'limit')
            return
          }
          const clone = { ...b, id: i, x: -b.x, vx: -b.vx, copy: true }
          if (Math.abs(b.x) < b.radius)
            clone.x = b.x >= 0 ? b.x - 2.05 * b.radius : b.x + 2.05 * b.radius
          s.orbs.push(clone)
          notify(s, 'birth', clone)
          break
        }
      }
      if (!c.when || ['cycle', 'color', 'jump', 'phase'].includes(op)) notify(s, 'change', b, { op })
    }
  }
}
// Installing the same timer restarts it. No user input is evaluated as code.
function install(rules, c, tick) {
  const items = rules.filter((r) => r.c.label !== c.label)
  items.push({ c, next: tick + Math.round(c.delay * HZ), last: -999 })
  if (items.length > RULE_CAP) throw new SpellError('最多同时设置 12 条触发规则，可用「取消触发」清空')
  return items
}
export function cast(s, text) {
  const cmds = parse(text)
  // Validate capacity including intervening resets, before mutating any bodies.
  let rules = s.rules
  for (const c of cmds) {
    if (c.when) rules = install(rules, c, s.tick)
    if (c.op === 'clear' || c.op === 'restore') rules = []
  }
  for (const c of cmds) {
    if (c.when) s.rules = install(s.rules, c, s.tick)
    else perform(s, c)
  }
  s.strokes += cmds.length
  for (const b of s.orbs) clampInside(b)
  notify(s, 'cast', null, { label: cmds.map((c) => c.label).join(' + ') })
  return cmds
}
export function fling(s, id, vx, vy, vz) {
  const b = s.orbs.find((o) => o.id === id)
  if (!b || ![vx, vy, vz].every((n) => Number.isFinite(n) && Math.abs(n) <= 18)) return false
  Object.assign(b, { vx, vy, vz, locked: false })
  s.strokes++
  notify(s, 'fling', b)
  return true
}
function timers(s) {
  for (const r of s.rules) {
    const c = r.c
    if (!c.delay || s.tick < r.next) continue
    r.next += Math.round(c.delay * HZ)
    r.last = s.tick
    perform(s, c)
    notify(s, 'trigger', null, { label: c.label })
  }
  if (s.rules.some((r) => r.c.when === 'after' && r.last >= 0))
    s.rules = s.rules.filter((r) => r.c.when !== 'after' || r.last < 0)
}
// Events from a fixed step are coalesced by kind. This removes order dependence
// when a group hits the ceiling at once. Reactions cannot recursively fire.
function react(s, events) {
  for (const r of s.rules) {
    const ids = events[r.c.when]
    if (!ids || s.tick - r.last < 9) continue
    r.last = s.tick
    perform(s, r.c, ids)
    notify(s, 'trigger', null, { label: r.c.label })
  }
}
function contact(s, events, type, b, strength, other = null) {
  if (strength < 0.72) return
  const ids = (events[type] ||= [])
  ids.push(b.id)
  if (other) ids.push(other.id)
  notify(s, 'impact', b, { kind: type, strength })
}
function force(b, ax, ay, az) {
  if (b.locked) return
  b.vx += ax * DT
  b.vy += ay * DT
  b.vz += az * DT
}
function move(s, b) {
  if (b.locked) return
  let ax = 0,
    az = 0
  switch (b.wind) {
    case 'E':
      ax = 10.5
      break
    case 'W':
      ax = -10.5
      break
    case 'S':
      az = 10.5
      break
    case 'N':
      az = -10.5
      break
    case 'spin':
      ax = -b.z * 5 - b.x * 4.5 - b.vx * 0.96
      az = b.x * 5 - b.z * 4.5 - b.vz * 0.96
      break
    case 'in':
      ax = -b.x * 6.6 - b.vx * 3.25
      az = -b.z * 6.6 - b.vz * 3.25
      break
    case 'out':
      ax = b.x * 5
      az = b.z * 5
      break
  }
  force(b, ax, GRAVITY * (b.lift ?? s.gravity), az)
  b.vx = clamp(b.vx * 0.993, -16, 16)
  b.vz = clamp(b.vz * 0.993, -16, 16)
  b.vy = clamp(b.vy * 0.998, -17, 17)
  b.x += b.vx * DT
  b.y += b.vy * DT
  b.z += b.vz * DT
}
function attract(s) {
  for (let i = 0; i < s.orbs.length; i++) {
    const a = s.orbs[i]
    for (let j = i + 1; j < s.orbs.length; j++) {
      const b = s.orbs[j]
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz + 0.06)
      const f = (s.magnet * 19) / (d * (1 + 0.055 * d * d) * Math.sqrt(s.orbs.length / 2))
      force(a, dx * f, dy * f, dz * f)
      force(b, -dx * f, -dy * f, -dz * f)
    }
  }
}
function pair(s, ev, a, b, isShadow = false) {
  if (a.phase || b.phase || (a.locked && b.locked)) return
  let dx = a.x - b.x,
    dy = a.y - b.y,
    dz = a.z - b.z
  const total = a.radius + b.radius,
    d2 = dx * dx + dy * dy + dz * dz
  if (d2 >= total * total) return
  const d = Math.sqrt(d2)
  if (d < 1e-6) {
    dx = a.id < b.id ? -1 : 1
    dy = dz = 0
  } else {
    dx /= d
    dy /= d
    dz /= d
  }
  const ia = a.locked ? 0 : 1,
    ib = b.locked ? 0 : 1
  const gap = (total - d + 0.0001) / (ia + ib)
  a.x += dx * gap * ia
  a.y += dy * gap * ia
  a.z += dz * gap * ia
  b.x -= dx * gap * ib
  b.y -= dy * gap * ib
  b.z -= dz * gap * ib
  const v = dx * (a.vx - b.vx) + dy * (a.vy - b.vy) + dz * (a.vz - b.vz)
  if (v >= 0) return
  const e = isShadow ? 0.66 : Math.max(a.bounce, b.bounce)
  const impulse = (-(1 + e) * v) / (ia + ib)
  a.vx += dx * impulse * ia
  a.vy += dy * impulse * ia
  a.vz += dz * impulse * ia
  b.vx -= dx * impulse * ib
  b.vy -= dy * impulse * ib
  b.vz -= dz * impulse * ib
  contact(s, ev, isShadow ? 'shade' : 'bump', a, -v, isShadow ? null : b)
}

function reflect(s, ev, b, nx, ny, nz, kind = 'wall') {
  const v = b.vx * nx + b.vy * ny + b.vz * nz
  if (v >= 0) return
  const u = -v * (1 + (-v < 0.45 ? 0 : b.bounce))
  b.vx += nx * u
  b.vy += ny * u
  b.vz += nz * u
  contact(s, ev, kind, b, -v)
}
function block(s, ev, b, box) {
  if (b.phase || b.locked) return
  const x = b.x - box.x,
    y = b.y - box.y,
    z = b.z - box.z
  const { w, h, d } = box
  let nx = x - clamp(x, -w / 2, w / 2),
    ny = y - clamp(y, -h / 2, h / 2),
    nz = z - clamp(z, -d / 2, d / 2)
  const length = Math.hypot(nx, ny, nz)
  if (length >= b.radius) return
  let overlap = b.radius - length
  if (length > 0.00001) {
    nx /= length
    ny /= length
    nz /= length
  } else {
    // Materializing inside a crystal pushes through the nearest face.
    const a = w / 2 - Math.abs(x),
      c = h / 2 - Math.abs(y),
      e = d / 2 - Math.abs(z)
    const f = Math.min(a, c, e)
    overlap += f
    if (f === a) nx = x < 0 ? -1 : 1
    else if (f === c) ny = y < 0 ? -1 : 1
    else nz = z < 0 ? -1 : 1
  }
  b.x += nx * overlap
  b.y += ny * overlap
  b.z += nz * overlap
  reflect(s, ev, b, nx, ny, nz)
}
function clampInside(b) {
  b.y = clamp(b.y, b.radius, H - b.radius)
  const dist = Math.hypot(b.x, b.z),
    edge = R - b.radius
  if (dist > edge) {
    b.x *= edge / dist
    b.z *= edge / dist
  }
}
function bounds(s, ev, b) {
  if (b.y < b.radius) reflect(s, ev, b, 0, 1, 0, 'land')
  if (b.y > H - b.radius) reflect(s, ev, b, 0, -1, 0, 'top')
  const d = Math.hypot(b.x, b.z)
  if (d > R - b.radius) reflect(s, ev, b, -b.x / d, 0, -b.z / d)
  clampInside(b)
}
export function canLight(s, i) {
  return !s.ordered || i === 0 || s.gates[i - 1].lit
}
function check(s, ev, shades) {
  if (s.won) return
  const hits = []
  for (const g of s.gates) {
    if (g.lit || !canLight(s, g.id)) continue
    const source = g.color === 's' ? shades : s.orbs
    const hit = source.find((b) => {
      const dx = g.x - b.x,
        dy = g.y - b.y,
        dz = g.z - b.z
      return b.color === g.color && dx * dx + dy * dy + dz * dz < (0.46 + 0.37 * b.radius) ** 2
    })
    if (hit) hits.push([g, hit])
    g.near = !!hit
    if (s.ordered) break
  }
  if (!hits.length || (s.sync && hits.length < s.gates.length)) return
  for (const [g, b] of hits) {
    g.lit = true
    s.score++
    ;(ev.ring ||= []).push(b.id)
    notify(s, 'gate', g, { by: b.id })
  }
  if (s.score === s.gates.length) {
    s.won = true
    s.winTick = s.tick
    s.winningStrokes = s.strokes
    notify(s, 'won', hits[0][0])
  }
}
// Exactly one fixed world step. Time scaling belongs to the real-time driver.
export function step(s) {
  s.tick++
  const ev = {}
  timers(s)
  if (s.magnet) attract(s)
  const bodies = s.orbs
  for (const b of bodies) move(s, b)
  const shades = s.shadows ? bodies.map(shade) : []
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]
    for (let j = i + 1; j < bodies.length; j++) pair(s, ev, b, bodies[j])
    for (const p of shades) if (p.id !== b.id) pair(s, ev, b, p, true)
    for (const box of s.blocks) block(s, ev, b, box)
    bounds(s, ev, b)
  }
  react(s, ev)
  const rings = {}
  check(s, rings, shades)
  react(s, rings)
  // Late event actions such as grow/mirror must also respect the boundaries.
  if (s.rules.length) for (const b of s.orbs) clampInside(b)
}
