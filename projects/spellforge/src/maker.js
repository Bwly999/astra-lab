import { blueprint, customGarden, FREE } from './levels.js'
import { PALETTE, arc, halo, glyph, disk, path } from './paint.js'
import { element, button } from './panels.js'

const copy = (v) => JSON.parse(JSON.stringify(v))
const types = ['r', 'b', 'g', 'R', 'B', 'G', 'S', '-', '|', 'del']
const tools = ['红星', '蓝星', '金星', '菱环', '滴环', '金环', '月环', '横板', '立壁', '擦除']
const labels = { any: '任意', order: '依次', sync: '同时' }
const clamp = (a, x, y) => Math.max(x, Math.min(a, y))

// A small cartographer's table. This is a true level editor, not an image:
// every mark is interpreted by levels.blueprint in the same physics world.
export function openMaker(panels) {
  const app = panels.app
  const original = app.s.design
  let [mode, items] = original ? copy(original) : ['any', [['r', 0, 1.5]]]
  let seed = app.s.seed
  let tool = 'R',
    height = 3.8,
    cursor = null
  const history = []
  panels.open('布置星庭', 'GARDEN MAKER')
  const body = panels.body
  const root = element('div', 'workbench')
  const board = element('canvas', 'makerBoard')
  board.tabIndex = 0
  board.setAttribute('aria-label', '俯视星盘。点按放置，也可用方向键选位，回车放置')
  board.width = board.height = 720
  const ctx = board.getContext('2d')
  const note = element('div', 'note')
  const aside = element('div', 'palette')
  const grid = element('div', 'brushes')
  const strip = element('div', 'heights')
  const slider = element('input', 'meter')
  slider.type = 'range'
  slider.min = 0.4
  slider.max = 4.7
  slider.step = 0.1
  slider.value = height
  slider.setAttribute('aria-label', '放置高度')
  const level = element('span', '', '')
  const rules = element('div', 'mode')
  const sky = element('div', 'mode')
  const info = element('div', 'subtle', '俯视星盘，点按网格落笔。星灵在地面，同一格可叠放高环。')
  const flash = (text, bad = false) => {
    note.textContent = text
    note.classList.toggle('bad', bad)
  }
  function update(message) {
    for (const e of [...grid.children]) e.classList.toggle('picked', e.dataset.tool === tool)
    for (const e of [...rules.children]) e.classList.toggle('picked', e.dataset.mode === mode)
    for (const e of [...sky.children]) e.classList.toggle('picked', Number(e.dataset.sky) === seed % 3)
    slider.disabled = 'rbgS'.includes(tool) || tool === 'del'
    slider.min = tool === '-' ? 1.1 : tool === '|' ? 1.3 : 0.4
    slider.max = tool === '-' ? 4.5 : tool === '|' ? 3.8 : 4.7
    height = clamp(height, +slider.min, +slider.max)
    slider.value = height
    level.textContent =
      tool === 'del' ? '擦掉最近的一件' : slider.disabled ? '贴地' : '高度 ' + height.toFixed(1)
    undo.disabled = !history.length
    clear.disabled = !items.length
    const model = blueprint([mode, items])
    launch.disabled = !model.gates.length || !model.orbs.length
    flash(
      message ||
        '星灵 ' +
          model.orbs.length +
          '/8  ·  星环 ' +
          model.gates.length +
          '/6  ·  晶壁 ' +
          model.blocks.length +
          '/4',
    )
    draw()
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 360, 360)
    ctx.clearRect(-360, -360, 720, 720)
    const bg = ctx.createRadialGradient(-120, -145, 14, 0, 0, 351)
    bg.addColorStop(0, ['#3d8e90', '#905573', '#514895'][seed % 3])
    bg.addColorStop(1, '#132a47')
    disk(ctx, 0, 0, 343, bg)
    arc(ctx, 0, 0, 334, '#fbd28c', 4)
    arc(ctx, 0, 0, 304, '#edd28ba6', 2)
    for (let i = -8; i <= 8; i++) {
      const x = i * 36,
        y = Math.sqrt(304 * 304 - x * x)
      const color = i ? '#99d2de3d' : '#fdd59684'
      path(
        ctx,
        [
          [x, -y],
          [x, y],
        ],
        color,
        i ? 1.5 : 2.5,
      )
      path(
        ctx,
        [
          [-y, x],
          [y, x],
        ],
        color,
        i ? 1.5 : 2.5,
      )
      for (let j = -8; j <= 8; j++)
        if (Math.hypot(x, j * 36) < 304) disk(ctx, x, j * 36, 2.35, '#f8f0ce61')
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 23px serif'
    ctx.fillStyle = '#ffdc86'
    ;['N', 'E', 'S', 'W'].forEach((s, i) =>
      ctx.fillText(s, Math.sin((i * Math.PI) / 2) * 319, -Math.cos((i * Math.PI) / 2) * 319),
    )
    for (const [kind, u, v, h] of items) {
      if (!'-|'.includes(kind)) continue
      const x = u * 72,
        y = v * 72,
        a = kind === '-' ? 75.6 : 9,
        b = kind === '-' ? 59.4 : 75.6
      path(
        ctx,
        [
          [x - a, y - b],
          [x + a, y - b],
          [x + a, y + b],
          [x - a, y + b],
        ],
        '#bffbff',
        3,
        '#93effc47',
        true,
      )
      ctx.font = 'bold 24px sans-serif'
      ctx.fillStyle = '#c6f4ff'
      ctx.fillText(h.toFixed(1), x, y + b - 16)
    }
    let n = 0
    for (const [kind, u, v, h] of items) {
      if ('-|'.includes(kind)) continue
      const x = u * 72,
        y = v * 72,
        color = PALETTE[kind.toLowerCase()]
      halo(ctx, x, y, 58, color, 0.68)
      if ('rbg'.includes(kind)) {
        disk(ctx, x, y, 22, color)
        arc(ctx, x, y, 22, '#fff2d1', 2)
        glyph(ctx, kind, x, y, 12, '#fffdea')
      } else {
        n++
        arc(ctx, x, y, 34, color, 7)
        arc(ctx, x, y, 40, '#ffe5a3', 1.5)
        const text = (mode === 'order' ? n + ' · ' : '') + h.toFixed(1)
        ctx.font = 'bold 22px sans-serif'
        const w = ctx.measureText(text).width
        ctx.fillStyle = '#081a35eb'
        ctx.fillRect(x - w / 2 - 5, y - 61, w + 10, 27)
        ctx.fillStyle = '#ffeca6'
        ctx.fillText(text, x, y - 47)
      }
    }
    if (cursor) {
      const [x, y] = cursor
      arc(ctx, x * 72, y * 72, 26, '#ffedab', 4)
      path(
        ctx,
        [
          [x * 72 - 33, y * 72],
          [x * 72 + 33, y * 72],
        ],
        '#ffedab',
        2,
      )
      path(
        ctx,
        [
          [x * 72, y * 72 - 33],
          [x * 72, y * 72 + 33],
        ],
        '#ffedab',
        2,
      )
    }
  }
  function save() {
    history.push(copy(items))
    if (history.length > 32) history.shift()
  }
  function place(x, z) {
    if (tool === 'del') {
      let best = 0.74,
        pos = -1
      for (let i = items.length - 1; i >= 0; i--) {
        const [, a, b] = items[i],
          dist = Math.hypot(a - x, b - z)
        if (dist < best) {
          pos = i
          best = dist
        }
      }
      if (pos !== -1) {
        save()
        items.splice(pos, 1)
        update()
      } else flash('这附近没有物件', true)
      return
    }
    const p = 'rbg'.includes(tool) ? [tool, x, z] : [tool, x, z, tool === 'S' ? 0.4 : height]
    try {
      blueprint([mode, [...items, p]])
    } catch (e) {
      flash(e.message, true)
      return
    }
    save()
    items.push(p)
    app.audio.ping(590 + items.length * 8, 0.18, 0.3)
    update()
  }
  function point(e) {
    const r = board.getBoundingClientRect()
    return [
      Math.round(((e.clientX - r.left) / r.width - 0.5) * 20) / 2,
      Math.round(((e.clientY - r.top) / r.height - 0.5) * 20) / 2,
    ]
  }
  board.addEventListener('click', (e) => {
    cursor = null
    place(...point(e))
    draw()
  })
  board.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const p = point(e)
    if (Math.hypot(...p) > 4.21) {
      cursor = null
      draw()
      return
    }
    if (!cursor || cursor.join() !== p.join()) {
      cursor = p
      draw()
    }
  })
  board.addEventListener('pointerleave', () => {
    cursor = null
    draw()
  })
  board.addEventListener('keydown', (e) => {
    const move = {
      ArrowLeft: [-0.5, 0],
      ArrowRight: [0.5, 0],
      ArrowUp: [0, -0.5],
      ArrowDown: [0, 0.5],
    }[e.key]
    if (!move && e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    cursor ||= [0, 0]
    if (move) {
      const p = cursor.map((v, i) => v + move[i])
      if (Math.hypot(...p) <= 4.21) cursor = p
    } else place(...cursor)
    draw()
  })
  for (const [i, kind] of types.entries()) {
    const b = button(
      tools[i],
      () => {
        tool = kind
        update()
      },
      'brush',
    )
    b.dataset.tool = kind
    if (!'-|'.includes(kind) && kind !== 'del') {
      const dot = element('i', kind === kind.toLowerCase() ? 'orbDot' : 'gateDot')
      dot.style.color = PALETTE[kind.toLowerCase()]
      b.prepend(dot)
    }
    grid.append(b)
  }
  slider.oninput = () => {
    height = Number(slider.value)
    update()
  }
  strip.append(level, slider)
  for (const [k, label] of Object.entries(labels)) {
    const b = button(
      label,
      () => {
        mode = k
        update()
      },
      'brush',
    )
    b.dataset.mode = k
    rules.append(b)
  }
  for (let i = 0; i < 3; i++) {
    const b = button(
      ['春庭', '晚钟', '星湾'][i],
      () => {
        seed = Math.min(4294967292, seed - (seed % 3)) + i
        update()
      },
      'brush',
    )
    b.dataset.sky = i
    sky.append(b)
  }
  const undo = button(
    '撤回',
    () => {
      if (history.length) {
        items = history.pop()
        update()
      }
    },
    'action',
    'undo',
  )
  const clear = button('清空', () => {
    save()
    items = []
    update('先放星灵，再放星环。')
  })
  const launch = button(
    '进入试玩',
    () => {
      try {
        const design = [mode, items]
        customGarden(seed, design)
        app.enter(FREE, seed, design)
      } catch (e) {
        flash(e.message, true)
      }
    },
    'gold',
    'play',
  )
  const left = element('div', 'tabletop')
  left.append(board, note)
  aside.append(grid, strip, element('small', '', '点亮顺序'), rules, element('small', '', '天空'), sky)
  root.append(left, aside)
  body.append(info, root)
  panels.p(
    '星环上方是高度。依次模式按放置顺序开启，同时模式需要一瞬间全部碰到。完成后可从星笺分享纯谜面。',
    'subtle',
  )
  panels.footer(undo, clear, launch)
  update()
}
