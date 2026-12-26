'use strict';
const assert=require('node:assert/strict');
const {levels,buildWorld,locations,cameraFor,targets,pick,state0,choices,stateKey,paths,land,nextHint,poseVisibility}=require('./scene.cjs');
let total=0;
for(const [i,l] of levels.entries()){
  const w=390,h=844,world=buildWorld(l,i),seed=state0(l),todo=[seed],seen=new Set([stateKey(seed)]);
  const visibleStep=poseVisibility(l,world,w,h),routes=new Map(),buffers=new Map();
  for(const s of todo){
    for(const [,to] of choices(l,s)){
      if(!seen.has(stateKey(to))){todo.push(to);seen.add(stateKey(to));}
    }
    if(s.at==='O')continue;
    const P=locations(l,s.r),cam=cameraFor(l,world,P,s.k,s.t,w,h,'play',0),key=[s.k,s.t,s.r].join('/');
    const map=targets(l,world,P,s,cam,buffers.get(key));
    buffers.set(key,map.depth);
    const visible=id=>map.out.some(q=>q.id===id&&q.reachable&&pick(map,cam,q.hit.x,q.hit.y,s.at)===id);
    const hint=nextHint(l,s,visible,(a,action,b)=>action!=='go'||(a===s?visible(b.at):visibleStep(a,action,b)));
    assert(hint,'missing hint at '+stateKey(s));
    let after=hint;
    if(hint.action==='go'){
      assert(visible(hint.at)&&s.at!==hint.at,'invisible or zero-length hint');
      after=s;
      for(const at of paths(l,s)[hint.at])after=land(l,{...after,at});
    }
    routes.set(stateKey(s),stateKey(after));
  }
  let longest=0;
  for(const s of todo){
    let k=stateKey(s);const local=new Set();
    while(routes.has(k)){
      assert(!local.has(k),'station '+(i+1)+' hint loop at '+k+' from '+[...local].join(' -> '));
      local.add(k);k=routes.get(k);
    }
    assert(k.startsWith('O/'),'unreachable hint state '+k);
    longest=Math.max(longest,local.size);
  }
  console.log('Station',i+1,'·',todo.length,'states · at most',longest,'hints to exit');total+=todo.length;
}
console.log('Every hint sequence terminates. States:',total);
