import { COSTS, SKILLS, BOX_BONUS, MEDAL_FISH, roomTotal } from './simulation.mjs'

export const id = (selector) => document.getElementById(selector)
export const num = (n) => String(n).padStart(2, '0')
export const ic = (name, cls = '') =>
  `<svg aria-hidden="true" class="ic ${name} ${cls}"><use href="#i-${name}"/></svg>`
const button = (action, label, icon, style = 'milk') =>
  `<button data-do="${action}" class="button ${style}">${icon ? ic(icon) : ''}${label}</button>`
const coins = (amount) => `<span class="counter-soft">${ic('fish')}<b>${amount}</b></span>`
const stars = (value, cls = '') => `<span class="stars ${cls}" aria-label="${value} 星">
  ${[1, 2, 3].map((n) => ic('star', value < n ? 'empty' : '')).join('')}</span>`

function heading(name, title, side = '') {
  return `<div class="panel-top">
    <span class="emblem">${ic(name)}</span><h2 id="panel-title">${title}</h2>${side}
    <button class="circle" aria-label="关闭" data-do="close">${ic('cross')}</button>
  </div>`
}

function selectPanel(game, free) {
  const p = game.profile
  const title = free ? '自由捣蛋' : '选择房间'
  const medals = game.levels.filter((level, i) => p.packed[i] >= roomTotal(level)).length
  const note = free
    ? '不限时，不会被抓。玩具拍完后会重新摆好。'
    : medals === game.levels.length
      ? '金箱集齐啦！试试冲高分。'
      : '一局内全部投进箱，通关得金箱徽章。'
  const pages = game.levels
    .map((level, i) => {
      const record = p.best[i] || 0
      const total = roomTotal(level)
      const perfect = p.packed[i] >= total
      const sticker = perfect ? ic('trophy') : p.packed[i] ? ic('box') + p.packed[i] + '/' + total : ''
      const badge = free ? ic('endless') : stars(p.stars[i] || 0)
      const fastest = p.time[i] ? (p.time[i] / 1000).toFixed(1) : ''
      const recordLine = record
        ? `<span class="record-label">最高 </span>${record} 分${fastest ? `<span class="fastest"><span class="record-label">最快 </span>${fastest} 秒</span>` : ''}`
        : level.time + ' 秒'
      const summary =
        !free && record
          ? `，${p.stars[i]} 星，最高 ${record} 分${fastest ? '，最快 ' + fastest + ' 秒' : ''}`
          : ''
      return `<button class="room-card" style="--base:#${level.colors[1]}" data-do="${free ? 'roam' : 'level'}-${i}" aria-label="${num(i + 1)} ${level.name}${free ? ' 自由捣蛋' : ' 挑战'}${summary}${perfect && !free ? '，已获得金箱徽章' : ''}">
      <img alt="" draggable="false" src="${game.images['room' + i].src}">
      <b class="index">${num(i + 1)}</b>
      ${!free && sticker ? `<span class="sticker ${perfect ? 'earned' : ''}">${sticker}</span>` : ''}
      <span class="room-details"><b>${level.name}</b>${badge}
      ${free ? '' : `<em>${recordLine}</em>`}</span>
    </button>`
    })
    .join('')
  return (
    heading(
      free ? 'endless' : 'map',
      title,
      !free && medals
        ? `<span class="counter-soft awards">${ic('trophy')}${medals}/${game.levels.length}</span>`
        : ''
    ) +
    `<div class="room-grid">${pages}</div><div class="mode-foot"><p class="note">${note}</p>
    <button data-do="swap" class="link">${free ? '挑战模式' : '自由捣蛋'}${ic('next')}</button></div>`
  )
}

function shopPanel(profile, storage) {
  const rows = SKILLS.map((s) => {
    const level = profile[s.key],
      price = COSTS[level]
    return `<div class="skill"><span class="ic-wrap">${ic(s.icon)}</span>
      <div class="skill-main">
        <h3>${s.title} <small>${level}/3</small></h3>
        <p>${s.desc}</p>
        <div class="pips">${[0, 1, 2].map((i) => `<i class="${i < level ? 'lit' : ''}"></i>`).join('')}</div>
      </div>
      <button class="button honey price" data-do="upgrade-${s.key}" aria-label="${price ? '升级' + s.title + '，需要 ' + price + ' 条小鱼干' : '已满级'}" ${!price || profile.fish < price ? 'disabled' : ''}>
      ${price ? ic('fish') + price : '已满级'}</button>
    </div>`
  }).join('')
  return (
    heading('up', '爪爪升级', coins(profile.fish)) +
    rows +
    `<p class="note shop-note">每次通关至少得 2 条小鱼干。新星星、三星通关和首次金箱都有额外奖励。升级下局生效。</p>
    ${storage ? '' : '<p class="temporary">此浏览器只在本次打开时保留进度。</p>'}`
  )
}

