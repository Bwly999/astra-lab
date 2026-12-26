'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const Gen=require('../src/generate'),{scale}=require('../src/scale'),{geometry}=require('./geometry')
const seed=197610135
let queries=0,panels=0,t1=0,t6=0,limited=0,protectedPairs=0,unprotectedTies=0
const csv=['n,width,start,max,d,limited,T1,T6,tied_neighbors,nonzero_different_neighbors']
for(const n of [1,7,24,48,96,180,240,500])for(const width of [72,112,156,320,560])for(let i=0;i<6;i++){
  const start=seed+width*10000+n*10+i,u=Gen.rng(start),max=[1,20,100,1000,1e5,1e6][i]
  const d=[0,4,4.001,1.5,10,1e6][i]
  const rnd=x=>Math.round(x*100000)/100000
  const q=Array.from({length:n},(_,j)=>{
    const v=j%20===0?0:j%11===0?d:rnd(Math.min(max,u()<.5?u()*max:d+.005*u()))
    const p=Math.min(max,v+u()*.03)
    return {G:v,P:p,S:Math.min(max,p+u())}
  })
  const s=scale(width,d,max,'auto',[],14,q.map(t=>t.G))
  const a=q.map(t=>geometry(t,s,1))
  const errors=q.filter((t,j)=>a[j].state!==(t.G>d?'C':t.P>d?'P':t.S>d?'X':'N')).length
  const top=Math.max(...q.map(t=>t.G)),peak=Math.max(...a.map(t=>t.g))
  const wrong=+q.some((t,j)=>(t.G===top)!==(a[j].g===peak))
  const ranks=[...new Set(q.map(t=>t.G))].sort((x,y)=>x-y)
  let ties=0
  for(let j=1;j<ranks.length;j++){
    if(Math.round(s.x(ranks[j]))===Math.round(s.x(ranks[j-1])))ties++
  }
  if(!s.alignment.limited){assert.equal(ties,0);protectedPairs+=ranks.length-1}
  else{limited++;unprotectedTies+=ties}
  csv.push([n,width,start,max,d,+!!s.alignment.limited,errors,wrong,ties,ranks.length-1].join(','))
  queries+=n;panels++;t1+=errors;t6+=wrong
  assert.equal(wrong,0);assert.equal(errors,0)
}
const meta={seed,queries,panels,t1,t6,limited,protectedPairs,unprotectedTies,scope:'direct synthetic bounds, geometry only'}
fs.writeFileSync('results/adaptive.json',JSON.stringify(meta,null,2)+'\n')
fs.writeFileSync('results/adaptive.csv',csv.join('\n')+'\n')
console.log(meta)
