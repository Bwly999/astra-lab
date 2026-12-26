import {
  PI,
  AZ,
  BOUNDS,
  clamp,
  lerp,
  smooth,
  diff,
  distance,
  bearing,
  vector,
  xy,
  bounded,
  tableAt,
  ground
} from './geometry.mjs'

export const TOY_NAMES = {
  duck: '小黄鸭',
  yarn: '毛线球',
  wool: '薄荷线球',
  paper: '纸团',
  pillow: '抱枕',
  cushion: '软垫',
  star: '星星枕',
  bunny: '绒兔',
  fish: '布鱼',
  carrot: '布萝卜',
  toast: '玩具吐司',
  tomato: '番茄球',
  mouse: '小布鼠',
  ball: '弹力球',
  daisy: '小雏菊',
  gift: '礼物盒',
  train: '小火车'
}
export const STEP = 1 / 120
export const CALL_CD = 10
export const CONTACT_RADIUS = 0.44
export const BOX_BONUS = 60
export const MEDAL_FISH = 2
export const roomTotal = (level) => level.waves.reduce((n, items) => n + items.length, 0)
const GRAVITY = 19.4
const AIR_DRAG = 0.21
const LIP = 0.55
export const COSTS = [3, 6, 8]
export const SKILLS = [
  { key: 'feet', icon: 'wind', title: '疾风小爪', desc: '每级跑速提升 8%' },
  { key: 'cool', icon: 'eye', title: '一脸无辜', desc: '每级警觉增长减慢 9%' },
  { key: 'chain', icon: 'spark', title: '连拍高手', desc: '每级连拍延长 0.6 秒' }
]

export function freshProfile() {
  return { sound: true, fish: 0, best: [], stars: [], time: [], packed: [], feet: 0, cool: 0, chain: 0 }
}

export function readProfile(source, size) {
  const p = freshProfile()
  if (!source || typeof source !== 'object') return p
  const integer = (n, hi) => (Number.isFinite(n) ? clamp(Math.floor(n), 0, hi) : 0)
  p.fish = integer(source.fish, 999999)
  p.sound = source.sound !== false
  for (const { key } of SKILLS) p[key] = integer(source[key], COSTS.length)
  for (let i = 0; i < size; ++i) {
    p.stars[i] = integer(source.stars?.[i], 3)
    p.packed[i] = p.stars[i] ? integer(source.packed?.[i], 100) : 0
    p.best[i] = integer(source.best?.[i], 9999999)
    p.time[i] = integer(source.time?.[i], 100000)
  }
  return p
}

export function upgrade(profile, key) {
  if (!SKILLS.some((s) => s.key === key)) return false
  const cost = COSTS[profile[key]]
  if (!cost || profile.fish < cost) return false
  profile.fish -= cost
  profile[key]++
  return true
}

// Idempotent so returning to the result view never pays twice.
export function reward(profile, run) {
  if (run.free || run.outcome !== 'win' || run.payment) return run.payment
  const i = run.index
  const stars = 1 + Number(run.peak < 60) + Number(run.elapsed <= run.level.par)
  const gain = Math.max(0, stars - (profile.stars[i] || 0))
  const possible = roomTotal(run.level)
  const medal = run.baskets === possible
  const newMedal = medal && (profile.packed[i] || 0) < possible
  const fish = 2 + gain + (stars === 3 ? 1 : 0) + (newMedal ? MEDAL_FISH : 0)
  const record = run.score > (profile.best[i] || 0)
  profile.best[i] = Math.max(run.score, profile.best[i] || 0)
  profile.time[i] = Math.min(Math.round(run.elapsed * 1000), profile.time[i] || Infinity)
  profile.stars[i] = Math.max(stars, profile.stars[i] || 0)
  profile.packed[i] = Math.max(run.baskets, profile.packed[i] || 0)
  profile.fish += fish
  run.payment = { stars, fish, record, gain, medal, newMedal }
  return run.payment
}

function createToy([kind, x, y], level, id) {
  const home = tableAt(level, x, y)
  if (!home) throw new RangeError('Toy outside its table: ' + kind)
  return {
    kind,
    id,
    x,
    y,
    z: home[4],
    home,
    origin: [x, y],
    state: 'ready',
    scored: false,
    vx: 0,
    vy: 0,
    vz: 0,
    angle: 0,
    spin: 0,
    squash: 0,
    bounces: 0,
    age: 0,
    special: false,
    bonusPaid: false,
    bin: null,
    flight: 0
  }
}

