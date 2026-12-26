// Navigation integration test. The only placement is at a world's normal
// spawn at the start of a trip. Camera deltas, analogue pressure and the
// actual movement integrator are used for the entire rest of that trip.
()=>{
 const a=testLab,{P,V,worlds,gates,input,navigation}=a;
 const dt=1/30,wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
 const results=[],issues=[],coverage=new Set();
 let ticks=0;
 navigation.silent();
 function step(yaw,pitch,pressure){
   input.lookX=wrap(P.yaw-yaw);input.lookY=P.pitch-pitch;input.y=pressure;
   a.advance(dt);ticks++;
   if(![...P.p.toArray(),...P.v.toArray(),P.yaw,P.pitch,P.scale].every(Number.isFinite))throw Error('invalid pose');
 }
 function go(target){
   const w=worlds[P.id];
   for(let j=0;j<600;j++){
     const d=target.clone().sub(P.p);
     if(!w.float)d.y=0;
     const dist=d.length();
     if(dist<.088&&Math.hypot(P.v.x,P.v.z)<.46)return;
     const yaw=Math.atan2(-d.x,-d.z);
     const pitch=w.float?Math.atan2(d.y,Math.hypot(d.x,d.z)):0;
     step(yaw,pitch,Math.min(1,dist*1.06));
     if(P.id!==w.id)throw Error('unexpected portal en route to '+target.toArray());
   }
   throw Error('stalled before '+target.toArray());
 }
 function travel(g){
   if(P.id!==g.w.id)throw Error('wrong departure world');
   // Known clear aisles, including walking all the way along the bent carpet.
   if(P.id===3){
     go(V(0,1.61,P.p.z));
     go(V(0,1.61,g.at.z<0?-13.7:4.51));
   }else{
     const hub=[[0,1.61,1.52],[0,1.61,1.85],[0,3.2,3.76],null,[0,1.61,2.5],[0,1.61,2.85]];
     go(V(...hub[P.id]));
   }
   const normal=V(0,0,1).applyQuaternion(g.qLocal);
   const start=g.at.clone().addScaledVector(normal,g===g.w.lens?2.66:1.73);
   if(!g.w.float)start.y=g.w.eye;
   go(start);
   for(let j=0;j<350;j++){
     step(g.yaw,0,1);
     const reached=P.id!==g.w.id||g.dest.w===g.w&&a.gateLocal(g.dest,P.p).length()<2.18;
     if(reached){
       if(P.id!==g.dest.w.id||a.gateLocal(g.dest,P.p).length()>2.2)throw Error('wrong exit from '+g.id);
       coverage.add(g.id);
       // Walk out fully before turning back, in particular through the
       // miniature lens, where speed changes along the optical axis.
       for(let k=0;k<116&&a.gateLocal(g.dest,P.p).z<1.15;k++)step(g.dest.yaw+Math.PI,0,1);
       step(P.yaw,0,0);return;
     }
   }
   throw Error('failed to enter '+g.id)
 }
 function start(id){
   a.fullResetUI();a.pose(id,...worlds[id].spawn);ticks=0;
 }
 function trip(from,to,forced){
   start(from);const itinerary=[];navigation.select(to);
   try{
     if(forced){itinerary.push(forced.id);travel(forced)}
     else{
       while(P.id!==to){
         const g=navigation.pathGoal();
         if(!g||itinerary.length>=6)throw Error('missing navigation or cycle');
         itinerary.push(g.id);travel(g)
       }
     }
     if(P.id!==to)throw Error('wrong destination');
     results.push({from,to,via:itinerary,ticks})
   }catch(e){issues.push({from,to,via:itinerary,error:String(e),pose:a.current()})}
 }
 for(let i=0;i<6;i++)for(let j=0;j<6;j++)if(i!==j)trip(i,j);
 const pairs=results.length;
 for(const g of Object.values(gates))if(!coverage.has(g.id))trip(g.w.id,g.dest.w.id,g);
 return {orderedPairs:pairs,simulatedTrips:results.length,distinctDirections:coverage.size,issues,results};
}
