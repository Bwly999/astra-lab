import { check } from './syntax.mjs'
export const W=1440, H=810
export const rnd=x=>Math.round(x*100)/100
export const box=(x,y,w,h)=>({x,y,w,h})
export const inset=(b,dx,dy=dx)=>box(b.x+dx,b.y+dy,b.w-2*dx,b.h-2*dy)
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))

export function number(s,min=-1e7,max=1e7) {
  const v=Number(s)
  check(s!==undefined && String(s).trim() && Number.isFinite(v) && v>=min && v<=max,
    'Expected a number in ['+min+', '+max+'], received '+String(s).slice(0,40))
  return v
}
export function int(s,min=1,max=100) {
  const v=number(s,min,max)
  check(Number.isInteger(v),'Expected an integer')
  return v
}
export function bounds(mark) {
  if (mark.xy) {
    const x=mark.xy.filter((_,i)=>i%2===0), y=mark.xy.filter((_,i)=>i%2===1)
    const x0=Math.min(...x), y0=Math.min(...y)
    return box(x0,y0,Math.max(...x)-x0,Math.max(...y)-y0)
  }
  return box(mark.x,mark.y,mark.w,mark.h)
}
// Weighted projection onto sum(lengths)=total with lower bounds. For free
// coordinates l_i = lambda * weight_i. Pin every active minimum, then re-solve.
// Infeasibility returns a witness and a proportional preview, never hidden clipping.
export function allocate(total,weights,mins) {
  check(total>0 && weights.length===mins.length && weights.length>0 &&
    weights.every(w=>Number.isFinite(w) && w>0) && mins.every(m=>Number.isFinite(m) && m>=0),
    'Invalid allocation constraints')
  const need=mins.reduce((a,b)=>a+b,0)
  if (need>total) return {lengths:mins.map(m=>m*total/need),deficit:need-total}
  const lengths=Array(mins.length).fill(0)
  let active=weights.map((_,i)=>i), room=total
  while (active.length) {
    const scale=room/active.reduce((s,i)=>s+weights[i],0)
    const pinned=active.filter(i=>mins[i]>scale*weights[i])
    if (!pinned.length) {
      for (const i of active) lengths[i]=scale*weights[i]
      break
    }
    for (const i of pinned) { lengths[i]=mins[i]; room-=mins[i] }
    active=active.filter(i=>!pinned.includes(i))
  }
  return {lengths,deficit:0}
}
export function tile(b,n,cols,gap) {
  const rows=Math.ceil(n/cols)
  const w=(b.w-(cols-1)*gap)/cols, h=(b.h-(rows-1)*gap)/rows
  check(w>0 && h>0,'Grid gap consumes all available space')
  return Array.from({length:n},(_,i)=>box(b.x+(i%cols)*(w+gap),b.y+Math.floor(i/cols)*(h+gap),w,h))
}
export function position(b,kind,weights,mins,gap) {
  const horizontal=kind==='row'
  const total=(horizontal?b.w:b.h)-(weights.length-1)*gap
  const {lengths,deficit}=allocate(total,weights,mins.map(m=>horizontal?m.w:m.h))
  let at=0
  const boxes=lengths.map(len=>{
    const child=horizontal?box(b.x+at,b.y,len,b.h):box(b.x,b.y+at,b.w,len)
    at+=len+gap
    return child
  })
  return {boxes,deficit}
}
// Search possible uniform grids. Hard shortfalls take precedence over aspect ratio.
export function autoTile(b,needs,gap) {
  const trials=[]
  for (let cols=1;cols<=needs.length;cols++) {
    const rows=Math.ceil(needs.length/cols)
    if (b.w<=(cols-1)*gap || b.h<=(rows-1)*gap) continue
    const boxes=tile(b,needs.length,cols,gap)
    let shortage=0,loss=0
    boxes.forEach(({w,h},i)=>{
      const a=needs[i]
      shortage+=Math.max(0,a.w-w)+Math.max(0,a.h-h)
      loss+=Math.abs(Math.log(w*a.h/(h*a.w)))
    })
    trials.push({boxes,cols,shortage,loss:loss+4*(rows*cols-needs.length)})
  }
  check(trials.length,'No feasible grid')
  return trials.sort((a,b)=>a.shortage-b.shortage || a.loss-b.loss)[0]
}
