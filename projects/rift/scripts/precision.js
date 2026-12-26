'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const R=require('../src/rift'),F=require('../src/reference'),gen=require('../src/generate')
const {geometry}=require('../tests/geometry')
const {scale}=require('../src/scale')
const widths=[112,156,320,560],methods=['linear','log','rank','window','pin','elastic']
const seed=4162276
const rows=[],panels=[],scores={}
function sample(seed,n,type){
  const u=gen.rng(seed),rnd=x=>Math.round(x*1000)/1000
  return Array.from({length:n},(_,i)=>{
    if(u()<.04)return null
    const z=u()+u()+u()+u()-2
    const v=type==='spike'?3*z/Math.max(u(),.02):type==='cluster'?(u()<.5?-1:1)*(7+z*.3):z*11
    const w=type==='cluster'?2+u()*.35:.2+u()*7
    const b=type==='cluster'?0:u()*1.7
    return [rnd(v-w-b),rnd(v),rnd(v+w),1+Math.floor(u()*5)]
  })
}
const zero=()=>({n:0,errors:0,clashes:0,panels:0,rankErrors:0,crowded:0,displacement:0,events:0})
function winners(vals,m){const max=Math.max(...vals.filter((_,i)=>m[i]));return vals.map((x,i)=>m[i]&&x===max?i:-1).filter(i=>i>=0).join('|')}
for(const [f,kind] of ['smooth','spike','cluster'].entries())for(const n of [8,24,64])for(let rep=0;rep<16;rep++){
  const start=seed+f*1000000+n*1000+rep*32,m=24,d=[2.5,4,4.8,6.4][rep%4],r=[0,1,Math.floor(n/4),Math.floor(n/3)][Math.floor(rep/4)]
  const items=Array.from({length:m},(_,i)=>sample(start+i,n,kind)),id=panels.length
  panels.push({id,start,kind,n,m,d,r,items})
  const refs=items.map(c=>F.table(c,d,r)),data=items.map(c=>R.inspect(c,d,r)),obs=refs.map(a=>a.m)
  const events=refs.flatMap(t=>t.bands.flatMap(q=>[q.G,q.P,q.S]))
  const max=Math.max(1,d,...events),want=winners(refs.map(t=>t.G),obs)
  for(const width of widths)for(const method of methods){
    const s=scale(width,d,max,method,events,14,refs.map(t=>t.G))
    const vals=data.map(t=>geometry(t,s,t.m))
    const errors=vals.filter((v,i)=>v.state!==refs[i].state).length
    const clashes=vals.filter(v=>v.clash).length,crowded=vals.filter(v=>v.minDist<2).length
    const chose=winners(vals.map(v=>v.g),obs),rankErrors=+(chose!==want)
    const samples=data.flatMap(q=>[q.G,q.P,q.S]).filter(v=>v>0)
    const displacement=samples.reduce((a,v)=>a+Math.abs(s.x(v)/width-v/max),0)
    for(const k of ['all',kind]){
      const b=scores[k]??={},bucket=b[width]??={},z=bucket[method]??=zero()
      z.n+=m;z.panels++;z.errors+=errors;z.rankErrors+=rankErrors;z.clashes+=clashes;z.crowded+=crowded
      z.displacement+=displacement;z.events+=samples.length
    }
    if(method==='window')assert.equal(errors,0)
    rows.push([id,kind,n,d,r,max,width,method,errors,rankErrors,clashes,crowded,want,chose,refs.map(a=>a.state).join(''),vals.map(a=>a.state).join('')].join(','))
  }
}
for(const k of Object.keys(scores))for(const w of widths)for(const key of methods){
  const z=scores[k][w][key]
  z.meanDisplacementPct=+(100*z.displacement/z.events).toFixed(3)
  delete z.displacement
}
fs.writeFileSync('results/precision.json',JSON.stringify({seed,panels:panels.length,rows:panels.length*24,decodes:rows.length*24,scores},null,2)+'\n')
fs.writeFileSync('results/precision.csv',['panel,kind,n,d,r,max,width,method,errors,t6_error,clashes,crowded,expected,decoded,T1_expected,T1_decoded',...rows].join('\n')+'\n')
fs.writeFileSync('data/precision.json',JSON.stringify(panels)+'\n')
for(const w of widths)console.log(w,methods.map(k=>[k,scores.all[w][k].errors,scores.all[w][k].rankErrors,scores.all[w][k].meanDisplacementPct]))
