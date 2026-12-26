// Sample deliberate off-centre touches along the full walkthrough. Never call
// the destination handler with a supplied node id. Use the actual pick routine.
'use strict';
const assert=require('node:assert/strict');
const {levels,buildWorld,locations,cameraFor,targets,pick,state0,solve}=require('./scene.cjs');
let accepted=0;
for(const [w,h] of [[390,844],[320,568],[568,320],[844,390],[1280,800]]){
  let landings=0;
  for(const [i,l] of levels.entries()){
    const world=buildWorld(l,i),route=solve(l);let state=state0(l);
    for(let j=0;j<route.length;){
      let target=route[j++];
      if(target.action==='go'){
        while(j<route.length&&route[j].action==='go'&&target.bits===state.bits&&target.at!==l.sundial?.[0])target=route[j++];
        const P=locations(l,state.r),cam=cameraFor(l,world,P,state.k,state.t,w,h,'play',0);
        const depth=targets(l,world,P,state,cam),node=depth.out.find(q=>q.id===target.at);
        assert(node,'destination is not visible');landings++;
        for(let radius=1;radius<=4;radius++)for(let k=0;k<16;k++){
          const x=node.hit.x+Math.cos(k*Math.PI/8)*radius,y=node.hit.y+Math.sin(k*Math.PI/8)*radius;
          assert.equal(pick(depth,cam,x,y,state.at),target.at,'station '+(i+1)+' from '+state.at+' at '+w+' × '+h);
          accepted++;
        }
      }
      state=target;
    }
  }
  console.log(w+' × '+h,'·',landings,'landings · passed 16 directions at 1–4 CSS px');
}
console.log(accepted,'offset samples accepted.');
