/* Enumerate the possibilities independently of the authored walkthrough. */
const assert=require('node:assert/strict')
const site=require('../src/site.json')
const r=require('../src/logic.js')(site)
const range=r.seq
const permutations=a=>a.length===1?[a]:a.flatMap(x=>permutations(a.filter(v=>v!==x)).map(p=>[x,...p]))
const s=r.fresh()
const see=i=>{for(const n of range(3))r.observe(s,i,n)}
const roundtrip=()=>assert.deepEqual(r.restore(JSON.stringify(s)),s)
assert.equal(r.submit(s,5).solved,undefined)
roundtrip()
see(0)
let tally=[]
for(let i=0;i<729;i++) {
  s.dials=[i%9,Math.floor(i/9)%9,Math.floor(i/81)]
  if(!r.test(0,s))tally.push(s.dials)
}
assert.deepEqual(tally,[[7,5,2]])
s.dials=tally[0].slice().reverse()
assert.match(r.test(0,s),/双缺/)
s.dials=tally[0];assert(r.submit(s,0).solved);roundtrip()
see(1)
const routes=[]
function walk(nodes){
  if(nodes.length===5){
    if(r.waterRoute(nodes))routes.push(nodes)
    return
  }
  for(let i=1;i<10;i++)if(r.adjacent(nodes.at(-1),i)&&!nodes.includes(i))walk([...nodes,i])
}
walk([0])
assert.deepEqual(routes,[[0,1,4,6,8]])
s.route=[0,1,4,6,3];assert.match(r.test(1,s),/最后一步/)
s.route=routes[0];assert(r.submit(s,1).solved);roundtrip()
assert.deepEqual(r.nextSites(s),[2,3])
see(3)
// Restore the underpainting first. The instrument must remain available.
let order=permutations(range(4)).filter(a=>!r.joins(a).length)
assert.deepEqual(order,[[0,1,2,3]])
s.panels=order[0];assert.match(r.test(3,s),/组合字/)
s.panels=order[0];s.reading=1;assert(r.submit(s,3).solved);roundtrip()
assert.deepEqual(r.nextSites(s),[2])
see(2)
let skies=[]
for(let i=1;i<=24;i++)for(const bearing of ['west','east'])if(r.aligned(i,bearing))skies.push([i,bearing])
assert.deepEqual(skies,[[17,'west']])
;[s.day,s.bearing]=skies[0];assert(r.submit(s,2).solved);roundtrip()
see(4)
const networks=new Set()
let turns=0
for(let i=0;i<4**9;i++){
  const p=range(9).map(j=>(i>>(2*j))&3)
  const f=r.trace(p)
  if(!f.ok)continue
  turns++;networks.add(f.pipe.join(','))
}
assert.equal(networks.size,1,'Ambiguous passage network')
assert.deepEqual([...networks],[site.gate.mask.join(',')])
assert.equal(turns,2) // The only straight link has a half-turn symmetry.
assert(!r.trace(s.pipes).ok)
s.pipes=range(9).map(()=>0)
assert(r.test(4,s))
s.lifted=true;assert(r.submit(s,4).solved);roundtrip()
see(5)
for(let i=0;i<3;i++){
  const options=[]
  for(let choice=0;choice<3;choice++)for(let a=0;a<8;a++)for(let b=a+1;b<8;b++)
    if(r.argue(i,choice,[a,b]))options.push([choice,[a,b]])
  assert.equal(options.length,1)
  const [answer,cards]=options[0]
  assert.equal(r.argue(i,answer,cards.slice().reverse()),true)
  assert.equal(r.argue(i,answer,[cards[0],cards[0]]),false)
  ;[s.claims[i],s.proofs[i]]=options[0]
  assert(!r.submit(s,5).error)
  roundtrip()
}
assert.equal(s.solved.length,6)
s.turn=0;s.seal=true;s.title=1;roundtrip()
assert.throws(()=>r.restore(JSON.stringify({...r.fresh(),memory:[2]})))
for(const bad of ['{}','broken',' '.repeat(60001),JSON.stringify({...s,proofs:[null,[],[]]}),JSON.stringify({...s,solved:[5]}),JSON.stringify({...s,panels:[2,2,2,2]}),
  JSON.stringify({...s,day:3}),JSON.stringify({...s,links:['<img src=x>']}),JSON.stringify({...s,turn:4})]){
  assert.throws(()=>r.restore(bad))
}
console.log(JSON.stringify({tally,routes,skies,order,networks:[...networks],turns,report:s.links,restored:true}))
