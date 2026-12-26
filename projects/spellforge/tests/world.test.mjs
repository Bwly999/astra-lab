import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse, SpellError, RULE_CAP } from '../src/spells.js'
import { LEXICON } from '../src/lexicon.js'
import {
  LEVELS,
  FREE,
  RECIPES,
  R,
  H,
  ORB,
  garden,
  blueprint,
  INVITES,
  customGarden,
} from '../src/levels.js'
import { create, cast, fling, shade, step, HZ, MAX_BODIES } from '../src/world.js'
import { Session, encode, decode } from '../src/session.js'

function run(s, n, fn) {
  for (let i = 0; i < n; i++) {
    step(s)
    if (fn) fn(s, i)
    s.events.length = 0
  }
}
function state(s) {
  return JSON.parse(JSON.stringify({ ...s, events: [] }))
}
function inBounds(s) {
  assert.ok(s.orbs.length <= MAX_BODIES)
  assert.ok(s.rules.length <= RULE_CAP)
  assert.equal(new Set(s.orbs.map((b) => b.id)).size, s.orbs.length)
  for (const b of s.orbs) {
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'radius'])
      assert.ok(Number.isFinite(b[key]), key)
    assert.ok(b.y >= b.radius - 1e-6 && b.y <= H - b.radius + 1e-6, 'height at ' + s.tick)
    assert.ok(Math.hypot(b.x, b.z) <= R - b.radius + 1e-6, 'radial bound')
    assert.ok(['r', 'b', 'g'].includes(b.color))
    const p = shade(b)
    assert.ok(Math.hypot(p.x, p.z) <= R - p.radius + 1e-6)
  }
}
test('every spellbook label has a bilingual equivalent and a round-trip form', () => {
  for (const [, entries] of LEXICON)
    for (const [zh, , en, alias] of entries) {
      const a = parse(zh)
      assert.deepEqual(parse(en), a, en)
      if (alias) assert.deepEqual(parse(alias), a, alias)
      assert.deepEqual(parse(a[0].label), a, zh)
    }
  assert.deepEqual(parse('重力每十秒反转一次，影子会变成实体'), parse('every 10s flip + solid shadows'))
  assert.deepEqual(parse('当触顶时变蓝；两秒后 红星上浮'), parse('on top paint blue, after 2s red up'))
  assert.deepEqual(parse('Ｇ↑　＋　#３ → 蓝星'), parse('gravity up + #3 paint blue'))
  for (const level of LEVELS) for (const q of level.quick) assert.ok(parse(q).length)
})
test('natural variants are still parsed by explicit patterns; shadow step and right turns change trajectories', () => {
  assert.deepEqual(parse('flip gravity every 10s'), parse('重力每十秒反转一次'))
  assert.deepEqual(parse('蓝色星灵变透明'), parse('blue ghost'))
  assert.deepEqual(parse('shadows become solid'), parse('影子会变成实体'))
  const s = create()
  cast(s, '红星上浮')
  run(s, 40)
  const old = shade(s.orbs[0])
  cast(s, '红星影遁')
  assert.equal(s.orbs[0].x, old.x)
  assert.equal(s.orbs[0].y, ORB)
  assert.equal(s.orbs[0].vy, 0)
  cast(s, '向东')
  run(s, 7)
  const vx = s.orbs[0].vx
  cast(s, '右转')
  assert.equal(s.orbs[0].wind, 'S')
  assert.equal(s.orbs[0].vz, vx)
})
test('unknown verbs, code-like strings, arbitrary objects and out of range values never partially apply', () => {
  const s = create()
  const prior = state(s)
  for (const text of [
    '',
    '   ',
    null,
    {},
    '重力反转 + 烟花跳舞',
    '<img src=x onerror=alert(1)>',
    'new Function("x")',
    'constructor.constructor',
    'globalThis.alert(1)',
    'while(true) {}',
    'x'.repeat(181),
    '#0 jump',
    '#25 jump',
    'time 2.01',
    '弹力 1.51',
    '每0.01秒 重力反转',
    '每31秒 变色',
    '每2秒 每3秒 镜像',
    '每1秒复原',
    'jump+'.repeat(9),
  ]) {
    assert.throws(() => cast(s, text), SpellError, String(text))
    assert.deepEqual(state(s), prior)
  }
})
test('rule capacity preflight is atomic, repeated triggers are replaced', () => {
  const s = create()
  for (let i = 1; i <= RULE_CAP; i++) cast(s, '每' + i + '秒变色')
  cast(s, '每2秒变色')
  assert.equal(s.rules.length, RULE_CAP)
  const prior = state(s)
  assert.throws(() => cast(s, '重力翻转 + 每2秒镜像'), SpellError)
  assert.deepEqual(state(s), prior)
  cast(s, '取消触发 + 每2秒镜像')
  assert.equal(s.rules.length, 1)
})
for (const [index, l] of LEVELS.entries())
  test('garden ' + (index + 1) + ' / ' + l.title + ' solves at par using physical contacts', () => {
    const s = create(index)
    run(s, 60)
    assert.equal(s.won, false)
    cast(s, l.answer)
    const gates = [],
      collisions = []
    run(s, 9 * HZ, (world, t) => {
      if (t % 10 === 0) inBounds(world)
      for (const e of world.events) {
        if (e.type === 'gate') gates.push(e)
        if (e.type === 'impact') collisions.push(e)
      }
    })
    assert.ok(s.won)
    assert.equal(s.strokes, l.par)
    assert.equal(gates.length, s.gates.length)
    if (l.sync) assert.equal(new Set(gates.map((e) => e.tick)).size, 1)
    if (l.ordered)
      assert.deepEqual(
        gates.map((e) => e.id),
        s.gates.map((g) => g.id),
      )
    if (index === 9) assert.ok(collisions.some((e) => e.kind === 'shade' && e.id === 2))
  })
