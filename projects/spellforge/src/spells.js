// A finite grammar. Both live input and shared recordings go through this parser.
export const COLORS = { r: '红', b: '蓝', g: '金', s: '影' }
export const TYPES = ['r', 'b', 'g']
export const MAX_CLAUSES = 8,
  MAX_CHARS = 180,
  RULE_CAP = 12
const colors = {
  红: 'r',
  赤: 'r',
  red: 'r',
  蓝: 'b',
  青: 'b',
  blue: 'b',
  金: 'g',
  黄: 'g',
  gold: 'g',
  yellow: 'g',
}
const tones = Object.keys(colors).join('|')
const digits = '零一二三四五六七八九'
function number(s) {
  if (s === '半') return 0.5
  if (s === '两') return 2
  if (/^\d{1,2}(?:\.\d{1,2})?$/.test(s)) return Number(s)
  if (/^[一二三]?十[一二三四五六七八九]?$/.test(s)) {
    const [a, b] = s.split('十')
    return (a ? digits.indexOf(a) : 1) * 10 + (b ? digits.indexOf(b) : 0)
  }
  return s.length === 1 ? digits.indexOf(s) : -1
}
export class SpellError extends Error {
  constructor(message, index = 0) {
    super(message)
    this.index = index
  }
}
const period =
  /^(每隔?|every|延迟|after|过)?(\d{1,2}(?:\.\d{1,2})?|[零一二三四五六七八九十两半]{1,3})(?:秒钟?|seconds?|sec|s)(后)?(.+)$/
