import {
  PI,
  TAU,
  AZ,
  V,
  ROOM,
  clamp,
  lerp,
  smooth,
  diff,
  depth,
  distance,
  relative,
  project,
  unproject,
  pickGround,
  vector,
  ground
} from './geometry.mjs'
import { shotPlan, shotPoint, BOX_BONUS, CONTACT_RADIUS } from './simulation.mjs'

const INK = '#49302b',
  MILK = '#fffae9',
  JADE = '#08796e',
  RED = '#e14136'
const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'
const viewIndex = (a, count) => (Math.round((((a - AZ) % TAU) * count) / TAU) + count) % count
const viewAngle = (a, n) => AZ + (viewIndex(a, n) * TAU) / n
const proj = (p) => project(p.x, p.y, p.z || 0)
const point = (x, y, z) => ({ x, y, z })

function path(ctx, pts, close = true) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  if (close) ctx.closePath()
}
function circle(ctx, x, y, r, color, ry = r) {
  ctx.beginPath()
  ctx.ellipse(x, y, r, ry, 0, 0, TAU)
  ctx.fillStyle = color
  ctx.fill()
}
function line(ctx, pts, w, color) {
  path(ctx, pts, false)
  ctx.lineWidth = w
  ctx.strokeStyle = color
  ctx.stroke()
}
function star(ctx, x, y, r, color, rot = 0) {
  const pts = []
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + rot
    const d = i % 2 ? r * 0.32 : r
    pts.push({ x: x + d * Math.cos(a), y: y + d * 1.2 * Math.sin(a) })
  }
  path(ctx, pts)
  ctx.fillStyle = color
  ctx.fill()
}

// Reuse the soft contact shadows on the floor, paws, boxes and toys.
const discs = new Map()
function halo(ctx, p, r, color, opacity = 1, ratio = V) {
  if (!discs.has(color)) {
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 144
    const paint = stamp.getContext('2d')
    const gradient = paint.createRadialGradient(72, 72, 0, 72, 72, 72)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.49, color + '97')
    gradient.addColorStop(1, color + '00')
    paint.fillStyle = gradient
    paint.fillRect(0, 0, 144, 144)
    discs.set(color, stamp)
  }
  const alpha = ctx.globalAlpha
  ctx.globalAlpha = alpha * opacity
  ctx.drawImage(discs.get(color), p.x - r, p.y - r * ratio, 2 * r, 2 * r * ratio)
  ctx.globalAlpha = alpha
}

function ellipse(ctx, p, r, col, width = 0.034) {
  ctx.beginPath()
  ctx.ellipse(p.x, p.y, r, r * V, 0, 0, TAU)
  ctx.lineWidth = width
  ctx.strokeStyle = col
  ctx.stroke()
}

function text(ctx, str, x, y, size, color, stroke, thick = 0.055) {
  // Draw at a 100x text size to avoid subpixel font quantization on WebKit.
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(0.01, 0.01)
  ctx.font = '900 ' + Math.round(size * 100) + 'px ' + FONT
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = thick * 100
    ctx.strokeText(str, 0, 0)
  }
  ctx.fillStyle = color
  ctx.fillText(str, 0, 0)
  ctx.restore()
}

export function actorAtlas(images, data) {
  const atlas = {}
  for (const id of ['cat', 'tao', 'toys']) {
    const { frames, px } = data[id]
    for (const key of Object.keys(frames)) atlas[key] = { img: images[id], px, frames: frames[key] }
  }
  return atlas
}

