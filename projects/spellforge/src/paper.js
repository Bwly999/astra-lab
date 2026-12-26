// Software fallback. Rasterize the same Blender diorama only when the view
// changes. Interactive bodies and bursts use the same projected scene coordinates.
import * as T from 'three'
import { R } from './levels.js'
import { PALETTE, disk, halo, arc, path, glyph } from './paint.js'
import { shade, canLight } from './world.js'
const srgb = Array.from({ length: 65536 }, (_, i) => {
  const v = i / 65535
  return 255 * (v < 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)
})
function triangle(w, h, pix, zbuf, a, b, c, r, g, blue, alpha) {
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
    right = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, c.x)))
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
    bottom = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, c.y)))
  const ax = a.x - c.x,
    ay = a.y - c.y,
    bx = b.x - c.x,
    by = b.y - c.y
  const det = ax * by - bx * ay
  if (Math.abs(det) < 0.0001) return
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const u = ((x - c.x) * by - (y - c.y) * bx) / det
      if (u < 0 || u > 1) continue
      const v = ((y - c.y) * ax - (x - c.x) * ay) / det
      if (v < 0 || v + u > 1) continue
      const depth = a.z * u + b.z * v + c.z * (1 - u - v)
      const j = x + y * w
      if (depth >= zbuf[j]) continue
      zbuf[j] = depth
      const idx = j * 4
      pix[idx] = r
      pix[idx + 1] = g
      pix[idx + 2] = blue
      pix[idx + 3] = alpha
    }
  }
}
export function paintStill(view) {
  const { still, camera } = view
  const c = still.getContext('2d')
  const w = still.width,
    h = still.height,
    zbuf = new Float32Array(w * h).fill(2)
  const image = c.createImageData(w, h)
  const data = image.data
  view.scene.updateMatrixWorld()
  const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  for (const mesh of view.static) {
    if (mesh.material.opacity < 0.31) continue
    const m = new T.Matrix4().multiplyMatrices(vp, mesh.matrixWorld)
    const { position: pos, color: col } = mesh.geometry.attributes,
      index = mesh.geometry.index.array
    const points = []
    for (let i = 0; i < pos.count; i++) {
      const p = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m)
      p.x = (p.x + 1) * 0.5 * w
      p.y = (1 - p.y) * 0.5 * h
      points.push(p)
    }
    const shade = mesh.material.color
    for (let i = 0; i < index.length; i += 3) {
      const j = index[i]
      triangle(
        w,
        h,
        data,
        zbuf,
        points[j],
        points[index[i + 1]],
        points[index[i + 2]],
        srgb[Math.round(col.getX(j) * 65535 * shade.r)],
        srgb[Math.round(col.getY(j) * 65535 * shade.g)],
        srgb[Math.round(col.getZ(j) * 65535 * shade.b)],
        255 * mesh.material.opacity,
      )
    }
  }
  // Inverse projection of the floor plane keeps compass marks under the stars.
  const tile = view.tile.material.map.image,
    n = tile.width
  const tex = tile.getContext('2d').getImageData(0, 0, n, n).data
  const inv = vp.clone().invert(),
    p = new T.Vector3(),
    eye = camera.position
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      p.set((x * 2) / w - 1, 1 - (y * 2) / h, 0)
        .applyMatrix4(inv)
        .sub(eye)
      if (p.y >= 0) continue
      const f = (0.003 - eye.y) / p.y
      const px = eye.x + p.x * f,
        pz = eye.z + p.z * f
      if (px * px + pz * pz > R * R) continue
      const j = x + y * w
      if (p.set(px, 0.003, pz).applyMatrix4(vp).z >= zbuf[j]) continue
      const k =
        (Math.min(n - 1, Math.floor((px / R + 1) * 0.5 * n)) +
          n * Math.min(n - 1, Math.floor((pz / R + 1) * 0.5 * n))) *
        4
      for (let m = 0; m < 4; m++) data[4 * j + m] = tex[k + m]
    }
  }
  c.putImageData(image, 0, 0)
}
function pet(c, p, r, b, shade = false) {
  const color = PALETTE[b.color]
  c.save()
  c.translate(p.x, p.y)
  c.scale(r, r)
  halo(c, 0, 0, 2.4, color, 0.65)
  if (b.phase) c.globalAlpha = 0.58
  for (const i of [-1, 1]) {
    path(
      c,
      [
        [0.19 * i, -0.68],
        [0.87 * i, -1.36],
        [0.87 * i, -0.26],
      ],
      '#fffcd9',
      0.036,
      color,
    )
    path(
      c,
      [
        [0.34 * i, -0.71],
        [0.79 * i, -1.17],
        [0.78 * i, -0.28],
      ],
      null,
      0,
      '#ffb8a8',
    )
  }
  const g = c.createRadialGradient(-0.34, -0.51, 0, 0.01, 0.03, 1.03)
  g.addColorStop(0, '#fffec7')
  g.addColorStop(0.37, color)
  g.addColorStop(1, shade ? '#1c0c41' : color)
  disk(c, 0, 0, 1, g)
  arc(c, 0, 0, 1, '#ffffba', 0.04)
  c.save()
  c.scale(1, 0.75)
  disk(c, 0, 0.25, 0.8, shade ? '#3e1c65' : '#fff4d8')
  c.restore()
  if (b.phase) c.globalAlpha = 1
  for (const i of [-1, 1]) {
    disk(c, 0.34 * i, 0.1, 0.105, shade ? '#ffffff' : '#281a35')
    disk(c, 0.34 * i - 0.02, 0.069, 0.032, '#ffffff')
    disk(c, 0.53 * i, 0.3, 0.101, '#ff70859a')
  }
  arc(c, 0, 0.22, 0.112, shade ? '#fff0b4' : '#52374a', 0.035, 0, Math.PI)
  glyph(c, b.color, 0, -0.59, 0.18, '#fff6bb')
  c.restore()
}
export function paintActors(view) {
  const { ink: c, s } = view
  for (const b of s.orbs) {
    const q = shade(b),
      p = view.pos(q),
      r = view.scaleAt(b) * b.radius
    const ground = view.at(q.x, 0.03, q.z)
    c.save()
    c.translate(ground.x, ground.y)
    c.scale(1, Math.sin(view.tilt))
    c.drawImage(view.texture('shadow').image, -1.9 * r, -1.9 * r, 3.8 * r, 3.8 * r)
    c.restore()
    if (s.shadows) pet(c, p, r * 0.87, q, true)
  }
  for (const g of s.gates) {
    const p = view.pos(g),
      r = view.scaleAt(g) * (g.lit ? 0.63 : canLight(s, g.id) ? 1.26 : 0.75)
    c.save()
    c.globalAlpha = g.lit ? 0.48 : canLight(s, g.id) ? 1 : 0.54
    c.drawImage(view.texture('ring' + g.color).image, p.x - r, p.y - r, r * 2, r * 2)
    c.restore()
  }
  for (const b of s.blocks) {
    const pts = []
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        for (const k of [-1, 1]) {
          const p = view.at(b.x + i * b.w * 0.5, b.y + j * b.h * 0.5, b.z + k * b.d * 0.5)
          pts.push([p.x, p.y])
        }
    for (const idx of [
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [1, 3, 7, 5],
      [0, 1, 3, 2],
      [4, 5, 7, 6],
    ]) {
      path(
        c,
        idx.map((i) => pts[i]),
        '#a6fdff',
        1,
        '#7ceaff33',
        true,
      )
    }
  }
  const sorted = [...s.orbs].sort((a, b) => view.pos(b).depth - view.pos(a).depth)
  for (const b of sorted) pet(c, view.pos(b), b.radius * view.scaleAt(b), b)
}
