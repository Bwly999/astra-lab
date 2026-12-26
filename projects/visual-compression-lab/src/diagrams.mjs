import { check } from './syntax.mjs'
import { box, number, int, clamp } from './geometry.mjs'
import { brush, contrast } from './scene.mjs'
import { fit } from './type.mjs'

// Longest-path layers, then alternating barycentric sweeps within each layer.
// Input order breaks ties. Cross-layer shortcuts use a reserved overhead lane.
export function rankGraph(edges) {
  check(edges.length && edges.length<=80 && edges.every(e=>e.length===2),'Expected 1–80 directed pairs')
  check(new Set(edges.map(e=>JSON.stringify(e))).size===edges.length,'Repeated edge')
  const nodes=new Map()
  for (const label of edges.flat()) {
    check(label.trim(),'Empty vertex')
    if (!nodes.has(label)) nodes.set(label,{label,in:[],out:[],rank:0})
  }
  const links=edges.map(([a,b])=>{
    const from=nodes.get(a),to=nodes.get(b)
    from.out.push(to)
    to.in.push(from)
    return {from,to}
  })
  const order=[]
  for (const n of nodes.values()) {
    n.pending=n.in.length
    if (!n.pending) order.push(n)
  }
  const layers=[]
  for (const n of order) {
    const layer=layers[n.rank]??=[]
    n.index=layer.length
    layer.push(n)
    for (const next of n.out) {
      next.rank=Math.max(next.rank,n.rank+1)
      if (--next.pending===0) order.push(next)
    }
  }
  check(order.length===nodes.size,'Directed cycle in flow')
  for (let pass=0;pass<6;pass++) {
    for (const layer of pass%2?[...layers].reverse():layers) {
      for (const n of layer) {
        const adjacent=pass%2?n.out:n.in
        n.score=adjacent.length ? adjacent.reduce((s,v)=>s+(v.index+.5)/layers[v.rank].length,0)/adjacent.length
          :(n.index+.5)/layer.length
      }
      layer.sort((a,b)=>a.score-b.score).forEach((v,i)=>{ v.index=i })
    }
  }
  return {layers,links}
}
export function flow(scene,t,n,b,edges) {
  const p=brush(scene,t,n)
  const {layers,links}=rankGraph(edges), count=layers.length
  const shortcuts=links.filter(({from,to})=>to.rank>from.rank+1)
  const roof=n.attrs.route==='roof'
  check(roof || n.attrs.route===undefined,'Expected route=roof',n.line)
  const lane=shortcuts.length?20+shortcuts.length*10:0
  const h=b.h-lane
  const gap=clamp(.24*b.w/count,39,104)
  const w=(b.w-gap*(count-1))/count
  const height=Math.min(114,(h+20)/Math.max(...layers.map(l=>l.length))-20)
  check(height>=42 && w>=70,'Graph too dense for assigned region',n.line)
  const focus=n.attrs.hot
  if (focus) check(layers.flat().some(node=>node.label===focus),'Unknown focal vertex',n.line)
  for (const [i,layer] of layers.entries()) {
    for (const [j,v] of layer.entries()) {
      v.x=b.x+i*(w+gap)
      v.cy=b.y+lane+h*(j+.5)/layer.length
    }
  }
  // Distinct inlet/outlet ports keep edges legible at a merge.
  function port(v,side,target) {
    const neighbors=[...v[side]].sort((a,z)=>a.cy-z.cy)
    return v.cy+height*.73*((neighbors.indexOf(target)+.5)/neighbors.length-.5)
  }
  for (const [row,edge] of links.entries()) {
    const {from,to}=edge
    const x=from.x+w, end=to.x, y=port(from,'out',to), yy=port(to,'in',from)
    const paint=to.label===focus || from.label===focus?'accent':'sub'
    const p1=x+gap*.25,p2=end-gap*.25
    const path=[x,y,p1,y]
    if (to.rank>from.rank+1) {
      const level=b.y+10+10*shortcuts.indexOf(edge)
      if (roof) {
        const inbound=shortcuts.filter(link=>link.to===to)
        const at=to.x+w*(inbound.indexOf(edge)+1)/(inbound.length+1)
        const top=to.cy-height/2
        path.push(p1,level,at,level,at,top-9)
        p.path(path,paint,3,'edge',{row})
        p.poly([at,top,at-7,top-13,at+7,top-13],paint,'arrow',{row})
        continue
      }
      path.push(p1,level,p2,level)
    }
    path.push(p2,yy,end-9,yy)
    p.path(path,paint,3,'edge',{row})
    p.poly([end,yy,end-13,yy-7,end-13,yy+7],paint,'arrow',{row})
  }
  let hi=32
  for (const v of layers.flat())
    hi=Math.min(hi,fit(v.label,w-24,height-14,{hi:32,bold:true,lines:3}).size)
  for (const v of layers.flat()) {
    const paint=v.label===focus?'accent':v.in.length?'soft':'deep'
    const fill=paint==='soft'?'ink':contrast(t[paint],'#FFFFFF')>4?'#FFFFFF':'#111927'
    p.shape('rect',box(v.x,v.cy-height/2,w,height),paint,'vertex')
    if (!v.out.length && paint==='soft')
      p.shape('rect',box(v.x+w-6,v.cy-height/2,6,height),'accent','terminal')
    p.text(box(v.x+12,v.cy-height/2+7,w-24,height-14),v.label,
      {hi,align:'center',bold:true,fill,lines:3},'vertex-label')
  }
}
export function sequence(scene,t,n,b,rows) {
  const timed=n.tag==='time', count=rows.length
  check(count>=2 && count<=12 && rows.every(r=>r.length===(timed?3:2)),
    timed?'Time rows require date, title and body':'Step rows require title and body',n.line)
  const p=brush(scene,t,n), w=b.w/count
  const hot=n.attrs.hot?int(n.attrs.hot,1,count)-1:-1
  if (timed) {
    const y=b.y+b.h/2, pad=8
    p.path([b.x,y,b.x+b.w,y],'sub',2.5,'spine')
    for (const [i,[date,title,body]] of rows.entries()) {
      const above=i%2===0, x=b.x+w*(i+.5), ink=hot===i?'warn':'accent'
      const width=Math.min(w*1.85,w*(i===0||i===count-1?1:2))-pad
      const left=clamp(x-width/2,b.x,b.x+b.w-width), h=b.h/2-39
      const start=above?b.y:y+39, row={row:i}
      p.path([x,y,x,y+(above?-31:31)],ink,2.5,'stem',row)
      p.shape('oval',box(x-12,y-12,24,24),ink,'event',row)
      p.shape('oval',box(x-5,y-5,10,10),'paper','hole',row)
      const bands=above?[[.76,.24],[.40,.34],[0,.37]]:[[0,.24],[.26,.34],[.63,.37]]
      for (const [k,s] of [date,title,body].entries()) {
        const [offset,fraction]=bands[k]
        p.text(box(left,start+h*offset,width,h*fraction),s,{
          hi:[29,32,22][k],align:'center',fill:[ink,'ink','sub'][k],bold:k!==2,
          lines:[1,2,3][k],valign:k===2?(above?'bottom':'top'):'middle',
        },['date','event-title','event-copy'][k],row)
      }
    }
  } else {
    const mid=b.y+b.h*.23, d=clamp(Math.min(w*.42,b.h*.33),50,100)
    const shift=Math.min(w*.07,14)
    for (const [i,[title,body]] of rows.entries()) {
      const x=b.x+w*i+shift, ink=i===hot?'warn':'accent', row={row:i}
      if (i<count-1) {
        p.path([x+d+9,mid,x+w-22,mid],'sub',2.5,'edge',row)
        p.poly([x+w-11,mid,x+w-24,mid-7,x+w-24,mid+7],'sub','arrow',row)
      }
      p.shape('oval',box(x,mid-d/2,d,d),ink,'event',row)
      p.text(box(x,mid-d/2,d,d),String(i+1).padStart(2,'0'),
        {align:'center',hi:Math.round(d*.46),bold:true,fill:contrast(t[ink],'#FFFFFF')>4?'#FFFFFF':'#0A1E28'},'ordinal',row)
      p.text(box(x,b.y+.415*b.h,w-2*shift,.19*b.h),title,
        {hi:36,bold:true,font:t.display,lines:2,valign:'top'},'event-title',row)
      p.text(box(x,b.y+.625*b.h,w-2*shift,.37*b.h),body,
        {hi:24,fill:'sub',lines:5,valign:'top'},'event-copy',row)
    }
  }
}
export function drawing(scene,t,n,b) {
  const w=number(n.args[0],1,100000),h=number(n.args[1],1,100000)
  const scale=Math.min(b.w/w,b.h/h)
  const left=b.x+(b.w-w*scale)/2,top=b.y+(b.h-h*scale)/2
  check(n.children.length,'Empty draw element',n.line)
  let budget=12000
  function emit(child,dx=0,dy=0) {
    check(--budget>=0,'Drawing expansion limit exceeded',child.line)
    const p=brush(scene,t,child),a=child.args
    if (child.tag==='repeat') {
      const times=int(a[0],1,512),tx=number(a[1]),ty=number(a[2])
      check(child.children.length,'Empty repeat',child.line)
      for (let i=0;i<times;i++) for (const c of child.children) emit(c,dx+i*tx,dy+i*ty)
      return
    }
    check(!child.children.length,'Primitives are leaves',child.line)
    const x=v=>left+number(number(v)+dx,0,w)*scale, y=v=>top+number(number(v)+dy,0,h)*scale
    if (['poly','wire'].includes(child.tag)) {
      const wire=child.tag==='wire'
      const points=a.slice(wire?2:1)
      check(points.length>=(wire?4:6) && points.length%2===0 && points.length<=1000,'Invalid vertices',child.line)
      const xy=points.map((v,i)=>i%2?y(v):x(v))
      if (wire) p.path(xy,a[0],number(a[1],.1,100)*scale,'wire')
      else p.poly(xy,a[0])
      return
    }
    check(['rect','oval','text'].includes(child.tag),'Unknown draw primitive '+child.tag,child.line)
    const r=box(x(a[0]),y(a[1]),number(a[2],.01,w)*scale,number(a[3],.01,h)*scale)
    check(r.x+r.w<=left+scale*w+.01 && r.y+r.h<=top+scale*h+.01,'Primitive outside local view',child.line)
    if (child.tag==='text') {
      const size=number(a[4],1,500)*scale
      check(['yes','no',undefined].includes(child.attrs.bold),'Expected bold=yes or no',child.line)
      p.text(r,a[7],{hi:size,lo:size,align:a[5],fill:a[6],font:child.attrs.font||'sans',bold:child.attrs.bold==='yes'},'annotation')
    } else p.shape(child.tag,r,a[4])
  }
  for (const c of n.children) emit(c)
}
