import { SpellError } from './spells.js'
// x east, y up, z toward the viewer. Levels are arrangements, never answer checks.
export const R = 4.72,
  H = 5.15,
  ORB = 0.415
export const SKY = ['云上春庭', '琥珀晚钟', '紫夜星湾']
const levels = [
  {
    title: '倒悬的晨星',
    sky: 0,
    par: 1,
    text: '让红星飞进上方的菱形星环。',
    hint: '星环就在红星的正上方。试着让所有星灵一起飞向天空。',
    quick: ['重力反转', '镜像', '时间减半'],
    answer: '重力反转',
    orbs: [
      ['r', 0, 1.48],
      ['b', -2.75, -0.32],
      ['g', 2.6, 0.1],
    ],
    gates: [['r', 0, 3.95, 1.48]],
  },
  {
    title: '玻璃云层',
    sky: 0,
    par: 2,
    text: '让蓝星穿过晶壁，点亮水滴环。',
    hint: '蓝色晶壁能挡住实体。先把蓝星变成透明轮廓，再往上飞。',
    quick: ['蓝星上浮', '蓝星透明', '变小'],
    answer: '蓝星透明 + 蓝星上浮',
    orbs: [
      ['b', -1.08, 1.25],
      ['r', 2.4, 0.2],
    ],
    gates: [['b', -1.08, 4.05, 1.25]],
    blocks: [[-1.08, 2.08, 1.25, 3.3, 0.32, 2.35]],
  },
  {
    title: '风的染坊',
    sky: 0,
    par: 2,
    text: '借东行的风，把蓝色送进右侧的环。',
    hint: '变色也会改变星环的选择。目标在同一高度，吹向东边即可。',
    quick: ['向东', '红星变蓝', '向西'],
    answer: '红星变蓝 + 向东',
    orbs: [
      ['r', -3.1, 1.25],
      ['g', 0, -1.8],
    ],
    gates: [['b', 2.85, 0.6, 1.25]],
    blocks: [[0.1, 2.1, 1.25, 1.13, 1.63, 2]],
  },
  {
    title: '镜湖双生',
    sky: 0,
    par: 2,
    sync: true,
    text: '在同一瞬间点亮两枚金环。',
    hint: '只来一只星灵，光会熄灭。镜像会在对岸创造一只完全对称的分身。',
    quick: ['镜像', '金星上浮', '弹力 0'],
    answer: '镜像 + 金星上浮',
    orbs: [
      ['g', -2.15, 0.9],
      ['b', 0, -2.25],
    ],
    gates: [
      ['g', -2.15, 3.52, 0.9],
      ['g', 2.15, 3.52, 0.9],
    ],
  },
  {
    title: '日晷的影子',
    sky: 1,
    par: 2,
    text: '让实体影子滑入紫色月环。',
    hint: '只有实体影子能点亮月环。星灵升高时，影子会斜着向右滑。',
    quick: ['影子实体', '重力反转', '定身'],
    answer: '影子会变成实体 + 重力反转',
    orbs: [
      ['r', -1.7, 0.65],
      ['g', 2.35, -2.15],
    ],
    gates: [['s', 0.74, 0.36, 1.47]],
  },
  {
    title: '月落时变蓝',
    sky: 1,
    par: 3,
    ordered: true,
    text: '先入高处的红环，变蓝后回到地面。',
    hint: '红环点亮时还要继续向上。试试把变蓝与反转两个动作都安排在触顶时。',
    quick: ['触顶时 变蓝', '重力反转', '入环时 重力反转'],
    answer: '触顶时 变蓝 + 触顶时 重力反转 + 重力反转',
    orbs: [['r', -0.65, 1.25]],
    gates: [
      ['r', -0.65, 3.55, 1.25],
      ['b', -0.65, 0.51, 1.25],
    ],
  },
  {
    title: '相遇即是金',
    sky: 1,
    par: 2,
    text: '让相遇的两颗星在中心点出金光。',
    hint: '相吸会让两只星灵彼此靠近。它们相撞的那一刻，能不能一起变成金色？',
    quick: ['相吸', '碰撞时 变金', '相斥'],
    answer: '碰撞时 变金 + 相吸',
    orbs: [
      ['r', -3.2, 1.14],
      ['b', 3.2, 1.14],
    ],
    gates: [['g', 0, 0.53, 1.14]],
  },
  {
    title: '钟摆往返',
    sky: 1,
    par: 2,
    ordered: true,
    text: '按序点亮四环，每次入环都换一种颜色。',
    hint: '变色顺序是红、蓝、金。入环时变色，来回的路交给周期性的重力。',
    quick: ['每1.5秒 重力反转', '入环时 变色', '跃起'],
    answer: '每1.5秒 重力反转 + 入环时 变色',
    orbs: [['r', -0.4, 1.4]],
    gates: [
      ['r', -0.4, 4.15, 1.4],
      ['b', -0.4, 0.53, 1.4],
      ['g', -0.4, 2.85, 1.4],
      ['r', -0.4, 1.62, 1.4],
    ],
  },
  {
    title: '穿越夜海',
    sky: 2,
    par: 3,
    sync: true,
    text: '越过双层晶壁，让两枚蓝环同时亮起。',
    hint: '两枚蓝环完全对称。透明的星灵照样能产生透明分身。',
    quick: ['镜像', '蓝星透明', '蓝星上浮'],
    answer: '蓝星透明 + 镜像 + 蓝星上浮',
    orbs: [
      ['b', 2.35, 1.08],
      ['g', 0, -1.6],
    ],
    gates: [
      ['b', -2.35, 3.9, 1.08],
      ['b', 2.35, 3.9, 1.08],
    ],
    blocks: [
      [-2.35, 1.92, 1.08, 2.3, 0.35, 2.6],
      [2.35, 2.25, 1.08, 2.3, 0.35, 2.6],
    ],
  },
  {
    title: '影子推手',
    sky: 2,
    par: 2,
    text: '借红星的影子把蓝星推到东边。',
    hint: '蓝星前方悬着晶壁。红星上浮时，实影会向右撞上地面的蓝星。',
    quick: ['影子实体', '红星上浮', '蓝星定身'],
    answer: '影子实体 + 红星上浮',
    orbs: [
      ['r', -2.55, 0.18],
      ['b', -0.3, 0.9],
    ],
    gates: [['b', 2.65, 0.43, 1.8]],
    blocks: [[1.22, 2.15, 1.25, 0.35, 2.14, 2.65]],
  },
  {
    title: '一息四季',
    sky: 2,
    par: 3,
    ordered: true,
    text: '穿过金环后向东飞，再贴着天幕变蓝。',
    hint: '把向东的风绑在第一枚星环上。提前吹会错过金环，吹晚了还可以撤回。',
    quick: ['入环时 向东', '触顶时 变蓝', '重力反转'],
    answer: '入环时 向东 + 触顶时 变蓝 + 重力反转',
    orbs: [['g', -2.65, 0.72]],
    gates: [
      ['g', -2.65, 3.97, 0.72],
      ['b', 2.62, 4.64, 0.72],
    ],
  },
  {
    title: '星海重奏',
    sky: 2,
    par: 4,
    ordered: true,
    text: '依次点亮四环，最后让影子也发光。',
    hint: '红星上升时先飞向第一环，再穿过晶壁。触顶时变蓝，随后反转重力。影子也要有实体。',
    quick: ['红星透明', '触顶时 变蓝', '每1.5秒 重力反转'],
    answer: '透明 + 触顶时 变蓝 + 每1.5秒 重力反转 + 影子实体',
    orbs: [['r', -2.2, 0.55]],
    gates: [
      ['r', -2.2, 1.65, 0.55],
      ['b', -2.2, 3.62, 0.55],
      ['b', -2.2, 0.52, 0.55],
      ['s', 0.23, 0.36, 1.36],
    ],
    blocks: [[-2.2, 2.64, 0.55, 2.55, 0.3, 2]],
  },
]
export const LEVELS = levels
export const FREE = levels.length
export const GARDEN = {
  title: '无尽星庭',
  par: null,
  text: '试试连锁咒，或点亮全部星环。',
  hint: '点星灵可单独施法，顺手指滑动可以把它抛出去。试试变色、旋风、实体影子和周期性重力。',
  quick: ['镜像', '旋风', '每2秒 重力反转', '影子实体', '相斥', '召唤金星'],
}
export const RECIPES = [
  ['萤火风暴', '镜像的星灵沿着风眼变换颜色。', '镜像 + 旋风 + 每1.6秒 重力反转 + 每1秒 变色 + 高弹'],
  ['水晶雨', '落到地面的那一刻，再次起跳。', '落地时 跃起 + 触顶时 变色 + 影子实体 + 镜像 + 跃起'],
  [
    '引力花园',
    '所有星灵聚在一起，碰撞时生出不同颜色。',
    '相吸 + 碰撞时 变色 + 高弹 + 2秒后 相斥 + 每3秒 镜像',
  ],
  [
    '月光回廊',
    '飞到天幕便瞬移到影子的位置，再一次起飞。',
    '触顶时 影遁 + 触顶时 变色 + 重力反转 + 影子实体',
  ],
  [
    '四方航线',
    '让风按节拍拐弯，顺着星盘的四方航行。',
    '向东 + 每1秒 右转 + 每2秒 重力反转 + 撞墙时 变色',
  ],
  [
    '日晷之舞',
    '让影子沿着地面撞击别的星灵。',
    '影子实体 + 遇影时 变金 + 每1.3秒 红星上浮 + 每2秒 重力反转 + 向东',
  ],
]
export function random(state) {
  // Platform independent 32-bit generator. Visual randomness uses a different stream.
  let z = (state.rng = (state.rng + 0x6d2b79f5) >>> 0)
  z = Math.imul(z ^ (z >>> 15), z | 1)
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296
}
// User-designed gardens are bounded data. All positions snap to half steps.
// Pieces: [lowercase colour,x,z] for a familiar and [kind,x,z,height]
// for an uppercase gate, a crystal shelf (-) or a vertical barrier (|).
export function blueprint(data) {
  const bad = (msg) => {
    throw new SpellError(msg || '无法读取这份星庭布局')
  }
  if (!Array.isArray(data) || data.length !== 2) bad()
  const [mode, items] = data
  if (!['any', 'order', 'sync'].includes(mode) || !Array.isArray(items) || items.length > 18) bad()
  const orbs = [],
    gates = [],
    blocks = []
  for (const p of items) {
    if (!Array.isArray(p)) bad()
    const [k, x, z, h] = p
    if (typeof k !== 'string' || !/^[rbgRBGS|\-]$/.test(k)) bad()
    if (![x, z].every((n) => Number.isFinite(n) && Number.isInteger(n * 2)) || Math.hypot(x, z) > 4.21)
      bad('请在星盘的金线以内放置')
    if ('rbg'.includes(k)) {
      if (p.length !== 3) bad()
      if (orbs.length >= 8) bad('最多放置八只星灵')
      if (orbs.some(([, a, b]) => Math.hypot(x - a, z - b) < 0.86)) bad('两只星灵离得太近了')
      orbs.push([k, x, z])
    } else {
      if (
        p.length !== 4 ||
        !Number.isFinite(h) ||
        h < 0.4 ||
        h > 4.7 ||
        Math.abs(h * 10 - Math.round(h * 10)) > 1e-6
      )
        bad()
      if ('RBGS'.includes(k)) {
        if (gates.length >= 6) bad('最多放置六个星环')
        if (k === 'S' && h !== 0.4) bad('月环必须贴着地面')
        if (gates.some(([c, a, b, d]) => c === k.toLowerCase() && x === a && z === d && h === b))
          bad('相同位置已有这枚星环')
        gates.push([k.toLowerCase(), x, h, z])
      } else {
        if (blocks.length >= 4) bad('最多放置四面晶壁')
        if (k === '-' && (h < 1.1 || h > 4.5)) bad('横板高度可选 1.1～4.5')
        if (k === '|' && (h < 1.3 || h > 3.8)) bad('立壁高度可选 1.3～3.8')
        if (blocks.some(([a, b, c]) => a === x && c === z && b === h)) bad('相同位置已有晶壁')
        blocks.push([x, h, z, ...(k === '-' ? [2.1, 0.25, 1.65] : [0.25, 2.4, 2.1])])
      }
    }
  }
  return { orbs, gates, blocks, ordered: mode === 'order', sync: mode === 'sync' }
}
// Guests send hand-made puzzles in the very same format as the in-game editor.
// Recognition requires the exact seed and layout. Edits become ordinary user designs.
export const INVITES = {
  tree: {
    seed: 31500,
    title: '叶落三色',
    par: 3,
    text: '依次点亮三座树梢，从红到蓝再到金。',
    hint: '试试触顶时遁入影子。星灵瞬移到地面，重力仍让它升空。每次入环时再换色。',
    quick: ['影遁', '触顶时 变色', '重力反转'],
    answer: '触顶时 影遁 + 入环时 变色 + 重力反转',
    design: [
      'order',
      [
        ['r', -2.5, -0.5],
        ['R', -2.5, -0.5, 3.4],
        ['B', 0, 0.5, 3.4],
        ['G', 2.5, 1, 3.4],
      ],
    ],
  },
  tower: {
    seed: 31501,
    title: '时钟方阵',
    par: 3,
    text: '沿钟面顺时针点亮四枚星环。',
    hint: '让风从西北角吹向东。每次入环时，风和速度都要拐弯，再给星灵换一种颜色。',
    quick: ['向东', '右转', '变色'],
    answer: '入环时 右转 + 入环时 变色 + 向东',
    design: [
      'order',
      [
        ['r', -2, -2],
        ['R', 2, -2, 0.5],
        ['B', 2, 2, 0.5],
        ['G', -2, 2, 0.5],
        ['R', -2, -2, 0.5],
        ['|', 0, 0, 1.3],
      ],
    ],
  },
  whale: {
    seed: 31502,
    title: '双鲸逐月',
    par: 5,
    text: '同时点亮六环，让月光落在北侧。',
    hint: '看清星环的颜色，全部变色一次。再让星灵穿过晶壁，照出自己的分身。升空时，北侧的影子也要有实体。',
    quick: ['变色', '影子实体', '透明', '镜像'],
    answer: '变色 + 透明 + 镜像 + 影子实体 + 重力反转',
    design: [
      'sync',
      [
        ['r', -1.5, -2],
        ['b', -1.5, 2],
        ['B', -1.5, -2, 4.5],
        ['B', 1.5, -2, 4.5],
        ['G', -1.5, 2, 4.5],
        ['G', 1.5, 2, 4.5],
        ['S', 1, -1, 0.4],
        ['S', 4, -1, 0.4],
        ['-', -1.5, -2, 2.1],
        ['-', 1.5, -2, 2.1],
      ],
    ],
  },
}
export function customGarden(seed, data) {
  const layout = blueprint(data)
  if (!layout.orbs.length || !layout.gates.length) throw new SpellError('请至少放置一只星灵和一枚星环')
  for (const [guest, invite] of Object.entries(INVITES)) {
    if (seed === invite.seed && JSON.stringify(data) === JSON.stringify(invite.design))
      return { ...GARDEN, ...layout, ...invite, guest, sky: seed % 3 }
  }
  return {
    ...GARDEN,
    ...layout,
    sky: seed % 3,
    title: '手作星庭',
    text: layout.sync
      ? '在同一个瞬间点亮所有星环。'
      : layout.ordered
        ? '按放置顺序点亮星环。'
        : '将星灵送进同色星环，点亮整座星庭。',
  }
}

export function garden(seed) {
  const state = { rng: seed }
  const rand = () => random(state)
  const sky = seed % 3,
    k = rand() * Math.PI * 2
  const orbs = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 + k,
      r = 2.35 + 0.78 * rand()
    return [['r', 'g', 'b'][i % 3], Math.sin(a) * r, Math.cos(a) * r]
  })
  const gates = orbs.slice(0, 3).map(([color, x, z], i) => [color, x, 2.4 + rand() * 1.93, z])
  gates.push(['s', 0, 0.34, 0])
  const blocks = rand() < 0.58 ? [[0, 2.13, 0, 2.3, 0.28, 2.3]] : []
  return { ...GARDEN, sky, orbs, gates, blocks }
}
