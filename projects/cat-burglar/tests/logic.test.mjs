// Run with Node's built-in runner. Routes contain only normal input events.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project, unproject, ground, distance, diff, bearing, BOUNDS } from '../src/geometry.mjs'
import {
  Run,
  STEP,
  CALL_CD,
  CONTACT_RADIUS,
  SKILLS,
  COSTS,
  TOY_NAMES,
  BOX_BONUS,
  MEDAL_FISH,
  roomTotal,
  shotPlan,
  shotPoint,
  freshProfile,
  readProfile,
  reward,
  upgrade
} from '../src/simulation.mjs'

const read = (url) => JSON.parse(readFileSync(new URL(url, import.meta.url), 'utf8'))
const levels = read('../src/levels.json')
const routes = read('./routes.json')
const medals = read('./medals.json')
const sheet = read('../assets/toys.json').frames
const tick = (r, seconds) => {
  for (let i = 0, n = Math.round(seconds / STEP); i < n; ++i) r.step()
}
const close = (a, b, epsilon = 1e-6) => assert.ok(Math.abs(a - b) < epsilon, `${a} differs from ${b}`)

function issue(r, a) {
  if (typeof a === 'number') r.goToy(r.toys[a])
  else if (Array.isArray(a)) {
    const [id, box] = a,
      toy = r.toys[id]
    r.goToy(toy, aimFor(toy, r.boxes[box]))
  } else if (a === 'box') r.goBox(r.boxes[0])
  else if (a === 'call') r.call()
  else if (a === 'pose') r.pose()
  else throw new Error('Invalid test input')
}

test('Each level has valid anchors, projection round-trips and a distinct goal', () => {
  assert.ok(levels.length >= 5)
  assert.equal(new Set(levels.map((l) => l.rule)).size, levels.length)
  const seen = new Set()
  for (const [i, l] of levels.entries()) {
    const r = new Run(l, i)
    assert.equal(ground(l, ...l.start), 0)
    assert.ok(l.time > l.par && l.par > 0)
    for (const b of l.boxes) assert.equal(ground(l, ...b), 0)
    for (const [x, y] of l.route) assert.equal(ground(l, x, y), 0)
    for (let k = 0; k < l.waves.length; k++) {
      r.setupWave(k)
      for (const t of r.toys) {
        assert.equal(ground(l, t.x, t.y), t.z)
        assert.ok(t.z > 0 && sheet[t.kind] && TOY_NAMES[t.kind])
        const v = project(t.x, t.y, t.z)
        const p = unproject(v.x, v.y, t.z)
        close(p.x, t.x)
        close(p.y, t.y)
        seen.add(t.kind)
      }
    }
  }
  assert.equal(seen.size, Object.keys(TOY_NAMES).length)
})

for (const [i, level] of levels.entries()) {
  test(`Stage ${i + 1} can be completed with three stars before any upgrade`, () => {
    const r = new Run(level, i)
    let current = 0
    for (const [time, a] of routes[i]) {
      tick(r, time - current)
      current = time
      issue(r, a)
    }
    tick(r, 4)
    assert.equal(r.outcome, 'win')
    assert.ok(r.maxCombo >= 2)
    assert.equal(r.totalHit, level.waves.flat().length)
    assert.equal(r.hit, r.toys.length)
    assert.ok(r.events.some((e) => e.type === 'leap'))
    assert.ok(r.events.some((e) => e.type === 'bounce'))
    if (r.rule === 'pose') assert.equal(r.posed, true)
    if (r.rule === 'hide') assert.equal(r.hidden, true)
    if (r.rule === 'call') assert.equal(r.called, true)
    if (r.rule === 'double') assert.equal(r.round, 1)
    if (r.rule === 'pair') assert.equal(r.paired, true)
    const profile = freshProfile()
    assert.equal(reward(profile, r).stars, 3)
    assert.equal(profile.best[i], r.score)
    const earned = profile.fish
    assert.equal(earned, 6)
    reward(profile, r)
    assert.equal(profile.fish, earned)
    const elapsed = r.elapsed
    tick(r, 7)
    assert.equal(r.elapsed, elapsed)
  })
}

