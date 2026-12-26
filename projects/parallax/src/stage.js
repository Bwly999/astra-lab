function cameraFor(l,world,P,k,t,w,h,mode,elapsed,zoom=1){
  const title=mode==='title',ending=mode==='end',portrait=w<h*.88,compact=h<510&&!portrait;
  const eye=basis(k,t);
  const points=Object.values(P),center3=[0,1,2].map(i=>(Math.min(...points.map(p=>p[i]))+Math.max(...points.map(p=>p[i])))/2);
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  const include=(p,gap=0)=>{
    const [x,y]=project(sub(p,center3),eye);
    left=Math.min(left,x-gap);right=Math.max(right,x+gap);
    bottom=Math.min(bottom,y-gap*.55);top=Math.max(top,y+gap*.8);
  };
  for(const [id,p] of Object.entries(P)){
    include(p,.794);
    include(dy(p,id==='O'?1.95:id===l.key?1.07:id==='S'?1.03:.72),.34);
    include(dy(p,-.304),.611);
  }
  for(const [x,y,z,s] of world.decor.domes){include([x,y+1.79*s,z],.28);include([x,y,z],.58*s);}
  for(const [x,y,z,s] of world.decor.groves){include([x,y+.78*s,z],.61*s);}
  for(const q of world.bounds)include(q,.218);
  if(l.sundial)include(shade(l,k).tip,.35);
  let cx=w*.5,cy=h*(portrait?.49:compact?.471:.462),maxW=w*(portrait?.919:.858),maxH=h*(portrait?.641:compact?.675:.706);
  if(title){
    cx=portrait?w*.5:w*.691;cy=h*(portrait?.506:.503);
    maxW=w*(portrait?.95:.566);maxH=h*(portrait?.506:.867);
  }
  if(ending){
    cx=w*.5;cy=h*.495;maxW=w*.82;maxH=h*.56;
  }
  const s=Math.min(maxW/(right-left),maxH/(top-bottom))*zoom;
  const center=add(center3,add(mul(eye.right,(right+left)*.5),mul(eye.up,(bottom+top)*.5)));
  const xy=p=>{
    const [x,y,d]=project(sub(p,center),eye);return [cx+x*s,cy-y*s,d];
  };
  const from2=(x,y,z)=>add(center,add(add(mul(eye.right,(x-cx)/s),mul(eye.up,(cy-y)/s)),mul(eye.front,z)));
  return {s,k,t,eye,center,focus:center3,w,h,cx,cy,floorY:world.floor-1.4,xy,from2,portrait};
}
function drawList(l,world,M,P,s,cam,pose,clock,mode,r){
  const {k,t}=cam,out=[item(world.fixed)],ports=new Map(),portal=P.O;
  const seen=new Set(),connections=[];
  animateFittings(out,world.fittings,M,clock,r);
  for(const [id,pivot,turn] of l.arms)out.push(item(world.arm,P[id],r*turn*PI/2));
  for(const e of l.edges){
    const locked=(s.bits&e.lock)!==e.lock;
    if(e.u){
      const j=seam(l,P,e,k,t,r),active=j.aligned&&!locked;
      if(active)connections.push(j);
      for(const [id,side,q] of [[e.a,e.u,j.a],[e.b,e.v,j.b]]){
        const key=id+side;
        if(!ports.has(key)||active)ports.set(key,{dir:q.dir,p:P[id],active});
      }
    }
    if(locked){
      const key=e.u?e.b:e.a;
      const d=e.u?DIR[e.v]:unit([P[e.b][0]-P[e.a][0],0,P[e.b][2]-P[e.a][2]]);
      if(!seen.has(key)){
        seen.add(key);
        out.push(item(world.gate,add(P[key],mul(d,.391)),Math.atan2(d[0],d[2])));
      }
    }
  }
  for(const {p,dir,active} of ports.values())out.push(item(world.ports[+active],p,Math.atan2(dir[0],dir[2])));
  for(const id of l.switches)out.push(item(world.floorLight,dy(P[id],.094),0,.914));
  if(l.key&&!(s.bits&1))out.push(item(world.key,dy(P[l.key],.71+.045*sin(clock*2)),yaw(k)+.53*sin(clock*1.57)));
  if(l.sundial){
    const sh=shade(l,k),q=sub(sh.shadow,sh.pole),a=Math.atan2(q[0],q[2]);
    // The pointer lies on the dial only when the rotating shadow is nearby.
    if(norm(sub(sh.shadow,sh.p))<.46){
      out.push(item(world.needle,sh.pole,a,norm(q)));
    }
    if(s.bits&2)out.push(item(world.floorLight,dy(sh.p,.092),0,.85));
  }
  const star=dy(portal,.948+.039*sin(clock*1.77));
  out.push(item(M.meridian,portal,yaw(k)+.207*sin(clock*.41)));
  out.push(item(M.iris,star,yaw(k)+clock*.6,1,.08));
  if(pose.size>0){
    out.push(item(M.tern,pose.p,pose.a,pose.size,pose.glow||0));
    if(mode==='play'&&pose.idle)out.push(item(world.floorLight,dy(pose.p,.006),0,1.06+.029*sin(clock*2)));
  }
  const w=cam.w,h=cam.h,portrait=cam.portrait;
  const bx=w*(mode==='title'&&!portrait?.345:.104)+Math.min(w,h)*sin(clock*.064)*.036;
  const by=h*(mode==='title'&&!portrait?.777:.766);
  const boat=cam.from2(bx,by+.95*sin(clock*1.61),-6.7);
  out.push(item(M.skiff,boat,yaw(k)+.43+.056*sin(clock*.62),Math.min(w,h)*.067/cam.s,.092));
  return {out,star,connections,boat,bx,by};
}
function walkHeight(l,id){
  if(l.switches.includes(id))return .151;
  if(l.key===id)return .179;
  if(l.sundial?.[0]===id)return .095;
  return .025;
}
function crossing(l,P,start,end,frac,r){
  const a=P[start],b=P[end],e=l.edges.find(e=>e.a===start&&e.b===end||e.a===end&&e.b===start);
  const h0=walkHeight(l,start),h1=walkHeight(l,end);
  let p,heading;
  if(e.u){
    const fwd=e.a===start;
    const exit=socket(l,P,start,fwd?e.u:e.v,r),entry=socket(l,P,end,fwd?e.v:e.u,r);
    heading=exit.dir;
    // A teleport on the eye ray changes physical depth without a pixel jump.
    p=frac<.5?lerp(a,exit.mid,frac*2):lerp(entry.mid,b,frac*2-1);
  }else{
    heading=sub(b,a);p=lerp(a,b,frac);
    const h=b[1]-a[1];
    if(h>.05)p[1]=mix(a[1],b[1],clamp((frac-.082)/.418));
    if(h<-.05)p[1]=mix(b[1],a[1],clamp((1-frac-.082)/.418));
  }
  const lift=abs(sin(frac*PI*3))*.077+sin(frac*PI)*.053;
  return {p:dy(p,lift+mix(h0,h1,frac)),a:Math.atan2(-heading[2],heading[0]),size:1,idle:false};
}