function helpPanel(g) {
  const lines = [
    [
      'pointer',
      '点一下，拍下去',
      '点带星光的玩具，猫猫会跳上桌把它拍下去。点空地走过去，拖动空地或摇杆可以自己走。'
    ],
    [
      'box',
      '划动瞄准，投进纸箱',
      '从玩具往外划，松手时向那边拍。对准箱口，弧线变绿时松手，投中再加 ' +
        BOX_BONUS +
        ' 分。掉在地上的玩具也能补拍！'
    ],
    [
      'eye',
      '观察主人的眼睛',
      '主人读书和走动时可以放心捣蛋。连拍会让主人提前抬头。黄色是预警，红色扇形和脚边的小圈都是检查范围。红区里拍东西最容易被抓，警觉到 100% 就要重来。'
    ],
    [
      'cat',
      '收爪装乖',
      '点「装乖」原地坐好，警觉会下降。走动或拍东西就会起身。刚挥完爪会短暂露馅，别等到最后一刻。'
    ],
    [
      'call',
      '藏进箱子，声东击西',
      '点纸箱躲进去，点地面再跳出来。点「喵」能让主人看向你发声的位置，趁机换个地方。'
    ],
    [
      'star',
      '拿满三颗星',
      '完成目标得一星，警觉始终低于 60% 再得一星，在本关指定时间内完成再得一星。连续拍下不同玩具还能加分。'
    ],
    [
      'trophy',
      '收集金箱徽章',
      '一局内把本关每件玩具都投进过纸箱，通关可得徽章。每间房首次获得徽章，额外奖励 ' +
        MEDAL_FISH +
        ' 条小鱼干。'
    ],
    ['paw', '键盘也能玩', '方向键或 WASD 移动，空格拍玩具或进出附近纸箱，Shift 装乖，Q 喵叫，Esc 暂停。']
  ]
  return (
    heading('help', '捣蛋指南') +
    `<div class="help-list">${lines
      .map(
        ([icon, title, desc]) => `<div class="help-line">
    <span class="ic-wrap">${ic(icon)}</span><div><h3>${title}</h3><p>${desc}</p></div></div>`
      )
      .join('')}</div>
    <div class="panel-buttons">${button('close', '知道啦', 'check', 'honey hero-button')}</div>`
  )
}

function pausePanel(g) {
  const r = g.run
  return (
    heading('pause', '休息一会儿') +
    `<div class="pause-summary"><h3>${num(r.index + 1)}　${r.level.name}</h3>
    <p class="note">${r.free ? '自由捣蛋，不限时。可随时重摆玩具。' : r.level.hint}</p>
    ${
      r.free
        ? ''
        : `<p class="note">星星目标　${r.level.par} 秒内完成 · 警觉始终低于 60%</p>
    <p class="note">金箱徽章　已投进纸箱 ${r.baskets} / ${roomTotal(r.level)} 件</p>`
    }</div>
    <div class="panel-buttons">
      ${button('close', '继续游戏', 'play', 'honey hero-button')}
      <div class="row">${button('restart', '重新开始', 'retry')}${button(r.free ? 'free' : 'rooms', '换个房间', 'map')}</div>
      ${button('home', '回到首页', 'home', 'ocean')}
    </div>
    <div class="settings">
      <button data-do="sound">${ic(g.profile.sound ? 'sound' : 'muted')}音效${g.profile.sound ? '开' : '关'}</button>
      <button data-do="help">${ic('help')}玩法说明</button>
    </div>`
  )
}