const who = new RegExp(
  '^(' +
    tones +
    '|所有|全部|全体|all|每个|#[0-9]{1,3})(?:色的?|色)?(?:小?星灵|小?星星?|物体|球|精灵|stars?|orbs?)?(?:的|都|:)?(.+)$',
)
const paint = new RegExp(
  '^(?:变成|变为|染成|变|染|→|color=|color|turn|paint)(' + tones + ')(?:色|星)?$',
)
const eventTerms = [
  [/^(?:(?:当)?(?:落地|触地|着地)(?:时|后|就)|on(?:land|floor)|land:)/, 'land', '落地时'],
  [/^(?:(?:当)?(?:触顶|撞顶|到顶)(?:时|后|就)|on(?:top|ceiling)|top:)/, 'top', '触顶时'],
  [/^(?:(?:当)?(?:碰撞|相撞|撞击)(?:时|后|就)|on(?:bump|collision)|bump:)/, 'bump', '碰撞时'],
  [/^(?:(?:当)?(?:撞墙|撞边)(?:时|后|就)|onwall|wall:)/, 'wall', '撞墙时'],
  [/^(?:(?:当)?(?:入环|进环|穿环|入门|进门|穿门)(?:时|后|就)|on(?:gate|ring)|gate:)/, 'ring', '入环时'],
  [/^(?:(?:当)?(?:遇影|撞影)(?:时|后|就)|onshadow|shadow:)/, 'shade', '遇影时'],
]
// Whole-verb expressions only. Each row becomes a typed operation.
const globals = [
  [
    /^(?:重力(?:反转|翻转|颠倒|倒转|反向)|反转重力|翻转重力|天地倒转|倒转重力|flip(?:gravity)?|reversegravity|gravityflip|g!|↕)$/,
    'flip',
    0,
    '重力反转',
  ],
  [
    /^(?:重力=?(?:向上|上|↑|反重力|-1)|gravity=?(?:up|-1)|反重力|g=?(?:up|-1|↑)|↑)$/,
    'gravity',
    1,
    '重力向上',
  ],
  [
    /^(?:重力=?(?:向下|下|↓|正常|恢复|1)|gravity=?(?:down|normal|1)|恢复重力|g=?(?:down|1|↓)|↓)$/,
    'gravity',
    -1,
    '重力向下',
  ],
  [
    /^(?:零重力|重力(?:消失|归零|关闭|=0|0)|无重力|gravity=?0|zerogravity|g=?0|0g|∅)$/,
    'gravity',
    0,
    '零重力',
  ],
  [/^(?:慢动作|时间(?:减半|慢放|放慢)|slow(?:motion)?|halftime)$/, 'time', 0.5, '时间 ×0.5'],
  [/^(?:快进|时间(?:加速|翻倍)|fast(?:forward)?)$/, 'time', 2, '时间 ×2'],
  [/^(?:暂停|时间(?:暂停|停止|冻结)|时停|pause|stoptime)$/, 'time', 0, '时间暂停'],
  [/^(?:继续|时间(?:恢复|正常|继续)|恢复时间|resume|play|normaltime)$/, 'time', 1, '时间 ×1'],
  [
    /^(?:影子?(?:会)?(?:变成|变为|化为|是)?实体(?:化)?|实体影子|实影|solidshadows?|shadows?(?:on|solid|becomesolid|becomessolid)|影!)$/,
    'shadows',
    true,
    '影子实体',
  ],
  [
    /^(?:影子?(?:消失|复原|虚化|虚幻|变虚)|shadows?off|softshadows?|影0)$/,
    'shadows',
    false,
    '影子虚化',
  ],
  [/^(?:相吸|互相吸引|磁力吸引|磁吸|万有引力|attract|magnet(?:on)?|pull)$/, 'magnet', 1, '相吸'],
  [/^(?:相斥|互相排斥|磁力排斥|磁斥|排斥|repel|repulse)$/, 'magnet', -1, '相斥'],
  [/^(?:消磁|磁力消失|关闭磁力|磁力关闭|magnetoff|demagnetize)$/, 'magnet', 0, '消磁'],
  [
    /^(?:取消循环|清除触发|停止循环|清除循环|取消触发|清除定时|cleartriggers|unloop|stoploop)$/,
    'clear',
    0,
    '取消触发',
  ],
  [
    /^(?:复原|恢复原状|恢复规则|重置规则|还原|还原规则|解除魔法|解除咒语|dispel|reset(?:rules)?|restore)$/,
    'restore',
    0,
    '复原',
  ],
  [/^(?:消除分身|清除分身|清除镜像|移除镜像|unmirror|clearcopies)$/, 'unmirror', 0, '清除分身'],
]
const verbs = [
  [/^(?:上浮|上升|向上|升空|飞起|反重力|重力向上|↑|rise|up|floatup|gravityup)$/, 'lift', 1, '上浮'],
  [/^(?:下落|下降|向下|坠落|重力向下|↓|fall|drop|down|gravitydown)$/, 'lift', -1, '下落'],
  [/^(?:悬浮|失重|漂浮|飘浮|零重力|hover|float|weightless)$/, 'lift', 0, '失重'],
  [/^(?:随重力|跟随重力|随动|follow|normalgravity)$/, 'lift', null, '随重力'],
  [/^(?:跃起|跳跃|弹起|跳|冲天|jump|leap|bounce!|!|↑!)$/, 'jump', 0, '跃起'],
  [/^(?:静止|定身|冻结|冻住|停住|锁定|freeze|lock)$/, 'lock', true, '定身'],
  [/^(?:解冻|解锁|解除定身|释放|unfreeze|unlock|release)$/, 'lock', false, '解冻'],
  [/^(?:刹车|停止|停下|stop|brake)$/, 'brake', 0, '刹车'],
  [/^(?:弹力|弹性|高弹|超弹|弹力增强|弹性增强|弹力最大|bouncy|bounce|spring)$/, 'bounce', 1.15, '高弹'],
  [/^(?:低弹|不弹|无弹性|soft|sponge)$/, 'bounce', 0, '不弹'],
  [/^(?:透明|透明轮廓|虚化|穿墙|虚体|隐形|phase|ghost|transparent|outline)$/, 'phase', true, '透明'],
  [/^(?:实体|实体化|显形|显现|实体恢复|solid|opaque|unphase)$/, 'phase', false, '实体'],
  [/^(?:变色|换色|轮换|循环变色|cycle|recolor)$/, 'cycle', 0, '变色'],
  [/^(?:镜像|镜像几何|镜像复制|镜像分身|分身|复制|mirror|clone|◇)$/, 'mirror', 0, '镜像'],
  [/^(?:影遁|影子换位|传送到影子|shadowstep|blink)$/, 'blink', 0, '影遁'],
  [/^(?:右转|转向|转弯|顺时针转向|turnright|veer)$/, 'veer', 0, '右转'],
  [/^(?:变大|放大|长大|巨大化|grow|big)$/, 'size', 1.55, '变大'],
  [/^(?:变小|缩小|小型化|shrink|small)$/, 'size', 0.6, '变小'],
  [/^(?:原大|原尺寸|恢复大小|normalsize)$/, 'size', 1, '原大'],
  [/^(?:向右|向东|右移|东移|右|→|windright|right|east|wind.e)$/, 'wind', 'E', '向东'],
  [/^(?:向左|向西|左移|西移|左|←|windleft|left|west|wind.w)$/, 'wind', 'W', '向西'],
  [/^(?:向前|向南|南移|前进|前|south|forward|wind.s)$/, 'wind', 'S', '向南'],
  [/^(?:向后|向北|北移|后退|后|north|back|wind.n)$/, 'wind', 'N', '向北'],
  [/^(?:旋转|旋风|旋涡|漩涡|龙卷风|风暴|旋舞|spin|swirl|vortex|↻)$/, 'wind', 'spin', '旋风'],
  [/^(?:聚心|向心|聚拢|回到中心|center|centre)$/, 'wind', 'in', '聚心'],
  [/^(?:离心|散开|outward|scatter)$/, 'wind', 'out', '离心'],
  [/^(?:风停|停风|无风|解除风力|calm|stillwind)$/, 'wind', '', '停风'],
]

