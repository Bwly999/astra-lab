import { gallery } from './all.mjs'

// Before/after demonstrations. Excluded from the preregistered comparisons.
export const revisions=[
  ['D01','Old Quay waits rise from 18 to 22 min','老码头等待时间从 18 分钟改到 22 分钟',
    [['"Old Quay" 18','"Old Quay" 22']]],
  ['D03','Change the editorial palette','将整页改成暖色印刷主题',[['page grove','page rust']]],
  ['D06','Update peak occupancy','调整峰值占用率',[['61 94 51','61 87 51']]],
  ['D09','Add a third delivery option','添加第三种交付方式',[['Release Pickup','Release Pickup | Release Locker']]],
  ['D13','Raise the domain of both charts','同时扩大两张折线图的刻度范围',[['max=10','max=12'],['0–10','0–12']]],
  ['H03','Restore the missing observation and revise the story','补回缺测值并同步改写标题与注释',
    [['13:00 ?','13:00 19'],['A missing reading interrupts the trace','The corrected trace covers every hour'],
      ['n/a marks a lost sample. The gap is left open.','The restored sample is highlighted.'],['hot=7','hot=6']]],
  ['H06','Land long edges on the top face','将跨层连线接到节点顶边',[['hot=Seal','hot=Seal route=roof']]],
  ['H09','Leave more clearance around the channel wall','给水流线与下方边界留出更多间距',
    [['436 304 709 230','436 286 538 264 709 230']]],
  ['H10','Change the lowest-performing station','改变完成率最低的站点名称',[['城东 40','江滨 40']]],
].map(([id,en,zh,patch])=>{
  const original=gallery.find(d=>d.id===id).source
  let source=original
  for (const [before,after] of patch) {
    if (source.split(before).length!==2) throw new Error('Ambiguous revision for '+id+' · '+before)
    source=source.replace(before,after)
  }
  return {id,en,zh,original,source}
})