function standBy(toy, cat, aim) {
  // A floor toy can come to rest right against a table. A fixed offset
  // there could leave the cat perched above it. Chase the toy's current
  // position and let moveCat stop as soon as it comes within paw reach.
  if (toy.state !== 'ready') return bounded(toy)
  const a = aim ? Math.atan2(-aim.x, aim.y) : bearing(toy, cat)
  const [cx, cy, w, d] = toy.home
  const x = clamp(toy.x + Math.sin(a) * 0.68, cx - w / 2 + 0.16, cx + w / 2 - 0.16)
  const y = clamp(toy.y - Math.cos(a) * 0.68, cy - d / 2 + 0.16, cy + d / 2 - 0.16)
  return bounded({ x, y })
}

function edgeDistance(toy, ux, uy) {
  const [x, y, w, d] = toy.home
  const tx = ux ? (x + (Math.sign(ux) * w) / 2 - toy.x) / ux : Infinity
  const ty = uy ? (y + (Math.sign(uy) * d) / 2 - toy.y) / uy : Infinity
  return Math.min(tx, ty)
}

// A short swipe still clears the edge. A long one carries across the room.
// Dropping on a box aims for the height of its rim. Use the same discrete
// damped motion equations for the preview and for the initial velocity.
function drift(time) {
  return (STEP * Math.expm1(-AIR_DRAG * time)) / Math.expm1(-AIR_DRAG * STEP)
}

export function shotPlan(toy, aim) {
  const box = aim.box
  const dx = box ? box.x - toy.x : aim.x
  const dy = box ? box.y - toy.y : aim.y
  const len = Math.hypot(dx, dy) || 0.0001
  const ux = dx / len,
    uy = dy / len
  const min = toy.state === 'ready' ? edgeDistance(toy, ux, uy) + 0.49 : 0.89
  const span = box ? len : Math.max(min, Math.min(len, 7))
  const duration = Math.round(clamp(0.389 + 0.067 * span, 0.444, 0.931) / STEP) * STEP
  const speed = span / drift(duration)
  return {
    vx: ux * speed,
    vy: uy * speed,
    vz: ((box ? LIP : 0) - toy.z) / duration + (GRAVITY * (duration - STEP)) / 2,
    duration
  }
}

export function shotPoint(toy, plan, t) {
  const time = t * plan.duration,
    travel = drift(time)
  return {
    x: toy.x + plan.vx * travel,
    y: toy.y + plan.vy * travel,
    z: toy.z + plan.vz * time - (GRAVITY * time * (time - STEP)) / 2
  }
}

function impulse(toy, cat, level, swipe) {
  // Favour the edge the paw is pointing at. At corners prefer a clear landing
  // over forcing a toy into a wall. All motion after release is integrated.
  const aim = bearing(cat, toy)
  const ready = toy.state === 'ready'
  let vx = Math.sin(aim) * 4.2,
    vy = -Math.cos(aim) * 4.2
  let vz = ready ? 2.32 : 3.73
  toy.special = !!swipe
  toy.flight = 0.505
  if (swipe) {
    const plan = shotPlan(toy, swipe)
    vx = plan.vx
    vy = plan.vy
    vz = plan.vz
    toy.flight = Math.max(toy.flight, plan.duration + 0.055)
  } else if (ready) {
    const z = toy.home[4]
    let best = Infinity
    for (let i = 0; i < 32; ++i) {
      const a = aim + (PI * i) / 16,
        ux = Math.sin(a),
        uy = -Math.cos(a)
      const edge = edgeDistance(toy, ux, uy)
      const dist = edge + 0.76
      const px = toy.x + ux * dist,
        py = toy.y + uy * dist
      const penalty =
        distance({ x: px, y: py }, bounded({ x: px, y: py })) * 4 + (ground(level, px, py) > 0 ? 3 : 0)
      const cost = edge + 0.72 * (1 - Math.cos(a - aim)) + penalty
      if (cost < best) {
        best = cost
        const speed = (edge + 0.87) / (0.353 + z * 0.114)
        vx = ux * speed
        vy = uy * speed
      }
    }
  }
  toy.state = 'flying'
  toy.vx = vx
  toy.vy = vy
  toy.vz = vz
  toy.spin = (vx > 0 ? 1 : -1) * (3.5 + Math.abs(vy) * 0.92)
  toy.bounces = toy.age = 0
}

