// White-box diagnostics injected by the test runner ONLY. The production
// HTML contains neither an automation API nor a scripted path.
let cueAt=0;
const sfx=[];
window.testLab={
  traceStart(n){
    cueAt=n;sfx.push([n,'start',0]);
    for(const fn of ['region','cross','shutter','foot']){
      const original=audioEngine[fn].bind(audioEngine);
      audioEngine[fn]=(...args)=>{sfx.push([cueAt,fn,...args]);return original(...args)}
    }
  },
  traceSet(n){cueAt=n},traceEvents(){return sfx},

  P,worlds,gates,keys,input,canvas,paths:()=>({visited,photos:photos.map(Boolean),history:history.length,roll:roll.length,state,tally:tally(),finished:finished(),voice:audioEngine?.ctx.state,issue:soundIssue}),
  advance(dt){while(dt>1e-6){const f=Math.min(.04,dt);advance(f);dt-=f}updateHUD()},
  pose(id,x,y,z,yaw=0,pitch=0){setPose(id,[x,y,z,yaw,pitch]);updateCamera(.3)},
  draw(){updateCamera(.05);draw(worlds[P.id]);updateHUD();return {passes:passCount,tris:triangleCount,mem:renderer.info.memory}},
  picture(){pendingShot=true;draw(worlds[P.id]);expose();updateHUD()},
  walk:step,shootability,cameraScale,resolveMotion,crossGate,returnOne,gateLocal,chart,basis,V,Q,lensPose,
  aimAt(point){let d=point.clone().sub(cam.position).applyQuaternion(basis(P.id,P.p.z).invert()).normalize();P.yaw=atan2(-d.x,-d.z);P.pitch=Math.asin(d.y);updateCamera(.25)},
  get now(){return sceneTime},get finalTime(){return finishedAt},
  current:()=>({id:P.id,pos:P.p.toArray(),yaw:P.yaw,pitch:P.pitch,scale:P.scale,ready:shootability().ready,reason:shootability().reason,vel:P.v.toArray(),sceneTime,light:qualityLow}),
  bench(count=3){let start=performance.now();for(let n=0;n<count;n++){this.draw();renderer.getContext().finish()}const buf=new Uint8Array(4);renderer.getContext().readPixels(0,0,1,1,renderer.getContext().RGBA,renderer.getContext().UNSIGNED_BYTE,buf);return (performance.now()-start)/count},
  startPlaying,renew,refreshWorldState,announceArea,showPage,resetPlace,returnHome,goalDescription,fullResetUI,requestedShot,expose,renderPass,get cam(){return cam},get renderer(){return renderer},loadProgress,follow:()=>follow,
  captures:()=>photos.map(x=>x?x.url.length:0),
  stage(t){sceneTime=t;advance(0);updateCamera(.4)},
  topology(){return Object.fromEntries(Object.values(gates).map(g=>[g.id,[g.to,g.w.id,g.dest.w.id]]))},
  perf(yes){if(qualityLow!==yes)toggleQuality()},
  cameraTest(id,at,theta=0,phi=0){
    const g=gates[id],to=g.dest,m=V(...at),p=m.clone().applyQuaternion(g.qLocal).add(g.at);
    this.pose(g.w.id,...p.toArray(),g.yaw+theta,phi);
    mapView(g,cam,viewCam);
    crossGate(g,p);
    updateCamera(.5);
    return [cam.position.distanceTo(viewCam.position),cam.quaternion.angleTo(viewCam.quaternion)];
  }
};
// Test-only playback fast path. Simulation, photo rendering and game inputs
// remain unchanged. Nonessential frames are skipped only during preflight.
window.testLab.preflight=function(dt,preview){
  if(!document.hidden&&(state!=='menu'||dirty)){
    advance(dt);
    const shutter=pendingShot;
    if(preview||shutter)draw(state==='title'?worlds[0]:nowWorld());
    dirty=false;
    if(shutter&&state==='play')expose();
    updateHUD();
    if(state==='play'&&finishedAt>=0&&sceneTime-finishedAt>2.97){finishedAt=-1;openPanel('ending')}
  }
  if(preview)return [this.current(),this.paths(),passCount,triangleCount]
}
window.testLab.Soundscape=Soundscape;
window.testLab.navigation={
  nextGate,insideGate,pathGoal,
  silent(){if(audioEngine){audioEngine.ctx.close().catch(()=>{});audioEngine=null}},
  // Synthetic album states for the guidance test. Never used during recording.
  fixture(mask){
    photos=worlds.map((w,id)=>(mask & (1<<id))?{id,spawn:[...w.spawn]}:null);
    follow=-1;
    refreshWorldState();
  },
  select(id){follow=id},directed(){return goalDescription(shootability())}
};
