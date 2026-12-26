import { TAU, path, arc, sparkle, halo, disk, BRIGHT, PALETTE, glyph } from './paint.js'
import { random, R, H } from './levels.js'
import { canLight, shade } from './world.js'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export class Effects {
  constructor(view) {
    this.view = view
    this.rng = 31415
    this.motes = Array.from({ length: 172 }, () => [
      random(this),
      random(this),
      random(this),
      random(this),
    ])
    this.clear()
  }
  clear() {
    this.parts = []
    this.trails = new Map()
    this.kicks = {}
    this.ripples = []
    this.aim = null
  }
  squash(id) {
    return clamp(this.kicks[id] || 0, -0.3, 1)
  }
  burst(x, y, z, color, count = 16, force = 4, life = 0.8) {
    const rand = () => random(this)
    if (this.view.quiet) count = Math.floor(count * 0.19)
    if (this.view.light) count = Math.floor(count * 0.61)
    for (let i = 0; i < count; i++) {
      const a = rand() * TAU,
        k = (0.2 + 0.77 * rand()) * force
      const lifetime = life * (0.6 + rand() * 0.82)
      this.parts.push({
        x,
        y,
        z,
        color: i % 4 ? color : '#ffeeab',
        lifetime,
        l: lifetime,
        vx: k * Math.cos(a),
        vz: k * Math.sin(a),
        vy: force * (rand() - 0.18),
        r: 0.02 + rand() * 0.065,
        i,
      })
    }
    if (this.parts.length > 560) this.parts.splice(0, this.parts.length - 560)
  }
  ripple(x, y, z, color, size) {
    this.ripples.push({ x, y, z, color, life: 1, size })
    if (this.ripples.length > 35) this.ripples.shift()
  }
  event(e) {
    const { type, x, y, z, color, id } = e,
      ink = BRIGHT[color] || '#fff1c7'
    if (type === 'impact') {
      this.kicks[id] = Math.min(1, e.strength / 8)
      if (e.strength > 1.8) this.burst(x, y, z, ink, Math.ceil(e.strength * 0.78), 1.8, 0.27)
    } else if (type === 'gate') {
      this.burst(x, y, z, ink, 59, 4, 0.94)
      this.ripple(x, y, z, ink, 2.17)
    } else if (type === 'won') {
      for (let j = 0; j < 6; j++) {
        const a = (j * TAU) / 6
        this.burst(
          Math.cos(a) * R,
          0.28,
          Math.sin(a) * R,
          BRIGHT[['r', 'g', 'b'][j % 3]],
          31,
          6.34,
          1.65,
        )
      }
    } else if (type === 'gravity') {
      this.ripple(0, e.dir === 1 ? 0 : H, 0, '#fff1bd', 5.72)
      for (const b of this.view.s.orbs) this.burst(b.x, b.y, b.z, BRIGHT[b.color], 9, 1.83, 0.46)
    } else if (type === 'warp') {
      this.trails.delete(id)
      this.burst(x, y, z, '#deabff', 13, 3.72, 0.52)
      this.ripple(x, y, z, '#e8bcff', 0.93)
    } else if (type === 'change' || type === 'birth' || type === 'fling') {
      this.burst(x, y, z, ink, type === 'birth' ? 21 : 11, 2.37, 0.51)
      this.ripple(x, y, z, ink, 0.91)
    }
  }
  secret(id) {
    const item = { tree: this.view.crown, tower: this.view.orbit, whale: this.view.whale }[id]
    const p = item.position
    this.burst(
      p.x,
      p.y + (id === 'tree' ? 3.53 : 0),
      p.z,
      id === 'tree' ? '#ff914d' : '#ffe498',
      90,
      4.89,
      1.68,
    )
    this.ripple(p.x, p.y + (id === 'tree' ? 3.53 : 0), p.z, '#fff9cd', 2.76)
  }
  render(dt) {
    const v = this.view,
      t = v.clock,
      s = v.s,
      c = v.ink,
      w = v.width,
      h = v.height,
      unit = v.unit
    c.save()
    c.lineJoin = c.lineCap = 'round'
    const point = (x, y, z) => {
      const p = v.at(x, y, z)
      return [p.x, p.y]
    }
    // Gold leaf confetti, drifting stars and cloud dust.
    const loops = v.light ? 74 : v.quiet ? 50 : 172
    for (let i = 0; i < loops; i++) {
      const [k, x, y, z] = this.motes[i]
      if (i % 7 === 0) {
        const phase = k + v.flow * (0.065 + 0.04 * x)
        const a = phase - Math.floor(phase)
        const p = v.at(
          -4 + Math.sin(a * 7 + x * 29) * 1.12 + a * 2,
          3.97 - a * 4.21,
          -3.23 + z * 1.79 + a * 1.67,
        )
        c.save()
        c.translate(p.x, p.y)
        c.rotate(t * 1.5 + x * 57)
        c.globalAlpha = Math.min(1, Math.sin(a * Math.PI) * 2)
        const r = unit * (0.024 + 0.038 * y)
        const leaf = s.sky === 1 ? '#ff9fa4' : s.sky === 2 ? '#c9baff' : i % 3 ? '#ffc14f' : '#ff794e'
        path(
          c,
          [
            [0, -r],
            [r, 0],
            [0, r * 1.62],
            [-r * 0.35, 0],
          ],
          null,
          0,
          leaf,
          true,
        )
        c.restore()
      } else {
        const nx = (x + t * (0.002 + k * 0.004)) % 1,
          ny = 1 - ((y + t * (0.006 + 0.018 * z)) % 1)
        const bright = 0.43 + 0.36 * Math.sin(t * (0.82 + k * 1.5) + k * 25)
        const r = clamp(unit / 54, 0.72, 1.62) * (0.7 + k ** 2 * 1.43)
        c.globalAlpha = bright
        if (i % 9 === 0) {
          halo(c, nx * w, ny * h, r * 5, '#ffe7a8', 0.64)
          sparkle(c, nx * w, ny * h, r * 3.21)
        } else disk(c, nx * w, ny * h, r, i % 3 ? '#ffeaa9' : '#d4ffff')
      }
    }
    c.globalAlpha = 1
    if (s.gravity === 1) {
      // The inversion reveals the boundary at the ceiling. A projected ring
      // follows the camera and rising dust wraps at the same height as physics.
      const circle = []
      for (let i = 0; i <= 68; i++) {
        const a = (TAU * i) / 68
        circle.push(point(Math.cos(a) * R, H, Math.sin(a) * R))
      }
      c.save()
      c.setLineDash([unit * 0.19, unit * 0.28])
      c.lineDashOffset = -t * unit * 0.51
      path(c, circle, '#fff0c583', 1.13)
      c.restore()
      if (!v.quiet)
        for (let i = 0; i < 29; i++) {
          const [a, k, o] = this.motes[i],
            y = ((k + t * 0.46) % 1) * H
          const r = R * (0.83 + 0.18 * o),
            x = r * Math.cos(TAU * a),
            z = r * Math.sin(TAU * a)
          const p = v.at(x, y, z)
          c.globalAlpha = Math.sin((y / H) * Math.PI) * 0.76
          path(c, [[p.x, p.y], point(x, y - 0.23, z)], '#ffe9ad', 1.24)
          sparkle(c, p.x, p.y, unit * 0.058, '#fffae2')
        }
      c.globalAlpha = 1
    }
    // World-space trajectories. Store positions, so the trails follow camera motion.
    const ticks = s.tick
    for (const b of s.orbs) {
      let seq = this.trails.get(b.id)
      if (!seq) {
        seq = []
        this.trails.set(b.id, seq)
      }
      if (!seq.length || seq[seq.length - 1].t !== ticks) seq.push({ x: b.x, y: b.y, z: b.z, t: ticks })
      while (seq.length > 19 || (seq.length && ticks - seq[0].t > 40)) seq.shift()
      const p = v.pos(b),
        r = v.scaleAt(b) * b.radius
      const color = PALETTE[b.color],
        bright = BRIGHT[b.color]
      if (seq.length > 1 && !v.quiet && Math.hypot(b.vx, b.vy, b.vz) > 1.1) {
        const pts = seq.map((q) => point(q.x, q.y, q.z))
        const a = pts[0]
        if (Math.abs(a[0] - p.x) + Math.abs(a[1] - p.y) > r) {
          c.save()
          const g = c.createLinearGradient(a[0], a[1], p.x, p.y)
          g.addColorStop(0, color + '00')
          g.addColorStop(0.74, color + '9f')
          g.addColorStop(1, color + '12')
          c.globalCompositeOperation = 'lighter'
          path(c, pts, g, r * 0.43)
          path(c, pts, g, r * 0.105)
          for (let i = 1; i < pts.length; i += 4)
            disk(c, pts[i][0] + Math.cos(i) * r * 0.28, pts[i][1], r * 0.067, bright)
          c.restore()
        }
      }
      if (s.shadows) {
        const q = shade(b),
          rim = []
        for (let i = 0; i <= 20; i++) {
          const a = (i * TAU) / 20
          rim.push(
            point(q.x + Math.cos(a) * q.radius * 1.36, 0.046, q.z + Math.sin(a) * q.radius * 1.36),
          )
        }
        path(c, rim, '#d2a0ffb8', 1.7)
      }
      if (s.shadows && b.y > b.radius + 0.34) {
        const q = v.pos(shade(b))
        c.save()
        c.setLineDash([2, 6])
        path(
          c,
          [
            [p.x, p.y + r],
            [q.x, q.y],
          ],
          '#d2aeff99',
          1.6,
        )
        c.restore()
      }
      if (b.locked || v.selected === b.id) {
        arc(c, p.x, p.y, r * 1.51, b.locked ? '#d5ffff' : '#ffeaa3', 1.6, t, t + 2.69)
        arc(c, p.x, p.y, r * 1.51, b.locked ? '#d5ffff' : '#ffeaa3', 1.6, t + Math.PI, t + 5.83)
        sparkle(c, p.x, p.y - r * 1.54, 6, bright)
      }
    }
    if (s.magnet) {
      for (let i = 0; i < Math.min(s.orbs.length, 9); i++) {
        for (let j = i + 1; j < Math.min(s.orbs.length, 9); j++) {
          const a = v.pos(s.orbs[i]),
            b = v.pos(s.orbs[j])
          c.save()
          c.setLineDash([0.7, 8])
          c.lineDashOffset = t * 17 * s.magnet
          const col = s.magnet > 0 ? '#abffd5ac' : '#ffc1a8b0'
          path(
            c,
            [
              [a.x, a.y],
              [b.x, b.y],
            ],
            col,
            2,
          )
          c.restore()
        }
      }
    }
    for (const b of s.blocks) {
      const p = v.pos(b)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.sin(t) * 0.1)
      sparkle(c, 0, 0, clamp(unit * 0.19, 6, 14), '#eaffff', 0.72)
      c.restore()
    }
    const active = s.gates.filter((g) => g.lit)
    if (active.length > 1) {
      path(
        c,
        active.map((g) => point(g.x, g.y, g.z)),
        '#ffed9bbb',
        1.4,
      )
    }
    for (const g of s.gates) {
      const p = v.pos(g),
        k = v.scaleAt(g),
        bright = BRIGHT[g.color]
      const available = canLight(s, g.id)
      if (!available) {
        if (s.ordered) {
          // Keep inactive gate numbers off the face of a waiting familiar.
          let bx = p.x,
            by = p.y
          for (const b of s.orbs) {
            const q = v.pos(b)
            const clearance = v.scaleAt(b) * b.radius * 1.15 + 12
            if (Math.hypot(p.x - q.x, p.y - q.y) >= clearance) continue
            const dir = p.x < v.width * 0.5 ? -1 : 1
            bx = q.x + dir * clearance
            by = q.y - 0.45 * clearance
            break
          }
          disk(c, bx, by, 11, '#101c39ed')
          arc(c, bx, by, 11, bright, 1.35)
          c.fillStyle = '#ffefcd'
          c.font = 'bold 13px serif'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.fillText(g.id + 1, bx, by + 0.7)
        }
        continue
      }
      if (g.lit) {
        disk(c, p.x, p.y, k * 0.26, '#164c55c7')
        path(
          c,
          [
            [p.x - 0.115 * k, p.y],
            [p.x - 0.034 * k, p.y + 0.08 * k],
            [p.x + 0.14 * k, p.y - 0.112 * k],
          ],
          '#ffffbf',
          2.07,
        )
        continue
      }
      if (g.y > 0.95) {
        const q = v.at(g.x, 0.03, g.z)
        c.save()
        c.setLineDash([2, 6])
        c.lineDashOffset = -t * 16
        path(
          c,
          [
            [q.x, q.y],
            [p.x, p.y + 0.69 * k],
          ],
          bright + '75',
          1.4,
        )
        c.restore()
      }
      for (let i = 0; i < 11; i++) {
        const a = t * (i % 2 ? 0.58 : -0.38) + (TAU * i) / 11
        const x = p.x + k * Math.cos(a) * (0.96 + Math.sin(t + i) * 0.089)
        const y = p.y + k * Math.sin(a) * (0.94 + Math.sin(t + i) * 0.111)
        sparkle(c, x, y, k * (i % 3 ? 0.044 : 0.086), bright, 0.64)
      }
      if (g.near && s.sync) arc(c, p.x, p.y, 0.91 * k, '#fefac3', 2.56)
    }
    if (!s.strokes && s.level === 0) {
      const a = v.pos(s.orbs[0]),
        b = v.pos(s.gates[0]),
        r = v.scaleAt(s.orbs[0])
      for (let i = 0; i < 3; i++) {
        const k = (i / 3 + t * 0.44) % 1
        const y = a.y - r * 0.76 + (b.y - a.y + 1.58 * r) * k
        const x = a.x + (b.x - a.x) * k
        c.globalAlpha = Math.sin(k * Math.PI) * 0.89
        path(
          c,
          [
            [x - 0.089 * r, y + 0.049 * r],
            [x, y - 0.024 * r],
            [x + 0.089 * r, y + 0.049 * r],
          ],
          '#fff4be',
          2.13,
        )
      }
      c.globalAlpha = 1
    }
    for (const r of this.ripples) {
      r.life -= dt * 1.57
      if (r.life <= 0) continue
      const p = v.pos(r),
        rad = r.size * v.scaleAt(r) * (1 - r.life ** 3)
      c.globalAlpha = r.life * 0.85
      arc(c, p.x, p.y, rad, r.color, r.life * 2.6)
    }
    this.ripples = this.ripples.filter((p) => p.life > 0)
    c.globalAlpha = 1
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (const p of this.parts) {
      p.l -= dt
      if (p.l <= 0) continue
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= dt * 4.4
      const q = v.pos(p),
        r = unit * p.r
      c.globalAlpha = Math.min(1, (2.3 * p.l) / p.lifetime)
      if (p.i % 3 === 0) {
        halo(c, q.x, q.y, r * 3.19, p.color, 0.63)
        sparkle(c, q.x, q.y, r * 1.7, p.color)
      } else disk(c, q.x, q.y, r * 0.53, p.color)
    }
    this.parts = this.parts.filter((p) => p.l > 0)
    c.restore()
    if (this.aim) {
      const { a, b, points } = this.aim
      path(
        c,
        [
          [a.x, a.y],
          [b.x, b.y],
        ],
        '#ffefb288',
        2,
      )
      for (let i = 0; i < points.length; i++) {
        const q = v.pos(points[i])
        disk(c, q.x, q.y, i % 3 ? 2.1 : 3.35, '#fff7d5')
      }
      arc(c, b.x, b.y, 13, '#fff4c2', 2)
    }
    for (const id of Object.keys(this.kicks)) {
      this.kicks[id] *= Math.exp(-dt * 12)
      if (this.kicks[id] < 0.01) delete this.kicks[id]
    }
    c.restore()
  }
}
