'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const R=require('../src/rift'),ref=require('../src/reference'),gen=require('../src/generate')
const {brute,matching}=require('./oracle')
const stats={bruteQueries:0,worlds:0,deletionSubsetsChecked:0,largeMatchingQueries:0,bandsChecked:0,validPlans:0,queries:0,states:{},families:{},sizes:{},monotonicityChecks:0,seed:640133}
function verify(cells,d,r,{enumerate=false,large=false}={}){
  const a=R.inspect(cells,d,r),b=ref.table(cells,d,r),plan=R.plan(cells,d,r)
  for(const key of ['state','g','h','s','G','P','S','m'])assert.equal(a[key],b[key],key+' '+JSON.stringify([cells,d,r]))
  assert.equal(plan?.cost??null,b.cost)
  assert.equal(a.gap===0,!!plan)
  assert.equal(a.missing+ a.m,cells.length)
  stats.queries++;stats.states[a.state]=(stats.states[a.state]||0)+1
  if(plan){
    stats.validPlans++
    assert.equal(plan.pos.length,r+1);assert.equal(plan.neg.length,r+1)
    assert.equal(new Set([...plan.pos,...plan.neg]).size,2*(r+1))
    let cost=0
    for(const side of ['pos','neg'])for(const i of plan[side]){
      const [l,,u,fee=1]=cells[i]
      assert(side==='pos'?u>d:l< -d)
      if(!(side==='pos'?l>d:u< -d)){
        cost+=fee
        assert(plan.checks.some(e=>e.i===i&&e.side===(side==='pos'?'+':'-')&&e.fee===fee))
      }
    }
    assert.equal(plan.cost,cost)
    assert.equal(cost,plan.checks.reduce((s,c)=>s+c.fee,0))
  }
  if(enumerate){
    const c=brute(cells,d,r,cells.length<=6)
    for(const key of ['state','g','h','s'])assert.equal(a[key],c[key])
    assert.equal(plan?.cost??null,c.cost)
    stats.bruteQueries++;stats.worlds+=c.worlds;stats.deletionSubsetsChecked+=c.deletions
  }
  if(large){
    assert.equal(a.h>r,matching(cells,d,r+1))
    stats.largeMatchingQueries++
  }
  const critical=[]
  if(a.state==='C')for(let i=0;i<cells.length;i++){
    const z=R.without(cells,[i])
    if(ref.capacity(ref.tags(z,d)).g<=r)critical.push(i)
  }
  assert.deepEqual(a.critical,critical)
}
function bands(cells){
  const ix=R.index(cells),q=ix.all(),b=ref.frontier(cells)
  q.forEach(({G,P,S,r},i)=>{
    assert(G<=P&&P<=S)
    assert.deepEqual({r,G,P,S},b[i])
    if(i>0){
      for(const key of ['G','P','S'])assert(q[i][key]<=q[i-1][key])
      stats.monotonicityChecks++
    }
    stats.bandsChecked++
  })
}
for(const scene of [...gen.builtins,gen.stress()]){
  assert.deepEqual(R.parse(R.compact(scene)).rows.map(row=>row.map(a=>Array.isArray(a)?[...a.slice(0,3),a[3]??1]:a)),scene.rows)
  for(const row of scene.rows){
    const cells=row.slice(1);bands(cells)
    const limits=[...new Set([0,scene.at[0],...cells.flatMap(a=>a?[Math.abs(a[0]),Math.abs(a[2])]:[])])]
    for(const d of limits)for(const r of [0,1,Math.floor(cells.length/2)])verify(cells,d,r,{enumerate:cells.length<=8,large:cells.length>8})
  }
}
for(const [f,family] of gen.families.entries())for(const m of [2,3,4,6,8,12,24,32,64])for(const noise of [0,.35,1,2.8]){
  for(let j=0;j<9;j++){
    const seed=stats.seed+f*100000+m*1000+noise*100+j
    const cells=gen.sample(seed,m,family,noise)
    stats.families[family]=(stats.families[family]||0)+1
    stats.sizes[m]=(stats.sizes[m]||0)+1
    bands(cells)
    const d=[0,2,4,7.5,12][j%5]
    for(const r of new Set([0,1,Math.floor(m*j/16),m-1])){
      verify(cells,d,r,{enumerate:m<=8,large:m>8})
    }
    const flipped=cells.map(a=>a&&[-a[2],-a[1],-a[0],a[3]])
    assert.deepEqual(R.index(flipped.reverse()).all(),R.index(cells).all())
    assert.equal(R.plan(flipped,d,0)?.cost,R.plan(cells,d,0)?.cost)
  }
}
for(const bad of [[],[[3,1,2]],[[1,2,3,0]],[[NaN,1,2]],[[]],[[0,Infinity,4]],[[1,2,4,1.3]],[0],[undefined]])assert.throws(()=>R.index(bad))
for(const bad of [null,{v:2},{v:1,g:['a','a'],rows:[['X',null,null]]},{v:1,g:['g'],rows:[['R',null],['R',null]]}])assert.throws(()=>R.parse(bad))
assert.throws(()=>R.inspect([null],-1,0));assert.throws(()=>R.inspect([null],2,.1))
assert.equal(R.inspect([[-9,0,9],null],4,0).state,'X')
assert.equal(R.inspect([[-9,0,-0],[-8,1,12],[2,3,11]],4,1).state,'X')
assert.equal(R.inspect([[4,4,4],[-4,-4,-4]],4,0).state,'N')
assert.equal(R.inspect([null,null],4,0).state,'M')
assert.equal(R.plan([[-10,0,10,1],[1,3,7,2],[-8,-4,0,9]],4,0).cost,3)
stats.errors=0
fs.writeFileSync('results/core.json',JSON.stringify(stats,null,2)+'\n')
console.log(stats)
