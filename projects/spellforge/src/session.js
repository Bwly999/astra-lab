import { create, step, cast, fling, HZ, MAX_BODIES } from './world.js'
import { parse, SpellError } from './spells.js'

const LIMIT = 160,
  TICKS = HZ * 60 * 12,
  HEADER = 'SF1.'
const bad = () => {
  throw new SpellError('星笺不完整或版本不符，请粘贴完整的 SF1. 开头的星笺')
}
const clone = (o) => JSON.parse(JSON.stringify(o))
export function encode(level, seed, events, design = null) {
  if (events.length > LIMIT || events.some((e) => e[0] > TICKS))
    throw new SpellError('记录超过 160 步或 12 分钟，请从头开始新的一局再分享')
  const bytes = new TextEncoder().encode(
    JSON.stringify(design === null ? [level, seed, events] : [level, seed, events, design]),
  )
  let raw = ''
  for (let i = 0; i < bytes.length; i += 4096)
    raw += String.fromCharCode(...bytes.subarray(i, i + 4096))
  return HEADER + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decode(code) {
  let arr
  if (typeof code !== 'string' || code.length > 126000) bad()
  code = code.trim()
  if (!/^SF1\.[\w-]+$/.test(code)) bad()
  try {
    const raw = atob(code.slice(HEADER.length).replace(/-/g, '+').replace(/_/g, '/'))
    arr = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))),
    )
  } catch {
    bad()
  }
  if (!Array.isArray(arr) || ![3, 4].includes(arr.length)) bad()
  const [level, seed, events, design = null] = arr
  create(level, seed, design)
  if (!Array.isArray(events) || events.length > LIMIT) bad()
  let tick = 0
  for (const row of events) {
    if (!Array.isArray(row) || !Number.isInteger(row[0]) || row[0] < tick || row[0] > TICKS) bad()
    tick = row[0]
    if (row.length === 2 && typeof row[1] === 'string') parse(row[1])
    else if (
      row.length !== 5 ||
      !Number.isInteger(row[1]) ||
      row[1] < 1 ||
      row[1] > MAX_BODIES ||
      !row.slice(2).every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 18)
    )
      bad()
  }
  return design === null ? { level, seed, events } : { level, seed, events, design }
}
export class Session {
  constructor(level = 0, seed = 83761, design = null) {
    this.reset(level, seed, design)
  }
  reset(level = this.s.level, seed = this.s.seed, design = this.s.design) {
    this.s = create(level, seed, design)
    this.log = []
    this.back = []
    this.replay = []
    this.acc = 0
    this.dropped = false
  }
  act(...args) {
    const s = this.s
    const snap = clone({ ...s, events: [] })
    let result
    if (args.length === 1) result = cast(s, args[0])
    else if (args.length !== 4 || !fling(s, ...args)) throw new SpellError('找不到这只星灵')
    this.back.push({ snap, len: this.log.length, dropped: this.dropped })
    if (this.back.length > 32) this.back.shift()
    if (this.log.length < LIMIT) this.log.push([s.tick, ...args])
    else this.dropped = true
    return result
  }
  undo() {
    const entry = this.back.pop()
    if (!entry) return false
    this.s = entry.snap
    this.log.length = entry.len
    this.acc = 0
    this.replay = []
    this.dropped = entry.dropped
    return true
  }
  share(puzzle = false) {
    if (puzzle) return encode(this.s.level, this.s.seed, [], this.s.design)
    if (this.dropped) throw new SpellError('本局记录超过 160 步，开启新一局即可分享')
    return encode(this.s.level, this.s.seed, [...this.log, ...this.replay], this.s.design)
  }
  loadLetter(code) {
    const { level, seed, events, design = null } = decode(code)
    this.reset(level, seed, design)
    this.replay = events
    this.runDue()
  }
  runDue() {
    while (this.replay.length && this.replay[0][0] <= this.s.tick) {
      const [, ...args] = this.replay.shift()
      try {
        this.act(...args)
      } catch (e) {
        this.replay = []
        throw e
      }
    }
    if (this.replay.length && !this.s.speed) {
      this.replay = []
      throw new SpellError('星笺在暂停期间包含未来指令，已停止回放')
    }
  }
  // The timeline is indexed by world ticks. A paused world consumes no steps.
  advance(dt) {
    if (!this.log.length && !this.replay.length) return
    this.acc += Math.min(0.18, Math.max(0, dt))
    while (this.s.speed && this.acc >= 1 / (HZ * this.s.speed)) {
      this.acc -= 1 / (HZ * this.s.speed)
      step(this.s)
      if (this.replay.length) this.runDue()
    }
    if (!this.s.speed) this.acc = 0
  }
}
