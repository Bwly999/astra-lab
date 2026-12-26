import { Stage } from './stage.js'
import { Session } from './session.js'
import { SKY, LEVELS, FREE, garden, customGarden } from './levels.js'
import { COLORS, parse } from './spells.js'
import { BRIGHT } from './paint.js'
import { Chimes } from './audio.js'
import { Panels, GUESTS, pad, button, element } from './panels.js'
import { initIcons, icon, spellIcon } from './icons.js'
import { openMaker } from './maker.js'
import { wireGarden } from './controls.js'

const by = (id) => document.getElementById(id)
const STORE = 'spellforge.garden.v1'
function load() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {}
  } catch {
    return {}
  }
}
class App {
  constructor() {
    initIcons()
    const data = load(),
      q = new URLSearchParams(location.search)
    this.prefs = {
      light: q.has('light') || !!data.light,
      paper: q.has('paper'),
      quiet: data.quiet ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
      sound: data.sound !== false,
    }
    this.guests = Object.keys(GUESTS).filter(
      (o) => Array.isArray(data.guests) && data.guests.includes(o),
    )
    this.visits = {}
    for (const id of Object.keys(GUESTS)) {
      const score = data.visits?.[id]
      if (Number.isSafeInteger(score) && score > 0) this.visits[id] = score
    }
    this.records = LEVELS.map((_, i) =>
      Number.isSafeInteger(data.records?.[i]) && data.records[i] > 0 ? data.records[i] : 0,
    )
    this.shelf = Array.isArray(data.shelf)
      ? data.shelf
          .filter(
            (o) => typeof o?.name === 'string' && typeof o.code === 'string' && o.code.length <= 126000,
          )
          .slice(0, 6)
      : []
    this.audio = new Chimes(this.prefs.sound)
    this.sandbox = null
    this.story = null
    this.play = new Session(0, 83761)
    this.spell = by('spell')
    this.inPanel = false
    this.aiming = false
    this.paused = false
    this.view = new Stage({ sky: by('sky'), gl: by('gl'), fx: by('fx') }, this.prefs)
    this.view.onLost = () => {
      document.body.dataset.ready = 'paper'
      this.toast('已切换到纸绘模式，游戏进度保留')
    }
    this.panels = new Panels(this)
    this.view.resize()
    this.wire()
    wireGarden(this)
    this.save()
    this.refresh(true)
    this.last = performance.now()
    this.costs = []
    this.frame(this.last)
    document.body.dataset.ready = this.view.fallback ? 'paper' : '3d'
    by('loading').hidden = true
  }
  get s() {
    return this.play.s
  }
  seed() {
    return Math.floor(Math.random() * 4294967289)
  }
  save() {
    try {
      localStorage.setItem(
        STORE,
        JSON.stringify({
          records: this.records,
          visits: this.visits,
          guests: this.guests,
          shelf: this.shelf,
          quiet: this.prefs.quiet,
          light: this.prefs.light,
          sound: this.audio.enabled,
        }),
      )
      this.stored = true
    } catch {
      this.stored = false
    }
    return this.stored
  }
  wire() {
    const on = (id, fn) => {
      by(id).onclick = fn
    }
    for (const id of ['book', 'share', 'options', 'help', 'map', 'state', 'hint'])
      on(id, () => this.panels[id]())
    for (const id of ['free', 'undo', 'reset', 'pause', 'next']) on(id, () => this[id]())
    on('cast', () => this.submit())
    on('mute', () => this.sound())
    on('clear', () => {
      this.fill('')
      this.spell.focus()
    })
    on('center', () => {
      this.view.resetView()
      this.toast('镜头已复位')
    })
    document.addEventListener('pointerdown', () => this.audio.open(), { passive: true, capture: true })
    document.addEventListener('keydown', () => this.audio.open(), { passive: true, capture: true })
    for (const id of ['cast', 'clear'])
      by(id).addEventListener('pointerdown', (e) => {
        if (document.activeElement === this.spell) e.preventDefault()
      })
    this.spell.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault()
        this.submit()
      }
    })
    this.spell.addEventListener('input', () => {
      this.closeTray()
      this.preview()
    })
    this.spell.addEventListener('focus', () => {
      this.closeTray()
      this.preview()
    })
    this.spell.addEventListener('blur', () => {
      if (!this.spell.value.trim()) by('parse').hidden = true
      document.body.classList.remove('typing')
      by('game').style.removeProperty('height')
    })
    const fit = () => {
      const vv = window.visualViewport
      if (!vv) return
      const typing = document.activeElement === this.spell && innerHeight - vv.height > 90
      document.body.classList.toggle('typing', typing)
      by('game').style.height = typing ? Math.floor(vv.height) + 'px' : ''
      if (this.inPanel && ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        by('sheet').style.height = Math.floor(vv.height) + 'px'
      } else by('sheet').style.removeProperty('height')
    }
    window.visualViewport?.addEventListener('resize', fit)
    const resize = () => {
      if (
        this.view.width !== this.view.fx.clientWidth ||
        this.view.height !== this.view.fx.clientHeight
      )
        this.view.resize()
    }
    if (window.ResizeObserver) {
      this.sizeObserver = new ResizeObserver(resize)
      this.sizeObserver.observe(by('game'))
    }
    window.addEventListener('resize', () => {
      fit()
      requestAnimationFrame(resize)
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.audio.ctx?.suspend().catch(() => {})
      else {
        this.last = performance.now()
        this.audio.open()
      }
    })
  }
  toast(text, bad = false, ms = 2200) {
    const el = by('toast')
    this.hideToast()
    el.textContent = text
    el.hidden = false
    el.classList.toggle('bad', bad)
    if (ms > 0)
      this.toastId = setTimeout(() => {
        el.hidden = true
      }, ms)
  }
  hideToast() {
    clearTimeout(this.toastId)
    by('toast').hidden = true
  }
  ticknote(label) {
    const el = by('ticker')
    el.textContent = label
    el.classList.add('show')
    clearTimeout(this.noteId)
    this.noteId = setTimeout(() => el.classList.remove('show'), 1750)
  }
  fill(text) {
    this.spell.value = text
    this.preview()
  }
  preview() {
    this.hideToast()
    const el = by('parse'),
      text = this.spell.value
    el.hidden = !text.trim()
    by('clear').hidden = el.hidden
    if (el.hidden) return
    try {
      const cmds = parse(text)
      el.textContent = cmds.map((c) => c.label).join('　＋　')
      el.classList.remove('bad')
    } catch (e) {
      el.classList.add('bad')
      el.textContent = (e.index ? '第 ' + e.index + ' 节 · ' : '') + e.message
    }
  }
  submit() {
    const text = this.spell.value.trim()
    if (!text) {
      this.spell.focus()
      this.toast('先写一句咒语，也可以轻触上方的常用咒')
      return
    }
    if (this.act(text)) {
      this.fill('')
      this.spell.blur()
    } else {
      this.preview()
      if (!by('parse').classList.contains('bad')) this.toast('达到规则上限，可先「取消触发」', true)
    }
  }
  act(...args) {
    this.hideToast()
    try {
      this.play.act(...args)
      if (this.play.replay.length) this.play.replay = []
      this.closeTray()
      this.consume()
      this.sync()
      return true
    } catch (e) {
      this.toast(e.message, true)
      return false
    }
  }
  undo() {
    if (!this.play.undo()) return
    this.refresh(false)
    this.toast('已回到上一笔之前')
  }
  reset() {
    this.play.reset()
    this.refresh(true)
  }
  replace(candidate) {
    if (candidate.s.level !== this.s.level) {
      if (this.s.level === FREE) this.sandbox = this.play
      else this.story = this.play
    }
    this.play = candidate
    this.refresh(true)
    this.consume()
    this.toast('已展开星笺 · 施法即可接管')
  }
  maker() {
    openMaker(this.panels)
  }
  enter(level, seed = 83761, design = null) {
    if (level === FREE && this.s.level !== FREE) this.story = this.play
    if (level !== FREE && this.s.level === FREE) this.sandbox = this.play
    this.play = new Session(level, seed, design)
    this.refresh(true)
  }
  free() {
    if (this.s.level === FREE) {
      this.sandbox = this.play
      this.play = this.story || new Session(0)
    } else {
      this.story = this.play
      this.play = this.sandbox || new Session(FREE, this.seed())
    }
    this.refresh(true)
  }
  next() {
    if (this.level.guest) {
      this.panels.guests()
      return
    }
    if (this.s.level === FREE) {
      this.enter(FREE, this.seed())
      return
    }
    if (this.s.level === FREE - 1) {
      this.panels.map()
      return
    }
    this.enter(this.s.level + 1)
  }
  pause() {
    if (!this.s.speed) {
      this.paused = false
      this.act('继续')
    } else this.paused = !this.paused
    this.sync()
    this.toast(this.paused ? '模拟已暂停，仍可施法' : '模拟继续')
  }
  sound() {
    this.audio.enable(!this.audio.enabled)
    this.sync()
    this.save()
  }
  discover(id) {
    const [name, desc] = GUESTS[id]
    const first = !this.guests.includes(id)
    if (first) {
      this.guests.push(id)
      this.save()
    }
    this.view.effects.secret(id)
    this.audio.ping({ tree: 635, whale: 373, tower: 961 }[id], 1, 0.66)
    this.toast(first ? '发现「' + name + '」 · ' + this.guests.length + '/3' : desc, false, 0)
    const dismiss = button('', () => this.hideToast(), '', 'close')
    dismiss.setAttribute('aria-label', '收起来信')
    by('toast').append(
      button('查看来信', () => this.panels.guests(id), '', 'book'),
      dismiss,
    )
  }
  closeTray() {
    this.view.selected = 0
    by('tray').hidden = true
  }
  tray(id) {
    const b = this.s.orbs.find((o) => o.id === id)
    if (!b) return
    this.hideToast()
    this.view.selected = id
    this.audio.ping(430 + id * 57, 0.21, 0.41, 1.35)
    const tray = by('tray')
    const name = button(
      '#' + id + ' ' + COLORS[b.color] + '星',
      () => {
        this.closeTray()
        this.fill('#' + id + ' ')
        this.spell.focus()
        by('parse').hidden = true
      },
      '',
    )
    name.style.color = BRIGHT[b.color]
    const close = button('', () => this.closeTray(), '', 'close')
    close.setAttribute('aria-label', '收起星灵操作')
    tray.replaceChildren(
      name,
      ...[b.locked ? '解冻' : '跃起', '镜像', '变色', b.phase ? '实体' : '透明'].map((t) =>
        button(t, () => this.act('#' + id + ' ' + t), ''),
      ),
      close,
    )
    tray.hidden = false
  }

  refresh(home) {
    this.panels.close()
    this.fill('')
    this.closeTray()
    this.paused = false
    const s = this.s,
      isFree = s.level === FREE
    this.level = s.design ? customGarden(s.seed, s.design) : isFree ? garden(s.seed) : LEVELS[s.level]
    this.view.use(s, home)
    const l = this.level
    document.body.dataset.invite = l.guest || ''
    by('chapter').textContent = l.guest
      ? '访客来信 · ' + GUESTS[l.guest][0]
      : isFree
        ? '自由沙盒 · ' + s.seed
        : SKY[s.sky] + '　' + pad(s.level + 1) + ' / 12'
    by('title').textContent = l.title
    by('goal').textContent = l.text
    by('free').replaceChildren(
      icon(isFree ? 'book' : 'infinite'),
      element('span', '', isFree ? '返回闯关' : '自由沙盒'),
    )
    by('next').firstElementChild.textContent = l.guest
      ? '访客来信'
      : isFree
        ? '换种子'
        : s.level === FREE - 1
          ? '看星图'
          : '下一庭'
    const chooseSeed = isFree && !l.guest
    by('hint').setAttribute('aria-label', chooseSeed ? '修改沙盒种子' : '查看提示')
    by('hint').title = chooseSeed ? '切换沙盒种子' : '提示'
    by('hint').replaceChildren(icon(chooseSeed ? 'dice' : 'bulb'))
    by('hint').onclick = () => (chooseSeed ? this.panels.seeds() : this.panels.hint())
    by('quicks').replaceChildren(
      ...l.quick.map((text, i) => {
        const b = button(
          text,
          () => this.act(text),
          'chip' + (i === 0 && s.level === 0 ? ' featured' : ''),
          spellIcon(text),
        )
        b.title = '立即施放「' + text + '」'
        return b
      }),
    )
    if (isFree) by('quicks').prepend(button('造庭', () => this.maker(), 'chip featured', 'map'))
    this.spell.placeholder = s.level === 0 ? '写下咒语，如「重力反转」' : '写下咒语，用 + 组合…'
    if (this.view.width < 480) this.spell.placeholder = '写咒语，用 + 组合'
    by('ticker').classList.remove('show')
    this.sync()
  }
  sync() {
    const s = this.s
    const paused = this.paused || !s.speed
    by('gravity').textContent = ['↓ 重力', '○ 失重', '↑ 重力'][s.gravity + 1]
    by('tempo').textContent = paused ? '暂停' : s.speed + '×'
    by('moves').textContent = s.strokes + ' 笔' + (s.rules.length ? ' · ' + s.rules.length + ' 链' : '')
    by('pause').replaceChildren(icon(paused ? 'play' : 'pause'))
    by('pause').setAttribute('aria-label', paused ? '继续模拟' : '暂停模拟')
    by('mute').replaceChildren(icon(this.audio.enabled ? 'sound' : 'mute'))
    by('mute').setAttribute('aria-label', this.audio.enabled ? '关闭音效' : '打开音效')
    by('undo').disabled = !this.play.back.length
    by('pins').replaceChildren(
      ...s.gates.map((g) => {
        const p = element('span', 'pin' + (g.lit ? ' lit' : ''))
        p.style.color = BRIGHT[g.color]
        p.title = COLORS[g.color] + '环' + (g.lit ? '已点亮' : '未点亮')
        return p
      }),
    )
    by('pins').setAttribute('aria-label', '已点亮 ' + s.score + ' / ' + s.gates.length)
    by('victory').hidden = !s.won
    by('mission').classList.toggle('done', s.won)
    if (s.won) {
      const result = by('result')
      const par = this.level.par
      const score = s.winningStrokes ?? s.strokes
      result.replaceChildren(
        icon('star'),
        document.createTextNode((par && score <= par ? '金印' : '点亮') + ' · ' + score + ' 笔'),
      )
      by('goal').textContent =
        par && score > par
          ? '星环已亮。试试 ' + par + ' 笔拿下金印。'
          : this.level.guest
            ? '访客赠你的金印，已收进来信。'
            : s.level === FREE
              ? '星环已满，可以继续自由施法。'
              : '星环已亮，金印已收入星图。'
    }
    document.body.dataset.level = s.level
    document.body.dataset.won = s.won
    document.body.dataset.score = s.score
  }
  consume() {
    const s = this.s
    if (!s.events.length) return
    let update = false
    for (const e of s.events) {
      this.view.effects.event(e)
      this.audio.event(e)
      if (e.type !== 'impact' && e.type !== 'change') update = true
      switch (e.type) {
        case 'cast':
          this.ticknote(e.label)
          break
        case 'trigger':
          this.ticknote('触发 · ' + e.label)
          break
        case 'limit':
          this.toast('星庭最多容纳 24 只星灵')
          break
        case 'missing':
          this.toast('庭中没有匹配的星灵，可以试试召唤')
          break
        case 'won': {
          const guest = this.level.guest
          const scores = guest ? this.visits : this.records
          const key = guest || s.level
          if ((guest || s.level !== FREE) && (!scores[key] || scores[key] > s.winningStrokes)) {
            scores[key] = s.winningStrokes
            if (guest && !this.guests.includes(guest)) this.guests.push(guest)
            this.save()
          }
          this.ticknote('✦ 星环已点亮 ✦')
          break
        }
      }
    }
    s.events = []
    if (update) this.sync()
  }
  frame(now) {
    const dt = Math.max(0, (now - this.last) / 1000)
    if (
      dt > 0 &&
      dt < 0.031 &&
      (this.view.light || !this.s.strokes) &&
      !this.view.dirty &&
      !this.aiming &&
      !this.inPanel
    ) {
      requestAnimationFrame((t) => this.frame(t))
      return
    }
    this.last = now
    if (!document.hidden) {
      if (!this.inPanel && !this.paused && !this.aiming) {
        try {
          this.play.advance(dt)
        } catch (e) {
          this.toast(e.message, true)
        }
        this.consume()
      }
      if (!this.inPanel || this.view.dirty) {
        this.view.render(Math.min(0.1, dt), this.paused || this.aiming)
        this.view.dirty = false
        if (dt > 0.001 && !this.view.fallback && this.view.adapt > 0.61) {
          this.costs.push(dt)
          if (this.costs.length === 24) {
            const avg = this.costs.sort((a, b) => a - b)[12]
            this.costs = []
            if (avg > 0.049) {
              if (avg > 0.065) this.view.light = true
              this.view.adapt = Math.max(0.6, this.view.adapt * (avg > 0.105 ? 0.69 : 0.79))
              this.view.resize(true)
            }
          }
        }
      }
    }
    requestAnimationFrame((t) => this.frame(t))
  }
}
try {
  new App()
} catch (e) {
  by('loading').textContent = '星庭未能加载，请在支持现代 JavaScript 的浏览器中打开完整的 HTML。'
  console.error(e)
}
