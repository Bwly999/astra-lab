'use strict'
const {Scene}=require('../src/draw')
const {scale,bands,gate}=require('../src/scale')
// Read a real SVG, not its source numbers. The state text is deliberately absent.
function geometry(q,s,m,px=1,pattern=false){
  const p=new Scene(s.width+16,28,'test')
  bands(p,q,s,8,6,16,'',pattern)
  gate(p,s,8,6,16)
  const svg=p.svg()
  const read=(regex)=>{const a=svg.match(regex);if(!a)throw Error('no primitive');return a.slice(1).map(Number)}
  const edge=tag=>{
    const [x,w]=read(new RegExp('<rect x="([^"]+)"[^>]*width="([^"]+)"[^>]*data-slot="'+tag+'"'))
    return x+w
  }
  const [x0,x1]=read(/<line x1="([^"]+)"[^>]*x2="([^"]+)"[^>]*data-slot="cursor"/)
  const pos=(x0+x1)/2,dist=[edge('G'),edge('P'),edge('S')].map(v=>v-pos)
  const round=v=>Math.round(v/px)*px
  const [g,h,u]=dist.map(x=>round(x+pos))
  const cursor=round(pos)
  const state=!m?'M':g>cursor?'C':h>cursor?'P':u>cursor?'X':'N'
  return {state,g,h,u,cursor,minDist:Math.min(...dist.map(Math.abs)),clash:dist.some(v=>Math.abs(v)>1e-4&&round(v+pos)===cursor)}
}
module.exports={geometry}
