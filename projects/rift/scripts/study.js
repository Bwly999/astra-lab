'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const R=require('../src/rift'),F=require('../src/reference'),gen=require('../src/generate')
const {geometry}=require('../tests/geometry')
const {scale}=require('../src/scale')
const seed=731599
const widths=[112,156,320,560],methods=['linear','log','rank','window','pin','elastic']
const panels=[],rows=[],out=[],totals={},misuse={},splits={}
const cases=[2,6,12,32,64]
function panel(id,family,n,noise,d,r,seed,items){
  const kind=family==='needle'?'adversarial':'generated'
  panels.push({id,family,n,noise,d,r,seed,kind,items})
}
for(const [f,family] of gen.families.entries())for(const n of cases)for(const [i,noise] of [0,.35,1,2.8].entries())for(let j=0;j<3;j++){
  const start=seed+f*1e6+n*1000+i*100+j*10
  const d=[2,4,7][j],r=n===2?0:[0,1,Math.floor(n/4)][j]
  const items=Array.from({length:8},(_,k)=>gen.sample(start+k,n,family,noise))
  panel(panels.length,family,n,noise,d,r,start,items)
}
// Separate deliberately hard family. Near-cut jitters plus an optional very large surviving effect.
for(let j=0;j<64;j++){
  const rand=gen.rng(seed+9000000+j),d=4,r=j%3,n=2*(r+1)+2
  const items=Array.from({length:8},(_,i)=>{
    const a=[],v=i===7?12*10**(j%5):d+(Math.floor(rand()*11)-5)*[.001,.01,.1][j%3]
    for(let s=0;s<=r;s++)a.push([v,v+.25,v+.5,1],[-v-.5,-v-.25,-v,2])
    a.push([0,0,0,1],null)
    return a
  })
  panel(panels.length,'needle',n,0,d,r,seed+9000000+j,items)
}
const init=()=>({n:0,errors:0,clashes:0,panels:0,rankErrors:0,crowded:0})
const winners=(a,m)=>{
  const v=Math.max(...a.filter((_,i)=>m[i]>0))
  return a.map((x,i)=>m[i]&&x===v?i:-1).filter(i=>i>=0).join('|')
}
for(const trial of panels){
  const {id,family,n,kind,noise,d,r,items}=trial
  const ref=items.map(a=>F.table(a,d,r))
  const targets=items.map(a=>R.inspect(a,d,r)),m=ref.map(t=>t.m)
  const events=ref.flatMap(t=>t.bands.flatMap(q=>[q.G,q.P,q.S]))
  const max=Math.max(1,d,...events)
  const want=winners(ref.map(t=>t.G),m)
  for(const [i,t] of ref.entries()){
    const a=targets[i]
    for(const key of ['G','P','S','g','h','s','state'])assert.equal(a[key],t[key])
    const w=misuse[family]??={n:0,accepted:0,invalid:0,missing:0}
    w.n++;w.missing+=+(t.state==='M');w.accepted+=+(t.s>r);w.invalid+=+(t.state==='X')
    rows.push([id,i,kind,family,n,noise,d,r,t.m,t.state,t.G,t.P,t.S,t.g,t.h,t.s,t.cost??'NA'])
  }
  for(const width of widths)for(const method of methods){
    const s=scale(width,d,max,method,events,14,ref.map(t=>t.G))
    const result=targets.map((q,i)=>geometry(q,s,m[i],1,id%73===0))
    const errors=result.filter((a,i)=>a.state!==ref[i].state).length
    const clashes=result.filter(a=>a.clash).length
    const crowded=result.filter(a=>a.minDist<2).length
    const chose=winners(result.map(x=>x.g),m)
    const rankErrors=+(chose!==want)
    for(const bucket of [totals[kind]??={},splits[family]??={}]){
      const obj=bucket[width]??={}
      const z=obj[method]??=init()
      z.n+=items.length;z.errors+=errors;z.clashes+=clashes;z.panels++;z.rankErrors+=rankErrors;z.crowded+=crowded
    }
    out.push([id,kind,family,n,noise,d,r,max,width,method,errors,clashes,crowded,rankErrors,want,chose,ref.map(a=>a.state).join(''),result.map(a=>a.state).join('')])
    if(method==='window')assert.equal(errors,0)
  }
}
const file=(p,s)=>fs.writeFileSync(p,s+'\n')
file('data/deep.json',JSON.stringify(panels))
file('results/rows.csv',['panel,row,kind,family,n,noise,d,r,m,state,G,P,S,g,h,s,min_cost',...rows.map(a=>a.join(','))].join('\n'))
file('results/geometry.csv',['panel,kind,family,n,noise,d,r,max,width,method,errors,clashes,crowded,t6_error,expected_winners,decoded_winners,T1_expected,T1_decoded',...out.map(a=>a.join(','))].join('\n'))
file('results/study.json',JSON.stringify({seed,panels:panels.length,rows:rows.length,decodes:out.length*8,totals,misuse,splits},null,2))
console.log({panels:panels.length,rows:rows.length,decodes:out.length*8})
for(const kind in totals)for(const width of widths)console.log(kind,width,methods.map(k=>[totals[kind][width][k].errors,totals[kind][width][k].rankErrors]))
console.log(misuse)
