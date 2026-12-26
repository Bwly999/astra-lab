/* Exhaustive outcome checks for conditional decisions without reference to the plan implementation. */
'use strict'
const B=require('../src/branch'),G=require('../src/generate'),fs=require('node:fs')
const assert=require('node:assert/strict'),{brute}=require('./oracle')
const seed=120091
const stats={seed,inputs:0,undecided:0,choices:0,branches:0,assignments:0,inert:0,alternatives:0,errors:0}
const lines=['case,d,r,group,outcome,fee,state,remaining,total,one_cheapest_plan']
const cases=JSON.parse(fs.readFileSync('data/screen.json'))
for(let i=0;i<720;i++){
  const n=[4,6,8][i%3]
  cases.push({cells:G.sample(seed+i,n,G.families[i%8],[1,2,3][Math.floor(i/3)%3]),d:[2,4,6][Math.floor(i/9)%3],r:Math.floor(i/27)%2})
}
for(const [j,{cells,d,r}] of cases.entries()){
  const initial=B.walk(cells,d,r)
  stats.inputs++
  if(initial.state!=='P'){assert.deepEqual(initial.rows,[]);continue}
  stats.undecided++
  const original=brute(cells,d,r)
  assert.equal(initial.state,original.state)
  assert.equal(initial.best.cost,original.cost)
  let checked=0,found=0
  for(const row of initial.rows){
    const i=row.i,cell=cells[i]
    stats.choices++
    const options=[]
    if(cell[2]>d)options.push('+')
    if(cell[0]<=d&&cell[2]>=-d)options.push('0')
    if(cell[0]<-d)options.push('-')
    assert.deepEqual(row.outcomes.map(o=>o.side),options)
    if(row.inert)stats.inert++
    if(!row.selected&&!row.inert)stats.alternatives++
    for(const {side,state,cost,total} of row.outcomes){
      stats.branches++
      const current=cells.slice()
      // A different representative within the same sign interval.
      const point=side==='+'?(d+cell[2])/2:side==='-'?(cell[0]-d)/2:(Math.max(-d,cell[0])+Math.min(d,cell[2]))/2
      assert(point>=cell[0]&&point<=cell[2])
      current[i]=[point,point,point]
      const result=brute(current,d,r)
      stats.assignments+=result.worlds
      assert.equal(result.state,state);assert.equal(result.cost,cost)
      assert.equal(total,cost===null?null:cost+(cell[3]??1))
      if(cost!==null)assert(total>=original.cost)
      if(side===row.selected){assert.equal(total,original.cost);checked++}
      if(total===original.cost)found++
      lines.push([j,d,r,i,side,cell[3]??1,state,cost??'NA',total??'NA',+(side===row.selected)].join(','))
    }
  }
  assert(checked>0&&found>=checked)
  const path=initial.best.checks.map(o=>[o.i,o.side])
  const end=B.walk(cells,d,r,path)
  assert.equal(end.spent,original.cost);assert.equal(end.state,'C')
}
const c=G.builtins[0].rows[1].slice(1)
const mid=B.walk(c,4,1,[[5,'0']]),done=B.walk(c,4,1,[[5,'0'],[6,'+']])
assert.equal(mid.spent,1);assert.equal(mid.best.cost,2);assert.equal(mid.best.checks[0].i,6)
assert.equal(done.spent,3);assert.equal(done.state,'C')
for(const p of [[[5,'0'],[5,'-']],[[6,'-']],[[7,'0']],[[23,'+']],[[5,'+'],[1,'-']]])assert.throws(()=>B.walk(c,4,1,p))
fs.writeFileSync('results/branch.csv',lines.join('\n')+'\n')
fs.writeFileSync('results/branch.json',JSON.stringify(stats,null,2)+'\n')
console.log(stats)