export class Scene {
  constructor(canvas, back, atlas) {
    this.canvas = canvas
    this.back = back
    this.ctx = canvas.getContext('2d')
    this.atlas = atlas
    this.fx = []
    this.t = 0
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    const w = rect.width,
      h = rect.height
    if (!w || !h) return
    const dpr = Math.min(2.4, window.devicePixelRatio || 1, Math.sqrt(2360000 / (w * h)))
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.dpr = dpr
    const portrait = h > w * 0.93 && w < 760
    const unit = (this.unit = Math.min(w / (portrait ? 13.16 : 13.62), h / 11.64))
    this.cx = w / 2
    this.cy = h / 2 + unit * ROOM.offset
    this.back.style.width = unit * ROOM.w + 'px'
    this.back.style.height = unit * ROOM.h + 'px'
    this.back.style.left = this.cx - unit * ROOM.w * 0.5 + 'px'
    this.back.style.top = this.cy - unit * (ROOM.offset + ROOM.h * 0.5) + 'px'
  }

  reset(run, img) {
    this.run = run
    this.aim = null
    this.fx = []
    this.t = this.shake = 0
    this.back.src = img.src
    this.resize()
  }

  sprite(key, p, k = 0, scale = 1, rotation = 0, sx = 1, sy = 1) {
    const { img, frames, px } = this.atlas[key]
    const [x, y, w, h, l, t, z] = frames[k]
    const pos = project(p.x, p.y, (p.z || 0) + z * scale)
    const size = scale / px
    const ctx = this.ctx
    ctx.save()
    ctx.translate(pos.x, pos.y)
    if (rotation) ctx.rotate(rotation)
    ctx.scale(size * sx, size * sy)
    ctx.drawImage(img, x, y, w, h, l, t, w, h)
    ctx.restore()
  }

  screen(p) {
    const rect = this.canvas.getBoundingClientRect()
    const q = proj(p)
    return { x: q.x * this.unit + this.cx + rect.left, y: q.y * this.unit + this.cy + rect.top }
  }

  pick(clientX, clientY, moveOnly = false) {
    const rect = this.canvas.getBoundingClientRect()
    const x = (clientX - rect.left - this.cx) / this.unit
    const y = (clientY - rect.top - this.cy) / this.unit
    const r = this.run
    let next = { kind: 'point', p: pickGround(r.level, x, y) }
    let dist = Infinity
    if (moveOnly) return next
    for (const b of r.boxes) {
      const p = project(b.x, b.y, 0.5)
      const d = Math.hypot(p.x - x, (p.y - y) * 1.19)
      if (d < 1.01 && d < dist) {
        dist = d
        next = { kind: 'box', p: b }
      }
    }
    for (const toy of r.toys) {
      if (toy.bin) continue
      const p = project(toy.x, toy.y, toy.z + 0.339)
      const d = Math.hypot(p.x - x, p.y - y)
      const ready = toy.state === 'ready'
      const weight = d + (ready ? 0 : 0.263)
      if (d < Math.max(ready ? 0.698 : 0.492, (ready ? 20 : 14) / this.unit) && weight < dist) {
        dist = weight
        next = { kind: 'toy', p: toy }
      }
    }
    return next
  }

  aimAt(pointer, x, y) {
    const toy = pointer.toy
    if (!this.run.toys.includes(toy) || toy.bin) return null
    const dx = x - pointer.startX,
      dy = y - pointer.startY
    if (Math.hypot(dx, dy) < 11) return null
    const aim = unproject(dx / this.unit, dy / this.unit)
    for (const b of this.run.boxes) {
      const p = this.screen({ ...b, z: 0.5 })
      if (Math.hypot(p.x - x, (p.y - y) * 1.06) < Math.max(this.unit * 1.04, 23)) {
        aim.box = b
        aim.x = b.x - toy.x
        aim.y = b.y - toy.y
        break
      }
    }
    return { toy, aim }
  }

