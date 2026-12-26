import { check } from './syntax.mjs'
import { fit, advance, leading } from './type.mjs'
import { W,H,rnd,box,bounds } from './geometry.mjs'

const themes={
  linen: ['#F9F7F0','#152C32','#485D60','#006E67','#B64522','#113F43','serif'],
  dusk:  ['#121D35','#F3F6FC','#B1BDD2','#75DACE','#FFAC80','#203856','sans'],
  iris:  ['#F3F2FA','#201C43','#5F5D76','#5436C4','#B03258','#322776','sans'],
  rust:  ['#FFF8EE','#33221C','#6B5246','#A73118','#006560','#572517','serif'],
  press: ['#FFFFFF','#161D27','#54606F','#0059BB','#A13656','#113868','sans'],
  grove: ['#102E27','#FAF5D9','#C3D3BD','#D0EC7D','#FFB698','#285249','serif'],
}
export const themeNames=Object.keys(themes)
const parseColor=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
export function mix(a,b,t) {
  const start=parseColor(a),end=parseColor(b)
  return '#'+start.map((v,i)=>Math.round(v*(1-t)+end[i]*t).toString(16).padStart(2,'0')).join('').toUpperCase()
}
export function luminance(color) {
  return parseColor(color).map(v=>v/255).reduce((sum,x,i)=>
    sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0)
}
export function contrast(a,b) {
  const l=luminance(a),r=luminance(b)
  return (Math.max(l,r)+.05)/(Math.min(l,r)+.05)
}
export function palette(name) {
  check(Object.hasOwn(themes,name),'Unknown theme '+name+' (try '+themeNames.join(', ')+')')
  const [paper,ink,sub,accent,warn,deep,display]=themes[name]
  return {paper,ink,sub,accent,warn,deep,display,rule:mix(paper,ink,.24),soft:mix(paper,accent,.105)}
}
export function panelPalette(theme,tone) {
  if (tone==='soft') return {...theme,paper:theme.soft,soft:mix(theme.paper,theme.accent,.2)}
  if (tone==='plain') return theme
  check(tone==='deep','Panel tone must be plain, soft or deep')
  const paper=theme.deep, ink='#FFFDF8'
  return {...theme,paper,ink,sub:mix(paper,ink,.76),rule:mix(paper,ink,.3),
    accent:mix(theme.accent,'#FFFFFF',.68),warn:'#FFD599',soft:mix(paper,ink,.12)}
}
export function color(t,name) {
  if (/^#[0-9A-Fa-f]{6}$/.test(name)) return name.toUpperCase()
  check(Object.hasOwn(t,name) && t[name].startsWith('#'),'Invalid color '+name)
  return t[name]
}
export function createScene(theme) {
  const scene={paper:theme.paper,marks:[],meta:[],regions:[],issues:[],decisions:[]}
  return scene
}
export function warn(scene,kind,line,detail) {
  scene.issues.push({kind,line,detail})
}
export function brush(scene,t,n) {
  function push(mark,role,datum={}) {
    check(scene.marks.length<8000,'Too many primitives')
    const r=bounds(mark)
    check([r.x,r.y,r.w,r.h].every(Number.isFinite) && r.w>=0 && r.h>=0,'Invalid geometry',n.line)
    if (r.x<-.05 || r.y<-.05 || r.x+r.w>W+.05 || r.y+r.h>H+.05)
      warn(scene,'outside',n.line,role+' leaves page')
    scene.marks.push(mark)
    scene.meta.push({tag:n.tag,line:n.line,role,...datum})
    return mark
  }
  function shape(type,b,fill,role=type,datum) {
    return push({type,x:rnd(b.x),y:rnd(b.y),w:rnd(b.w),h:rnd(b.h),fill:color(t,fill)},role,datum)
  }
  function path(xy,stroke,width,role='link',datum) {
    return push({type:'line',xy:xy.map(rnd),stroke:color(t,stroke),width:rnd(width)},role,datum)
  }
  function poly(xy,fill,role='polygon',datum) {
    return push({type:'poly',xy:xy.map(rnd),fill:color(t,fill)},role,datum)
  }
  function text(b,value,o={},role='copy',datum) {
    check(b.w>0 && b.h>0,'No space for '+role,n.line)
    const {font='sans',bold=false,align='left',fill='ink',valign='middle'}=o
    check(['left','center','right'].includes(align),'Unknown alignment '+align)
    const m=fit(value,b.w,b.h,o)
    if (!m.ok) warn(scene,'overflow',n.line,role+' needs '+Math.ceil(m.actual)+' × '+
        Math.ceil(m.height)+' inside '+Math.floor(b.w)+' × '+Math.floor(b.h))
    const y=b.y+(b.h-m.height)*({top:0,middle:.5,bottom:1}[valign])
    return push({type:'text',x:rnd(b.x),y:rnd(y),w:rnd(b.w),h:rnd(m.height),
      value:m.parts.join('\n'),font,size:rnd(m.size),bold,align,fill:color(t,fill)},role,datum)
  }
  return {shape,path,poly,text}
}
export function textBounds(m) {
  return m.value.split('\n').map((s,i)=>{
    const w=advance(s,m.font,m.bold)*m.size
    return box(m.x+(m.w-w)*({left:0,right:1,center:.5}[m.align]),m.y+i*m.size*leading+.11*m.size,w,m.size*.96)
  })
}
// This diagnostic estimates ink rectangles, not true glyph intersections.
export function collisions(scene) {
  const boxes=[]
  scene.marks.forEach((m,index)=>{
    if (m.type==='text') for (const b of textBounds(m)) boxes.push({...b,index})
  })
  boxes.sort((a,b)=>a.x-b.x)
  const hits=[]
  for (let i=0;i<boxes.length;i++) {
    const a=boxes[i]
    for (let j=i+1;j<boxes.length && boxes[j].x<a.x+a.w-1;j++) {
      const b=boxes[j]
      if (a.index!==b.index && Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)+1)
        hits.push([a.index,b.index])
      if (hits.length>100) return hits
    }
  }
  return hits
}
export function visible(scene) { return {paper:scene.paper,marks:scene.marks} }
