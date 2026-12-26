/* 将同一份合成样例传给可编辑 PPTX 编译器。 */
const { h, Deck, Asset, Compare, Hierarchy, Flow, Evidence, Decision } = require('../compiler')
// 只在本次 CLI 进程内复制主题，不改编译器源文件。
const style = process.env.ASTRA_ARENA_STYLE
if (style) {
  const { themes } = require('../compiler/lib/scene')
  const design = require('../arena/manifest.json').styles.find(s => s.id === style)
  if (!design) throw Error('未知的竞技场风格')
  const rgb = hex => hex.slice(1).toUpperCase()
  const [bg,ink,muted,accent,alert] = [design.bg,design.ink,design.sub,design.a,design.b].map(rgb)
  if (style === 'folio') {
    themes.paper = { ...themes.paper, bg,ink,muted,accent,alert }
  } else if (style === 'scope') {
    themes.signal = { ...themes.signal, dark:bg, pale:muted, active:accent, hot:alert }
  } else if (style === 'speed') {
    themes.signal = { ...themes.signal, dark:ink, ink, muted, accent, alert, active:bg, hot:bg }
  } else {
    themes.signal = { ...themes.signal, bg, ink, muted, accent, alert, dark:ink }
  }
}
const { rows: sample, unit, decision: verdict, title, source } = require('./case.json')
const rows = sample.map(({ name, before, after }) => ({ label:name, before:Number(before), after:Number(after) }))
const increase = (rows[1].after - rows[1].before).toFixed(2)

module.exports = h(Deck, { title, series:'性能工程', source },
  h(Asset, { title:'请求延迟\n优化评审', slot:'hero', required:true, alt:'Blender 原创计算封装概念图，仅用于示意', subtitle:'按请求大小比较改动前后的耗时', verdict }),
  h(Compare, { title:'常规请求变快，超大请求变慢', rows, unit, verdict }),
  h(Hierarchy, { title:'超大请求多出的 ' + increase + ' ms 花在哪里？',
    root:'额外耗时', label:'待验证的假设',
    branches:[
      ['数据复制', '是否重复搬运了数据？', '对比两版的复制次数和总字节数'],
      ['内存分配', '缓冲区是否频繁扩容？', '记录每次扩容的时间和容量'],
      ['运行环境', '是否有其他任务争用资源？', '检查并发负载和调度等待时间']
    ] }),
  h(Flow, { title:'固定输入，交替复测两个版本',
    steps:[
      ['复用输入', '保留两类请求的载荷，固定机器和并发数。'],
      ['交替运行', '先预热，再按 AB、BA 顺序轮换测试。'],
      ['分组统计', '分别报告各类请求的均值与 P95。'],
      ['核对原因', '用逐轮记录排查复制、扩容与调度耗时。']
    ], note:'A 是基线版本，B 是候选版本。以上是复测方案，尚未取得复测结果。' }),
  h(Evidence, { section:'数据复核', title:'常规请求的收益无法排除超大请求回退',
    columns:['请求类型', '改动前', '改动后', '耗时变化'],
    rows:sample.map(r => [r.name, r.before + ' ms', r.after + ' ms', r.display]),
    emphasis:1, note:'耗时越短越好。两组请求分别计算变化率，不能据此推断整体收益。' }),
  h(Decision, { title:'暂不合并', reason:'超大请求耗时增加了 40%。\n先复测，再决定是否合并。', actions:[
    ['测试', '提交两类请求的原始记录，分别报告均值与 P95。'],
    ['开发', '定位额外耗时，说明修复方案及影响范围。'],
    ['评审', '确认常规请求仍有收益，超大请求没有回退。']
  ] })
)