test('Patrol has a safe warning, a deterministic field of view and a walk between stops', () => {
  const r = new Run(levels[0])
  tick(r, r.level.rest + 0.12)
  assert.equal(r.warning, true)
  assert.equal(r.inSight, false)
  assert.equal(r.alert, 0)
  const stop = r.owner.stop
  let outside = false,
    inside = false
  for (let i = 0; i < 800; i++) {
    r.step()
    if (!r.watching) continue
    const d = Math.abs(diff(r.owner.a, bearing(r.owner, r.cat)))
    assert.equal(r.inSight, d <= r.fan)
    if (r.inSight) inside = true
    else outside = true
  }
  assert.ok(inside && outside)
  assert.notEqual(r.owner.stop, stop)
})

test('The owner senses a cat at her feet just behind her only during a check', () => {
  const r = new Run(levels[0])
  r.call()
  const o = r.owner
  function standBehind(radius) {
    r.cat.x = o.x - radius * Math.sin(o.goalA)
    r.cat.y = o.y + radius * Math.cos(o.goalA)
  }
  standBehind(CONTACT_RADIUS - 0.01)
  tick(r, 0.5)
  assert.ok(r.warning && !r.inSight)
  tick(r, 0.33)
  assert.ok(r.inSight && r.alert > 0)
  assert.ok(Math.abs(diff(o.a, bearing(o, r.cat))) > r.fan)
  standBehind(CONTACT_RADIUS + 0.01)
  tick(r, 0.05)
  assert.ok(r.watching && !r.inSight)
})

test('The voice lure points to the old position and cannot be spammed', () => {
  const r = new Run(levels[0])
  r.call()
  assert.equal(r.callCD, CALL_CD)
  const lure = r.owner.lure
  r.walk({ x: -3, y: 1.7 })
  tick(r, 0.99)
  assert.equal(r.owner.stage, 'focus')
  assert.ok(distance(r.cat, lure) > 1.36)
  assert.ok(Math.abs(diff(r.owner.a, bearing(r.owner, lure))) < 0.06)
  r.call()
  assert.strictEqual(r.owner.lure, lure)
  assert.ok(r.callCD < CALL_CD)
})

test('A stationary cat can be caught. Posing eliminates the same risk. Waiting can time out', () => {
  const a = new Run(levels[0])
  a.call()
  tick(a, 0.85)
  a.action()
  tick(a, 4)
  assert.equal(a.outcome, 'caught')
  assert.equal(a.peak, 100)
  assert.equal(reward(freshProfile(), a), null)
  const b = new Run(levels[0])
  b.call()
  tick(b, 1.312)
  assert.ok(b.alert > 0)
  b.pose()
  tick(b, 2)
  assert.equal(b.alert, 0)
  assert.equal(b.posed, true)
  tick(b, b.level.time)
  assert.equal(b.outcome, 'timeout')
  assert.equal(b.remaining, 0)
})

test('A cardboard box protects, then an exit clears the box instead of catching in a loop', () => {
  const r = new Run(levels[0])
  r.goBox(r.boxes[0])
  tick(r, 1.75)
  assert.equal(r.cat.action, 'box')
  r.call()
  tick(r, 3)
  assert.equal(r.alert, 0)
  assert.ok(r.hidden)
  r.action()
  tick(r, 1.44)
  assert.ok(!r.hidden && !r.nearbyBox)
  r.action()
  tick(r, 2.8)
  assert.equal(r.hit, 1)
})

test('Paws launch a toy before it tumbles, bounces, loses energy and settles', () => {
  const r = new Run(levels[0], 0, true)
  const t = r.toys[1]
  r.goToy(t)
  tick(r, 0.15)
  assert.equal(t.state, 'ready')
  for (let i = 0; i < 240 && t.state === 'ready'; i++) r.step()
  assert.equal(t.state, 'flying')
  assert.ok(t.vz > 0 && Math.abs(t.spin) > 0.5)
  tick(r, 0.1)
  assert.ok(t.z > t.home[4])
  tick(r, 4)
  assert.equal(t.state, 'down')
  assert.equal(t.z, 0)
  assert.ok(t.bounces > 0 && Math.hypot(t.vx, t.vy) < 0.06)
  const score = r.score
  r.goToy(t)
  tick(r, 4)
  assert.equal(r.score, score)
})

test('Pair expiry returns the first flower, cancels stale targeting and prevents point farming', () => {
  const r = new Run(levels[4], 4)
  r.goToy(r.toys[1])
  tick(r, 1.31)
  assert.equal(r.hit, 1)
  assert.ok(r.pairLeft > 0)
  const pts = r.score
  r.pose()
  tick(r, 5)
  assert.equal(r.hit, 0)
  assert.equal(r.toys[1].state, 'ready')
  assert.equal(r.pairLeft, 0)
  r.goToy(r.toys[1])
  tick(r, 0.68)
  assert.equal(r.score, pts)
  assert.equal(r.hit, 1)
})

