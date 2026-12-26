// Lossless controls consume only visible marks. No access to authoring tables,
// source locations, group boundaries, or a library of slide-specific templates.
import { visible } from './scene.mjs'
import { rnd } from './geometry.mjs'

function pack(scene) {
  const palette=[scene.paper]
  const color=c=>{
    const i=palette.indexOf(c)
    if (i!==-1) return i
    palette.push(c)
    return palette.length-1
  }
  const rows=scene.marks.map(m=>{
    if (m.type==='line') return ['l',color(m.stroke),m.width,...m.xy]
    if (m.type==='poly') return ['p',color(m.fill),...m.xy]
    const b=[m.x,m.y,m.w,m.h]
    if (m.type==='text') {
      const style=Number(m.bold)+2*Number(m.font==='serif')+4*['left','center','right'].indexOf(m.align)
      return ['t',color(m.fill),...b,m.size,style,m.value]
    }
    return [m.type==='oval'?'o':'r',color(m.fill),...b]
  })
  return [palette,...rows]
}
function unpack([pal,...rows]) {
  const marks=rows.map(([op,c,...args])=>{
    const fill=pal[c]
    if (op==='l') return {type:'line',xy:args.slice(1),stroke:fill,width:args[0]}
    if (op==='p') return {type:'poly',xy:args,fill}
    const [x,y,w,h,size,style,value]=args
    if (op==='t') return {type:'text',x,y,w,h,value,font:style&2?'serif':'sans',size,
      bold:Boolean(style&1),align:['left','center','right'][style>>2],fill}
    return {type:op==='o'?'oval':'rect',x,y,w,h,fill}
  })
  return {paper:pal[0],marks}
}
function descriptor(values) {
  if (values.every(v=>v===values[0])) return values[0]
  const list=['=',...values]
  if (values.length<3 || !values.every(Number.isFinite)) return list
  const diff=rnd(values[1]-values[0])
  const step=['+',values[0],diff]
  return values.every((v,i)=>rnd(values[0]+diff*i)===v) &&
    JSON.stringify(step).length<JSON.stringify(list).length ? step : list
}
function block(rows,start,width,count) {
  const pattern=[]
  for (let i=0;i<width;i++) {
    const sample=rows[start+i]
    pattern.push(sample.map((_,column)=>descriptor(Array.from(
      {length:count},(_,j)=>rows[start+i+width*j][column]))))
  }
  return ['*',count,...pattern]
}
// Shortest path over contiguous repeating motifs. A field can be a constant,
// an affine progression, or a literal column. Cost is exact serialized UTF-8,
// with a comma per segment (the extra comma is constant over all segmentations).
export function factor(packed,{period=12,repeats=32}={}) {
  const [pal,...rows]=packed,n=rows.length
  const utf=new TextEncoder()
  const cost=v=>utf.encode(JSON.stringify(v)).length+1
  const next=new Array(n),best=new Float64Array(n+1)
  for (let i=n-1;i>=0;i--) {
    next[i]=[rows[i],i+1]
    best[i]=cost(rows[i])+best[i+1]
    for (let w=1;w<=period && i+w*2<=n;w++) {
      for (let r=2;r<=repeats && i+w*r<=n;r++) {
        let matches=true
        for (let k=0;k<w;k++) {
          const a=rows[i+k],b=rows[i+k+(r-1)*w]
          if (a[0]!==b[0] || a.length!==b.length) { matches=false; break }
        }
        if (!matches) break
        const candidate=block(rows,i,w,r)
        const score=cost(candidate)+best[i+w*r]
        if (score<best[i]) {
          best[i]=score
          next[i]=[candidate,i+w*r]
        }
      }
    }
  }
  const result=[pal]
  for (let i=0;i<n;i=next[i][1]) result.push(next[i][0])
  return result
}
export function unfold([pal,...items]) {
  const out=[pal]
  for (const item of items) {
    if (item[0]!=='*') {out.push(item); continue}
    const [,count,...pattern]=item
    if (!Number.isInteger(count) || count<2 || count>1000) throw new Error('Invalid repetition count')
    for (let i=0;i<count;i++) for (const row of pattern) {
      out.push(row.map(v=>!Array.isArray(v)?v:v[0]==='+'?rnd(v[1]+v[2]*i):v[1+i]))
    }
  }
  return out
}
export function encode(scene,format) {
  if (format==='objects') return JSON.stringify(visible(scene))
  const packed=pack(scene)
  if (format==='tuples') return JSON.stringify(packed)
  if (format==='repeat') return JSON.stringify(factor(packed))
  throw new Error('Unknown control format')
}
export function decode(text,format) {
  const obj=JSON.parse(text)
  if (format==='objects') return obj
  if (format==='tuples') return unpack(obj)
  if (format==='repeat') return unpack(unfold(obj))
  throw new Error('Unknown control format')
}
