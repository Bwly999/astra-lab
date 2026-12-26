'use strict';
const assert = require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const body=['logic','levels'].map(f=>readFileSync(join(__dirname,'../src',f+'.js'),'utf8')).join('\n');
const {levels,state0,solve,choices,stateKey,graph,locations,seam,shade,norm,sub,TOL}=
  new Function(body+'\nreturn {levels,state0,solve,choices,stateKey,graph,locations,seam,shade,norm,sub,TOL}')();
const report=[];
for(const [i,l] of levels.entries()){
  const todo=[state0(l)],prev=new Map([[stateKey(todo[0]),[]]]),wins=[],walked=new Set();
  for(const s of todo){
    if(s.at==='O'){wins.push(stateKey(s));continue;}
    const g=graph(l,s);
    for(const [a,row] of Object.entries(g)){
      for(const b of row)assert(g[b].includes(a));
    }
    for(const [name,next] of choices(l,s)){
      if(name==='go')walked.add([s.at,next.at].sort().join(''));
      const k=stateKey(next);
      if(!prev.has(k)){prev.set(k,[]);todo.push(next);}
      prev.get(k).push(stateKey(s));
    }
  }
  assert(wins.length,'unreachable exit');
  const safe=new Set(wins);
  for(const s of safe)for(const p of prev.get(s))safe.add(p);
  assert.equal(safe.size,prev.size,'found a soft lock without reset');
  const path=solve(l);
  assert(path && path.at(-1).at==='O');
  const required=(l.key?1:0)|(l.sundial?2:0);
  for(const s of todo.filter(s=>s.at==='O'))assert.equal(s.bits,required);
  if(l.sundial){
    assert.equal([0,1,2,3].filter(k=>shade(l,k).aligned).length,1);
    for(const k of [0,1,2,3])assert(!shade(l,k+.1).aligned);
  }
  let aligned=0,rejected=0;
  for(const e of l.edges){
    assert(walked.has([e.a,e.b].sort().join('')),'unusable edge '+e.a+e.b);
    let fits=0;
    for(let r=0;r<=(l.arms.length?1:0);r++){
      const P=locations(l,r);
      if(!e.u){
        const d=sub(P[e.a],P[e.b]);assert(Math.abs(Math.hypot(d[0],d[2])-1)<1e-6&&Math.abs(d[1])<.41);
        continue;
      }
      for(let t=0;t<=1;t++)for(let k=0;k<4;k++){
        const j=seam(l,P,e,k,t,r);
        assert(norm(sub(j.a.mid,j.b.mid))>2);
        if(j.aligned){
          assert(j.error<1e-6);fits++;aligned++;
          for(const delta of [-.05,-.02,.02,.05]){
            assert(!seam(l,P,e,k+delta,t,r).aligned);rejected++;
          }
          assert(seam(l,P,e,k+.001,t,r).error<TOL);
        }else{
          const s={k,t,r,bits:3};
          assert(!graph(l,s)[e.a].includes(e.b));rejected++;
        }
        if(e.lock)assert(!graph(l,{k,t,r,bits:0})[e.a].includes(e.b));
      }
    }
    if(e.u)assert.equal(fits,l.arms.length&&!l.arms.some(([id])=>id===e.a||id===e.b)?2:1);
  }
  report.push({station:i+1,shortest:path.length,states:prev.size,solvable:safe.size,aligned,rejected});
}
console.table(report);
console.log('All stations passed. Reachable states:',report.reduce((x,row)=>x+row.states,0),
  '| bad bridge poses rejected:',report.reduce((x,row)=>x+row.rejected,0));
