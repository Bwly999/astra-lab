function overlay(ctx,app,cam,scene,P,pose,time){
  const {w,h,s,xy}=cam;
  const {l,state,mode,depth,world}=app;
  ctx.setTransform(app.ratio,0,0,app.ratio,0,0);ctx.clearRect(0,0,w,h);
  gulls(ctx,w,h,time,mode==='end'?18:8);
  if(mode==='end'){
    const q=Math.min(w,h),x=scene.bx,y=scene.by,S=scene.boatScale;
    halo(ctx,x+S*.61,y-S*.28,S*.47,'ffed93',.85);
    for(let i=0;i<8;i++){
      const a=(i-3.5)*.33,dist=q*.41;
      const t=clamp((app.endTime-i*.19)/2.4),r=mix(dist,S*.205,ease(t));
      const u=x+S*.61+r*sin(a),v=y-S*.28-r*cos(a);
      star2(ctx,u,v,(.4+.6*sin(time*2+i)**2)*q*.012,'#fff9be');
      halo(ctx,u,v,13,'ffe4a2',.62);
    }
    for(let i=0;i<4;i++){
      const k=mod(time*.19+i*.25,1);
      ctx.beginPath();ctx.ellipse(x,y+S*.041,S*(.75+k*.9),S*(.099+k*.12),0,0,TAU);
      ctx.strokeStyle=paint('ffefd2',.53*(1-k));ctx.lineWidth=.84;ctx.stroke();
    }
    return;
  }
  const glow=(p,c,r,f)=>{
    const [x,y,z]=xy(p);
    if(mode==='play'&&depth&&depth.depth(x,y)>z+.28)return;
    halo(ctx,x,y,s*r,c,f);
  };
  glow(scene.star,'ffe298',.88,.75);
  if(l.key&&!(state.bits&1))glow(dy(P[l.key],.71),'6bffe3',.63,.61);
  for(const j of scene.connections){
    if(mode!=='play')break;
    const [x,y,z]=xy(dy(j.a.mid,.062));
    if(depth&&depth.depth(x,y)>Math.max(z,xy(j.b.mid)[2])+.6)continue;
    halo(ctx,x,y,.66*s,'48fbd5',.42);
    star2(ctx,x,y,clamp(.123*s,4,11)*(1+.29*sin(time*3)),'#f8ffef');
    for(let i=0;i<4;i++){
      const v=mod(time*.52+i*.25,1);
      circle2(ctx,x+sin(i*7.4+v*2)*s*.26,y-v*s*.62,1.5*(1-v),paint('b1fff5',.9));
    }
  }
  if(mode!=='play')return;
  if(l.sundial&&!(state.bits&2)){
    const sh=shade(l,cam.k);
    const [x,y]=xy(sh.pole),[ex,ey]=xy(sh.shadow);
    // An etched overlay extends the physical shadow beyond a narrow platform.
    // This is a guide to the light, never an edge in the movement graph.
    ctx.save();ctx.setLineDash([2.6,4.1]);ctx.lineWidth=1.4;
    ctx.strokeStyle=paint('123055',.82);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();ctx.restore();
    circle2(ctx,ex,ey,4.2,paint('164260',.87),paint('ffe6ad',.91),1);
    if(sh.aligned)halo(ctx,ex,ey,s*.57,'ffce72',.7);
  }
  if(!app.moving()&&depth){
    const here=depth.out.find(t=>t.id===state.at);
    // If a facade hides the courier, show a thin line-of-sight locator.
    if(!here){
      const [x,y]=xy(dy(P[state.at],.52));
      circle2(ctx,x,y,11,paint('14334c',.76),'#fff5cd',1);
      star2(ctx,x,y,8,'#ff7257');
    }
    for(const dest of depth.out){
      if(dest.id===state.at||!dest.reachable)continue;
      const {x,y}=dest.hit;
      if(app.focus===dest.id||app.hintAt===dest.id||app.hover===dest.id){
        const bright=app.hintAt===dest.id;
        const d=clamp(s*.34,12,29)+sin(time*3.6)*1.73;
        ctx.save();ctx.beginPath();ctx.ellipse(x,y,d,d*.68,0,0,TAU);
        ctx.lineWidth=2.4;ctx.strokeStyle=paint('105867',.76);ctx.stroke();
        ctx.lineWidth=1.1;ctx.strokeStyle=paint('fff7ca',.95);ctx.stroke();
        if(bright){
          const h=y-d-7-3*sin(time*2.7);
          path2(ctx,[[x-8,h-9],[x,h],[x+8,h-9]],'#fff6c5','#13415a',1.4);
        }
        ctx.restore();
      }else if(dest.id!=='O'&&dest.id!==l.key&&dest.id!==l.sundial?.[0]&&!l.switches.includes(dest.id)){
        const radius=clamp(s*.05,2.25,4.4);
        circle2(ctx,x,y,radius,'#237f81','#fff4cb',.96);
      }
    }
  }
  for(const event of app.flares){
    const q=clamp((performance.now()-event.time)/event.duration),[x,y]=event.at;
    if(event.fail){
      circle2(ctx,x,y,6+ease(q)*15,null,paint('bc432b',1-q),2);
    }else{
      for(let i=0;i<10;i++){
        const a=i*TAU/10+.16,r=(.3+i%4*.22)*ease(q)*s;
        star2(ctx,x+cos(a)*r,y+sin(a)*r*.72-q*s*.38,(1-q)*6,paint('fff1ba',1-q*.63));
      }
    }
  }
  app.flares=app.flares.filter(e=>performance.now()-e.time<e.duration);
}
function finalScene(M,cam,t){
  const {w,h,from2}=cam,q=Math.min(w,h),S=q*(cam.portrait?.377:.275),scale=S/cam.s;
  const x=w*.492+sin(t*.26)*q*.032,y=h*(cam.portrait?.665:.696)+2*sin(t*1.7);
  const boat=from2(x,y,0),out=[],a=yaw(cam.k)+.128*sin(t*.53);
  const at=(v)=>add(boat,rotate(mul(v,scale),a));
  out.push(item(M.skiff,boat,a,scale));
  out.push(item(M.tern,at([.465,.177,.098]),a+.24,scale*.381));
  out.push(item(M.iris,at([.676,.446,0]),a+t*.46,scale*.325,.29));
  return {out,bx:x,by:y,boatScale:S};
}
