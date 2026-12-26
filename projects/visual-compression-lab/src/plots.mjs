import { check } from './syntax.mjs'
import { box, number, int, clamp } from './geometry.mjs'
import { brush, mix, contrast } from './scene.mjs'
import { advance } from './type.mjs'

export function caption(scene,t,n,b) {
  if (!n.attrs.caption) return b
  const p=brush(scene,t,n)
  p.text(box(b.x,b.y,b.w,32),n.attrs.caption,{hi:23,lo:18,bold:true,lines:1},'caption')
  p.path([b.x,b.y+45,b.x+b.w,b.y+45],'rule',1.5,'divider')
  return box(b.x,b.y+58,b.w,b.h-58)
}
export function tableOf(n,data) {
  const key=n.args[n.tag==='plot'?1:0]
  check(key?.startsWith('@') && Object.hasOwn(data,key.slice(1)),'Missing table '+key,n.line)
  return data[key.slice(1)]
}
function hot(n,count) { return n.attrs.hot===undefined?-1:int(n.attrs.hot,1,count)-1 }
function repeated(s,count) { return Array.from({length:count},()=>s) }
function categorical(rows,n) {
  check(new Set(rows.map(row=>row[0])).size===rows.length,'Repeated category',n.line)
}
function commonSize(values,width,hi,bold=false) {
  return clamp(Math.floor(width*.96/Math.max(...values.map(v=>advance(v,'sans',bold)))),18,hi)
}
function dot(p,x,y,d,c,role,datum) {
  p.shape('oval',box(x-d/2,y-d/2,d,d),c,role,datum)
}
function domain(n,values,zero) {
  check(values.length,'No numeric samples',n.line)
  let lo=Math.min(...values), hi=Math.max(...values)
  if (zero) { lo=Math.min(0,lo); hi=Math.max(0,hi) }
  if (n.attrs.min!==undefined) lo=number(n.attrs.min)
  if (n.attrs.max!==undefined) hi=number(n.attrs.max)
  if (lo===hi && n.attrs.min===undefined && n.attrs.max===undefined) {
    if (!zero) lo-=1
    hi+=1
  }
  check(lo<hi && values.every(v=>v>=lo && v<=hi) && (!zero || lo<=0 && hi>=0),
    'Domain must contain every observation'+(zero?' and zero':''),n.line)
  return [lo,hi]
}
// Discrete label placement. Candidates stay in their category lane. Penalize
// touching data lines more heavily than guides or moving away from the sample.
function labelPosition(i,values,x,y,step,top,bottom,label,size) {
  const value=values[i][0], cx=x(i)
  if (value===null) return {cx,cy:(top+bottom)/2}
  const cy=y(value), radius=advance(label,'sans',true)*size/2+4, half=size*.53+2
  const reserve=Math.max(0,step/2-radius)
  const choices=[]
  for (const side of [-1,1]) for (const dist of [35,41,49,57,66]) for (const shift of [0,-.65,.65]) {
    const xx=cx+shift*reserve, yy=cy+side*dist
    if (yy-half<top-53 || yy+half>bottom+20) continue
    let cost=(dist-35)*.7+Math.abs(xx-cx)*.38+(side===1?1:0)
    for (const j of [i-1,i+1]) {
      const next=values[j]?.[0]
      if (next==null) continue
      const run=radius+(xx-cx)*Math.sign(j-i)
      if (run<=0) continue
      const reach=(y(next)-cy)*run/step*side
      if (reach>dist-half-6) cost+=2000+reach
    }
    for (let j=0;j<=4;j++) {
      const delta=Math.abs(top+(bottom-top)*j/4-yy)
      if (delta<=half) cost+=16+(half-delta)
    }
    choices.push({cx:xx,cy:yy,cost})
  }
  return choices.sort((a,b)=>a.cost-b.cost)[0] || {cx,cy:cy-35}
}
export function plot(scene,t,n,b,rows) {
  const [marks]=n.args, unit=n.attrs.unit||''
  const count=rows.length, focus=hot(n,count)
  const layers=marks.split('+')
  const type=layers[0]
  const arity={bar:1,line:1,range:3,pair:2}[type]
  check(['bar','bar+dot','line','line+dot','range','range+dot','pair'].includes(marks),'Unsupported marks '+marks,n.line)
  check(count>=1 && count<=30 && rows.every(r=>r.length===arity+1),'Incorrect row width or count for '+marks,n.line)
  categorical(rows,n)
  const vals=rows.map(row=>row.slice(1).map(s=>type==='line' && s==='?'?null:number(s)))
  if (type==='range') check(vals.every(([a,v,z])=>a<=v && v<=z),'Unordered interval',n.line)
  const [lo,hi]=domain(n,vals.flat().filter(v=>v!==null),type==='bar')
  const scale=v=>(v-lo)/(hi-lo)
  const p=brush(scene,t,n)
  const labels=rows.map(r=>r[0])
  const strings=rows.map(r=>r.slice(1).map(s=>s==='?'?'n/a':s+unit))
  const hasDots=layers.includes('dot')
  if (type==='line') {
    check(count>=2,'Line requires two or more samples',n.line)
    const step=b.w/count, top=b.y+54, bottom=b.y+b.h-62
    check(bottom-top>=40,'Line plot is too short',n.line)
    const x=i=>b.x+(i+.5)*step, y=v=>bottom-scale(v)*(bottom-top)
    const labelSize=commonSize(labels,step-5,22)
    const valueSize=commonSize(strings.flat(),step-5,29,true)
    for (let i=0;i<=4;i++) {
      const at=top+(bottom-top)*i/4
      p.path([b.x,at,b.x+b.w,at],'rule',1.4,'guide')
    }
    for (let i=1;i<count;i++) {
      const a=vals[i-1][0],z=vals[i][0]
      if (a!==null && z!==null) p.path([x(i-1),y(a),x(i),y(z)],'accent',4.5,'segment',{row:i})
    }
    for (const [i,[v]] of vals.entries()) {
      const xx=x(i), yy=v===null?(bottom+top)/2:y(v)
      const active=i===focus, paint=active?'warn':'accent'
      if (v!==null && (hasDots || active || (vals[i-1]?.[0]==null && vals[i+1]?.[0]==null))) {
        dot(p,xx,yy,active?30:20,'paper','halo',{row:i})
        dot(p,xx,yy,active?21:13,paint,'point',{row:i})
      }
      const pos=labelPosition(i,vals,x,y,step,top,bottom,strings[i][0],valueSize)
      const valueW=Math.min(step-4,advance(strings[i][0],'sans',true)*valueSize*1.05+5)
      p.text(box(pos.cx-valueW/2,pos.cy-20,valueW,40),strings[i][0],
        {hi:valueSize,bold:true,fill:v===null?'sub':active?'warn':'ink',align:'center',lines:1},'number',{row:i})
      p.text(box(xx-step/2+2,b.y+b.h-40,step-4,38),labels[i],
        {hi:labelSize,align:'center',fill:active?'warn':'sub',lines:1},'category',{row:i})
    }
    return
  }
  const step=b.h/count, size=clamp(Math.floor(step*.41),18,28)
  const labelW=clamp(Math.max(...labels.map(s=>advance(s,'sans',true)))*size*1.06,Math.min(90,b.w*.19),b.w*.32)
  const cellW=clamp(Math.max(...strings.flat().map(s=>advance(s,'sans',true)))*size*1.05,45,
    b.w*(arity===3?.135:arity===2?.17:.22))
  const cellGap=arity>1?10:0
  const valuesW=arity*cellW+(arity-1)*cellGap
  const x0=b.x+labelW+23, x1=b.x+b.w-valuesW-25
  check(x1-x0>45,'Insufficient plot width',n.line)
  const x=v=>x0+scale(v)*(x1-x0)
  const numberSize=commonSize(strings.flat(),cellW,size,true)
  const labelSize=commonSize(labels,labelW,size,true)
  for (const [i,row] of vals.entries()) {
    const y=b.y+step*(i+.5), active=focus===i, v=row[0]
    const ink=active?'warn':'accent'
    const negative=v<0
    const h=Math.min(42,step*.49)
    if (type==='bar') {
      const paint=negative?'warn':ink
      p.shape('rect',box(x0,y-h/2,x1-x0,h),'soft','rail',{row:i})
      if (v!==0) p.shape('rect',box(Math.min(x(0),x(v)),y-h/2,Math.abs(x(v)-x(0)),h),paint,'bar',{row:i})
      else p.path([x(0),y-h/2,x(0),y+h/2],'ink',4,'zero',{row:i})
      if (hasDots) dot(p,x(v),y,Math.min(21,h*.85),'ink','point',{row:i})
    } else {
      const a=x(v),z=x(row.at(-1))
      p.path([x0,y,x1,y],'rule',2,'rail',{row:i})
      p.path([a,y,z,y],ink,type==='pair'?5:9,'span',{row:i})
      if (type==='range') {
        for (const at of [a,z]) p.path([at,y-11,at,y+11],ink,3,'cap',{row:i})
        if (hasDots) {
          dot(p,x(row[1]),y,25,'paper','halo',{row:i})
          dot(p,x(row[1]),y,17,'ink','point',{row:i})
        } else p.path([x(row[1]),y-13,x(row[1]),y+13],'ink',5,'center',{row:i})
      } else {
        dot(p,a,y,22,'sub','start',{row:i})
        dot(p,a,y,13,'paper','hole',{row:i})
        dot(p,z,y,19,ink,'end',{row:i})
      }
    }
    p.text(box(b.x,b.y+step*i+1,labelW,step-2),labels[i],
      {hi:labelSize,bold:active,fill:active?'warn':'ink',lines:2},'category',{row:i})
    for (let j=0;j<arity;j++) {
      const strong=arity===1 || j===1
      const start=b.x+b.w-valuesW+j*(cellW+cellGap)
      p.text(box(start,b.y+step*i+1,cellW,step-2),strings[i][j],
        {hi:numberSize,bold:strong,fill:strong?(active?'warn':'ink'):'sub',align:'right',lines:1},'number',{row:i,col:j})
    }
  }
  if (type==='bar') p.path([x(0),b.y,x(0),b.y+b.h],'ink',1.7,'baseline')
}