for (const [guest, invite] of Object.entries(INVITES)) {
  test(
    'guest puzzle ' + invite.title + ' replays in the editor format and lights all its rings at par',
    () => {
      const { seed, design, answer, par } = invite
      const original = new Session(FREE, seed, design)
      original.act(answer)
      assert.equal(customGarden(seed, design).guest, guest)
      const variant = structuredClone(design)
      variant[0] = 'any'
      assert.equal(customGarden(seed, variant).guest, undefined)
      assert.equal(customGarden(seed + 3, design).guest, undefined)
      const recall = new Session()
      recall.loadLetter(original.share())
      assert.deepEqual(recall.s.design, design)
      assert.equal(recall.s.strokes, par)
      const hits = []
      run(recall.s, HZ * 4, (s) => {
        for (const e of s.events) if (e.type === 'gate') hits.push(e.tick)
      })
      assert.ok(recall.s.won)
      assert.equal(recall.s.score, recall.s.gates.length)
      if (guest === 'whale') {
        assert.equal(hits.length, 6)
        assert.equal(new Set(hits).size, 1)
      }
      const puzzle = new Session()
      puzzle.loadLetter(original.share(true))
      assert.equal(puzzle.s.strokes, 0)
      assert.deepEqual(puzzle.s.design, design)
    },
  )
}
test('ordinary bodies stop on glass while a phased one passes through', () => {
  const s = create(1)
  cast(s, '蓝星上浮')
  run(s, HZ * 2)
  assert.ok(s.orbs[0].y < 1.6)
  assert.equal(s.won, false)
  cast(s, '蓝星透明')
  run(s, HZ)
  assert.ok(s.won)
  cast(s, '蓝星实体')
  assert.equal(s.orbs[0].phase, false)
})
test('shadows are moving colliders, independent of their visual appearance', () => {
  const s = create(9),
    a = s.orbs[0],
    b = s.orbs[1],
    start = b.x
  cast(s, '红星上浮')
  run(s, HZ)
  assert.equal(b.x, start)
  assert.ok(shade(a).x > a.x + 2)
  assert.equal(s.won, false)
  const solid = create(9)
  cast(solid, '红星上浮 + 影子实体')
  run(solid, HZ)
  assert.ok(solid.orbs[1].x > 1.9 && solid.won)
  const dark = create(4)
  cast(dark, '重力反转')
  run(dark, HZ)
  assert.equal(dark.won, false)
  cast(dark, '影子实体')
  run(dark, HZ)
  assert.ok(dark.won)
})
test('timers fire at the exact fixed tick, delayed events fire once, and opposite magnet forces separate or converge', () => {
  const s = create()
  cast(s, '重力每十秒反转一次 + 1秒后 镜像')
  run(s, HZ - 1)
  assert.equal(s.orbs.length, 3)
  step(s)
  assert.equal(s.orbs.length, 6)
  run(s, 9 * HZ - 1)
  assert.equal(s.gravity, -1)
  step(s)
  assert.equal(s.gravity, 1)
  run(s, 10 * HZ)
  assert.equal(s.gravity, -1)
  assert.equal(s.orbs.length, 6)
  assert.equal(s.rules.length, 1)
  const a = create(6),
    b = create(6)
  cast(a, '相吸')
  cast(b, '相斥')
  run(a, 35)
  run(b, 35)
  assert.ok(a.orbs[0].x > b.orbs[0].x)
  assert.ok(a.orbs[0].vx > 0 && b.orbs[0].vx < 0)
})
test('single-body scope, global overrides and restore are reversible', () => {
  const s = create()
  cast(s, '#1 上浮 + #2 变红 + #3 定身 + 影子实体 + 镜像 + 相吸 + 时间 ×0.5 + 每2秒 重力反转')
  run(s, 12)
  assert.equal(s.orbs[0].lift, 1)
  assert.equal(s.orbs[1].lift, null)
  assert.equal(s.orbs[2].locked, true)
  cast(s, '重力向下')
  assert.ok(s.orbs.every((b) => b.lift === null))
  const p = s.orbs.map((b) => b.y)
  cast(s, '复原')
  assert.deepEqual(
    s.orbs.map((b) => b.color),
    ['r', 'b', 'g'],
  )
  assert.deepEqual(
    s.orbs.map((b) => b.y),
    p.slice(0, 3),
  )
  assert.ok(s.orbs.every((b) => b.radius === ORB && !b.locked))
  assert.deepEqual([s.speed, s.rules.length, s.gravity, s.shadows, s.magnet], [1, 0, -1, false, 0])
})
test('world is stable under gravity, high restitution, forced growth, collisions, and repeated mirroring', () => {
  for (const [, title, spell] of RECIPES) {
    const s = create(FREE, 3177)
    cast(s, spell)
    cast(s, '每0.25秒镜像 + 每0.5秒变大 + 每0.75秒跃起 + 落地时变小 + 高弹 + 影子实体')
    run(s, 15 * HZ, (world, i) => {
      if (i % 3 === 0) inBounds(world)
    })
    assert.equal(s.orbs.length, 24, title)
  }
})
test('trajectory and score are consequences of simulation, not the exact suggested string', () => {
  const s = create()
  assert.ok(fling(s, 1, 0, 14, 0))
  run(s, HZ)
  assert.ok(s.won)
  assert.equal(s.strokes, 1)
  assert.equal(fling(s, 444, 1, 1, 1), false)
  assert.equal(fling(s, 1, 1, NaN, 1), false)
  const b = create(3)
  cast(b, '跃起')
  run(b, HZ)
  assert.equal(b.score, 0)
})
test('speed, pause, undo and replay preserve deterministic world ticks', () => {
  const p = new Session(FREE, 321)
  const initial = state(p.s)
  p.act('时间减半 + 每1秒 镜像 + 红星上浮')
  for (let i = 0; i < 120; i++) p.advance(1 / 60)
  assert.ok(Math.abs(p.s.tick - HZ) <= 1)
  const then = state(p.s)
  p.act('暂停')
  for (let i = 0; i < 90; i++) p.advance(1 / 30)
  assert.equal(p.s.tick, then.tick)
  p.act('继续')
  p.act(1, -0.1, 9.99, 2.2)
  const end = p.s.tick
  const fresh = new Session()
  fresh.loadLetter(p.share())
  while (fresh.s.tick < end) {
    step(fresh.s)
    fresh.runDue()
  }
  assert.deepEqual(state(fresh.s), state(p.s))
  assert.ok(p.undo() && p.undo() && p.undo())
  assert.deepEqual(state(p.s), then)
  assert.ok(p.undo())
  assert.deepEqual(state(p.s), initial)
  assert.equal(p.undo(), false)
})
test('custom puzzles retain geometry, order and seed, with or without a solution', () => {
  const design = [
    'order',
    [
      ['r', -2, 0.5],
      ['R', -2, 0.5, 1.9],
      ['B', -2, 0.5, 4.2],
      ['-', -2, 0.5, 2.9],
    ],
  ]
  const session = new Session(FREE, 901, design)
  session.act('透明 + 入环时变色 + 上浮')
  const blank = session.share(true),
    full = session.share()
  const a = new Session(),
    b = new Session()
  a.loadLetter(blank)
  b.loadLetter(full)
  assert.deepEqual(a.s.design, design)
  assert.equal(a.s.strokes, 0)
  assert.equal(b.s.strokes, 3)
  run(a.s, 120)
  run(b.s, 120)
  assert.equal(a.s.won, false)
  assert.equal(b.s.won, true)
  b.reset()
  assert.deepEqual(b.s.design, design)
  assert.deepEqual(b.s.blocks, a.s.blocks)
  assert.throws(() => create(5, 0, design), SpellError)
  for (const invalid of [
    ['order', []],
    [
      'any',
      [
        ['r', 0, 0],
        ['S', 1, 2, 4],
      ],
    ],
    [
      'sync',
      [
        ['r', 2, 6],
        ['B', 0, 0, 1],
      ],
    ],
    ['bad', []],
    ['any', [['a', 0, 0]]],
    [
      'any',
      [
        ['r', 0, 0],
        ['b', 0.5, 0],
      ],
    ],
  ]) {
    assert.throws(() => create(FREE, 0, invalid), SpellError)
  }
  assert.equal(blueprint(['sync', design[1]]).sync, true)
})
test('sharing rejects malformed or unbounded instructions without replacing a running world', () => {
  const p = new Session(2, 9654)
  p.act('镜像')
  const code = p.share()
  for (const bad of [
    'SF1.',
    '<script>',
    'SF1.e30',
    'SF1.'.padEnd(130000, 'x'),
    encode(0, 1, [[0, 'alert(1)']]),
    encode(20, 1, []),
    encode(1, 1, [
      [4, 'jump'],
      [0, 'pause'],
    ]),
    encode(1, 1, [[0, 1, 0, 19, 0]]),
    encode(1, 1, [[0, 1, 1, null, 1]]),
  ]) {
    assert.throws(() => p.loadLetter(bad), SpellError)
    assert.equal(p.share(), code)
  }
  assert.throws(() => encode(1, 4, Array(161).fill([0, 'jump'])), SpellError)
  assert.deepEqual(decode(code), { level: 2, seed: 9654, events: [[0, '镜像']] })
  assert.deepEqual(garden(7024), garden(7024))
  assert.notDeepEqual(garden(7024), garden(7025))
})
