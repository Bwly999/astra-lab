// Inverse search in a deliberately narrow space: repeated translated strings
// of marks with identical styles. There is no access to semantic annotations.
import { literal } from './literal.mjs'
import { rnd } from './geometry.mjs'

function normalize(m) {
  const {xy,x,y,...style}=m
  const [a,b]=xy||[x,y]
  const offsets=xy?.map((v,i)=>rnd(v-(i%2?b:a)))
  return {a,b,key:JSON.stringify([style,offsets])}
}
export function synthesize(scene,{maxMotif=32}={}) {
  const source=literal(scene)
  const [page,draw,...rows]=source.split('\n')
  const n=rows.length,items=scene.marks.map(normalize)
  const bytes=new TextEncoder()
  const length=s=>bytes.encode(s).length+1
  const cost=new Float64Array(n+1), step=Array(n)
  for (let i=n-1;i>=0;i--) {
    cost[i]=length(rows[i])+cost[i+1]
    step[i]={end:i+1,code:rows[i]}
    for (let width=1;width<=maxMotif && i+2*width<=n;width++) {
      const dx=rnd(items[i+width].a-items[i].a),dy=rnd(items[i+width].b-items[i].b)
      let motif
      for (let r=2;r<=512 && i+r*width<=n;r++) {
        let ok=true
        for (let j=0;j<width;j++) {
          const left=items[i+j],right=items[i+(r-1)*width+j]
          if (left.key!==right.key || rnd(left.a+(r-1)*dx)!==right.a ||
              rnd(left.b+(r-1)*dy)!==right.b) {
            ok=false
            break
          }
        }
        if (!ok) break
        motif??=rows.slice(i,i+width).map(s=>'  '+s).join('\n')
        const code='    repeat '+r+' '+dx+' '+dy+'\n'+motif
        const end=i+r*width
        const score=length(code)+cost[end]
        if (score<cost[i]) {cost[i]=score;step[i]={end,code}}
      }
    }
  }
  const lines=[page,draw]
  for (let i=0;i<n;i=step[i].end) lines.push(step[i].code)
  return lines.join('\n')
}
