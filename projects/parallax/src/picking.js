// A small CPU depth buffer keeps picking independent of GPU readback,
// antialiasing, CSS scale and device pixel ratio. Cache it while the camera rests.
function depthGrid(cam,meshes){
  const step=21,span=19,W=span*step+1,H=W,half=span*step/2;
  const zbuf=new Float32Array(W*H).fill(-100);
  const {right,up,front}=cam.eye;
  for(const m of meshes){
    const v=m.mesh.v,C=cos(m.a),S=sin(m.a),p=sub(m.p,cam.center);
    const basis3=d=>[(C*d[0]-S*d[2])*m.size,d[1]*m.size,(S*d[0]+C*d[2])*m.size,dot(p,d)];
    const A=basis3(right),B=basis3(up),D=basis3(front);
    const product=(j,V)=>v[j]*V[0]+v[j+1]*V[1]+v[j+2]*V[2]+V[3];
    for(let i=0;i<v.length;i+=30){
      const x=product(i,A)*step+half,y=product(i,B)*step+half,z=product(i,D);
      const x1=product(i+10,A)*step+half,y1=product(i+10,B)*step+half,z1=product(i+10,D)-z;
      const x2=product(i+20,A)*step+half,y2=product(i+20,B)*step+half,z2=product(i+20,D)-z;
      const ax=x1-x,ay=y1-y,bx=x2-x,by=y2-y,det=ax*by-ay*bx;
      if(abs(det)<1e-6)continue;
      const x0=Math.max(0,Math.ceil(Math.min(x,x1,x2))),xe=Math.min(W-1,Math.floor(Math.max(x,x1,x2)));
      const y0=Math.max(0,Math.ceil(Math.min(y,y1,y2))),ye=Math.min(H-1,Math.floor(Math.max(y,y1,y2)));
      for(let j=y0;j<=ye;j++)for(let k=x0;k<=xe;k++){
        const u=((k-x)*by-(j-y)*bx)/det,t=((j-y)*ax-(k-x)*ay)/det;
        if(u<-.0001||t<-.0001||u+t>1.0001)continue;
        const id=j*W+k;
        zbuf[id]=Math.max(zbuf[id],z+z1*u+z2*t);
      }
    }
  }
  return (x,y)=>zbuf[Math.round((x-cam.cx)/cam.s*step+half)+W*Math.round((cam.cy-y)/cam.s*step+half)]??-100;
}
function targets(l,world,P,s,cam,buffer=null,includeActor=true){
  const meshes=[item(world.fixed),...l.arms.map(([id,p,turn])=>item(world.arm,P[id],s.r*turn*PI/2))];
  const depth=buffer||depthGrid(cam,meshes);
  const routes=paths(l,s),out=[];
  for(const id in P){
    const pts=[];
    const mid=cam.xy(dy(P[id],walkHeight(l,id)));
    const put=(p,priority=0)=>{
      const [x,y,d]=cam.xy(p);
      if(depth(x,y)<d+.106)pts.push({x,y,d,priority});
    };
    const h=walkHeight(l,id);
    put(dy(P[id],h));
    if(id==='O')put(dy(P[id],.93),1);
    if(id===l.key&&!(s.bits&1))put(dy(P[id],.68),1);
    if(includeActor&&id===s.at)put(dy(P[id],.54),1);
    for(const [x,z] of [[-.22,0],[.22,0],[0,.22],[0,-.22],[-.22,-.22],[-.22,.22],[.22,.22],[.22,-.22]]){
      put(move(P[id],x,h,z),2);
    }
    if(pts.length){
      const [hit]=pts;
      out.push({id,pts,hit,mid,reachable:!!routes[id]});
    }
  }
  return {out,depth};
}
function pick(hit,cam,x,y,at){
  let best=Infinity,chosen=null;
  for(const node of hit.out){
    for(const p of node.pts){
      const d=Math.hypot(x-p.x,y-p.y),size=Math.max(Math.min(22,cam.s*.57),cam.s*(p.priority===1?.52:.395));
      const score=d+cam.s*(p.priority===2?.09:p.priority===1?.036:0)-clamp(p.d,-8,8)*.015;
      if(d>size||score>=best)continue;
      if(d>cam.s*.25&&hit.depth(x,y)>p.d+.56&&p.priority!==1)continue;
      best=score;chosen=node.id;
    }
  }
  return chosen;
}
// Collapse only the straight walking part of a hint, stopping at the first
// state-changing landing. In particular a route out to a seal and back
// must never suggest the return landing before the seal has been taken.
function nextHint(l,s,visible,allow){
  let route=solve(l,s);
  if(!route?.length)return null;
  if(route[0].action==='go'&&!visible(route[0].at)){
    route=solve(l,s,allow);
    if(!route?.length)return null;
  }
  if(route[0].action!=='go')return route[0];
  let hint=route[0];
  for(const step of route){
    if(step.action!=='go')break;
    if(step.at!==s.at&&visible(step.at))hint=step;
    if(step.bits!==s.bits||step.at===l.sundial?.[0])break;
  }
  return hint;
}
function poseVisibility(l,world,w,h){
  const cache=new Map();
  return (s,action,next)=>{
    if(action!=='go')return true;
    const key=[s.k,s.t,s.r,s.bits&1].join('/');
    if(!cache.has(key)){
      const P=locations(l,s.r),cam=cameraFor(l,world,P,s.k,s.t,w,h,'play',0);
      const map=targets(l,world,P,s,cam,null,false);
      cache.set(key,new Set(map.out.filter(q=>pick(map,cam,q.hit.x,q.hit.y,s.at)===q.id).map(q=>q.id)));
    }
    return cache.get(key).has(next.at);
  };
}