export function tabular(scene,t,n,b,rows) {
  const matrix=n.tag==='matrix', p=brush(scene,t,n)
  const cols=rows[0].length
  check(cols>=2 && rows.length>1 && rows.every(r=>r.length===cols),'Expected rectangular table with header',n.line)
  categorical(rows.slice(1),n)
  const focus=hot(n,rows.length-1)+1
  const vals=matrix?rows.slice(1).flatMap(r=>r.slice(1).map(s=>number(s))):[]
  const lo=Math.min(...vals),hi=Math.max(...vals)
  const cellH=b.h/rows.length, gap=matrix?5:2
  const firstW=clamp(Math.max(...rows.map(r=>advance(r[0],'sans',true)))*25+24,b.w*.18,b.w*.35)
  const rest=(b.w-firstW)/(cols-1)
  const widths=[firstW,...repeated(rest,cols-1)]
  const strings=rows.map((r,i)=>r.map((s,j)=>i && j && matrix?s+(n.attrs.unit||''):s))
  const sizes=widths.map((w,j)=>commonSize(strings.map(r=>r[j]),w-22,clamp(Math.floor(cellH*.46),18,26),true))
  for (const [i,row] of strings.entries()) {
    const y=b.y+i*cellH
    if (!matrix) {
      if (i && i===focus) p.shape('rect',box(b.x,y,b.w,cellH),'soft','selection',{row:i})
      p.path([b.x,y+cellH,b.x+b.w,y+cellH],i?'rule':'ink',i?1.4:2.5,'rule',{row:i})
    }
    let x=b.x
    for (const [j,s] of row.entries()) {
      const w=widths[j], cell={row:i,col:j}
      let fill=i?'ink':'sub'
      if (matrix && i && j) {
        const frac=hi===lo?.6:(number(rows[i][j])-lo)/(hi-lo)
        const shade=mix(t.soft,t.accent,frac)
        p.shape('rect',box(x+gap/2,y+gap/2,w-gap,cellH-gap),shade,'cell',cell)
        fill=contrast(shade,'#000000')>contrast(shade,'#FFFFFF')?'#000000':'#FFFFFF'
      } else if (!matrix && i && i===focus) fill='accent'
      p.text(box(x+10,y+3,w-20,cellH-6),s,{
        hi:Math.min(sizes[j],i?28:22),align:!j?'left':matrix?'center':'right',fill,
        bold:!i || !j || i===focus || matrix,lines:2,
      },i?'entry':'header',cell)
      x+=w
    }
  }
}