  drawAim() {
    const a = this.aim || this.run.target
    if (!a?.aim || a.toy.bin || !this.run.toys.includes(a.toy)) return
    const ctx = this.ctx,
      plan = shotPlan(a.toy, a.aim)
    const arc = []
    for (let i = 0; i <= 32; i++) {
      const p = shotPoint(a.toy, plan, i / 32)
      arc.push(project(p.x, p.y, p.z + 0.295))
    }
    const lock = !!a.aim.box
    const end = arc[32]
    const color = lock ? JADE : '#c25f1b'
    ctx.save()
    ctx.globalAlpha = this.aim ? 1 : 0.78
    ctx.setLineDash([0.126, 0.167])
    ctx.lineDashOffset = -0.59 * this.t
    line(ctx, arc, 0.107, color)
    line(ctx, arc, 0.057, MILK)
    ctx.setLineDash([])
    if (lock) {
      const p = proj(a.aim.box)
      ellipse(ctx, p, 0.991, JADE, 0.114)
      ellipse(ctx, p, 0.991, MILK, 0.052)
      this.marker(end.x, end.y - 0.267)
      if (!a.toy.bonusPaid) text(ctx, '+' + BOX_BONUS, end.x, end.y - 0.66, 0.373, color, MILK, 0.093)
    } else {
      circle(ctx, end.x, end.y, 0.163, color)
      circle(ctx, end.x, end.y, 0.102, MILK)
    }
    ctx.restore()
  }

  // The set is a single baked image. Clip lower limbs and toys against the
  // tabletop polygons before drawing them to keep the contact edge intact.
  clipBehind(p) {
    const ctx = this.ctx
    for (const [cx, cy, w, d, z, style] of this.run.level.tables) {
      if ((p.z || 0) >= z - 0.07 || (p.x >= cx - w / 2 && p.y <= cy + d / 2)) continue
      const q = proj(p)
      const c = project(cx, cy, z)
      if (q.y < c.y - 2 || Math.abs(q.x - c.x) > w / 2 + d / 2 + 1) continue
      const a = cx - w / 2 + 0.045,
        b = cx + w / 2 - 0.045,
        u = cy + d / 2 - 0.045,
        v = cy - d / 2 + 0.045
      const apron = ['island', 'vanity', 'files', 'pouf', 'bed'].includes(style) ? 0.11 : z - 0.241
      const pts = [
        project(a, u, z),
        project(b, u, z),
        project(b, u, apron),
        project(b, v, apron),
        project(a, v, apron),
        project(a, v, z)
      ]
      path(ctx, pts)
      ctx.rect(-18, -18, 36, 36)
      ctx.clip('evenodd')
    }
  }

  // Both the angular cone and the small contact zone around the owner's
  // feet use the same ground-space dimensions as Run.patrol().
  drawFan() {
    const ctx = this.ctx,
      run = this.run,
      o = run.owner
    if (!run.watching && !run.warning) return
    const danger = run.watching,
      a = o.a,
      f = run.fan
    const tint = danger ? '#f13332' : '#ffab14'
    const p = proj(o)
    ctx.save()
    path(
      ctx,
      [
        [-3.37, -4.21],
        [4.68, -4.21],
        [4.68, 3.22],
        [-3.37, 3.22]
      ].map((v) => project(...v))
    )
    ctx.clip()
    circle(ctx, p.x, p.y, CONTACT_RADIUS, tint + '63', CONTACT_RADIUS * V)
    ellipse(ctx, p, CONTACT_RADIUS, tint + 'df', 0.038)
    const pts = [p]
    for (let i = 0; i <= 42; i++) {
      const t = a - f + (2 * f * i) / 42
      const d = vector(t)
      pts.push(project(o.x + 12 * d.x, o.y + 12 * d.y))
    }
    path(ctx, pts)
    const g = ctx.createRadialGradient(p.x, p.y, 0.03, p.x, p.y, 8)
    g.addColorStop(0, tint + (danger ? '97' : '74'))
    g.addColorStop(0.6, tint + (danger ? '55' : '40'))
    g.addColorStop(1, tint + '23')
    ctx.fillStyle = g
    ctx.fill()
    if (!danger) ctx.setLineDash([0.112, 0.096])
    ctx.lineWidth = 0.038
    ctx.strokeStyle = tint + 'e3'
    ctx.stroke()
    ctx.setLineDash([])
    ctx.clip()
    if (danger) {
      for (let i = 0; i < 4; i++) {
        const t = (this.t * 0.379 + i * 0.25) % 1
        ellipse(ctx, p, t * 9, '#fff3b065', 0.019)
      }
    }
    ctx.restore()
    if (o.lure) {
      const aim = proj(o.lure)
      for (let i = 0; i < 2; i++) {
        const t = (this.t * 1.56 + 0.5 * i) % 1
        ctx.save()
        ctx.globalAlpha = 1 - t
        ellipse(ctx, aim, 0.21 + t * 0.84, MILK, 0.055)
        ctx.restore()
      }
    }
  }