test('Free mode survives unbounded play, manual and automatic refills, and awards no currency', () => {
  for (const [i, l] of levels.entries()) {
    const r = new Run(l, i, true)
    r.call()
    tick(r, l.time + 3)
    assert.equal(r.outcome, null)
    assert.equal(r.alert, 0)
    for (const t of r.toys) {
      r.goToy(t)
      tick(r, 2.91)
    }
    assert.equal(r.totalHit, l.waves[0].length)
    assert.equal(r.cleared, true)
    tick(r, 3.4)
    assert.equal(r.hit, 0)
    const pts = r.score
    r.refill()
    assert.equal(r.score, pts)
    assert.equal(reward(freshProfile(), r), null)
  }
})

test('Upgrade levels cannot exceed the maximum or consume unavailable funds', () => {
  const p = freshProfile()
  assert.ok(!upgrade(p, 'unknown'))
  assert.ok(!upgrade(p, 'cool'))
  p.fish = COSTS.reduce((a, b) => a + b) * SKILLS.length
  for (const { key } of SKILLS) {
    for (let i = 0; i < COSTS.length; i++) assert.ok(upgrade(p, key))
    assert.ok(!upgrade(p, key))
  }
  assert.equal(p.fish, 0)
  const a = new Run(levels[0]),
    b = new Run(levels[0], 0, false, p)
  assert.ok(b.window > a.window && b.sensitivity < a.sensitivity && b.speed > a.speed)
  const bad = readProfile({ stars: [-8, 'x', 93], fish: -1, cool: 45 }, 6)
  assert.equal(bad.fish, 0)
  assert.equal(bad.cool, 3)
  assert.deepEqual(bad.stars, [0, 0, 3, 0, 0, 0])
})

test('Seeded rapid inputs keep coordinates finite and inside the floor bounds', () => {
  let seed = 426375
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [i, l] of levels.entries()) {
    const r = new Run(l, i, true)
    for (let k = 0; k < 16000; k++) {
      if (k % 29 === 0) {
        const type = Math.floor(random() * 10)
        if (type === 0) r.pose()
        else if (type === 1) r.call()
        else if (type === 2) r.action()
        else if (type === 3) r.goBox(r.boxes[0])
        else if (type <= 5) r.direct(random() * 2 - 1, random() * 2 - 1)
        else if (type === 6) r.walk({ x: random() * 16 - 8, y: random() * 16 - 8 })
        else r.goToy(r.toys[Math.floor(random() * r.toys.length)])
      }
      r.step()
      const c = r.cat
      assert.ok(c.x >= BOUNDS[0] && c.x <= BOUNDS[1] && c.y >= BOUNDS[2] && c.y <= BOUNDS[3])
      assert.ok(c.z >= -0.001 && c.z < 3 && Number.isFinite(c.a))
      for (const t of r.toys) assert.ok(Number.isFinite(t.x + t.y + t.z + t.angle))
      r.events.length = 0
    }
  }
})

test('Every toy is reachable twice from spawn, boxes, tabletops and floor corners', () => {
  let checked = 0
  for (const [i, level] of levels.entries()) {
    const anchors = [level.start, ...level.boxes, ...level.tables, [-3, 2.6], [4, -3.5], [-3, -3.6], [4, 2.6]]
    for (const [wave, items] of level.waves.entries()) {
      for (const n of items.keys()) {
        for (const [x, y] of anchors) {
          const r = new Run(level, i, true)
          r.setupWave(wave)
          Object.assign(r.cat, { x, y, z: ground(level, x, y) })
          const t = r.toys[n]
          r.goToy(t)
          tick(r, 4.17)
          assert.equal(r.hit, 1)
          assert.notEqual(t.state, 'ready')
          const before = r.score
          r.goToy(t)
          tick(r, 4.58)
          const smacks = r.events.filter((e) => e.type === 'smack')
          assert.equal(smacks.length, 2, level.name + ' ' + n + ' at ' + [x, y])
          assert.equal(smacks[1].first, false)
          assert.equal(r.score, before)
          checked++
        }
      }
    }
  }
  assert.ok(checked >= 352)
})