const SOFT = new Set(['pillow', 'cushion', 'star', 'toast', 'daisy', 'bunny'])
const ROUND = new Set(['ball', 'tomato', 'yarn', 'wool'])

function moveToy(run, toy, dt) {
  if (toy.state === 'ready' || toy.state === 'stored') return
  toy.age += dt
  toy.squash = Math.max(0, toy.squash - dt * 5)
  const rolling = ROUND.has(toy.kind)
  const soft = SOFT.has(toy.kind)
  const drag = toy.state === 'flying' ? AIR_DRAG : soft ? 8.4 : rolling ? 2.7 : 5
  const before = toy.z
  toy.x += toy.vx * dt
  toy.y += toy.vy * dt
  toy.z += toy.vz * dt
  toy.angle += toy.spin * dt
  toy.vz -= GRAVITY * dt
  if (toy.special && before >= LIP && toy.z < LIP && toy.vz < 0) {
    const bin = run.boxes.find((b) => distance(toy, b) < 0.529)
    if (bin) {
      run.storeToy(toy, bin)
      return
    }
  }
  if (toy.z <= 0) {
    toy.z = 0
    const speed = Math.abs(toy.vz)
    if (speed > 0.94) {
      toy.squash = Math.min(1, speed / 5)
      toy.bounces++
      run.emit('bounce', { toy, speed })
    }
    if (speed > 1.22 && toy.bounces < 6) {
      toy.vz = speed * (soft ? 0.19 : rolling ? 0.59 : 0.39)
      toy.spin *= 0.64
      toy.vx *= rolling ? 0.92 : 0.72
      toy.vy *= rolling ? 0.92 : 0.72
    } else {
      toy.state = 'down'
      toy.vz = 0
    }
  }
  const damping = Math.exp(-drag * dt)
  toy.vx *= damping
  toy.vy *= damping
  toy.spin *= damping
  // Below the lip a toy cannot go back through a table leg or the box.
  if (toy.z < LIP) {
    for (const [cx, cy, w, d, h] of run.level.tables) {
      if (toy.z >= h) continue
      const dx = toy.x - cx,
        dy = toy.y - cy
      const ox = w / 2 + 0.137 - Math.abs(dx),
        oy = d / 2 + 0.137 - Math.abs(dy)
      if (ox > 0 && oy > 0) {
        if (ox < oy) {
          toy.x += Math.sign(dx || 1) * ox
          toy.vx = Math.sign(dx || 1) * Math.abs(toy.vx) * 0.65
        } else {
          toy.y += Math.sign(dy || 1) * oy
          toy.vy = Math.sign(dy || 1) * Math.abs(toy.vy) * 0.65
        }
      }
    }
    for (const b of run.boxes) {
      const dx = toy.x - b.x,
        dy = toy.y - b.y,
        r = Math.hypot(dx, dy)
      if (r < 0.8 && r > 0.0001) {
        toy.x = b.x + (0.8 * dx) / r
        toy.y = b.y + (0.8 * dy) / r
        const dot = (toy.vx * dx + toy.vy * dy) / r
        if (dot < 0) {
          toy.vx -= (1.51 * dot * dx) / r
          toy.vy -= (1.51 * dot * dy) / r
        }
      }
    }
  }
  for (const [axis, vel, i] of [
    ['x', 'vx', 0],
    ['y', 'vy', 2]
  ]) {
    const next = clamp(toy[axis], BOUNDS[i] - 0.071, BOUNDS[i + 1] + 0.071)
    if (toy[axis] !== next) {
      toy[vel] *= -0.56
      toy.spin *= -0.74
      toy[axis] = next
    }
  }
}

function bumpPair(a, b) {
  if (a.bin || b.bin || a.state === 'ready' || b.state === 'ready' || Math.abs(a.z - b.z) > 0.42) return
  const r = distance(a, b)
  if (r >= 0.56 || r < 0.00001) return
  const nx = (a.x - b.x) / r,
    ny = (a.y - b.y) / r,
    spread = (0.56 - r) * 0.5
  a.x += nx * spread
  a.y += ny * spread
  b.x -= nx * spread
  b.y -= ny * spread
  const force = 0.78 * ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny)
  if (force >= 0) return
  a.vx -= force * nx
  a.vy -= force * ny
  b.vx += force * nx
  b.vy += force * ny
  b.spin += force * 2
  a.spin -= force * 2
}

