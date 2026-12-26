import { fling, step } from './world.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function wireGarden(app) {
  const v = app.view,
    el = v.fx,
    contacts = new Map()
  let drag,
    pinch,
    prevTap = -1000
  const len = () => {
    const [a, b] = [...contacts.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const xy = (e) => {
    const r = el.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  function toss(dx, dy) {
    const u = Math.max(33, v.unit)
    const lateral = clamp((dx * 4.15) / u, -13.8, 13.8)
    const vertical = clamp((-dy * 4.43) / u, -15.2, 15.2)
    // Near the horizon a swipe throws vertically. A high view lets a
    // player skim stars along the ground in the camera's forward direction.
    const flat = clamp((v.tilt - 0.54) / 0.68, 0, 1)
    const depth = vertical < 0 ? -vertical * (0.51 + 0.49 * flat) : -vertical * flat
    const up = vertical < 0 ? vertical * (1 - flat) : vertical * (1 - 0.84 * flat)
    const x = Math.cos(v.yaw) * lateral + Math.sin(v.yaw) * depth
    const z = -Math.sin(v.yaw) * lateral + Math.cos(v.yaw) * depth
    return [x, up, z].map((n) => Number(clamp(n, -17, 17).toFixed(3)))
  }
  function preview(q) {
    const s = JSON.parse(JSON.stringify({ ...app.s, events: [] }))
    const id = drag.hit.id
    const b = s.orbs.find((o) => o.id === id)
    if (!b) return
    const points = [],
      a = v.pos(b)
    drag.velocity = toss(q.x - drag.start.x, q.y - drag.start.y)
    fling(s, id, ...drag.velocity)
    for (let i = 1; i <= 72; i++) {
      step(s)
      if (i % 5 === 0) points.push({ x: b.x, y: b.y, z: b.z })
    }
    v.effects.aim = { a, b: q, points }
  }
  function cancel() {
    drag = null
    pinch = null
    app.aiming = false
    v.effects.aim = null
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || app.inPanel) return
    const p = xy(e)
    contacts.set(e.pointerId, p)
    el.setPointerCapture(e.pointerId)
    document.activeElement?.blur()
    app.hideToast()
    app.closeTray()
    if (contacts.size === 2) {
      cancel()
      pinch = { value: len(), zoom: v.zoom }
    } else if (contacts.size === 1) {
      const hit = v.hit(p.x, p.y)
      drag = { start: p, prev: p, id: e.pointerId, hit, moved: false }
      app.aiming = hit?.kind === 'orb'
    }
  })
  el.addEventListener('pointermove', (e) => {
    const q = xy(e)
    if (!contacts.has(e.pointerId)) {
      if (e.pointerType === 'mouse') el.style.cursor = v.hit(q.x, q.y) ? 'pointer' : 'grab'
      return
    }
    contacts.set(e.pointerId, q)
    if (pinch && contacts.size === 2) {
      v.setZoom((pinch.zoom * len()) / Math.max(pinch.value, 1))
      return
    }
    if (!drag || drag.id !== e.pointerId) return
    if (!drag.moved && Math.hypot(q.x - drag.start.x, q.y - drag.start.y) > 7) drag.moved = true
    if (drag.moved) {
      if (drag.hit?.kind === 'orb') preview(q)
      else v.orbitBy(q.x - drag.prev.x, q.y - drag.prev.y)
    }
    drag.prev = q
  })
  el.addEventListener('pointerup', (e) => {
    contacts.delete(e.pointerId)
    if (drag && drag.id === e.pointerId) {
      const { hit, moved, velocity } = drag
      if (moved && velocity) app.act(hit.id, ...velocity)
      else if (!moved) {
        if (hit?.kind === 'orb') app.tray(hit.id)
        else if (hit?.kind === 'secret') app.discover(hit.id)
        else if (hit?.kind === 'gate') app.panels.hint()
        else {
          if (performance.now() - prevTap < 340) v.resetView()
          prevTap = performance.now()
        }
      }
    }
    cancel()
  })
  for (const key of ['pointercancel', 'lostpointercapture'])
    el.addEventListener(key, (e) => {
      if (contacts.delete(e.pointerId)) cancel()
    })
  window.addEventListener('blur', () => {
    contacts.clear()
    cancel()
  })
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      v.setZoom(v.zoom * Math.exp(-clamp(e.deltaY, -130, 130) * 0.00168))
    },
    { passive: false },
  )
  el.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return
    if (e.key === 'Escape') {
      if (app.inPanel) app.panels.close()
      else if (document.activeElement === app.spell) app.spell.blur()
      else {
        app.closeTray()
        app.hideToast()
        v.resetView()
      }
      return
    }
    if (app.inPanel || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
    if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault()
      app.pause()
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      app.undo()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    switch (e.key.toLowerCase()) {
      case '/':
        e.preventDefault()
        app.spell.focus()
        break
      case 'b':
        app.panels.book()
        break
      case 'h':
        app.panels.hint()
        break
      case 'r':
        app.reset()
        break
      case 'm':
        app.panels.map()
        break
      case 'f':
        app.free()
        break
      case '0':
        v.resetView()
        break
      case 'arrowleft':
        v.orbitBy(20, 0)
        break
      case 'arrowright':
        v.orbitBy(-20, 0)
        break
      case 'arrowup':
        v.orbitBy(0, 16)
        break
      case 'arrowdown':
        v.orbitBy(0, -16)
        break
      case '+':
      case '=':
        v.setZoom(v.zoom * 1.1)
        break
      case '-':
        v.setZoom(v.zoom / 1.1)
        break
    }
  })
}
