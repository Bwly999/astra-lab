// Blender and the runtime share a right-handed coordinate system. +Z is up.
// Facing angles increase from -Y toward +X. Screen Y grows down.
export const PI = Math.PI,
  TAU = 2 * PI,
  AZ = PI / 6,
  EL = (PI * 38) / 180
export const C = Math.cos(AZ),
  S = Math.sin(AZ),
  V = Math.sin(EL),
  U = Math.cos(EL)
export const ROOM = { w: 13.6, h: 12.1, offset: 1.23 }
export const BOUNDS = [-3.09, 4.12, -3.76, 2.86]

export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (t) => t * t * (3 - 2 * t)
export const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
export const vector = (a) => ({ x: Math.sin(a), y: -Math.cos(a) })
export const xy = ([x, y]) => ({ x, y })
export const depth = (p) => S * p.x - C * p.y

export function project(x, y, z = 0) {
  return { x: C * x + S * y, y: V * (S * x - C * y) - U * z }
}

export function unproject(x, y, z = 0) {
  const d = (y + U * z) / V
  return { x: C * x + S * d, y: S * x - C * d }
}

export function bounded({ x, y }) {
  return { x: clamp(x, BOUNDS[0], BOUNDS[1]), y: clamp(y, BOUNDS[2], BOUNDS[3]) }
}

export function tableAt(level, x, y, pad = 0) {
  return level.tables.find(
    ([cx, cy, w, h]) => Math.abs(x - cx) <= w / 2 + pad && Math.abs(y - cy) <= h / 2 + pad
  )
}

export function ground(level, x, y) {
  return tableAt(level, x, y)?.[4] || 0
}

// For a tap on a tabletop, the nearest visible surface wins.
export function pickGround(level, sx, sy) {
  let target = unproject(sx, sy)
  let d = depth(target)
  for (const [cx, cy, w, h, z] of level.tables) {
    const p = unproject(sx, sy, z)
    if (Math.abs(p.x - cx) <= w / 2 && Math.abs(p.y - cy) <= h / 2 && depth(p) > d) {
      target = p
      d = depth(p)
    }
  }
  return bounded(target)
}

export function relative(anchor, forward, side, z) {
  const { x, y } = vector(anchor.a)
  return { x: anchor.x + forward * x - side * y, y: anchor.y + forward * y + side * x, z }
}
