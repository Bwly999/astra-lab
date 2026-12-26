'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const F=require('../src/reference'),R=require('../src/rift'),G=require('../src/generate')
const {geometry}=require('../tests/geometry')
const {scale}=require('../src/scale')
const seed=913864271, widths=[112,320], methods=['linear','log','rank','focusRank','pin','window','elastic','table']
const stats={},raw=[],samples=[]
const mean=a=>a.reduce((u,v)=>u+v,0)/a.length
const rnd=x=>Math.round(x*1e5)/1e5
function sample(k,n,kind){
  const u=G.rng(k),a=[]
  for(let i=0;i<n;i++){
    const v=(i%2?-1:1)*(kind===0?4.3+2*u():kind===1?6+.1*u():u()*9)
    const rad=kind===0?u()*3:kind===1?1+.1*u():u()*5
    a.push([rnd(v-rad),rnd(v),rnd(v+rad),1+Math.floor(u()*4)])
  }
  return a
}
const win=a=>{const top=Math.max(...a);return a.map((x,i)=>x===top?i:-1).filter(i=>i>=0).join('|')}
for(const count of [7,24,48,96,180])for(let j=0;j<12;j++){
  const n=[8,12,16][j%3],r=Math.floor(j/3),d=[4,5,3.8][j%3],start=seed+count*5000+j*250
  const cells=Array.from({length:count},(_,i)=>sample(start+i,n,j%3))
  const refs=cells.map(c=>F.table(c,d,r)),active=refs.map(t=>t.G),target=win(active)
  const events=refs.flatMap(t=>t.bands.flatMap(q=>[q.G,q.P,q.S]))
  const max=Math.max(...events,d)
  for(const [i,c] of cells.entries())assert.equal(R.inspect(c,d,r).state,refs[i].state)
  samples.push({count,start,n,r,d,kind:j%3})
  for(const width of widths)for(const method of methods){
    const bucket=stats[width]??={},size=bucket[count]??={}
    const value=size[method]??={panels:0,rows:0,T1:0,T6:0,pinches:0,positionLoss:0,points:0}
    let s,got,err=0,dy=0,points=0
    if(method==='table'){
      // Exact precomputed text, no clipping. Counts are a ceiling, not geometry.
      got=win(active.map(x=>Number(String(x))))
      err=refs.filter(t=>String(t.state)!==t.state).length
    }else{
      const mode=method==='focusRank'?'rank':method
      s=scale(width,d,max,mode,method==='focusRank'?active:events,14,active)
      const decoded=refs.map(t=>geometry(t,s,t.m))
      got=win(decoded.map(t=>t.g))
      err=decoded.filter((q,i)=>q.state!==refs[i].state).length
      const xs=refs.flatMap(t=>[t.G,t.P,t.S]).filter(v=>v>0)
      points=xs.length
      dy=xs.reduce((z,x)=>z+Math.abs(s.x(x)/width-x/max),0)
      if(method==='elastic'){
        assert.equal(err,0)
        if(s.alignment.step>=1.01)assert.equal(got,target)
      }
    }
    value.panels++;value.rows+=count;value.T1+=err;value.T6+=+(target!==got);value.positionLoss+=dy;value.points+=points
    value.pinches+=+(s?.alignment?.step<1)
    raw.push([start,count,n,d,r,width,method,err,+(got!==target),target,got,s?.alignment?.step??'',points?dy/points:''].join(','))
  }
}
for(const byCount of Object.values(stats))for(const v of Object.values(byCount))for(const z of Object.values(v)){
  z.lossPct=z.points?+(z.positionLoss/z.points*100).toFixed(3):null
  delete z.positionLoss
}
for(const w of widths)for(const c of Object.keys(stats[w]))console.log(w,c,methods.map(k=>{const v=stats[w][c][k];return k+' '+v.T1+'/'+v.T6+' ('+v.lossPct+')'}).join('  '))
fs.writeFileSync('data/holdout-seeds.json',JSON.stringify(samples,null,2)+'\n')
fs.writeFileSync('results/holdout.json',JSON.stringify({seed,widths,methods,stats},null,2)+'\n')
fs.writeFileSync('results/holdout.csv',['seed,rows,groups,d,r,width,method,T1,T6,winners,decoded,min_gap,mean_displacement',...raw].join('\n')+'\n')
