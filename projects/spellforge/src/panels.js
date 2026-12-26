import { icon, spellIcon } from './icons.js'
import { LEVELS, FREE, SKY, RECIPES, INVITES } from './levels.js'
import { LEXICON } from './lexicon.js'
import { COLORS, MAX_CLAUSES, MAX_CHARS, parse } from './spells.js'
import { HZ } from './world.js'
import { Session } from './session.js'

const by = (id) => document.getElementById(id)
export const pad = (n) => String(n).padStart(2, '0')
export function element(tag, cls = '', text = '') {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== '') node.textContent = text
  return node
}
export function button(text, action, cls = 'action', name) {
  const el = element('button', cls, text)
  if (name) el.prepend(icon(name))
  el.addEventListener('click', action)
  return el
}
function line(title, desc, fn, name = 'spark', trail = 'next') {
  const b = button('', fn, 'line', name)
  const span = element('span', '', title)
  if (desc) span.append(element('small', '', desc))
  b.append(span)
  if (trail) b.append(icon(trail))
  return b
}
function group(...items) {
  const el = element('div', 'section-actions')
  el.append(...items)
  return el
}
function keys(row) {
  if (typeof row[1] !== 'string') return '抛出 #' + row[1]
  return parse(row[1])
    .map((c) => c.label)
    .join(' + ')
}
export const GUESTS = {
  tree: ['金叶引路人', '每片叶子落下时，都偷偷带走了一点重力。', '每2秒 重力反转 + 每1秒 变色'],
  tower: [
    '第十三时钟',
    '当钟摆和钟声分道扬镳，时间便成了可以拿在手里的东西。',
    '时间 ×0.35 + 高弹 + 跃起',
  ],
  whale: [
    '星海送信鲸',
    '你看见它肚皮下的小灯了吗？里面是上一位造访者留下的愿望。',
    '影子实体 + 镜像 + 旋风',
  ],
}
export class Panels {
  constructor(app) {
    this.app = app
    this.tab = 0
    this.draft = []
    this.body = by('paper')
    this.foot = by('panel-foot')
    this.sheet = by('sheet')
    by('close').onclick = () => this.close()
    this.sheet.addEventListener('click', (e) => {
      if (e.target === this.sheet) this.close()
    })
    this.sheet.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return
      const items = [...this.sheet.querySelectorAll('button:not([disabled]),input,textarea')].filter(
        (el) => el.offsetParent,
      )
      const idx = items.indexOf(document.activeElement)
      if (!items.length) return
      if (e.shiftKey && idx <= 0) {
        items.at(-1).focus()
        e.preventDefault()
      } else if (!e.shiftKey && idx === items.length - 1) {
        items[0].focus()
        e.preventDefault()
      }
    })
  }
  open(title, sub) {
    const a = this.app
    if (!a.inPanel) this.returnTo = document.activeElement
    a.inPanel = true
    a.closeTray()
    a.hideToast()
    by('sheet-title').textContent = title
    by('sheet-sub').textContent = sub
    this.body.replaceChildren()
    this.foot.replaceChildren()
    this.foot.hidden = true
    this.sheet.hidden = false
    this.body.scrollTop = 0
    by('close').focus({ preventScroll: true })
    a.sync()
  }
  close() {
    if (!this.app.inPanel) return
    this.sheet.hidden = true
    this.app.inPanel = false
    if (this.returnTo?.isConnected && this.returnTo.tagName === 'BUTTON')
      this.returnTo.focus({ preventScroll: true })
    this.app.sync()
  }
  footer(...nodes) {
    this.foot.hidden = false
    this.foot.replaceChildren(...nodes)
  }
  p(text, cls) {
    const el = element('p', cls, text)
    this.body.append(el)
    return el
  }
  h(text) {
    this.body.append(element('h3', '', text))
  }
  list(...nodes) {
    const el = element('div', 'list')
    el.append(...nodes)
    this.body.append(el)
    return el
  }
  map() {
    const a = this.app
    this.open('十二星庭', 'STAR ATLAS')
    const done = a.records.filter((x) => x).length,
      perfect = LEVELS.filter((l, i) => a.records[i] > 0 && a.records[i] <= l.par).length
    this.p(
      '已点亮 ' + done + ' / 12 庭　·　获得 ' + perfect + ' 枚金印。每节咒语或每次抛掷计一笔。',
      'subtle',
    )
    for (let k = 0; k < 3; k++) {
      this.h(SKY[k])
      const row = element('div', 'levels')
      for (let i = k * 4; i < k * 4 + 4; i++) {
        const l = LEVELS[i],
          record = a.records[i]
        const b = button(
          '',
          () => a.enter(i),
          'level' + (i === a.s.level ? ' current' : '') + (record ? ' won' : ''),
        )
        b.dataset.level = i
        b.append(
          element('span', 'num', pad(i + 1)),
          element('span', 'name', l.title),
          element(
            'span',
            'rank',
            record ? (record <= l.par ? '金印 · ' : '最佳 ') + record + ' 笔' : '金印 ' + l.par + ' 笔',
          ),
        )
        row.append(b)
      }
      this.body.append(row)
    }
    this.h('星庭之外')
    this.list(
      line('自由沙盒', '换一片天空，用种子复现星庭。', () => a.enter(FREE, a.seed()), 'infinite'),
      line('布置星庭', '摆放星灵、星环和晶壁，创造自己的谜面。', () => a.maker(), 'map'),
      line(
        '林间访客　' + a.guests.length + ' / 3',
        '探索星庭，打开访客留下的谜题与赠礼。',
        () => this.guests(),
        'star',
      ),
    )
  }
  guests(focus) {
    const a = this.app
    this.open('林间访客', 'FIELD NOTES')
    const medals = Object.keys(INVITES).filter(
      (id) => a.visits[id] && a.visits[id] <= INVITES[id].par,
    ).length
    this.p(
      '来信金印 ' + medals + ' / 3　·　轻触星庭里会回应你的事物，收下咒语与谜题。挑战将替换当前沙盒。',
    )
    const hints = {
      tree: '金色的树叶下，谁在悄悄点灯？',
      tower: '铜顶上有一圈不停转动的星轨。',
      whale: '云端慢慢游过一大一小两个身影。',
    }
    const entries = Object.entries(GUESTS)
    if (focus) entries.sort(([a], [b]) => Number(b === focus) - Number(a === focus))
    for (const [id, [name, note, spell]] of entries) {
      this.h(a.guests.includes(id) ? name : '未遇见')
      if (!a.guests.includes(id)) {
        this.p(hints[id], 'subtle')
        continue
      }
      this.p(note)
      const { seed, design, title, par, text } = INVITES[id]
      const best = a.visits[id]
      const rank = best ? (best <= par ? '金印 · ' : '最佳 ') + best + ' 笔' : '金印 ' + par + ' 笔'
      this.list(
        line('挑战「' + title + '」 · ' + rank, text, () => a.enter(FREE, seed, design), 'star'),
      )
      this.body.append(group(button('抄入「' + spell + '」', () => this.take(spell), 'action', 'book')))
    }
    this.footer(button('回到星图', () => this.map()))
  }
  take(text) {
    this.close()
    this.app.fill(text)
  }
  book() {
    const a = this.app
    this.open('咒典', 'BOOK OF SPELLS')
    try {
      this.draft = parse(a.spell.value).map((c) => c.label)
    } catch {
      this.draft = []
    }
    this.p('轻触条目加入咒文。星灵类咒语前可写「红星」「蓝星」「金星」或编号。', 'subtle')
    const tabs = element('div', 'tabs')
    const list = element('div', 'list')
    const draft = element('div', '', '')
    draft.id = 'draft'
    const minus = button(
      '退一节',
      () => {
        this.draft.pop()
        update()
      },
      'action',
    )
    const write = button('抄入', () => this.take(this.draft.join(' + ')))
    const go = button(
      '施法',
      () => {
        const spell = this.draft.join(' + ')
        this.close()
        a.fill(spell)
        a.submit()
      },
      'gold',
      'spark',
    )
    const update = () => {
      const text = this.draft.join(' + ')
      draft.replaceChildren(
        element('small', '', this.draft.length + ' / 8 节'),
        element('p', '', text || '等待落笔…'),
      )
      minus.disabled = !this.draft.length
      write.disabled = go.disabled = minus.disabled || text.length > MAX_CHARS
      for (const row of list.children)
        row.classList.toggle('picked', this.draft.includes(row.dataset.cmd))
    }
    const select = (index) => {
      this.tab = index
      for (const [i, b] of [...tabs.children].entries()) b.classList.toggle('on', i === index)
      list.replaceChildren()
      for (const [spell, desc, en, symbol] of LEXICON[index][1]) {
        const cmd = parse(spell)[0].label
        const b = line(
          spell,
          desc,
          () => {
            if (this.draft.length === MAX_CLAUSES) {
              draft.firstChild.textContent = '已满 8 节，请先退一节'
              return
            }
            if ([...this.draft, cmd].join(' + ').length > MAX_CHARS) {
              draft.firstChild.textContent = '最多 180 字'
              return
            }
            this.draft.push(cmd)
            update()
          },
          spellIcon(spell),
          'plus',
        )
        b.dataset.cmd = cmd
        const em = element('em', '', en + (symbol ? '　' + symbol : ''))
        b.querySelector('span').insertBefore(em, b.querySelector('small'))
        list.append(b)
      }
      this.body.scrollTop = 0
      update()
    }
    for (const [i, [name]] of LEXICON.entries()) tabs.append(button(name, () => select(i), ''))
    this.body.append(tabs, list)
    this.h('拼写小贴士')
    this.p(
      '中文、英文和符号可以混用。举例「碰撞时变金 + 相吸」和「on bump paint gold + attract」效果相同。用 +、逗号或分号分节。',
      'subtle',
    )
    this.p(
      '落地、触顶等事件默认只作用于触发的星灵。写明颜色则改为全部同色星灵。全庭重力咒会清除独立重力。',
      'subtle',
    )
    this.footer(draft, minus, write, go)
    select(this.tab)
  }
  hint() {
    const a = this.app,
      l = a.level
    this.open(l.title, 'FIELD GUIDE')
    this.p(l.text)
    this.h('一点提示')
    this.p(l.hint)
    if (l.ordered) this.p('带数字的环还没开启。先点亮发光的环，才能按序开启下一个。', 'subtle')
    if (l.sync) this.p('所有星环都必须在同一个瞬间碰到对应的星灵或影子。', 'subtle')
    if (l.answer) {
      this.h('金印目标 · ' + l.par + ' 笔')
      this.p('每节咒语算一笔，抛掷一次也算一笔。触发连锁不额外计数。', 'subtle')
      const reveal = button(
        '查看一种解法',
        () => {
          reveal.remove()
          this.body.append(element('div', 'output', l.answer))
          this.p('从本庭的初始状态出发。你还可以试试不同的解法。', 'subtle')
          this.footer(
            button('抄入输入框', () => this.take(l.answer)),
            button(
              '重来并试放',
              () => {
                a.reset()
                a.act(l.answer)
              },
              'gold',
              'spark',
            ),
          )
        },
        'action',
        'bulb',
      )
      this.body.append(group(reveal))
    } else
      this.body.append(
        group(
          button('灵感配方', () => this.recipes()),
          button('换一座星庭', () => this.seeds()),
        ),
      )
    this.body.append(
      group(
        button('操作说明', () => this.help()),
        button('翻开咒典', () => this.book()),
      ),
    )
  }
  state() {
    const a = this.app,
      s = a.s
    this.open('生效中的法则', 'LAWS OF THE GARDEN')
    const g = ['重力向下', '零重力', '重力向上'][s.gravity + 1]
    const laws = [
      g,
      '时间 ×' + s.speed,
      s.shadows ? '实体影子' : '普通影子',
      ['彼此排斥', '无磁力', '彼此吸引'][s.magnet + 1],
    ]
    for (const t of laws) this.body.append(element('span', 'badge', t))
    this.h('连锁 · ' + s.rules.length + ' / 12')
    if (!s.rules.length) this.p('没有正在等待的触发规则。', 'subtle')
    for (const r of s.rules) {
      const when = r.c.delay ? '　·　' + ((r.next - s.tick) / HZ).toFixed(2) + ' 秒后触发' : ''
      this.p(r.c.label + when)
    }
    this.h('星灵 · ' + s.orbs.length + ' / 24')
    for (const b of s.orbs) {
      const wind = {
        N: '向北',
        E: '向东',
        S: '向南',
        W: '向西',
        spin: '旋风',
        in: '聚心',
        out: '离心',
      }[b.wind]
      const flags = [
        b.lift === 1 ? '上浮' : b.lift === -1 ? '下落' : b.lift === 0 ? '失重' : '随重力',
        wind,
        b.locked ? '定身' : '',
        b.phase ? '透明' : '',
        b.copy ? '镜像' : '',
        '弹力 ' + b.bounce,
      ].filter(Boolean)
      this.p('#' + b.id + ' ' + COLORS[b.color] + '星　' + flags.join(' · '), 'subtle')
    }
    if (a.play.log.length) {
      this.h('最近落笔')
      for (const row of a.play.log.slice(-8).reverse())
        this.p((row[0] / HZ).toFixed(1) + ' 秒　' + keys(row), 'subtle')
    }
    this.footer(
      button('取消触发', () => {
        this.close()
        a.act('取消触发')
      }),
      button(
        '复原规则',
        () => {
          this.close()
          a.act('复原')
        },
        'gold',
      ),
    )
  }

  seeds() {
    const a = this.app
    this.open('无尽星庭', 'FREE GARDEN')
    this.p('输入同一个数字，就能再次遇见同一片天空、星灵和星环。新的星庭会替换当前这一局。')
    this.h('星庭种子')
    const field = element('input', 'field')
    field.value = String(a.s.seed)
    field.inputMode = 'numeric'
    field.maxLength = 10
    field.setAttribute('aria-label', '星庭种子')
    const note = element('div', 'note')
    const update = () => {
      const ok = /^\d{1,10}$/.test(field.value) && Number(field.value) <= 4294967295
      note.classList.toggle('bad', !ok)
      note.textContent = ok
        ? '将会抵达「' + SKY[Number(field.value) % 3] + '」'
        : '请输入 0～4294967295 之间的整数'
      go.disabled = !ok
    }
    const go = button(
      '进入沙盒',
      () => {
        a.enter(FREE, Number(field.value))
      },
      'gold',
      'next',
    )
    const dice = button(
      '随机',
      () => {
        field.value = String(a.seed())
        update()
      },
      'action',
      'dice',
    )
    const group1 = group(
      ...SKY.map((name, i) =>
        button(name, () => {
          const n = a.seed()
          field.value = String(n - (n % 3) + i)
          update()
        }),
      ),
    )
    field.oninput = update
    this.body.append(field, note, group1)
    this.h('灵感配方')
    this.list(
      ...RECIPES.map(([title, desc, spell]) =>
        line(
          title,
          desc,
          () => {
            const seed = go.disabled ? a.seed() : Number(field.value)
            a.enter(FREE, seed)
            a.act(spell)
          },
          'spark',
        ),
      ),
    )
    this.footer(dice, go)
    update()
  }
  recipes() {
    const a = this.app
    this.open('灵感配方', 'SPELL RECIPES')
    this.p('轻触配方抄到输入框。你可以改掉其中任意一节，再看看会发生什么。')
    for (const [title, desc, spell] of RECIPES) {
      this.h(title)
      this.p(desc)
      this.body.append(
        group(
          button('抄入', () => this.take(spell), 'action', 'book'),
          button('在沙盒中试放', () => {
            a.enter(FREE, a.s.seed)
            a.act(spell)
          }),
        ),
      )
      this.body.append(element('div', 'output', spell))
    }
  }
  share() {
    const a = this.app
    this.open('星笺与回放', 'STAR LETTERS')
    this.p('把种子、施法和抛掷的时刻折成一张星笺。朋友在游戏里粘贴星笺，就能从头重演。', 'subtle')
    this.h('这一局 · ' + a.level.title)
    const note = element('div', 'note')
    const output = element('textarea')
    output.readOnly = true
    output.setAttribute('aria-label', '当前星笺')
    output.addEventListener('focus', () => output.select())
    let code = '',
      blank = false
    try {
      code = a.play.share()
      output.value = code
    } catch (e) {
      output.value = e.message
    }
    const say = (msg, bad = false) => {
      note.classList.toggle('bad', bad)
      note.textContent = msg
    }
    const copy = button(
      '复制星笺',
      async () => {
        output.select()
        let ok = false
        try {
          await navigator.clipboard.writeText(code)
          ok = true
        } catch {}
        if (!ok)
          try {
            ok = document.execCommand('copy')
          } catch {}
        say(ok ? '已复制。星笺只含本局指令。' : '已选中星笺，请长按或按 Ctrl+C 复制。', !ok)
      },
      'gold',
      'share',
    )
    const save = button(
      '收藏',
      () => {
        if (a.shelf.some((o) => o.code === code)) {
          say('这张星笺已经收藏。')
          return
        }
        a.shelf.unshift({ name: a.level.title + ' · ' + (blank ? '谜面' : a.s.strokes + ' 笔'), code })
        a.shelf.length = Math.min(6, a.shelf.length)
        const ok = a.save()
        populate()
        say(ok ? '已存入本机收藏。' : '当前浏览器无法持久保存。请复制星笺留存。', !ok)
      },
      'action',
      'star',
    )
    const play = (value) => {
      try {
        const candidate = new Session(0)
        candidate.loadLetter(value)
        a.replace(candidate)
      } catch (e) {
        say(e.message, true)
        note.scrollIntoView({ block: 'center' })
      }
    }
    const replay = button('重演本局', () => play(code), 'action', 'play')
    copy.disabled = save.disabled = replay.disabled = !code
    this.p('种子 ' + a.s.seed + '　·　' + a.s.strokes + ' 笔　·　最多 160 步或 12 分钟', 'subtle')
    const puzzle = button('只含谜面', () => {
      try {
        const next = !blank
        code = a.play.share(next)
        blank = next
        output.value = code
        puzzle.textContent = blank ? '含回放' : '只含谜面'
        copy.disabled = save.disabled = replay.disabled = false
        say(blank ? '现在只有谜面，复制后不会带上解法。' : '已包含你的施法和抛掷。')
      } catch (e) {
        say(e.message, true)
      }
    })
    this.body.append(output, group(copy, save, replay, puzzle), note)
    this.h('收到的星笺')
    const input = element('textarea')
    input.setAttribute('aria-label', '粘贴星笺')
    input.placeholder = '粘贴 SF1. 开头的星笺…'
    input.maxLength = 126000
    input.autocapitalize = 'off'
    input.spellcheck = false
    this.body.append(input, group(button('读取并重演', () => play(input.value), 'action', 'play')))
    this.h('本机收藏')
    this.p('保留最近六张，轻触重演。回放开始后随时施法即可接管。', 'subtle')
    const saved = this.list()
    function populate() {
      saved.replaceChildren(
        ...a.shelf.map((o) => line(o.name, '从头开始重演', () => play(o.code), 'star', 'play')),
      )
    }
    populate()
  }
  help() {
    this.open('做一回星庭法师', 'HOW TO PLAY')
    this.h('把星灵送入同色的星环')
    this.p(
      '红星找菱形，蓝星找水滴，金星找四芒星。紫色的月环只回应实体影子。带数字的环要按序点亮，双生关要同时触碰。',
    )
    this.h('直接改写规则')
    this.p(
      '轻触输入框上方的常用咒会立即施放。也可以打开咒典拼写，或输入「影子会变成实体 + 重力每十秒反转一次」。',
    )
    this.p(
      '只识别咒典中的句式和别名，不能随意对话。单次最多八节。时间暂停后仍可以施法。复原会收回镜像、还原颜色和规则，保留当前位置与进度。',
      'subtle',
    )
    this.h('指尖与镜头')
    this.p(
      '拖动空白处环视，双指或滚轮缩放，双击空白处复位。点星灵可以单独施法。按住它，沿想飞去的方向滑动后松开。俯视时更容易沿星盘抛掷。',
    )
    this.p('金叶、观星塔与游过天际的旅客，也在等你轻触。', 'subtle')
    this.h('试错与回放')
    this.p(
      '撤回能倒回上一步之前，最多 32 步。重来会还原本庭。点下方的状态可检查、解除规则。在菜单的星笺里分享或重演。',
    )
    this.h('键盘')
    this.p(
      '/ 写咒语　Enter 施法　B 咒典　M 星图　F 沙盒　H 提示　R 重来　空格 暂停　Ctrl / ⌘ + Z 撤回　方向键 环视　+ / − 缩放　0 复位　Esc 关闭',
      'subtle',
    )
    this.footer(
      button('灵感配方', () => this.recipes()),
      button('开始探索', () => this.close(), 'gold', 'spark'),
    )
  }
  options() {
    const a = this.app
    this.open('星庭手册', 'SPELLFORGE')
    this.list(
      line('操作说明', '施法、投掷和键盘快捷键', () => this.help(), 'bulb'),
      line('星笺与回放', '分享这一局，或载入收藏', () => this.share(), 'share'),
      line('布置星庭', '设计谜面，分享给朋友', () => a.maker(), 'map'),
      line('生效中的法则', '查看规则、星灵属性和最近落笔', () => this.state(), 'flip'),
      line('灵感配方', '用现成的组合酿一场风暴', () => this.recipes(), 'book'),
      line('林间访客　' + a.guests.length + ' / 3', '收集星庭里的秘密', () => this.guests(), 'star'),
    )
    this.h('画面与音效')
    const toggle = (label, info, get, fn) => {
      const b = line(
          label,
          info,
          () => {
            fn()
            update()
          },
          null,
          null,
        ),
        state = element('span', 'tune')
      function update() {
        const on = get()
        state.textContent = on ? '开启' : '关闭'
        state.classList.toggle('off', !on)
        b.setAttribute('aria-pressed', String(on))
      }
      b.append(state)
      update()
      return b
    }
    this.list(
      toggle(
        '音效',
        '碰撞、风声和晶体鸣响',
        () => a.audio.enabled,
        () => a.sound(),
      ),
      toggle(
        '轻量画质',
        '降低渲染分辨率和粒子数',
        () => a.view.light,
        () => {
          a.prefs.light = a.view.light = !a.view.light
          a.view.adapt = 1
          a.view.resize()
          a.save()
        },
      ),
      toggle(
        '减少动态效果',
        '减少星尘、拖尾和环境动画',
        () => a.view.quiet,
        () => {
          a.prefs.quiet = a.view.quiet = !a.view.quiet
          a.save()
        },
      ),
    )
    const describe = () =>
      (a.view.fallback ? '纸绘模式 · 软件绘制' : '立体模式 · WebGL 2') +
      '　·　' +
      (a.stored ? '进度保存在此浏览器' : '浏览器存储不可用，进度仅保留在当前页')
    if (a.view.renderer && !a.view.contextLost)
      this.list(
        toggle(
          '纸绘模式',
          '本次游玩改用软件绘制，保留本局进度',
          () => a.view.fallback,
          () => {
            a.view.usePaper(!a.view.fallback)
            a.costs = []
            document.body.dataset.ready = a.view.fallback ? 'paper' : '3d'
            status.textContent = describe()
          },
        ),
      )
    this.h('此刻的星庭')
    const status = this.p(describe(), 'subtle')
    this.p(
      '咒语工坊 1.0　·　模型与特效为本作原创。离线运行。使用 Three.js、fflate 和两款开放字体，许可附在文件内。',
      'subtle',
    )
    this.footer(
      button('复位镜头', () => {
        a.view.resetView()
        this.close()
      }),
      button(
        a.paused ? '继续模拟' : '暂停模拟',
        () => {
          this.close()
          a.pause()
        },
        'gold',
        a.paused ? 'play' : 'pause',
      ),
    )
  }
}