function parseVerb(s, target, event) {
  let m
  s = s.replace(/^(?:变成?|变为|becomes?)(?=透明|实体|transparent|solid|ghost)/, '')
  function cmd(op, v, label, global = false) {
    if (global && target) throw new SpellError('「' + label + '」作用于全庭，请去掉星灵名称')
    const prefix = target
      ? COLORS[target]
        ? COLORS[target] + '星 '
        : target === 'all'
          ? '全部 '
          : target + ' '
      : ''
    const local = target || (event && !['every', 'after'].includes(event) ? 'self' : 'all')
    return { op, v, who: global ? null : local, label: prefix + label }
  }
  if (!target) for (const [re, op, v, name] of globals) if (re.test(s)) return cmd(op, v, name, true)
  for (const [re, op, v, name] of verbs) if (re.test(s)) return cmd(op, v, name)
  if ((m = s.match(paint))) return cmd('color', colors[m[1]], '变' + COLORS[colors[m[1]]])
  if (
    (m = s.match(
      /^(?:召唤|创造|召|生出|spawn|summon)(红|赤|蓝|青|金|黄|red|blue|gold|yellow)(?:色)?(?:星灵|星|球|star|orb)?$/,
    ))
  ) {
    return cmd('spawn', colors[m[1]], '召唤' + COLORS[colors[m[1]]] + '星', true)
  }
  if (
    (m = s.match(
      /^(?:时间(?:缩放|速度)?|速度|time(?:scale)?|t)[=:x*×]?(\d(?:\.\d{1,2})?|\.\d{1,2})(?:倍|x|×)?$/,
    ))
  ) {
    const n = +m[1]
    if (n !== 0 && (n < 0.1 || n > 2)) throw new SpellError('时间倍率可选 0 或 0.1～2')
    return cmd('time', n, '时间 ×' + n, true)
  }
  if ((m = s.match(/^(?:弹力|弹性|bounce|elasticity)[=:x*×]?(\d(?:\.\d{1,2})?|\.\d{1,2})$/))) {
    const n = +m[1]
    if (n > 1.5) throw new SpellError('弹力要在 0～1.5 之间')
    return cmd('bounce', n, '弹力 ' + n)
  }
  throw new SpellError('没认出这一节。可试「重力反转」或在咒典中选词')
}
function parseOne(s) {
  let when = '',
    delay = 0,
    label = '',
    target = ''
  const suffix = s.match(/^(重力|gravity)(每.+|every.+)$/)
  if (suffix)
    s = suffix[2]
      .replace(/(?:反转|翻转|倒转|反向)(?:一次)?$/, '重力反转')
      .replace(/flip$/, 'gravityflip')
  const periodic = s.match(/^(.+?)(every(?:\d+(?:\.\d{1,2})?)(?:seconds?|sec|s))$/)
  if (periodic) s = periodic[2] + periodic[1]
  const p = s.match(period)
  if (p && (p[1] || p[3])) {
    delay = number(p[2])
    if (delay < 0.25 || delay > 30) throw new SpellError('间隔要在 0.25～30 秒之间')
    when = /^(?:每隔?|every)$/.test(p[1]) && !p[3] ? 'every' : 'after'
    label = when === 'every' ? '每' + delay + '秒 ' : '延迟' + delay + '秒 '
    s = p[4].replace(/^(?:一次|就|:)/, '').replace(/一次$/, '')
  } else {
    for (const [re, trigger, name] of eventTerms) {
      if (!re.test(s)) continue
      when = trigger
      label = name + ' '
      s = s.replace(re, '').replace(/^[:就]/, '')
      break
    }
  }
  s = s.replace(/^[让使]/, '')
  const w = s.match(who)
  if (w) {
    target = colors[w[1]] || (w[1].startsWith('#') ? w[1] : 'all')
    if (target[0] === '#' && !/^#([1-9]|1\d|2[0-4])$/.test(target))
      throw new SpellError('星灵编号是 #1～#24')
    s = w[2]
  }
  const c = parseVerb(s, target, when)
  if (when && ['clear', 'restore'].includes(c.op)) throw new SpellError('复原、取消触发只能立即施放')
  return { ...c, when, delay, label: label + c.label }
}
export function parse(text) {
  if (typeof text !== 'string' || text.length > MAX_CHARS)
    throw new SpellError('咒文上限 ' + MAX_CHARS + ' 个字符')
  const pieces = text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[+;；,，、。\n|]+/)
    .map((t) => t.replace(/[\s\u200b]/g, ''))
    .filter(Boolean)
  if (!pieces.length) throw new SpellError('先写一节咒语，或点选一个常用咒')
  if (pieces.length > MAX_CLAUSES) throw new SpellError('每次最多 ' + MAX_CLAUSES + ' 节，用 + 连接')
  return pieces.map((part, i) => {
    try {
      return parseOne(part)
    } catch (e) {
      if (e instanceof SpellError) e.index = i + 1
      throw e
    }
  })
}