export class Run {
  constructor(level, index = 0, free = false, profile = freshProfile()) {
    this.level = level
    this.index = index
    this.free = free
    this.speed = 3.05 * (1 + 0.08 * profile.feet)
    this.sensitivity = 1 - 0.09 * profile.cool
    this.window = 3.1 + 0.6 * profile.chain
    this.cat = {
      ...xy(level.start),
      z: 0,
      a: AZ - 0.15,
      vx: 0,
      vy: 0,
      walk: 0,
      idle: 0,
      step: 0,
      action: 'idle',
      timer: 0,
      box: null,
      jump: null,
      landing: 0,
      swat: null
    }
    this.owner = {
      ...xy(level.route[0]),
      a: level.route[0][2],
      base: level.route[0][2],
      stage: 'read',
      timer: level.rest,
      total: level.rest,
      stop: 0,
      stride: 0,
      from: null
    }
    this.boxes = level.boxes.map(xy)
    this.toys = []
    this.events = []
    this.stick = { x: 0, y: 0 }
    this.target = this.outcome = this.payment = null
    this.settling = false
    this.elapsed = this.alert = this.peak = this.callCD = this.exposure = 0
    this.score = this.combo = this.chainLeft = this.maxCombo = this.baskets = 0
    this.poseTime = this.pairLeft = this.totalHit = this.restockDelay = 0
    this.posed = this.called = this.inSight = this.paired = false
    this.round = 0
    this.setupWave(0)
  }

  setupWave(n) {
    this.round = n
    this.target = null
    this.cat.swat = null
    this.restockDelay = this.pairLeft = this.chainLeft = this.combo = 0
    this.toys = this.level.waves[n].map((t, i) => createToy(t, this.level, i))
    this.hit = 0
  }

