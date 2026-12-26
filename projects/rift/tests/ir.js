'use strict'
const fs=require('node:fs'),ok=require('node:assert/strict'),G=require('../src/generate')
const R=require('../src/rift'),V=require('../src/view'),E=require('../src/export')
const stats={scenes:0,packed:0,fallback:0,cells:0,comparisons:0,invalidRejected:0,errors:0}
const u=G.rng(313115)
function check(ir){
  stats.scenes++
  const snapshot=JSON.stringify(ir)
  const a=R.compact(ir),b=R.pack(ir),m=R.parse(a),q=R.parse(b)
  ok.equal(R.compact(b),a)
  ok.equal(R.pack(b),b)
  ok.equal(JSON.stringify(ir),snapshot)
  ok(b.length<=a.length)
  ok.deepEqual(m.rows.map(t=>t[0]),q.rows.map(t=>t[0]))
  if(Object.hasOwn(JSON.parse(b),'p'))stats.packed++
  else stats.fallback++
  for(const [i,row] of m.rows.entries()){
    const input=row.slice(1),decoded=q.rows[i].slice(1)
    stats.cells+=input.length
    for(const [j,c] of input.entries()){
      const v=decoded[j]
      if(!c)ok.equal(v,null)
      else ok.deepEqual([...v.slice(0,3),v[3]??1],[...c.slice(0,3),c[3]??1])
    }
    ok.deepEqual(R.inspect(input,...m.at),R.inspect(decoded,...q.at));stats.comparisons++
  }
  if(stats.scenes<16){
    ok.equal(V.svg(a),V.svg(b))
    ok.equal(E.svg(a),E.svg(b))
  }
}
for(const d of [...G.builtins,G.stress()])check(d)
for(let i=0;i<1200;i++){
  const m=[1,2,4,6,12,32,64][i%7],f=[1,1,1,10,100,1000,1e6,1e7][Math.floor(i/7)%8]
  const g=Array.from({length:m},(_,j)=>V.id(j)),rows=[]
  for(let a=0;a<1+i%4;a++){
    const cells=G.sample(13007+i*4+a,m,G.families[i%8],(i%3)*.6)
    for(const c of cells)if(c){
      for(let x=0;x<3;x++)c[x]=c[x]/f
      if(u()<.35)c.pop()
    }
    rows.push(['项目 '+a,...cells])
  }
  check({v:1,g,rows,at:[4/f,Math.floor(u()*m)],focus:i%rows.length,axis:['rank','linear','auto','log','window'][i%5],view:Object.keys(V.names)[Math.floor(i/11)%6]})
}
const mini={v:1,g:['X'],rows:[['ok',[0,0,1]]]}
for(const special of [null,[0,1/3,1],[0,1e-8,1],[-1e6,-.000001,1e6,1e6],[999999,1e6,1e6,1e6]])check({...mini,rows:[['X',special]]})
for(const obj of [{v:2},{g:[]},{focus:1},{focus:-1},{axis:'elastic'},{view:'wat'},{at:[-1,0]},{at:[0,1]},{rows:[['x',[0,2,1]]]},{rows:[['x',[0,0,1,0]]]},{rows:[['x',1]]},{p:null},{p:[]},{p:[10,0,0,1]},{p:[3,0,1,1]},{p:[1,1,1,1],rows:[['X',1.5]]},{p:[1,1,1,1],rows:[['X',-1]]},{p:[1,1,1,1],rows:[['X',1e16]]},{p:[1,1,1,1],rows:[['X',1000001]]}]){
 ok.throws(()=>R.parse({...mini,...obj}));stats.invalidRejected++
}
const safe={...mini,title:'<h1> & "x"',rows:[['=2+3',[1,2,3]]]}
ok(E.csv(V.compile(safe)).includes("'=2+3"))
ok(!E.svg(safe).includes('<h1>'))
fs.writeFileSync('results/ir.json',JSON.stringify(stats,null,2)+'\n')
console.log(stats)
