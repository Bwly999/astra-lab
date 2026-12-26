'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const G=require('../src/generate'),F=require('../src/reference'),A=require('../src/atlas')
const {reader,decode}=require('../tests/decode')
const sample=[]
for(const [i,scene] of G.builtins.entries())for(const [j,row] of scene.rows.entries()){
  for(const [d,r] of [...new Map([scene.at,[4,0],[4,1]].map(pair=>[pair.join('/'),pair])).values()])sample.push({id:'scene'+i+'-'+j,cells:row.slice(1),d,r})
}
for(const [i,family] of G.families.entries())for(let j=0;j<12;j++){
  const seed=81431+100*i+j
  sample.push({id:family+'-'+seed,cells:G.sample(seed,[4,6,8][j%3],family,[.4,1,2][Math.floor(j/4)]),d:[1,4,7][(j+i)%3],r:j%4})
}
const out=[],summaries=[]
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2}
const mean=a=>a.reduce((p,q)=>p+q,0)/a.length
fs.mkdirSync('examples/phase-1',{recursive:true})
for(const id of A.names){
  const runs=[],height=[],over=[]
  for(const [i,{cells,d,r}] of sample.entries()){
    const truth=F.table(cells,d,r),target=i%cells.length
    const ref=[truth.state,truth.g,[truth.G,truth.P],truth.cost,cells[target]?.slice(0,3)??null]
    const svg=A.render(id,cells,d,r,320)
    const data=reader(svg)
    const [w,h]=svg.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number)
    height.push(h);over.push(w>320?1:0)
    for(let task=1;task<=5;task++){
      const decoded=decode(id,data,task,cells.length,d,r,target)
      if(!decoded)continue
      try{assert.deepEqual(decoded.value,ref[task-1])}catch(e){console.log({id,i,task,d,r,cells,decoded,truth});throw e}
      const row={id,i,w,h,task,reads:decoded.reads,tests:decoded.tests,trials:decoded.trials,correct:1}
      out.push(row);runs.push(row)
    }
  }
  const metrics={}
  for(const t of A.taskMap[id]){
    const list=runs.filter(a=>a.task===+t)
    const avg=f=>+mean(list.map(r=>r[f])).toFixed(2)
    metrics[t]={reads:avg('reads'),tests:avg('tests'),trials:avg('trials'),n:list.length}
  }
  const summary={id,name:A.titles[id][0],tasks:A.taskMap[id],metrics,h:median(height),over:over.filter(Boolean).length,ok:runs.length}
  summaries.push(summary)
  for(const [j,row] of [G.builtins[0].rows[1],G.builtins[0].rows[2]].entries()){
    fs.writeFileSync('examples/phase-1/'+id+'-'+(j+1)+'.svg',A.render(id,row.slice(1),4,1,460))
  }
  console.log(id,summary.tasks,Object.values(metrics).map(x=>x.reads),summary.h,summary.over)
}
const file=(path,obj)=>fs.writeFileSync(path,JSON.stringify(obj,null,2)+'\n')
file('results/screen.json',{rows:sample.length,decodes:out.length,summaries})
file('data/screen.json',sample)
fs.writeFileSync('results/screen.csv',[Object.keys(out[0]).join(','),...out.map(row=>Object.values(row).join(','))].join('\n')+'\n')