test('All patrol legs clear the platforms and boxes, including the return leg', () => {
  for (const level of levels) {
    for (const [i, [x, y]] of level.route.entries()) {
      const [u, v] = level.route[(i + 1) % level.route.length]
      for (let k = 0; k <= 100; k++) {
        const p = { x: x + ((u - x) * k) / 100, y: y + ((v - y) * k) / 100 }
        for (const [cx, cy, w, d] of level.tables) {
          assert.ok(Math.abs(p.x - cx) >= w / 2 + 0.18 || Math.abs(p.y - cy) >= d / 2 + 0.18, level.name)
        }
        for (const [bx, by] of level.boxes) {
          assert.ok(distance(p, { x: bx, y: by }) > 1, level.name)
        }
      }
    }
  }
})

test('A held direction resumes after batting, while a pose explicitly stops motion', () => {
  const r = new Run(levels[0], 0, true)
  r.direct(1, 0)
  r.action()
  tick(r, 1.34)
  assert.equal(r.hit, 1)
  const x = r.cat.x
  tick(r, 0.36)
  assert.ok(r.cat.x > x + 0.46)
  r.pose()
  const held = r.cat.x
  tick(r, 0.31)
  close(r.cat.x, held)
  r.direct(-1, 0)
  tick(r, 0.45)
  assert.ok(r.cat.x < held - 0.52 && !r.innocent)
})

function aimFor(t, box) {
  return { x: box.x - t.x, y: box.y - t.y, box }
}

test('Projected arc and integrated motion agree for every toy and box pairing', () => {
  let cases = 0
  for (const [i, level] of levels.entries()) {
    for (const [n, wave] of level.waves.entries()) {
      for (const j of wave.keys())
        for (const k of level.boxes.keys()) {
          const r = new Run(level, i, true)
          r.setupWave(n)
          const t = r.toys[j],
            box = r.boxes[k],
            aim = aimFor(t, box)
          const plan = shotPlan(t, aim)
          const origin = { ...t }
          const end = shotPoint(t, plan, 1)
          close(distance(end, box), 0)
          close(end.z, 0.55)
          r.goToy(t, aim)
          for (let f = 0; f < 520 && !t.bin; f++) {
            r.step()
            if (t.state === 'flying' && t.age <= plan.duration) {
              const predicted = shotPoint(origin, plan, t.age / plan.duration)
              close(distance(predicted, t), 0)
              close(predicted.z, t.z)
            }
          }
          assert.equal(t.bin, box, level.name + ' ' + j + ' -> ' + k)
          assert.equal(r.score, 100 + BOX_BONUS)
          assert.equal(r.baskets, 1)
          r.goToy(t, aim)
          tick(r, 1)
          assert.equal(r.score, 100 + BOX_BONUS)
          assert.equal(r.target, null)
          assert.equal(r.events.filter((e) => e.type === 'basket').length, 1)
          cases++
        }
    }
  }
  assert.ok(cases >= 65)
})

test('Aiming a second strike awards only the basket, and re-shelving resets the bonus', () => {
  const r = new Run(levels[0], 0, true)
  const t = r.toys[1]
  r.goToy(t)
  tick(r, 3)
  assert.equal(r.score, 100)
  r.goToy(t, aimFor(t, r.boxes[0]))
  tick(r, 4)
  assert.equal(r.baskets, 1)
  assert.equal(r.score, 100 + BOX_BONUS)
  assert.equal(r.totalHit, 1)
  r.refill()
  const u = r.toys[1]
  r.goToy(u, aimFor(u, r.boxes[0]))
  tick(r, 4)
  assert.equal(r.baskets, 2)
  assert.equal(r.score, 2 * (100 + BOX_BONUS))
  assert.equal(r.totalHit, 2)
})

test('A flower returned after a missed pair does not repay either bonus', () => {
  const r = new Run(levels[4], 4)
  const first = r.toys[1]
  r.goToy(first, aimFor(first, r.boxes[0]))
  tick(r, 2.1)
  assert.equal(r.baskets, 1)
  r.pose()
  tick(r, 4.12)
  assert.equal(r.hit, 0)
  const returned = r.toys[1]
  assert.ok(first !== returned && returned.bonusPaid)
  r.goToy(returned, aimFor(returned, r.boxes[1]))
  tick(r, 2.2)
  assert.equal(r.baskets, 1)
  assert.equal(r.score, 100 + BOX_BONUS)
  assert.equal(r.hit, 1)
})