function resultPanel(g) {
  const r = g.run
  const win = r.outcome === 'win'
  const last = r.index === g.levels.length - 1
  const all = g.levels.every((_, i) => g.profile.stars[i] > 0)
  const firstClear = win && r.payment.stars === r.payment.gain
  const title = win
    ? all && (last || firstClear)
      ? '全屋得手！'
      : '捣蛋成功！'
    : r.outcome === 'caught'
      ? '被发现啦！'
      : '时间到啦！'
  const remark = win
    ? num(r.index + 1) + '　' + r.level.name
    : r.outcome === 'caught'
      ? '红色视线扫过来时，先收爪装乖。'
      : '试试直接点玩具，猫猫会跑过去。'
  const stats = win
    ? [
        ['本局得分', r.score],
        ['用时', r.elapsed.toFixed(1) + ' 秒'],
        ['小鱼干', ic('fish') + '+' + r.payment.fish]
      ]
    : [
        ['拍落玩具', r.totalHit + ' 件'],
        ['最高警觉', Math.floor(r.peak) + '%'],
        ['本局得分', r.score]
      ]
  const bars = win
    ? [
        [true, '完成目标'],
        [r.peak < 60, '警觉低于 60%'],
        [r.elapsed <= r.level.par, r.level.par + ' 秒内']
      ]
    : []
  const detail = win
    ? `<div class="criteria">${bars.map(([ok, label]) => `<span class="${ok ? 'pass' : ''}">${ic(ok ? 'check' : 'cross')}${label}</span>`).join('')}</div>`
    : ''
  const cta = !win
    ? button('restart', '再试一次', 'retry', 'honey hero-button')
    : last
      ? button('rooms', all ? '再去选一关' : '选择房间', 'map', 'honey hero-button')
      : button('next', '下一关', 'next', 'honey hero-button')
  const choices = !win ? button('rooms', '选关', 'map') : button('restart', '重玩', 'retry')
  const medal =
    win && r.payment.medal
      ? `<span class="gold-stamp">${ic('trophy')}${r.payment.newMedal ? '新金箱 · 小鱼干 +' + MEDAL_FISH : '金箱达成'}</span>`
      : ''
  const progress = win
    ? '最高警觉 ' + Math.floor(r.peak) + '%'
    : r.cleared
      ? r.needBox
        ? '还要钻进纸箱'
        : r.rule === 'pose' && !r.posed
          ? '还要在视线里装乖'
          : r.rule === 'call' && !r.called
            ? '还要喵一声'
            : '再快一步就好'
      : '本轮还差 ' + (r.toys.length - r.hit) + ' 件'
  return (
    `<canvas class="portrait" width="248" height="206" aria-hidden="true"></canvas>
    <h2 id="panel-title">${title}</h2><p class="subtitle">${remark}${medal}</p>
    ${win ? stars(r.payment.stars, 'stars-big') : ''}
    ${detail}
    <div class="result-stats">${stats.map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('')}</div>
    <p class="note">${win && r.payment.record ? '<strong>新纪录！</strong> ' : ''}最高 ${r.maxCombo} 连拍 · ${progress}
      ${r.baskets ? '<br>投进纸箱 ' + r.baskets + ' 件，额外 +' + r.baskets * BOX_BONUS + ' 分' : ''}</p>
    <div class="panel-buttons">${cta}
      <div class="row">${choices}${button('shop', '升级', 'up')}${button('home', '首页', 'home')}</div>
    </div>` + (win && !g.storage ? '<p class="temporary">此浏览器只在本次打开时保留进度。</p>' : '')
  )
}

export function renderPanel(g, kind) {
  const panel = id('panel')
  panel.className = kind === 'free' ? 'rooms' : kind
  document.getElementById('shade').hidden = false
  switch (kind) {
    case 'pause':
      panel.innerHTML = pausePanel(g)
      break
    case 'help':
      panel.innerHTML = helpPanel(g)
      break
    case 'shop':
      panel.innerHTML = shopPanel(g.profile, g.storage)
      break
    case 'rooms':
    case 'free':
      panel.innerHTML = selectPanel(g, kind === 'free')
      break
    case 'result': {
      panel.innerHTML = resultPanel(g)
      const face = panel.querySelector('.portrait')
      const won = g.run.outcome === 'win'
      const { img, frames } = g.scene.atlas[won ? 'facehappy' : 'facewide']
      const [x, y, w, h] = frames[won ? 3 : 2]
      const s = Math.min(face.width / w, face.height / h)
      face.getContext('2d').drawImage(img, x, y, w, h, (face.width - s * w) / 2, 0, w * s, h * s)
      break
    }
  }
  panel.scrollTop = 0
}