  drawTarget() {
    const r = this.run,
      q = r.target
    if (!q) return
    const ctx = this.ctx
    const a = proj(r.cat)
    const goal = q.toy || q.point
    const z = q.toy ? q.toy.z : ground(r.level, goal.x, goal.y)
    const b = project(goal.x, goal.y, z + 0.016)
    const n = Math.floor(distance(a, b) / 0.228)
    for (let i = 1; i < n; i++) {
      const f = (i + ((this.t * 2) % 1)) / n
      circle(ctx, lerp(a.x, b.x, f), lerp(a.y, b.y, f), 0.047, '#fffbe5de', 0.036)
    }
    if (q.kind === 'walk') {
      ellipse(ctx, b, 0.22 + Math.sin(this.t * 6) * 0.055, MILK, 0.052)
      circle(ctx, b.x, b.y, 0.068, MILK, 0.049)
    }
  }

  drawToy(t) {
    const ctx = this.ctx,
      r = this.run
    const ready = t.state === 'ready'
    const active = r.target?.toy === t || r.cat.swat?.toy === t
    const p = project(t.x, t.y, ready ? t.z : 0)
    ctx.save()
    if (!ready) this.clipBehind(t)
    halo(ctx, p, ready ? 0.605 : 0.571, '#71371a', ready ? 0.48 : 0.43 / (1 + 0.7 * t.z))
    if (ready) {
      const size = 0.528 + Math.sin(this.t * 4 + t.id) * 0.026
      const linked = r.rule === 'pair' && t.kind === 'daisy' && r.pairLeft > 0
      halo(ctx, p, 0.82, linked ? '#ff8168' : '#ffdd4b', 0.42)
      ellipse(ctx, p, size, active ? '#f88517' : '#ffbb2a', 0.082)
      ellipse(ctx, p, size + 0.025, active ? MILK : '#fff8d6', active ? 0.066 : 0.041)
      if (linked) ellipse(ctx, p, size + 0.139, RED, 0.044)
    }
    const squash = t.squash
    this.sprite(t.kind, t, 0, 1.029, t.angle, 1 + squash * 0.16, 1 - squash * 0.26)
    if (ready) {
      const bob = 0.052 * Math.sin(3 * this.t + t.id * 2.1)
      const dir = t.id % 2 === 0 ? 1 : -1
      const x = p.x + 0.409 * dir,
        y = p.y - 0.651 + bob
      star(ctx, x, y, 0.151, '#c67416')
      star(ctx, x, y - 0.028, 0.139, '#fff7d2')
      star(ctx, x, y - 0.028, 0.084, '#ffb708')
      if (active) this.marker(p.x, p.y - 1.03 + bob)
    }
    ctx.restore()
  }

  marker(x, y) {
    const ctx = this.ctx
    const pts = [point(x - 0.144, y, 0), point(x + 0.144, y, 0), point(x, y + 0.142, 0)]
    path(ctx, pts)
    ctx.strokeStyle = MILK
    ctx.lineWidth = 0.092
    ctx.stroke()
    ctx.fillStyle = '#ff7651'
    ctx.fill()
  }

