import {
  Run,
  STEP,
  SKILLS,
  COSTS,
  BOX_BONUS,
  TOY_NAMES,
  freshProfile,
  readProfile,
  upgrade,
  reward
} from './simulation.mjs'
import { Scene, actorAtlas } from './scene.mjs'
import { Controls } from './input.mjs'
import { renderPanel, ic, id, num } from './panels.mjs'
import { Foley } from './sound.mjs'

const SAVE_ID = 'cat-burglar.v1'
const PHASES = {
  read: '看书中',
  walk: '走动中',
  warn: '要回头',
  look: '在看你',
  listen: '听见了',
  focus: '找声音'
}
const cue = {
  needBox: '玩具都拍完啦，点纸箱藏好！',
  needPose: '走进红色扇形，点「装乖」待满 1 秒。',
  needCall: '再喵一声就成了！',
  paired: '两朵都拍中了！',
  unpaired: '小花归位了，这次要在 4 秒内拍下两朵。',
  second: '第二轮开始！点玩具跳出纸箱。',
  restock: '玩具都回来啦！',
  noise: '连拍声引起了主人的注意！'
}

function setText(key, value) {
  const el = id(key)
  if (el.textContent !== String(value)) el.textContent = value
}
function setFlag(el, key, value) {
  if (el[key] !== value) el[key] = value
}
function setIcon(el, name) {
  if (el.dataset.icon !== name) {
    el.innerHTML = ic(name)
    el.dataset.icon = name
  }
}

class CatGame {
  constructor(data) {
    this.levels = data.levels
    this.run = null
    this.dialogs = []
    this.audio = new Foley()
    this.images = {}
    this.loading = true
    this.storage = true
    this.profile = freshProfile()
    try {
      this.profile = readProfile(JSON.parse(localStorage.getItem(SAVE_ID)), this.levels.length)
    } catch {
      this.storage = false
    }
    this.audio.enabled = this.profile.sound
    this.controls = new Controls(this)
    this.scene = null
    this.last = 0
    this.clock = 0
    this.started = false
    this.ended = 0
    this.toaster = null
    this.lastAim = null
    this.load(data)
  }

  get dialog() {
    return this.dialogs[this.dialogs.length - 1]
  }
  get playable() {
    return this.run && !this.dialog && this.run.accepting && !this.loading
  }

