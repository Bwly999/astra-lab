import * as T from 'three'
import { R } from './levels.js'
import { shade, canLight } from './world.js'
import { canvas, sky, mask, PALETTE, BRIGHT, floorTile, TAU } from './paint.js'
import { sculptures, familiarGeometry, petMaterial, updatePet, waterfall } from './meshes.js'
import { paintStill, paintActors } from './paper.js'
import { Effects } from './effects.js'

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const V = T.Vector3
const SPOT = { tree: [-4.08, -0.08, -3.32], tower: [3.76, -0.11, -3.82] }
const tmp = new V()
function tex(image) {
  const t = new T.CanvasTexture(image)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function softwareGraphics() {
  // Local capability check only. Never log or persist the renderer string.
  const probe = canvas(1).getContext('webgl2')
  if (!probe) return true
  const info = probe.getExtension('WEBGL_debug_renderer_info')
  const lean =
    !!info &&
    /SwiftShader|llvmpipe|software rasterizer|softpipe/i.test(
      probe.getParameter(info.UNMASKED_RENDERER_WEBGL),
    )
  probe.getExtension('WEBGL_lose_context')?.loseContext()
  return lean
}
function buildRenderer(canvas, light) {
  const opt = { alpha: true, antialias: !light, powerPreference: 'low-power', premultipliedAlpha: true }
  let context = light
    ? null
    : canvas.getContext('webgl2', { ...opt, failIfMajorPerformanceCaveat: true })
  const lean = !context
  if (!context) context = canvas.getContext('webgl2', { ...opt, antialias: false })
  if (!context) return null
  const renderer = new T.WebGLRenderer({ canvas, context, ...opt })
  renderer.setClearColor(0, 0)
  renderer.userData = { lean }
  return renderer
}
export class Stage {
  constructor(elements, prefs) {
    Object.assign(this, elements)
    this.light = prefs.light
    this.quiet = prefs.quiet
    this.fallback = prefs.paper
    try {
      this.light ||= !prefs.paper && softwareGraphics()
      this.renderer = prefs.paper ? null : buildRenderer(this.gl, this.light)
    } catch (error) {
      console.info('WebGL unavailable', error)
    }
    this.fallback = !this.renderer
    if (this.renderer?.userData.lean) this.light = true
    this.backdrop = canvas(1)
    this.gl.before(this.backdrop)
    this.backdrop.hidden = true
    this.gl.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.contextLost = true
      this.usePaper(true)
      this.onLost?.()
    })
    this.camera = new T.PerspectiveCamera(32, 1, 0.1, 110)
    this.scene = new T.Scene()
    this.scene.fog = new T.FogExp2(0x86b4c8, 0.006)
    this.clock = 0
    this.flow = 0
    this.bank = {}
    this.sizes = {}
    this.asset = sculptures()
    this.static = []
    this.world = new T.Group()
    this.scene.add(this.world)
    this.effects = new Effects(this)
    this.makeIsland()
    this.pets = new Map()
    this.rings = []
    this.barriers = []
    this.focus = 0
    this.zoom = 1
    this.yaw = 0
    this.tilt = 0.465
    this.momentum = 0
    this.adapt = 1
    this.skyKey = ''
    this.quality = 1
    this.width = 0
    this.height = 0
    this.selected = 0
    // Both renderers can use this layer. A stationary paper view doesn't
    // need to copy a full-screen buffer into the animated canvas every tick.
    this.still = this.backdrop
    this.form = familiarGeometry(this.light)
    this.blob = new T.PlaneGeometry(1, 1)
    this.shadMat = new T.MeshBasicMaterial({
      map: this.texture('shadow'),
      transparent: true,
      depthWrite: false,
    })
    this.gl.hidden = this.fallback
  }
  texture(key) {
    if (!this.bank[key]) this.bank[key] = tex(key.startsWith('ring') ? mask('gate', key[4]) : mask(key))
    return this.bank[key]
  }
  sculpture(key, p, scale = 1, ry = 0, opacity = 1) {
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
    })
    const model = new T.Mesh(this.asset[key], material)
    model.name = key
    model.position.set(...p)
    model.rotation.y = ry
    model.scale.setScalar(scale)
    model.userData.alpha = opacity
    this.world.add(model)
    this.static.push(model)
    return model
  }
  makeIsland() {
    this.land = this.sculpture('HangingBasalt', [0, 0, 0])
    this.dial = this.sculpture('StarDial', [0, 0, 0])
    this.herbs = this.sculpture('Wildflowers', [0, 0, 0])
    this.tree = this.sculpture('TwistedGinkgo', SPOT.tree, 1.145, 0.21)
    this.crown = this.sculpture('AmberCrown', SPOT.tree, 1.145, 0.21)
    this.tower = this.sculpture('Observatory', SPOT.tower, 0.975, -0.39)
    this.orbit = this.sculpture('Meridian', [3.76, 5.04, -3.82], 0.81)
    this.orbit.rotation.z = 0.44
    this.far = [
      this.sculpture('MoonBridge', [0, 0, 0], 1, -0.5, 0.72),
      this.sculpture('MoonBridge', [0, 0, 0], 0.56, 0.64, 0.38),
      this.sculpture('SapphireOrchard', [0, 0, 0], 0.2, 1, 0.69),
      this.sculpture('SapphireOrchard', [0, 0, 0], 0.1, 2, 0.38),
    ]
    this.whale = this.sculpture('LanternWhale', [0, 0, 0], 0.61, -0.44, 0.95)
    this.small = this.sculpture('LanternWhale', [0, 0, 0], 0.24, -0.41, 0.83)
    this.tile = new T.Mesh(
      new T.CircleGeometry(R + 0.015, 112),
      new T.MeshBasicMaterial({ fog: false }),
    )
    this.tile.rotation.x = -Math.PI / 2
    this.tile.position.y = 0.003
    this.world.add(this.tile)
    // A separate layer lets low-power devices cache the unmoving island
    // while the camera is still. The whales, clock, water and actors stay live.
    for (const item of [...this.static, this.tile]) {
      if (![this.orbit, this.whale, this.small].includes(item)) item.layers.set(1)
    }
    this.falls = []
    for (const a of [0.58, Math.PI - 0.61]) {
      const mesh = waterfall()
      mesh.rotation.y = Math.PI * 0.5 - a
      mesh.position.set(Math.cos(a) * 5.21, -0.224, Math.sin(a) * 5.21)
      this.falls.push(mesh)
      this.world.add(mesh)
    }
    this.lights = []
    for (const [x, y, z, r, c] of [
      [3.76, 5.05, -3.82, 2.5, 0xffb85e],
      [3.76, 2.42, -3.04, 1.7, 0xffbc4e],
      [-4.79, 1.45, -2.31, 1.3, 0xffaa48],
      [-2.6, 1.64, -3.08, 1.34, 0xffaa46],
      [0, -4.65, 0, 2.5, 0x5eedfe],
    ]) {
      const lamp = this.glow(c, r)
      lamp.position.set(x, y, z)
      this.world.add(lamp)
      this.lights.push(lamp)
    }
  }
  glow(color, size) {
    const m = new T.SpriteMaterial({
      map: this.texture('glow'),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      color,
      opacity: 0.69,
    })
    const spr = new T.Sprite(m)
    spr.scale.setScalar(size)
    return spr
  }
  usePaper(on) {
    if (!on && (!this.renderer || this.contextLost)) return
    this.fallback = on
    this.gl.hidden = on
    this.backdrop.hidden = !on
    this.resize()
  }
  resize(qualityOnly = false) {
    this.width = this.fx.clientWidth || innerWidth
    this.height = this.fx.clientHeight || innerHeight
    const { width: w, height: h } = this
    this.compact = w / h <= 1 || (w < 651 && h >= 570)
    const dpr = window.devicePixelRatio || 1
    const cap = this.light ? 0.97 : 1.7
    this.ratio = Math.min(dpr, cap, Math.sqrt((this.light ? 980000 : 2250000) / (w * h))) * this.adapt
    if (!this.fallback) {
      this.renderer.setPixelRatio(this.ratio)
      this.renderer.setSize(w, h, false)
    }
    const lean = this.light && this.adapt < 0.85
    const f = Math.min(lean ? 1.5 : 2, dpr, Math.sqrt((lean ? 1100000 : 2250000) / (w * h)))
    this.fx.width = Math.round(w * f)
    this.fx.height = Math.round(h * f)
    this.ink = this.fx.getContext('2d', { willReadFrequently: this.light || this.fallback })
    this.ink.setTransform(f, 0, 0, f, 0, 0)
    if (this.fallback) {
      const q = Math.min(1.4, f)
      this.stillKey = ''
      this.still.width = Math.round(w * q)
      this.still.height = Math.round(h * q)
    }
    if (qualityOnly && this.cached && this.light && !this.fallback) return
    this.setView()
    this.redrawSky()
  }
  redrawSky() {
    if (!this.s || !this.width || !this.height) return
    const w = this.width,
      h = this.height
    const key = [this.s.sky, this.s.seed, w, h].join('-')
    if (this.skyKey === key) return
    this.skyKey = key
    const k = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(1730000 / (w * h)))
    this.sky.width = Math.round(w * k)
    this.sky.height = Math.round(h * k)
    sky(this.sky, this.s.sky, this.s.seed, !this.light)
  }
  use(s, home = true) {
    this.s = s
    this.effects.clear()
    this.selected = 0
    if (home) {
      this.yaw = 0
      this.tilt = 0.465
      this.zoom = 1
    }
    this.momentum = 0
    if (this.tile.userData.theme !== s.sky) {
      this.tile.material.map?.dispose()
      this.tile.material.map = tex(floorTile(s.sky, this.light ? 768 : 1024))
      this.tile.material.needsUpdate = true
      this.tile.userData.theme = s.sky
      // Three seasons share a sculpted silhouette and distinct pigments.
      const col = this.crown.geometry.attributes.color
      if (!this.rawLeaf) this.rawLeaf = col.array.slice()
      const base = this.rawLeaf
      for (let i = 0; i < base.length; i += 4) {
        const r = base[i],
          g = base[i + 1],
          b = base[i + 2]
        col.array[i] = s.sky === 2 ? 0.32 * r + 0.34 * g : r
        col.array[i + 1] = s.sky === 2 ? 0.17 * r + 0.4 * g : s.sky === 1 ? 0.13 * r + 0.61 * g : g
        col.array[i + 2] =
          s.sky === 2
            ? Math.min(0.91 * r + 0.42 * g, 65535)
            : s.sky === 1
              ? 0.17 * r + 0.42 * g + 0.29 * b
              : b
      }
      col.needsUpdate = true
      this.scene.fog.color.setHex([0x86b4c8, 0xef9578, 0x977bcc][s.sky])
      for (const model of this.static) {
        model.material.color.setHex([0xffffff, 0xffdccb, 0xd2ccff][s.sky])
      }
    }
    this.syncGates(s)
    this.syncBlocks(s)
    this.pets.forEach((entry) => {
      entry.mesh.visible = false
      entry.spot.visible = false
      entry.other.visible = false
      entry.aura.visible = false
    })
    this.setView()
    this.redrawSky()
  }
  resetView() {
    this.yaw = 0
    this.tilt = 0.465
    this.zoom = 1
    this.momentum = 0
    this.setView()
  }
  orbitBy(dx, dy) {
    this.yaw -= dx * 0.008
    this.tilt = clamp(this.tilt + dy * 0.005, 0.125, 1.33)
    this.setView()
  }
  setZoom(value) {
    this.zoom = clamp(value, 0.74, 2.25)
    this.setView()
  }
  setView() {
    const w = this.width,
      h = this.height
    if (!w || !h) return
    const aspect = w / h
    const wide = aspect > 1.97,
      compact = this.compact
    const mid = !compact && aspect < 1.49 && h >= 570
    const height = Math.max(
      wide ? 15.5 : mid ? 15.67 : 13.95,
      (compact ? (h < 720 || aspect > 0.63 ? 13.73 : 12.42) : 13.32) / aspect,
    )
    const d = 24.9 / this.zoom
    const cam = this.camera
    cam.fov = (Math.atan(height / (2 * 24.9)) * 360) / Math.PI
    cam.aspect = aspect
    const center = compact ? 0.465 : mid ? 0.471 : wide ? 0.413 : 0.441
    cam.setViewOffset(w, h, 0, (0.5 - center) * h, w, h)
    const ct = Math.cos(this.tilt)
    cam.position.set(
      Math.sin(this.yaw) * ct * d,
      Math.sin(this.tilt) * d + 1.12,
      Math.cos(this.yaw) * ct * d,
    )
    cam.lookAt(0, 1.12, 0)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld(true)
    this.unit = (h / height) * this.zoom
    this.center = center
    this.placeDistant()
    this.dirty = true
    this.cached = false
    this.cacheAt = performance.now() + 110
  }
  place(u, v, depth, mesh, scale, rot = 0) {
    const cam = this.camera
    tmp
      .set(u * 2 - 1, 1 - 2 * v, 0)
      .unproject(cam)
      .sub(cam.position)
    const factor = depth / -tmp.clone().applyQuaternion(cam.quaternion.clone().invert()).z
    tmp.multiplyScalar(factor).add(cam.position)
    mesh.position.copy(tmp)
    mesh.rotation.y = this.yaw + rot
    mesh.scale.setScalar((scale * depth) / 24.9)
  }
  placeDistant() {
    const compact = this.compact
    const f = this.far
    this.place(compact ? 0.052 : 0.106, compact ? 0.32 : 0.539, 46, f[0], compact ? 0.47 : 0.615, -0.48)
    this.place(compact ? 0.967 : 0.873, compact ? 0.388 : 0.469, 51, f[1], 0.365, 0.43)
    this.place(compact ? 0.043 : 0.877, compact ? 0.661 : 0.704, 45, f[2], compact ? 0.31 : 0.57, 1.01)
    this.place(compact ? 0.944 : 0.193, compact ? 0.223 : 0.45, 51, f[3], 0.173, 2.46)
    this.moveWhale()
    for (const m of [this.tower, this.tree, this.crown, this.orbit]) {
      const p = m.position
      const near = Math.cos(this.yaw) * p.z + Math.sin(this.yaw) * p.x
      const fade = clamp((near - 1.12) / 2.62, 0, 1) * clamp((1.05 - this.tilt) / 0.38, 0, 1)
      m.material.opacity = 1 - fade * 0.86
      const transparent = fade > 0
      if (m.material.transparent !== transparent) {
        m.material.transparent = transparent
        m.material.depthWrite = !transparent
        m.material.needsUpdate = true
      }
    }
  }
  moveWhale() {
    const t = this.fallback ? 0 : this.clock,
      k = this.compact
    const aspect = this.width / this.height
    const u =
      (k ? 0.476 : aspect < 1.4 ? 0.109 : 0.127) + (k ? 0.063 : 0.026) * Math.sin(0.172 * t - 0.62)
    const v =
      (k ? (aspect > 0.63 ? 0.174 : this.height < 700 ? 0.249 : 0.234) : 0.354) +
      0.013 * Math.sin(0.6 * t)
    this.place(
      u,
      v,
      41,
      this.whale,
      k ? 0.583 : aspect < 1.4 ? 0.47 : 0.604,
      -0.31 + Math.sin(0.65 * t) * 0.15,
    )
    this.place(u - (k ? 0.106 : 0.059), v + (k ? 0.025 : 0.042), 42, this.small, k ? 0.23 : 0.253, -0.3)
    this.whale.rotation.z = Math.sin(t * 1.4) * 0.09
    this.small.rotation.z = Math.sin(t * 1.52 - 1) * 0.12
  }
  at(x, y, z) {
    const v = tmp.set(x, y, z).project(this.camera)
    return { x: (v.x + 1) * 0.5 * this.width, y: (1 - v.y) * 0.5 * this.height, depth: v.z }
  }
  pos(obj) {
    return this.at(obj.x, obj.y, obj.z)
  }
  scaleAt(o) {
    const a = this.pos(o),
      q = this.at(o.x + Math.cos(this.yaw), o.y, o.z - Math.sin(this.yaw))
    return Math.abs(q.x - a.x)
  }
  anchors() {
    return [
      ['tree', this.at(-4.04, 3.24, -3.28), this.unit * 1.7],
      ['tower', this.at(3.76, 2.83, -3.82), this.unit * 1.05],
      ['whale', this.pos(this.whale.position), this.unit * 1.61],
    ]
  }
  hit(x, y) {
    const d = (p) => Math.hypot(x - p.x, y - p.y)
    const byDistance = this.s.orbs.map((b) => [b, d(this.pos(b))]).sort((a, b) => a[1] - b[1])
    for (const [b, gap] of byDistance) {
      if (gap < Math.max(this.scaleAt(b) * b.radius * 1.48, 23)) return { kind: 'orb', id: b.id }
    }
    for (const [id, p, r] of this.anchors()) if (d(p) < Math.max(19, r)) return { kind: 'secret', id }
    for (const g of this.s.gates)
      if (d(this.pos(g)) < Math.max(21, this.unit * 0.8)) return { kind: 'gate', id: g.id }
    return null
  }

  pet(id) {
    if (!this.pets.has(id)) {
      const mesh = new T.Mesh(this.form, petMaterial())
      const other = new T.Mesh(this.form, petMaterial())
      const spot = new T.Mesh(this.blob, this.shadMat)
      const aura = this.glow(0xffcc99, 1.6)
      spot.rotation.x = -Math.PI / 2
      this.world.add(mesh, other, spot, aura)
      this.pets.set(id, { mesh, other, spot, aura })
    }
    return this.pets.get(id)
  }
  syncGates(s) {
    while (this.rings.length < s.gates.length) {
      const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })
      const mesh = new T.Mesh(this.blob, m)
      const glow = this.glow(0xffcf99, 2.7)
      const base = new T.Mesh(
        new T.RingGeometry(0.47, 0.506, 56),
        new T.MeshBasicMaterial({
          color: 0xffde99,
          transparent: true,
          opacity: 0.69,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      )
      base.rotation.x = -Math.PI / 2
      this.world.add(mesh, glow, base)
      this.rings.push({ mesh, glow, base })
    }
    for (let i = 0; i < this.rings.length; i++) {
      const g = s.gates[i],
        r = this.rings[i]
      r.mesh.visible = r.glow.visible = r.base.visible = !!g
      if (!g) continue
      r.mesh.material.map = this.texture('ring' + g.color)
      r.mesh.material.needsUpdate = true
      r.glow.material.color.set(PALETTE[g.color])
      r.base.material.color.set(BRIGHT[g.color])
      r.mesh.position.set(g.x, g.y, g.z)
      r.glow.position.copy(r.mesh.position)
      r.base.position.set(g.x, 0.024, g.z)
    }
  }
  syncBlocks(s) {
    while (this.barriers.length < s.blocks.length) {
      const box = new T.BoxGeometry(1, 1, 1)
      const mesh = new T.Mesh(
        box,
        new T.MeshBasicMaterial({
          color: 0x6bc9ff,
          opacity: 0.35,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      )
      const edges = new T.LineSegments(
        new T.EdgesGeometry(box),
        new T.LineBasicMaterial({ color: 0xcafcff, transparent: true, opacity: 0.94 }),
      )
      mesh.add(edges)
      this.world.add(mesh)
      this.barriers.push(mesh)
    }
    this.barriers.forEach((mesh, i) => {
      const b = s.blocks[i]
      mesh.visible = !!b
      if (!b) return
      mesh.position.set(b.x, b.y, b.z)
      mesh.scale.set(b.w, b.h, b.d)
    })
  }
  syncActor(s, t) {
    for (const [id, p] of this.pets) {
      if (!s.orbs.some((b) => b.id === id))
        p.mesh.visible = p.other.visible = p.spot.visible = p.aura.visible = false
    }
    for (const b of s.orbs) {
      const { mesh, other, spot, aura } = this.pet(b.id)
      mesh.visible = spot.visible = true
      aura.visible = !this.light || b.id < 12
      const p = shade(b)
      mesh.quaternion.copy(this.camera.quaternion)
      updatePet(mesh, b, this.effects.squash(b.id), t, false, clamp(-b.vx * 0.038, -0.48, 0.48))
      other.visible = s.shadows
      if (s.shadows) {
        other.quaternion.copy(this.camera.quaternion)
        updatePet(other, p, 0, t, true)
      }
      spot.position.set(p.x, 0.018, p.z)
      const r = b.radius * (3.8 + b.y * 0.19)
      spot.scale.set(r, r * 0.87, 1)
      aura.position.copy(mesh.position)
      aura.scale.setScalar(b.radius * 5.1)
      aura.material.color.set(PALETTE[b.color])
      aura.material.opacity = b.phase ? 0.24 : 0.63
    }
    for (const g of s.gates) {
      const { mesh, glow, base } = this.rings[g.id],
        dim = !canLight(s, g.id)
      mesh.quaternion.copy(this.camera.quaternion)
      const size = g.lit ? 1.26 : dim ? 1.61 : 2.47
      mesh.scale.setScalar(size * (1 + 0.028 * Math.cos(t * 3.51 + g.id)))
      mesh.material.opacity = g.lit ? 0.47 : dim ? 0.51 : 1
      mesh.material.color.setHex(g.lit ? 0xceffdf : dim ? 0x979dc6 : 0xffffff)
      glow.visible = !dim && !g.lit
      glow.material.opacity = 0.43 + 0.18 * Math.cos(t * 3.1)
      base.visible = !g.lit && !dim && g.y > 0.8
    }
  }
  render(dt, held = false) {
    const scaled = held ? 0 : dt * this.s.speed
    this.clock += scaled * (this.quiet ? 0.19 : 1)
    this.flow -= scaled * this.s.gravity
    const t = this.clock
    if (this.fallback) {
      this.backdrop.hidden = false
      if (this.dirty) {
        this.dirty = false
        const key = [this.width, this.height, this.s.sky, this.yaw, this.tilt, this.zoom].join('/')
        if (this.stillKey !== key) {
          paintStill(this)
          this.stillKey = key
        }
      }
    } else {
      this.moveWhale()
      this.orbit.rotation.y = t * 0.64
      this.crown.rotation.z = Math.sin(t * 0.84) * 0.014
      for (const m of this.falls) m.material.uniforms.time.value = this.flow
      for (const [i, m] of this.lights.entries()) {
        m.material.opacity =
          (0.62 + 0.16 * Math.sin(t * 2.6 + i)) * (i < 2 ? this.tower : this.crown).material.opacity
      }
      this.syncActor(this.s, t)
      const cache = this.light && performance.now() > this.cacheAt
      this.backdrop.hidden = !cache
      this.camera.layers.set(0)
      if (cache && !this.cached) {
        this.camera.layers.set(1)
        const dpr = Math.min(1.5, Math.sqrt(1840000 / (this.width * this.height)))
        this.renderer.setPixelRatio(dpr)
        this.renderer.render(this.scene, this.camera)
        this.backdrop.width = this.gl.width
        this.backdrop.height = this.gl.height
        this.backdrop.getContext('2d').drawImage(this.gl, 0, 0)
        this.renderer.setPixelRatio(this.ratio)
        this.camera.layers.set(0)
        this.cached = true
      }
      if (!cache) this.camera.layers.enable(1)
      this.renderer.render(this.scene, this.camera)
    }
    this.ink.clearRect(0, 0, this.width, this.height)
    if (this.fallback) paintActors(this)
    this.effects.render(dt)
  }
}