  get rule() {
    return this.free ? 'free' : this.level.rule
  }
  get accepting() {
    return !this.settling && !this.outcome
  }
  get remaining() {
    return Math.max(0, this.level.time - this.elapsed)
  }
  get cleared() {
    return this.hit === this.toys.length
  }
  get needBox() {
    return this.cleared && (this.rule === 'hide' || (this.rule === 'double' && !this.round))
  }
  get hidden() {
    return this.cat.action === 'box' || this.cat.action === 'enter'
  }
  get innocent() {
    return this.cat.action === 'pose'
  }
  get fan() {
    return ((this.owner.lure ? 43 : this.level.fov) * PI) / 360
  }
  get watching() {
    return ['look', 'focus'].includes(this.owner.stage)
  }
  get warning() {
    return ['warn', 'listen'].includes(this.owner.stage)
  }
  get danger() {
    return this.inSight && !this.hidden && !this.innocent
  }
  get nearbyBox() {
    return this.boxes.find((b) => distance(b, this.cat) <= 1.02)
  }
  get useBox() {
    if (this.needBox) return true
    if (!this.nearbyBox) return false
    const toy = this.nearestToy()
    return !toy || distance(this.cat, toy) > 1.26
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data })
  }

  goal() {
    if (this.settling || this.outcome === 'win') return '目标完成！'
    if (this.free)
      return this.cleared ? '玩具马上归位，继续闹吧' : '自由捣蛋 · 已投进纸箱 ' + this.baskets + ' 件'
    if (this.needBox) return this.rule === 'double' ? '钻进纸箱，换下一轮玩具' : '快钻进任意纸箱'
    if (this.rule === 'pose' && !this.posed)
      return this.cleared ? '在红色视线里装乖 1 秒' : '拍下玩具，在视线里装乖 1 次'
    if (this.rule === 'call' && !this.called)
      return this.cleared ? '点「喵」引开主人' : '拍下玩具，喵叫引开主人'
    if (this.rule === 'pair' && !this.paired)
      return this.pairLeft > 0 ? '快拍另一朵花！' : '4 秒内拍下一对小花'
    if (this.rule === 'double') return '拍下本轮玩具 · 第 ' + (this.round + 1) + ' 轮'
    if (this.rule === 'hide') return '拍下玩具，再钻进纸箱'
    return this.level.rule === 'clear' ? this.level.goal : '把剩下的玩具拍下来'
  }

  // Input is edge-triggered except for the stick. A newer intention cancels
  // auto-travel immediately, including a last-moment switch to acting innocent.
  walk(p) {
    if (!this.accepting) return
    this.leaveSafety()
    this.target = { kind: 'walk', point: bounded(p) }
  }

  direct(x, y) {
    if (!this.accepting) return
    const m = Math.max(1, Math.hypot(x, y))
    this.stick = { x: x / m, y: y / m }
    if (Math.hypot(x, y) > 0.05) {
      this.leaveSafety()
      this.target = null
    }
  }

  goToy(toy, aim = null) {
    if (!this.accepting || !this.toys.includes(toy) || toy.bin || this.cat.swat?.toy === toy) return
    if (aim && !(Math.hypot(aim.x, aim.y) > 0.05)) aim = null
    this.leaveSafety()
    this.target = { kind: 'toy', toy, point: standBy(toy, this.cat, aim), aim }
    this.stick = { x: 0, y: 0 }
  }

  goBox(box) {
    if (!this.accepting || this.cat.action === 'enter' || !this.boxes.includes(box)) return
    if (this.cat.box === box && this.hidden) {
      this.leaveSafety()
      return
    }
    this.leaveSafety()
    this.target = { kind: 'box', point: box }
    this.stick = { x: 0, y: 0 }
  }

  leaveSafety() {
    const c = this.cat
    if (this.hidden) {
      // Launch toward free floor when leaving by button. A tap/drag overrides
      // this landing target and can continue the jump toward a toy.
      const a = bearing(c, { x: 0.38, y: -0.24 })
      for (const delta of [0, 0.84, -0.84, 1.68, -1.68, PI]) {
        const d = vector(a + delta)
        const p = bounded({ x: c.box.x + d.x * 1.34, y: c.box.y + d.y * 1.34 })
        if (distance(c.box, p) > 1.06 && !tableAt(this.level, p.x, p.y, 0.12)) {
          this.target = { kind: 'walk', point: p }
          break
        }
      }
      c.z = 0.56
      c.jump = { from: 0.56, to: 0, t: 0, d: 0.28 }
      c.action = 'idle'
      c.box = null
      c.timer = 0
      this.emit('out')
    }
    if (this.innocent) {
      c.action = 'idle'
      c.timer = 0
    }
  }

  nearestToy() {
    const list = this.toys.filter(
      (o) => !o.bin && (this.cleared || o.state === 'ready') && o !== this.cat.swat?.toy
    )
    return list.reduce((a, b) => (!a || distance(this.cat, b) < distance(this.cat, a) ? b : a), null)
  }

  action() {
    if (!this.accepting || this.cat.action === 'enter' || (this.cat.swat && !this.cat.swat.released)) return
    if (this.hidden) {
      this.leaveSafety()
      return
    }
    if (this.useBox) {
      this.goBox(
        this.nearbyBox || this.boxes.reduce((a, b) => (distance(this.cat, a) < distance(this.cat, b) ? a : b))
      )
    } else {
      const next = this.nearestToy()
      if (!next) return
      const held = this.stick
      this.goToy(next)
      // Keep steering after the swat if a finger or key is still held.
      this.stick = held
    }
  }

  pose() {
    if (!this.accepting || this.hidden) return
    this.target = null
    this.stick = { x: 0, y: 0 }
    if (this.innocent) {
      this.leaveSafety()
      return
    }
    const c = this.cat
    if (c.swat && !c.swat.released) c.swat = null
    c.action = 'pose'
    c.vx = c.vy = 0
    c.timer = 0
    this.emit('pose')
  }

  call() {
    if (!this.accepting || this.callCD > 0) return
    const o = this.owner
    this.callCD = CALL_CD
    this.called = true
    o.resume = o.stage === 'walk'
    o.lure = { x: this.cat.x, y: this.cat.y }
    o.startA = o.a
    o.goalA = bearing(o, o.lure)
    this.setStage('listen', 0.75)
    this.emit('call')
  }

  refill() {
    if (!this.free || this.outcome) return
    this.setupWave((this.round + 1) % this.level.waves.length)
    this.emit('restock')
  }

  setStage(stage, duration) {
    const o = this.owner
    o.stage = stage
    o.total = o.timer = duration
  }

  patrol(dt) {
    const o = this.owner,
      level = this.level
    const arc = ((level.sweep * PI) / 360) * (o.stop % 2 ? -1 : 1)
    o.timer = Math.max(0, o.timer - dt)
    const t = clamp(1 - o.timer / o.total)
    switch (o.stage) {
      case 'read':
        o.a += diff(o.a, o.base) * Math.min(1, dt * 4)
        if (!o.timer) {
          o.startA = o.a
          this.setStage('warn', level.warn)
          this.emit('warn')
        }
        break
      case 'warn':
        o.a = o.startA + diff(o.startA, o.base - arc) * smooth(t)
        if (!o.timer) this.setStage('look', level.look)
        break
      case 'look':
        o.a = o.base - arc * Math.cos(PI * t)
        if (!o.timer) this.patrolNext()
        break
      case 'listen':
        o.a = o.startA + diff(o.startA, o.goalA) * smooth(t)
        if (!o.timer) this.setStage('focus', 2.9)
        break
      case 'focus':
        o.a = o.goalA + 0.055 * Math.sin(2 * PI * t)
        if (!o.timer) {
          o.lure = null
          this.patrolNext()
        }
        break
      case 'walk': {
        const next = level.route[o.stop]
        const prev = xy([o.x, o.y])
        const u = smooth(t)
        o.x = lerp(o.from.x, next[0], u)
        o.y = lerp(o.from.y, next[1], u)
        o.stride += distance(prev, o) * 5.7
        o.a += diff(o.a, t < 0.84 ? o.travel : o.base) * Math.min(1, dt * 8)
        if (!o.timer) this.setStage('read', level.rest)
        break
      }
    }
    const angle = bearing(o, this.cat)
    this.inSight =
      this.watching && (Math.abs(diff(o.a, angle)) <= this.fan || distance(o, this.cat) < CONTACT_RADIUS)
  }

  patrolNext() {
    const o = this.owner
    o.from = { x: o.x, y: o.y }
    if (!o.resume) o.stop = (o.stop + 1) % this.level.route.length
    o.resume = false
    const p = xy(this.level.route[o.stop])
    o.travel = bearing(o, p)
    o.base = this.level.route[o.stop][2]
    this.setStage('walk', 0.35 + distance(o, p) / 2.39)
  }

  moveCat(dt) {
    const c = this.cat
    c.timer += dt
    c.landing = Math.max(0, c.landing - dt * 5.7)
    if (this.hidden) {
      if (c.action === 'enter') {
        const t = clamp(c.timer / 0.336)
        c.x = lerp(c.entry.x, c.box.x, smooth(t))
        c.y = lerp(c.entry.y, c.box.y, smooth(t))
        c.z = lerp(c.entry.z, 0.146, t) + Math.sin(t * PI) * 0.884
        if (t === 1) {
          c.timer = 0
          c.action = 'box'
          this.emit('inside')
        }
      }
      c.a += diff(c.a, AZ - 0.13) * dt * 8
      return
    }
    if (c.swat) {
      const sw = c.swat
      sw.t += dt
      c.a += diff(c.a, sw.angle) * Math.min(1, dt * 37)
      if (sw.t >= 0.101 && !sw.released) {
        sw.released = true
        this.smack(sw.toy, sw.aim)
      }
      if (sw.t >= 0.389) c.swat = null
    }

    let dx = 0,
      dy = 0
    const target = this.target
    if (this.innocent) {
      c.a += diff(c.a, AZ - 0.11) * dt * 9
    } else if (!c.swat || c.swat.t > 0.306) {
      if (target) {
        const toy = target.toy
        if (toy && toy.state !== 'ready') target.point = standBy(toy, c, target.aim)
        const p = target.point
        const d = distance(c, p)
        const inReach =
          toy &&
          distance(c, toy) <= 1.035 &&
          Math.abs(c.z - toy.z) < 0.33 &&
          (!target.aim || toy.state !== 'ready' || d < 0.246)
        if (target.kind === 'box' && d < 0.84) {
          c.box = p
          c.entry = { x: c.x, y: c.y, z: c.z }
          c.action = 'enter'
          c.jump = c.swat = this.target = null
          c.vx = c.vy = c.timer = c.walk = 0
          this.emit('enter')
          return
        } else if (toy && inReach && !c.swat && (!c.jump || c.jump.t / c.jump.d > 0.65)) {
          const aim = target.aim
          const angle = aim ? Math.atan2(aim.x, -aim.y) : bearing(c, toy)
          c.swat = { toy, t: 0, angle, aim, released: false }
          c.vx = c.vy = 0
          this.target = null
        } else if (d > 0.045) {
          const speed = Math.min(1, d * 5.7)
          dx = (speed * (p.x - c.x)) / d
          dy = (speed * (p.y - c.y)) / d
        } else if (!toy) {
          this.target = null
          c.vx = c.vy = 0
        } else if (Math.abs(toy.z - c.z) > 0.33 && !c.jump && toy.state === 'ready') {
          target.point = xy(toy.origin)
        }
      } else {
        dx = this.stick.x
        dy = this.stick.y
      }
      if (Math.abs(dx) + Math.abs(dy) > 0.01) {
        c.a += diff(c.a, Math.atan2(dx, -dy)) * Math.min(1, dt * 19)
      } else if (!c.swat && c.idle > 1.36) {
        c.a += diff(c.a, AZ - 0.13) * dt * 2.6
      }
    }
    c.vx = lerp(c.vx, this.speed * dx, dt * 24)
    c.vy = lerp(c.vy, this.speed * dy, dt * 24)
    const next = bounded({ x: c.x + c.vx * dt, y: c.y + c.vy * dt })
    const delta = distance(c, next)
    c.x = next.x
    c.y = next.y
    c.step += delta * 7.13
    c.walk = lerp(c.walk, clamp(delta / (dt * this.speed)), dt * 16)
    c.idle = delta > 0.001 || c.swat ? 0 : c.idle + dt
    this.jump(dt)
  }

  // Passing over an open carton is a small hop across its rim. A deliberate
  // command to hide uses the separate vault-and-crouch animation instead.
  footing(x, y) {
    const platform = ground(this.level, x, y)
    if (platform) return platform
    for (const b of this.boxes) {
      if (this.target?.kind === 'box' && this.target.point === b) continue
      if (Math.abs(x - b.x) < 0.565 && Math.abs(y - b.y) < 0.525) return 0.62
    }
    return 0
  }

  jump(dt) {
    const c = this.cat
    const floor = this.footing(c.x, c.y)
    const ahead = this.footing(c.x + c.vx * 0.103, c.y + c.vy * 0.103)
    if (!c.jump && ((ahead > floor && ahead > c.z) || floor !== c.z)) {
      const dest = Math.max(floor, ahead)
      c.jump = { from: c.z, to: dest, t: 0, d: dest > c.z ? 0.299 : 0.255 }
      this.emit('leap')
    }
    if (c.jump) {
      const j = c.jump
      j.t += dt
      const t = clamp(j.t / j.d)
      const rise = j.from < j.to
      const base = lerp(j.from, j.to, rise ? 1 - (1 - t) ** 2 : t * t)
      c.z = base + Math.sin(PI * t) * (rise ? 0.316 : 0.145)
      if (t >= 1) {
        c.z = j.to
        c.landing = 1
        c.jump = null
        this.emit('land')
      }
    }
  }

  storeToy(toy, bin) {
    if (toy.bin) return
    if (this.target?.toy === toy) this.target = null
    if (this.cat.swat?.toy === toy) this.cat.swat = null
    Object.assign(toy, {
      bin,
      state: 'stored',
      x: bin.x,
      y: bin.y,
      z: 0.347,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      angle: 0
    })
    const bonus = toy.bonusPaid ? 0 : BOX_BONUS
    toy.bonusPaid = true
    this.score += bonus
    if (bonus) this.baskets++
    this.emit('basket', { toy, points: bonus })
  }

  smack(toy, aim) {
    if (!this.toys.includes(toy) || toy.bin) return
    const first = toy.state === 'ready'
    impulse(toy, this.cat, this.level, aim)
    this.exposure = 0.36
    if (this.inSight && !this.free) this.alert += 32 * this.sensitivity
    let points = 0
    if (first) {
      this.hit++
      if (
        this.hit % 2 === 0 &&
        this.chainLeft > 0 &&
        !this.free &&
        this.owner.stage === 'read' &&
        this.owner.timer > 0.38
      ) {
        this.owner.timer = 0.38
        this.emit('noise')
      }
      if (!toy.scored || this.free) {
        toy.scored = true
        this.totalHit++
        this.combo = this.chainLeft > 0 ? this.combo + 1 : 1
        this.chainLeft = this.window
        this.maxCombo = Math.max(this.combo, this.maxCombo)
        points = 100 + 25 * (Math.min(this.combo, 8) - 1)
        this.score += points
      }
      if (this.rule === 'pair' && toy.kind === 'daisy') {
        if (this.pairLeft > 0) {
          this.paired = true
          this.pairLeft = 0
          this.emit('paired')
        } else this.pairLeft = 4
      }
      if (this.cleared) {
        if (this.free) this.restockDelay = 3.25
        else if (this.needBox) this.emit('needBox')
        else if (this.rule === 'pose' && !this.posed) this.emit('needPose')
        else if (this.rule === 'call' && !this.called) this.emit('needCall')
      }
    }
    this.emit('smack', { toy, points, first })
  }

  watch(dt) {
    const c = this.cat,
      sight = this.inSight
    if (this.innocent && sight) {
      this.poseTime += dt
      if (this.poseTime >= 1 && !this.posed) {
        this.posed = true
        this.emit('posed')
      }
    }
    if (this.free) return
    const prev = this.alert
    if (this.hidden) this.alert -= dt * 62
    else if (sight && this.exposure > 0) this.alert += dt * 58 * this.sensitivity
    else if (this.innocent) this.alert -= dt * 47
    else if (sight) this.alert += dt * (24 + c.walk * 17 + (c.jump ? 8 : 0)) * this.sensitivity
    else this.alert -= dt * 17
    this.alert = clamp(this.alert, 0, 100)
    this.peak = Math.max(this.peak, this.alert)
    if (prev < 60 && this.alert >= 60) this.emit('danger')
  }

  goals(dt) {
    if (this.free) {
      if (this.restockDelay > 0 && (this.restockDelay -= dt) <= 0) this.refill()
      return
    }
    if (this.alert >= 100) return this.finish('caught')
    if (this.pairLeft > 0 && (this.pairLeft -= dt) <= 0) {
      const t = this.toys.find((q) => q.kind === 'daisy' && q.state !== 'ready')
      if (t) {
        this.toys[t.id] = {
          ...createToy([t.kind, ...t.origin], this.level, t.id),
          scored: true,
          bonusPaid: t.bonusPaid
        }
        this.hit--
        this.emit('unpaired')
        this.target = null
      }
      this.pairLeft = 0
    }
    if (!this.cleared) return
    if (this.rule === 'pose' && !this.posed) return
    if (this.rule === 'call' && !this.called) return
    if (this.needBox && this.cat.action !== 'box') return
    const waiting = this.toys.some((t) => t.state === 'flying' && t.age < t.flight)
    if (this.rule === 'double' && !this.round) {
      if (waiting) return
      this.setupWave(1)
      this.emit('second')
      return
    }
    // Stop the clock and the owner as soon as the last goal is met. Allow
    // a final throw to land and score its bonus without losing to animation.
    if (waiting) {
      this.settling = true
      this.target = null
      this.stick = { x: 0, y: 0 }
    } else this.finish('win')
  }

  finish(outcome) {
    this.settling = false
    this.outcome = outcome
    if (outcome === 'win') {
      this.bonus = Math.round(this.remaining * 4) + Math.round(100 - this.peak) + this.maxCombo * 18
      this.score += this.bonus
    }
    this.emit(outcome)
  }

  step(dt = STEP) {
    if (this.outcome) return
    if (!this.settling) {
      this.elapsed += dt
      this.callCD = Math.max(0, this.callCD - dt)
      this.chainLeft = Math.max(0, this.chainLeft - dt)
      if (!this.chainLeft) this.combo = 0
      this.exposure = Math.max(0, this.exposure - dt)
      this.patrol(dt)
    }
    this.moveCat(dt)
    if (!this.settling) this.watch(dt)
    for (let i = 0; i < this.toys.length; ++i) {
      const t = this.toys[i]
      moveToy(this, t, dt)
      for (let j = 0; j < i; ++j) bumpPair(t, this.toys[j])
    }
    this.goals(dt)
    if (!this.free && this.accepting && this.remaining < 1e-8) {
      this.elapsed = this.level.time
      this.finish('timeout')
    }
  }
}