  drawBox(b) {
    const ctx = this.ctx,
      r = this.run
    const p = proj(b),
      c = r.cat,
      full = r.hidden && b === c.box
    halo(ctx, p, 1.118, '#743e23', 0.49)
    if (r.needBox || r.target?.point === b) {
      ellipse(ctx, p, 1.024 + 0.04 * Math.sin(6 * this.t), MILK, 0.058)
      this.marker(p.x, p.y - 1.67 + Math.sin(this.t * 4) * 0.089)
    }
    this.sprite('box0', b)
    const packed = r.toys.filter((t) => t.bin === b)
    for (let i = Math.max(0, packed.length - 2); i < packed.length; i++) {
      const t = packed[i],
        side = i % 2 ? 1 : -1
      this.sprite(t.kind, point(b.x + side * 0.149, b.y, 0.308 + 0.062 * i), 0, 0.81, 0.237 * side)
    }
    if (full) {
      if (c.action === 'box') {
        const rise = 0.11 * Math.sin(2.1 * this.t)
        const head = point(b.x, b.y, 0.727 + rise)
        const blink = this.blink()
        this.sprite(blink ? 'facesleep' : 'facenormal', head, blink ? 6 : 0, 0.82, 0.093)
      } else this.drawCat(true)
    }
    this.sprite('box1', b, 0, 1, full && c.timer < 0.293 ? 0.023 * Math.sin(c.timer * 42) : 0)
  }

  drawTail(c, a, walk, second) {
    // Sample a continuously flexed spine in 3D. Render the distant half first
    // when the kitten faces away so the tail can pass in front of the body.
    const front = Math.cos(a - AZ) < -0.12
    if (second !== front) return
    const ctx = this.ctx
    const pts = []
    const turn = Math.sin(a - AZ)
    const wave = Math.sin(this.t * 3.05 + c.step * 0.179)
    const anchor = { ...c, a }
    const rest = this.run.innocent ? smooth(clamp(c.timer * 3.4)) : 0
    let tip
    for (let i = 0; i <= 38; i++) {
      const t = i / 38
      const curl = Math.sin(PI * 0.72 * t)
      const side = (0.59 + 0.46 * wave) * t + 0.149 * Math.sin(t * PI + this.t * 2.1) * curl
      const y = -0.393 - (0.583 + 0.387 * walk) * curl - 0.208 * t
      const z = 0.467 + 0.944 * t - 0.211 * walk * t + 0.137 * Math.sin(PI * 2 * t + 0.6) * t
      // While posing, curl the tail along the floor and twitch its tip.
      tip = relative(
        anchor,
        lerp(y, -0.413 - 0.3 * Math.sin(PI * t) + t ** 2, rest),
        lerp(side + 0.16 * turn, 0.914 * Math.sin(1.99 * t) + 0.089 * wave * t, rest),
        c.z + lerp(z, 0.42 - 0.172 * t + 0.138 * wave * t ** 3, rest)
      )
      pts.push(proj(tip))
    }
    const paint = (spine, palette) => {
      const shades = [
        [0.258, 0],
        [0.236, -0.009],
        [0.164, -0.039],
        [0.076, -0.071]
      ]
      for (let i = 0; i < shades.length; ++i) {
        const [width, dy] = shades[i]
        ctx.save()
        ctx.translate(-dy * 0.22, dy)
        line(ctx, spine, width, palette[i])
        ctx.restore()
      }
    }
    ctx.save()
    paint(pts, ['#c96326', '#ea7f37', '#fa9f59', '#ffba89'])
    ctx.lineCap = 'butt'
    for (const i of [7, 16, 25]) paint(pts.slice(i, i + 5), ['#be4c21', '#d8602c', '#e47143', '#f79065'])
    paint(pts.slice(33), ['#d8b896', '#eedbc5', '#f9ecda', '#fff7ea'])
    ctx.restore()
    this.sprite('tip2', tip, 0, 0.86)
  }

  blink() {
    const t = (this.t + 1.65) % 4.18
    return t < 0.125 || (t > 0.27 && t < 0.352)
  }

