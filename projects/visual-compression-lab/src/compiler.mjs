import { check, parse, expand } from './syntax.mjs'
import { W, H, box, inset, int, number, tile, position, autoTile, rnd } from './geometry.mjs'
import { palette, panelPalette, createScene, brush, warn, collisions } from './scene.mjs'
import { caption, tableOf, plot, tabular } from './plots.mjs'
import { drawing, flow, sequence } from './diagrams.mjs'
import { fit, advance } from './type.mjs'

// Structural minima feed the allocation solver. Text fitting is checked again
// at the actual assigned width. These estimates are not guaranteed sufficient.
function minimum(n,data) {
  const cap=n.attrs.caption?58:0
  if (['plot','table','matrix','flow','steps','time'].includes(n.tag)) {
    const rows=tableOf(n,data)
    const names=Math.max(...rows.map(r=>advance(r[0])))
    if (n.tag==='plot') {
      if (n.args[0].startsWith('line')) return {w:Math.max(280,rows.length*60),h:195+cap}
      return {w:Math.max(310,Math.min(620,Math.ceil(names*18)+195)),h:rows.length*33+cap}
    }
    if (n.tag==='flow') return {w:440,h:160+cap}
    if (['time','steps'].includes(n.tag)) return {w:rows.length*132,h:(n.tag==='time'?330:225)+cap}
    return {w:rows[0].length*82+60,h:rows.length*37+cap}
  }
  if (n.tag==='stat') return {w:200,h:n.args.length===3?204:124}
  if (n.tag==='note') return {w:190,h:104}
  if (n.tag==='draw') return {w:120,h:90}
  const sizes=n.children.map(c=>minimum(c,data))
  check(sizes.length,'Empty group '+n.tag,n.line)
  if (n.tag==='panel') {
    const pad=number(n.attrs.pad??34,0,100)
    return {w:sizes[0].w+2*pad,h:sizes[0].h+2*pad}
  }
  const gap=number(n.attrs.gap??38,0,160)
  const max=k=>Math.max(...sizes.map(s=>s[k]))
  const sum=k=>sizes.reduce((s,c)=>s+c[k],0)+(sizes.length-1)*gap
  if (n.tag==='row') return {w:sum('w'),h:max('h')}
  if (n.tag==='col') return {w:max('w'),h:sum('h')}
  const cols=n.tag==='grid'?int(n.args[0],1,sizes.length):Math.ceil(Math.sqrt(sizes.length))
  const rows=Math.ceil(sizes.length/cols)
  return {w:cols*max('w')+(cols-1)*gap,h:rows*max('h')+(rows-1)*gap}
}
function divide(scene,n,b,data) {
  const gap=number(n.attrs.gap??38,0,160)
  const needs=n.children.map(c=>minimum(c,data)), count=needs.length
  check(count>=1 && count<=32,'Groups need 1–32 children',n.line)
  let boxes,deficit=0,cols
  if (n.tag==='auto') {
    const solution=autoTile(b,needs,gap)
    boxes=solution.boxes
    cols=solution.cols
  } else if (n.tag==='grid') {
    cols=int(n.args[0],1,count)
    boxes=tile(b,count,cols,gap)
  } else {
    const weights=n.args[0]?.split(':').map(w=>number(w,.01,1e4)) || needs.map(()=>1)
    check(weights.length===count,'Weight count must equal child count',n.line)
    const solution=position(b,n.tag,weights,needs,gap)
    boxes=solution.boxes
    deficit=solution.deficit
  }
  const slack=boxes.map((r,i)=>[rnd(r.w-needs[i].w),rnd(r.h-needs[i].h)])
  if (slack.some(pair=>pair.some(v=>v<-.01))) warn(scene,'minimum',n.line,'Below preferred child size')
  scene.decisions.push({line:n.line,tag:n.tag,cols,slack,deficit:rnd(deficit)})
  return boxes
}
function header(scene,t,n) {
  const [,section,title,footer]=n.args, style=n.attrs.style||'top'
  const p=brush(scene,t,n)
  check(['top','side','band','quiet'].includes(style),'Unknown page style '+style,n.line)
  if (style==='side') {
    const s=brush(scene,panelPalette(t,'deep'),n)
    s.shape('rect',box(0,0,456,H),'paper','masthead')
    s.shape('rect',box(54,61,64,9),'accent','accent')
    s.text(box(54,92,346,80),section,{fill:'accent',hi:21,bold:true,lines:3,valign:'top'},'section')
    s.text(box(54,179,348,425),title,{font:t.display,hi:66,lo:35,bold:true,lines:9},'title')
    s.path([54,655,402,655],'rule',1.7,'rule')
    s.text(box(54,678,348,82),footer,{fill:'sub',hi:19,lines:3,valign:'top'},'footer')
    return box(512,67,W-578,H-134)
  }
  const band=style==='band', quiet=style==='quiet'
  const h=fit(title,1296,140,{font:t.display,bold:true,hi:quiet?73:63,lo:39,lines:2})
  const start=quiet?78:76, edge=start+h.height+27
  const q=band?brush(scene,panelPalette(t,'deep'),n):p
  if (band) q.shape('rect',box(0,0,W,edge),'paper','masthead')
  if (!quiet) q.shape('rect',box(72,41,32,7),'accent','accent')
  q.text(box(quiet?72:118,26,1242,37),section,{fill:'accent',hi:20,bold:true,lines:1},'section')
  q.text(box(72,start,1296,h.height+.01),title,
    {font:t.display,bold:true,hi:h.size,lo:39,lines:2,valign:'top'},'title')
  if (!band && !quiet) p.path([72,edge,1368,edge],'rule',2,'rule')
  const y=edge+(quiet?14:35)
  p.path([72,743,1368,743],'rule',1.5,'rule')
  p.text(box(72,750,1296,44),footer,{fill:'sub',hi:19,lo:18,lines:1},'footer')
  return box(72,y,1296,710-y)
}
function editorial(scene,t,n,b) {
  const p=brush(scene,t,n), [a,label,body]=n.args, paint=n.attrs.ink||'accent'
  if (n.tag==='note') {
    const size=Math.min(34,Math.max(22,Math.floor(b.h*.23)))
    const start=Math.min(.42*b.h,2.36*size)
    p.text(box(b.x,b.y,b.w,start),a,{hi:size,lo:19,bold:true,fill:paint,lines:2,valign:'bottom'},'label')
    p.text(box(b.x,b.y+start+12,b.w,b.h-start-12),label,{hi:26,fill:'ink',valign:'top'},'note')
    return
  }
  const valueH=body?b.h*.46:b.h*.63
  const labelH=body?b.h*.23:b.h*.35
  const maxSize=Math.min(205,Math.max(42,Math.floor(valueH/1.16)))
  p.text(box(b.x,b.y,b.w,valueH),a,{hi:maxSize,lo:32,bold:true,font:t.display,fill:paint,
    lines:1,valign:'bottom'},'stat')
  p.text(box(b.x,b.y+valueH+4,b.w,labelH-4),label,{hi:38,lo:19,bold:true,lines:3,valign:'middle'},'label')
  if (body) p.text(box(b.x,b.y+valueH+labelH+9,b.w,b.h-valueH-labelH-9),body,
    {hi:25,fill:'sub',valign:'top'},'note')
}
function place(scene,t,n,b,data) {
  const start=scene.marks.length
  check(b.w>0 && b.h>0,'Empty drawing area',n.line)
  const group=['row','col','auto','grid'].includes(n.tag)
  check(group || ['panel','draw'].includes(n.tag) || !n.children.length,'Unexpected children of '+n.tag,n.line)
  if (group) {
    const boxes=divide(scene,n,b,data)
    n.children.forEach((c,i)=>place(scene,t,c,boxes[i],data))
  } else if (n.tag==='panel') {
    check(n.children.length===1,'Panel requires one child',n.line)
    const inner=panelPalette(t,n.args[0])
    if (n.args[0]!=='plain') brush(scene,inner,n).shape('rect',b,'paper','panel')
    place(scene,inner,n.children[0],inset(b,number(n.attrs.pad??34,0,100)),data)
  } else if (n.tag==='draw') drawing(scene,t,n,b)
  else if (['note','stat'].includes(n.tag)) editorial(scene,t,n,b)
  else {
    const fn={plot,flow,steps:sequence,time:sequence,table:tabular,matrix:tabular}[n.tag]
    check(typeof fn==='function','Invalid child '+n.tag,n.line)
    fn(scene,t,n,caption(scene,t,n,b),tableOf(n,data))
  }
  scene.regions.push({line:n.line,tag:n.tag,...b,start,end:scene.marks.length})
}
export function compile(source,external) {
  const doc=parse(source,external)
  const root=expand(doc)
  const theme=palette(root.args[0]),scene=createScene(theme)
  check(root.children.length===1,'Page or canvas requires exactly one child',root.line)
  const body=root.tag==='page'?header(scene,theme,root):box(0,0,W,H)
  place(scene,theme,root.children[0],body,doc.data)
  for (const [a,b] of collisions(scene)) warn(scene,'collision',scene.meta[a].line,'Overlapping text '+a+' and '+b)
  return scene
}