  async load(data) {
    try {
      await Promise.all(
        Object.entries(data.img).map(async ([key, url]) => {
          const img = new Image()
          this.images[key] = img
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = () => reject(Error(key))
            img.src = url
          })
        })
      )
      this.scene = new Scene(id('field'), id('room'), actorAtlas(this.images, data.atlas))
      this.bind()
      this.home()
      this.loading = false
      id('loading').hidden = true
      requestAnimationFrame((t) => this.loop(t))
    } catch (err) {
      id('loading').innerHTML = '<b>图片没有加载成功</b><span>请用支持 WebP 的浏览器重新打开完整文件。</span>'
      console.error(err)
    }
  }

  bind() {
    const fit = () => {
      const portrait = window.matchMedia('(max-aspect-ratio: 1/1)').matches
      const url = this.images[portrait ? 'cover1' : 'cover0'].src
      if (id('cover').src !== url) id('cover').src = url
      if (this.run) {
        this.scene.resize()
        this.scene.draw(0)
      }
    }
    fit()
    window.addEventListener('resize', fit)
    if (typeof ResizeObserver !== 'undefined') {
      this.watchSize = new ResizeObserver(fit)
      this.watchSize.observe(id('stage'))
    }
    document.addEventListener('click', (event) => {
      const b = event.target.closest('button[data-do]')
      if (!b || b.disabled || this.loading) return
      this.handle(b.dataset.do)
    })
    window.addEventListener('blur', () => this.background())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.background()
      else this.last = 0
    })
    window.addEventListener('pagehide', () => this.background())
    window.addEventListener('pageshow', () => {
      this.last = 0
    })
  }

  background() {
    if (this.playable) this.pause()
    this.controls.reset()
    this.audio.silence(true)
    this.last = 0
  }

  save() {
    try {
      localStorage.setItem(SAVE_ID, JSON.stringify(this.profile))
    } catch {
      this.storage = false
    }
  }

  unlock() {
    this.audio.unlock()
    if (this.audio.enabled) this.audio.silence(false)
  }

  nextLevel() {
    const first = this.levels.findIndex((_, i) => !this.profile.stars[i])
    if (first >= 0) return first
    const improve = this.levels.findIndex((_, i) => this.profile.stars[i] < 3)
    return improve < 0 ? 0 : improve
  }

  homeInfo() {
    const p = this.profile
    setText(
      'home-stars',
      p.stars.reduce((a, b) => a + b, 0)
    )
    for (const el of document.querySelectorAll('[data-balance]')) el.textContent = p.fish
    const available = SKILLS.some((s) => COSTS[p[s.key]] <= p.fish)
    id('home').querySelector('.dot').hidden = !available
    let label = '开始挑战'
    if (p.stars.some(Boolean)) label = '继续挑战'
    if (this.levels.every((_, i) => p.stars[i] === 3)) label = '再次挑战'
    id('start').querySelector('span').textContent = label
    const sound = id('home').querySelector('[data-do=sound]')
    setIcon(sound, p.sound ? 'sound' : 'muted')
    sound.setAttribute('aria-label', p.sound ? '关闭音效' : '开启音效')
    sound.setAttribute('aria-pressed', String(p.sound))
  }

  hideDialog() {
    this.dialogs = []
    id('shade').hidden = true
    id('panel').replaceChildren()
    id('home').inert = id('play').inert = false
    this.last = 0
  }

  home() {
    this.controls.reset()
    this.hideDialog()
    this.run = null
    this.scene.run = null
    id('home').hidden = false
    id('play').hidden = true
    id('toast').hidden = true
    this.homeInfo()
  }

  start(index, free = false) {
    this.controls.reset()
    this.hideDialog()
    this.started = false
    this.last = this.clock = this.ended = 0
    this.tipTime = 0
    this.tip = ''
    this.run = new Run(this.levels[index], index, free, this.profile)
    const r = this.run
    id('home').hidden = true
    id('play').hidden = false
    id('toast').hidden = true
    id('play').classList.remove('alarm')
    const colors = r.level.colors
    for (const [i, k] of ['light', 'base', 'shade'].entries())
      id('play').style.setProperty('--' + k, '#' + colors[i])
    setText('number', free ? '∞' : num(index + 1))
    setText('room-title', r.level.name)
    id('play').querySelector('.refill').hidden = !free
    this.scene.reset(r, this.images['room' + index])
    this.scene.draw(0)
    this.hud()
  }

  wake() {
    if (!this.playable) return
    if (!this.started) {
      this.unlock()
      this.started = true
      this.clock = 0
      this.last = 0
    }
  }

  show(kind) {
    this.controls.reset()
    this.dialogs.push(kind)
    id('home').inert = id('play').inert = true
    renderPanel(this, kind)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  close() {
    if (this.dialog === 'result') {
      this.home()
      return
    }
    if (!this.dialog) return
    this.dialogs.pop()
    if (this.dialog) renderPanel(this, this.dialog)
    else {
      this.hideDialog()
      this.homeInfo()
    }
  }

  pause() {
    if (this.playable) this.show('pause')
  }

  toast(str) {
    clearTimeout(this.toaster)
    id('toast').textContent = str
    id('toast').hidden = false
    this.toaster = setTimeout(() => {
      id('toast').hidden = true
    }, 1800)
  }

  handle(doWhat) {
    if (doWhat === 'sound') {
      this.profile.sound = !this.profile.sound
      this.audio.enabled = this.profile.sound
      this.audio.silence(!this.profile.sound)
      this.save()
      this.homeInfo()
      if (this.dialog) renderPanel(this, this.dialog)
      this.toast(this.profile.sound ? '音效已开启' : '已静音')
    }
    this.unlock()
    this.audio.play('tap')
    if (doWhat === 'start') this.start(this.nextLevel())
    else if (doWhat === 'pause') this.pause()
    else if (doWhat === 'close') this.close()
    else if (doWhat === 'home') this.home()
    else if (['rooms', 'free', 'shop', 'help'].includes(doWhat)) this.show(doWhat)
    else if (doWhat === 'swap') {
      this.dialogs[this.dialogs.length - 1] = this.dialog === 'rooms' ? 'free' : 'rooms'
      renderPanel(this, this.dialog)
    } else if (doWhat === 'refill' && this.playable) {
      this.wake()
      this.run.refill()
    } else if (doWhat === 'next') this.start((this.run.index + 1) % this.levels.length)
    else if (doWhat === 'restart') this.start(this.run.index, this.run.free)
    else if (doWhat.startsWith('level-') || doWhat.startsWith('roam-')) {
      const [mode, i] = doWhat.split('-')
      if (this.levels[Number(i)]) this.start(Number(i), mode === 'roam')
    } else if (doWhat.startsWith('upgrade-')) {
      const key = doWhat.slice('upgrade-'.length)
      if (upgrade(this.profile, key)) {
        this.save()
        renderPanel(this, 'shop')
        this.audio.play('shop')
        this.toast(SKILLS.find((s) => s.key === key).title + '升到 ' + this.profile[key] + ' 级')
      }
    }
  }

  onEvent(e) {
    const r = this.run
    this.scene.effects(e)
    this.audio.play(e.type, e)
    if (cue[e.type]) {
      this.tip = cue[e.type]
      this.tipTime = r.elapsed + (e.type === 'noise' ? 0.95 : 2.28)
    }
    if (e.type === 'posed' && r.rule === 'pose') {
      this.tip = '装乖成功！等主人移开视线再动。'
      this.tipTime = r.elapsed + 1.53
    }
    if (e.type === 'inside' && r.free) {
      this.tip = '藏好啦，点地面出来。'
      this.tipTime = r.elapsed + 1.61
    }
    if (e.type === 'win') {
      reward(this.profile, r)
      this.save()
    }
  }

  hud() {
    const r = this.run
    const t = Math.ceil(r.remaining)
    setText('score', r.score)
    setText('time', r.free ? '不限时' : num(Math.floor(t / 60)) + ':' + num(t % 60))
    id('time').parentElement.classList.toggle('low', !r.free && t <= 10)
    setText('count', r.free ? r.totalHit : r.hit + '/' + r.toys.length)
    setText('goal', r.goal())
    const combo = r.combo >= 2 && r.chainLeft > 0.05
    setFlag(id('combo'), 'hidden', !combo)
    if (combo) setText('combo', r.combo + ' 连拍')
    const o = r.owner
    const mode = r.warning ? 'warn' : r.watching ? 'look' : ''
    const attention = id('attention')
    if (attention.className !== 'card ' + mode) attention.className = 'card ' + mode
    setIcon(id('eye'), r.warning || r.watching ? 'eye' : o.stage === 'walk' ? 'wind' : 'read')
    setText('phase', o.stage === 'look' && !r.inSight ? '巡视中' : PHASES[o.stage])
    setText('phase-time', (Math.ceil(o.timer * 10) / 10).toFixed(1) + 's')
    const alert = Math.floor(r.alert)
    if (id('alert').dataset.value !== String(alert)) {
      id('alert').dataset.value = String(alert)
      id('alert').style.transform = 'scaleX(' + alert / 100 + ')'
    }
    setText('alert-value', r.free ? '∞' : alert + '%')
    id('play').classList.toggle('alarm', !r.free && r.danger && r.alert > 47)
    const pose = id('pose'),
      swat = id('swat')
    pose.classList.toggle('active', r.innocent)
    const swatLabel = r.hidden ? '出来' : r.useBox ? '钻箱' : '拍一下'
    const poseLabel = r.hidden ? '藏好' : r.innocent ? '起身' : '装乖'
    setFlag(pose, 'disabled', r.hidden)
    if (swat.querySelector('b').textContent !== swatLabel) swat.querySelector('b').textContent = swatLabel
    if (pose.querySelector('b').textContent !== poseLabel) pose.querySelector('b').textContent = poseLabel
    setIcon(swat.querySelector('.game-icon'), swatLabel === '拍一下' ? 'paw' : 'box')
    setFlag(id('meow'), 'disabled', r.callCD > 0)
    setFlag(id('cool'), 'hidden', !r.callCD)
    if (r.callCD) setText('cool', Math.ceil(r.callCD))
    let message = '',
      warning = false,
      locked = false,
      icon = 'pointer'
    // A thumb covers the landing marker. Mirror the lock state in the
    // unobstructed helper, even when the first move has not yet started.
    this.lastAim = this.scene.aim
    const toy = this.lastAim?.toy
    if (r.pairLeft > 0) {
      message = '快拍另一朵花！还剩 ' + r.pairLeft.toFixed(1) + ' 秒'
      icon = 'clock'
    } else if (!r.free && r.danger && r.alert >= 32) {
      warning = true
      message = '在看你！快点「装乖」'
      icon = 'eye'
    } else if (toy && !toy.bin && r.toys.includes(toy)) {
      locked = !!this.lastAim.aim.box
      icon = locked ? 'box' : 'paw'
      message = '松手拍出' + TOY_NAMES[toy.kind]
      if (!locked) message += '，划向纸箱可瞄准'
      else if (!toy.bonusPaid) message += '，进箱 +' + BOX_BONUS + ' 分'
      else message += '，已拿过进箱奖励'
    } else if (!this.started) {
      message = r.free
        ? '点玩具拍落，或从玩具划向纸箱。投中加 ' + BOX_BONUS + ' 分！'
        : r.index === 0
          ? '点发光的玩具拍落，主人回头就装乖。'
          : r.level.hint
    } else if (r.elapsed < this.tipTime) message = this.tip
    else if (r.innocent && r.rule === 'pose' && !r.posed) {
      message = r.inSight ? '装乖中… ' + Math.floor(r.poseTime * 20) * 5 + '%' : '等红色视线扫过来'
      icon = 'cat'
    } else if (!r.free && r.innocent && r.watching) {
      message = '保持装乖，等主人移开视线'
      icon = 'cat'
    } else if (r.hidden && r.cat.action === 'box') {
      message = r.watching && !r.free ? '藏好啦，等主人低头再出来' : '藏好啦，点玩具或地面出来'
      icon = 'box'
    } else if (r.index === 0 && !r.free && r.warning) {
      message = '要回头了！点「装乖」或躲进纸箱'
      icon = 'eye'
    } else if (!r.free && r.index === 0 && r.elapsed < 6 && !r.hit) {
      message = '点带星光的玩具，或按「拍一下」'
    }
    const el = id('helper')
    setFlag(el, 'hidden', !message || !r.accepting)
    if (message && el.textContent !== message) el.innerHTML = ic(icon) + '<span>' + message + '</span>'
    el.classList.toggle('warning', warning)
    el.classList.toggle('locked', locked)
  }

  loop(now) {
    const dt = this.last ? Math.min(0.125, (now - this.last) * 0.001) : 0
    this.last = now
    const r = this.run
    if (r && !this.dialog && !document.hidden) {
      if (!this.started && this.lastAim !== this.scene.aim) this.hud()
      if (this.started && !r.outcome) {
        this.clock += dt
        while (this.clock >= STEP && !r.outcome) {
          r.step()
          this.clock -= STEP
        }
        for (const e of r.events) this.onEvent(e)
        r.events.length = 0
        this.hud()
      }
      this.scene.draw(dt)
      if (r.outcome) {
        this.ended += dt
        if (this.ended >= 0.625) {
          this.show('result')
        }
      }
    }
    requestAnimationFrame((t) => this.loop(t))
  }
}

const game = new CatGame(BUNDLE)