  drawCat(entering = false) {
    const ctx = this.ctx,
      r = this.run,
      c = r.cat
    const sit = r.innocent
    const up = c.z
    const anim = this.t
    const walk = clamp(c.walk)
    const phase = c.step
    const hopping = !!c.jump
    const a = viewAngle(c.a, 24)
    const step = walk * 0.061 * Math.sin(phase * 2)
    const breath = 0.025 * Math.sin(anim * 3.745)
    const duck = c.landing * 0.141
    const reach = c.swat ? Math.sin(PI * Math.min(1, c.swat.t / 0.287)) : 0
    const scale = sit ? 0.902 : 1
    const z = up + step + breath - duck
    ctx.save()
    if (!entering) this.clipBehind(c)
    const here = r.footing(c.x, c.y)
    const p = project(c.x, c.y, here)
    const origin = { ...c, a }
    if (!entering) {
      const height = Math.max(0, up - here)
      halo(ctx, p, 0.939, '#552818', 0.49 / (1 + 0.67 * height))
      if (height < 0.2 && !hopping) {
        for (const side of [-1, 1])
          for (const stride of [-0.32, 0.435]) {
            const foot = relative(origin, stride, side * (sit ? 0.218 : 0.28), here)
            if (r.footing(foot.x, foot.y) === here)
              halo(ctx, proj(foot), 0.294, '#552818', 0.52 - 0.21 * walk)
          }
      }
      if (r.danger || sit) ellipse(ctx, p, 0.676, sit ? '#80ffe3' : '#ff6340', 0.067)
    }
    this.drawTail(c, a, walk, false)
    for (const back of [true, false]) {
      for (const s of [-1, 1]) {
        const pass = Math.cos(a - AZ) > 0 === back
        const front = !pass
        const f = front ? 1 : -1
        const nearest = s * Math.sin(a - AZ) < 0
        const swing = Math.sin(phase + (s * f < 0 ? PI : 0))
        const foot = relative(
          origin,
          (front ? 0.442 : -0.315) + walk * 0.202 * swing + (front ? reach * 0.47 : 0),
          s * (sit ? 0.218 : 0.28),
          up + 0.123 + Math.max(0, Math.cos(phase) * s * f) * 0.174 * walk
        )
        if (hopping || entering) {
          foot.z += 0.057
          foot.y += 0.029
        }
        if (front && s < 0) foot.z += 0.48 * reach
        const joint = relative(origin, front ? 0.235 : -0.273, s * 0.226, z + 0.444)
        const draw = () => {
          const pathParts = [proj(joint), proj(foot)]
          line(ctx, pathParts, 0.226, front ? '#f0d6b8' : '#f4a252')
          this.sprite(
            front && s < 0 && reach > 0.35 ? 'beans' : 'toe',
            foot,
            front && s < 0 && reach > 0.35 ? 0 : viewIndex(a, 8),
            reach && front ? 1.22 : 0.992
          )
        }
        if (back || !nearest || !reach) draw()
        else this.frontPaw = draw
      }
      if (back) {
        const body = relative(origin, reach * 0.077, 0, z)
        this.sprite('body', body, viewIndex(a, 24), scale, step * 0.46, 1 + duck * 0.411, 1 - duck * 0.461)
      }
    }
    const head = relative(
      origin,
      (sit ? 0.28 : 0.434) + 0.15 * reach,
      0,
      z + (sit ? 1.119 : 1.121) + 0.045 * reach
    )
    const hAngle = c.a + (walk < 0.12 && !sit && !c.swat?.toy ? Math.sin(0.918 * anim) * 0.182 : 0)
    const rel = Math.round((diff(AZ, hAngle) * 24) / TAU)
    let face = 'facenormal',
      k = viewIndex(hAngle, 24)
    if (sit && Math.abs(rel) <= 3) {
      face = 'facehappy'
      k = rel + 3
    } else if (r.danger && Math.abs(rel) <= 2) {
      face = 'facewide'
      k = rel + 2
    } else if (this.blink() && Math.abs(rel) <= 6) {
      face = 'facesleep'
      k = rel + 6
    }
    this.sprite(
      face,
      head,
      k,
      1.03,
      (sit ? -0.193 : 0.041 * Math.sin(anim * 2.63)) + step * 0.66 - reach * 0.142
    )
    this.drawTail(c, a, walk, true)
    if (this.frontPaw) {
      this.frontPaw()
      this.frontPaw = null
    }
    ctx.restore()
    if (!entering) {
      const hp = proj(head)
      if (sit) {
        const hue = r.inSight ? '#f94867' : '#ff8660'
        this.heart(hp.x + 0.55, hp.y - 0.676 + Math.sin(this.t * 4) * 0.048, 0.12, hue)
      } else if (r.danger) {
        text(ctx, '!', hp.x + 0.575, hp.y - 0.681, 0.462, RED, MILK, 0.097)
      }
    }
  }

