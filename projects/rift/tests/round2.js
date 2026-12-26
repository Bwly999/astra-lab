'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const V=require('../src/view'),F=require('../src/reference'),G=require('../src/generate'),R=require('../src/rift'),A=require('../src/atlas')
const {reader}=require('./decode'),D=require('../src/draw')
const inputs=JSON.parse(fs.readFileSync('data/screen.json','utf8'))
const metrics={queries:0,exactSummaryFields:0,planEntries:0,plans:0,firstFailures:0,overlapTraps:0,activeLayers:0,errors:0}
const lines=['case,width,n,r,d,state,guaranteed,possible,fee,assigned,checks']
for(let i=0;i<400;i++){
  const n=[2,8,12,32,64][i%5]
  inputs.push({cells:G.sample(927213+i,n,G.families[i%8],[.25,1,2][i%3]),d:[2,4,8][i%3],r:[0,1,Math.floor(n/4)][Math.floor(i/3)%3]})
}
for(const [i,{cells,d,r}] of inputs.entries()){
  const b=F.table(cells,d,r),n=cells.length
  const ir={v:1,at:[d,r],rows:[['测试',...cells]],g:cells.map((c,i)=>V.id(i))}
  for(const width of [286,760]){
    const scenes={}
    for(const view of ['fold','count','plan','table','heat','forest'])scenes[view]=V.render(ir,{view,width,focus:0})
    const svg=Object.fromEntries(Object.entries(scenes).map(([k,s])=>[k,s.svg()]))
    const field=Object.fromEntries(Object.entries(svg).map(([k,s])=>[k,reader(s)]))
    for(const view of ['fold','count','table']){
      const read=field[view]
      assert.equal(read['r0-state'].val,R.labels[b.state])
      metrics.exactSummaryFields++
    }
    if(width>500)for(const [v,vals] of [['fold',[b.G,b.P]],['count',[b.g,b.h]]]){
      vals.forEach((x,j)=>{assert.equal(+field[v]['r0-value'+j].val,x);metrics.exactSummaryFields++})
    }
    for(const [j,num] of [b.G,b.P,b.S,b.g,b.cost??'—'].entries()){
      assert.equal(field.table['r0-t'+j+'-0'].val,String(num));metrics.exactSummaryFields++
    }
    const letters=F.tags(cells,d)
    letters.forEach((z,j)=>{
      assert.equal(field.heat['r0-mark'+j].val,R.sym[z])
      if(cells[j])cells[j].forEach((v,k)=>assert.equal(+field.forest['r0-v'+j+'-'+k].val,v))
    })
    if(b.m){
      // Read the event step where capacity crosses r+1 directly by level.
      for(const role of ['G','P','S']){
        const id='r0-'+role+(r+1),s=scenes.count
        const line=svg.count.match(new RegExp('<line x1="([^"]+)"[^>]*data-slot="'+id+'"'))
        if(!b[role])assert(!line)
        else assert(Math.abs(+line[1]-s.plotX-s.map.x(b[role]))<.0001)
        metrics.firstFailures++
      }
      const marks=svg.fold.match(new RegExp('<rect [^>]+data-slot="r0-k'+r+'-G"'))
      assert(marks);metrics.activeLayers++
    }
    const a=field.plan
    assert.equal(a['r0-cost'].val,String(b.cost??'—'))
    const assigned=new Set()
    let total=0,checks=0
    if(b.cost!==null){
      for(let side=0;side<2;side++)for(let x=0;x<=r;x++){
        const id=a['r0-id'+side+'-'+x].val,fee=a['r0-fee'+side+'-'+x].val
        assert(!assigned.has(id));assigned.add(id)
        const idx=ir.g.indexOf(id),cell=cells[idx]
        assert(side?cell[0]< -d:cell[2]>d)
        if(fee==='有')assert(side?cell[2]< -d:cell[0]>d)
        else{assert.equal(fee,'费'+cell[3]);total+=cell[3];checks++}
        metrics.planEntries++
      }
      assert.equal(total,b.cost);metrics.plans++
    }
    if(b.state==='X')metrics.overlapTraps++
    metrics.queries++
    lines.push([i,width,n,r,d,b.state,b.G,b.P,b.cost??'NA',assigned.size,checks].join(','))
  }
}
fs.mkdirSync('examples/phase-2',{recursive:true})
for(const [j,scene] of [G.builtins[0],G.builtins[3]].entries()){
 for(const view of ['fold','count','plan'])for(const mode of view==='fold'?['linear','log','rank','window','elastic','auto']:['auto']){
   const name='examples/phase-2/'+['systems','edge'][j]+'-'+view+'-'+mode+'.svg'
   fs.writeFileSync(name,V.svg(scene,{view,mode,width:390,focus:j?3:1}))
 }
}
fs.writeFileSync('results/round2.json',JSON.stringify(metrics,null,2)+'\n')
fs.writeFileSync('results/round2.csv',lines.join('\n')+'\n')
console.log(metrics)