test('Holding a toy and swiping in opposite directions reverses the launch', () => {
  for (const sign of [-1, 1]) {
    const r = new Run(levels[0], 0, true)
    const t = r.toys[1]
    r.goToy(t, { x: 2.4 * sign, y: 0 })
    for (let j = 0; j < 220 && t.state === 'ready'; ++j) r.step()
    assert.equal(t.state, 'flying')
    assert.ok(t.vx * sign > 0)
    close(t.vy, 0)
    tick(r, 3)
    assert.equal(t.state, 'down')
  }
})

test('The greenhouse patrol covers the nearest-toy path after a visible warning', () => {
  for (const cadence of [20, 47, 80]) {
    const r = new Run(levels[4], 4)
    let warned = false,
      watched = false
    for (let frame = 0; frame < 10 / STEP && !r.outcome; frame++) {
      if (frame % cadence === 0) r.action()
      r.step()
      if (r.warning) warned = true
      if (r.inSight) {
        assert.ok(warned)
        watched = true
      }
    }
    assert.ok(watched)
    assert.equal(r.outcome, 'caught')
  }
})

test('The final throw freezes time on release, then settles and pays the basket', () => {
  const level = { ...levels[0], waves: [[levels[0].waves[0][1]]] }
  const r = new Run(level)
  const t = r.toys[0]
  r.goToy(t, aimFor(t, r.boxes[0]))
  for (let n = 0; n < 420 && !r.settling; n++) r.step()
  assert.ok(r.settling)
  const elapsed = r.elapsed
  const deadline = elapsed + STEP
  const last = new Run({ ...level, time: deadline })
  const toy = last.toys[0]
  last.goToy(toy, aimFor(toy, last.boxes[0]))
  tick(last, deadline)
  assert.ok(last.settling)
  last.pose()
  last.call()
  assert.ok(!last.called && !last.innocent)
  tick(last, 1.5)
  assert.equal(last.outcome, 'win')
  close(last.elapsed, elapsed)
  assert.equal(last.baskets, 1)
  assert.equal(last.score, 100 + BOX_BONUS + last.bonus)
  const early = new Run({ ...level, time: elapsed - STEP })
  const a = early.toys[0]
  early.goToy(a, aimFor(a, early.boxes[0]))
  tick(early, deadline + 1)
  assert.equal(early.outcome, 'timeout')
  assert.equal(early.score, 0)
})

test('Every gold medal is achievable with all three stars and no upgrades, and paid only once', () => {
  let profile = freshProfile()
  function play(i, plan) {
    const r = new Run(levels[i], i, false, profile)
    let prev = 0
    for (const [at, input] of plan) {
      tick(r, at - prev)
      issue(r, input)
      prev = at
    }
    tick(r, 3)
    assert.equal(r.outcome, 'win')
    const payment = reward(profile, r)
    assert.equal(payment.stars, 3)
    return payment
  }
  for (const [i, level] of levels.entries()) {
    const result = play(i, medals[i])
    assert.equal(result.newMedal, true)
    assert.equal(result.fish, 6 + MEDAL_FISH)
    profile = readProfile(JSON.parse(JSON.stringify(profile)), levels.length)
    assert.equal(profile.packed[i], roomTotal(level))
    const second = play(i, medals[i])
    assert.equal(second.medal, true)
    assert.equal(second.newMedal, false)
    assert.equal(second.fish, 3)
    const ordinary = play(i, routes[i])
    assert.equal(ordinary.medal, false)
    assert.equal(ordinary.fish, 3)
    assert.equal(profile.packed[i], roomTotal(level))
  }
  assert.equal(profile.fish, levels.length * (12 + MEDAL_FISH))
})

test('All 64 upgrade combinations retain a three-star route and a perfect-delivery route in every room', () => {
  // Quicker travel can change which patrol phase hears a noisy combo.
  // Exercise the full combinations, including builds with a longer combo window.
  for (let feet = 0; feet <= COSTS.length; feet++)
    for (let chain = 0; chain <= COSTS.length; chain++)
      for (let cool = 0; cool <= COSTS.length; cool++)
        for (const [i, level] of levels.entries())
          for (const sequence of [routes, medals]) {
            const profile = { ...freshProfile(), feet, chain, cool }
            const r = new Run(level, i, false, profile)
            let previous = 0
            for (const [at, action] of sequence[i]) {
              tick(r, at - previous)
              issue(r, action)
              previous = at
            }
            tick(r, 3)
            const context = JSON.stringify([level.id, feet, chain, cool, sequence === medals])
            assert.equal(r.outcome, 'win', context)
            const payout = reward(profile, r)
            assert.equal(payout.stars, 3, context)
            if (sequence === medals) assert.ok(payout.medal, context)
          }
})