  heart(x, y, s, col) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    ctx.beginPath()
    ctx.moveTo(0, 0.995)
    ctx.bezierCurveTo(-2.064, -0.133, -0.68, -1.842, 0, -0.751)
    ctx.bezierCurveTo(0.68, -1.842, 2.064, -0.133, 0, 0.995)
    ctx.strokeStyle = MILK
    ctx.lineWidth = 0.325
    ctx.stroke()
    ctx.fillStyle = col
    ctx.fill()
    ctx.restore()
  }

  drawOwner() {
    const r = this.run,
      o = r.owner,
      walk = o.stage === 'walk'
    const reading = o.stage === 'read' || walk
    const ctx = this.ctx,
      k = viewIndex(o.a, 16)
    const a = viewAngle(o.a, 16)
    const lift = walk ? Math.sin(o.stride * 2) * 0.043 : 0.02 * Math.sin(this.t * 2.68)
    ctx.save()
    this.clipBehind(o)
    halo(ctx, proj(o), 0.834, '#4c2720', 0.557)
    const origin = { ...o, a }
    for (const sign of [-1, 1]) {
      const s = walk ? Math.sin(o.stride) * sign : 0
      const leg = relative(
        origin,
        s * 0.236,
        0.149 * sign,
        walk ? Math.max(0, Math.cos(o.stride) * sign) * 0.17 : 0
      )
      this.sprite('shoe', leg, k, 0.954, walk ? -0.168 * s * Math.sin(a - AZ) : 0)
    }
    this.sprite(reading ? 'book' : 'tao', point(o.x, o.y, lift), k, 0.954)
    const h = relative(origin, reading ? 0.12 : 0.053, 0, 1.951 + lift - (reading ? 0.073 : 0))
    this.sprite('specs', h, viewIndex(o.a, 24), 0.959, reading ? 0.095 : 0.041 * Math.sin(this.t * 3.3))
    ctx.restore()
    if (r.warning || r.watching) {
      const p = proj(h)
      text(
        ctx,
        r.warning ? '?' : '!',
        p.x + 0.552,
        p.y - 0.648,
        0.59,
        r.warning ? '#d37213' : RED,
        MILK,
        0.104
      )
    }
  }

  effects(e) {
    const put = (type, p, extra = {}) =>
      this.fx.push({ type, x: p.x, y: p.y, z: p.z || 0, t: 0, d: 0.625, ...extra })
    if (e.type === 'smack') {
      const t = e.toy
      const cols = ['#ffe668', '#ff674a', '#fffdda', '#64dac0']
      for (let i = 0; i < (this.reduced ? 3 : 12); i++) {
        const a = (i * TAU) / 12,
          speed = 1.45 + Math.random() * 2
        put('spark', t, {
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          vz: 2.1 + Math.random() * 2,
          z: t.z + 0.36,
          col: cols[i % 4],
          size: 0.04 + 0.053 * Math.random(),
          d: 0.47 + 0.24 * Math.random(),
          sheet: t.kind === 'paper' || t.kind === 'pillow' || t.kind === 'cushion'
        })
      }
      if (e.points) put('points', t, { str: '+' + e.points, d: 0.93 })
      if (!this.reduced) this.shake = 0.081
    }
    if (e.type === 'call') put('meow', this.run.cat, { d: 0.893 })
    if (e.type === 'basket') {
      put('ring', e.toy, { d: 0.49 })
      if (e.points) put('points', e.toy, { str: '进箱 +' + e.points, d: 1.13 })
    }
    if (e.type === 'inside') put('meow', this.run.cat, { str: '…', d: 0.72 })
    if (e.type === 'bounce' && e.speed > 2) put('ring', e.toy, { d: 0.299 })
    if (e.type === 'land') put('ring', this.run.cat, { d: 0.21 })
    if (e.type === 'restock' || e.type === 'second')
      for (const t of this.run.toys) put('ring', t, { d: 0.58 })
    if (this.fx.length > 124) this.fx.splice(0, this.fx.length - 124)
  }

  drawFx(dt) {
    const ctx = this.ctx
    for (const e of this.fx) {
      e.t += dt
      const f = e.t / e.d
      if (f >= 1) continue
      ctx.save()
      const a = proj(e)
      ctx.globalAlpha = clamp((1 - f) * 3.9)
      if (e.type === 'spark') {
        const p = project(e.x + e.vx * e.t, e.y + e.vy * e.t, e.z + e.vz * e.t - 6.29 * e.t * e.t)
        if (e.sheet) {
          ctx.translate(p.x, p.y)
          ctx.rotate(f * PI * 2.84)
          ctx.fillStyle = MILK
          ctx.fillRect(-0.08, -0.04, 0.16, 0.12 * Math.cos(f * 6.71))
        } else star(ctx, p.x, p.y, e.size * (1 - f * 0.53), e.col, TAU * f)
      } else if (e.type === 'points') {
        text(
          ctx,
          e.str,
          a.x,
          a.y - 0.711 - Math.sqrt(f) * 0.763,
          0.35 + 0.093 * Math.sin(f * 2 * PI),
          INK,
          MILK,
          0.092
        )
      } else if (e.type === 'meow') {
        text(ctx, e.str || '喵～', a.x, a.y - 1.71 - 0.566 * f, 0.416, JADE, MILK, 0.108)
      } else {
        ctx.globalAlpha = 1 - f
        ellipse(ctx, a, 0.23 + 0.468 * f, '#fff6d3', 0.039)
      }
      ctx.restore()
    }
    this.fx = this.fx.filter((e) => e.t < e.d)
  }

  draw(dt) {
    if (!this.run || !this.unit) return
    const ctx = this.ctx,
      unit = this.unit,
      dpr = this.dpr,
      r = this.run
    this.t += dt
    ctx.resetTransform()
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.shake = Math.max(0, this.shake - dt)
    ctx.setTransform(
      unit * dpr,
      0,
      0,
      unit * dpr,
      this.cx * dpr,
      (this.cy + Math.sin(816 * this.shake) * this.shake * unit * 0.53) * dpr
    )
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.imageSmoothingEnabled = true
    this.drawFan()
    this.drawTarget()
    const stack = [{ d: depth(r.owner), paint: () => this.drawOwner() }]
    for (const t of r.toys) if (!t.bin) stack.push({ d: depth(t) + 0.24 * t.z, paint: () => this.drawToy(t) })
    for (const b of r.boxes) stack.push({ d: depth(b) + 0.18, paint: () => this.drawBox(b) })
    if (!r.hidden) stack.push({ d: depth(r.cat) + r.cat.z * 0.29, paint: () => this.drawCat() })
    stack.sort((a, b) => a.d - b.d)
    for (const layer of stack) layer.paint()
    this.drawAim()
    this.drawFx(dt)
  }
}
