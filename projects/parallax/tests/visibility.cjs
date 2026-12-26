'use strict';
const assert=require('node:assert/strict');
const {levels,buildWorld,locations,cameraFor,targets,pick,state0,choices,stateKey,paths}=require('./scene.cjs');
for(const [width,height] of [[390,844],[1366,768],[320,568],[844,390]]){
  let total=0;
  for(const [i,l] of levels.entries()){
    const world=buildWorld(l,i),start=state0(l);
    const todo=[start],prev=new Map([[stateKey(start),[]]]),safe=new Set(),cache=new Map(),buffers=new Map();
    const targetsFrom=s=>{
      const key=[s.k,s.t,s.r,s.bits&1,s.at].join('-');
      if(!cache.has(key)){
        const P=locations(l,s.r),cam=cameraFor(l,world,P,s.k,s.t,width,height,'play',0);
        const geometryKey=[s.k,s.t,s.r].join('-');
        const mapping=targets(l,world,P,s,cam,buffers.get(geometryKey));
        buffers.set(geometryKey,mapping.depth);
        const ids=mapping.out.filter(q=>pick(mapping,cam,q.hit.x,q.hit.y,s.at)===q.id).map(q=>q.id);
        cache.set(key,ids);
      }
      return cache.get(key);
    };
    for(const s of todo){
      const id=stateKey(s);
      if(s.at==='O'){safe.add(id);continue;}
      const ids=targetsFrom(s);
      if(s===start)assert(ids.includes('S'),'hidden start '+(i+1));
      for(const [a,next] of choices(l,s)){
        if(a==='go'&&!ids.includes(next.at))continue;
        const nextId=stateKey(next);
        if(!prev.has(nextId)){prev.set(nextId,[]);todo.push(next);}
        prev.get(nextId).push(id);
      }
    }
    for(const k of safe)for(const id of prev.get(k))safe.add(id);
    assert.equal(safe.size,prev.size,'blocked by occlusion at station '+(i+1));
    total+=safe.size;
  }
  console.log(width+'x'+height+' · '+total+' states safe with depth-tested destinations');
}
