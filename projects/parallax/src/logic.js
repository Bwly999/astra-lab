// PARALLAX | Tide geometry. The shader, hit tests, solver and walk animation
// use this single orthographic basis. Y points up. A tile is one unit wide.
const PI=Math.PI, TAU=PI*2, sin=Math.sin, cos=Math.cos, abs=Math.abs;
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t), mod=(x,n)=>((x%n)+n)%n;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,f)=>a.map(x=>x*f), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>Math.hypot(...a), unit=a=>mul(a,1/(norm(a)||1)), lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rotate=(p,q)=>[cos(q)*p[0]+sin(q)*p[2],p[1],-sin(q)*p[0]+cos(q)*p[2]];
const Y=[0,1,0],X=[1,0,0],Z=[0,0,1],O=[0,0,0];
const DIR={e:X,w:[-1,0,0],s:Z,n:[0,0,-1]};
const yaw=k=>PI/4+k*PI/2, pitch=t=>mix(Math.atan(Math.SQRT1_2),Math.atan(Math.SQRT2),t);
function basis(k,t){
  const a=yaw(k),p=pitch(t);
  const right=[cos(a),0,-sin(a)],front=[sin(a)*cos(p),sin(p),cos(a)*cos(p)];
  return {right,up:cross(front,right),front};
}
const project=(p,b)=>[dot(b.right,p),dot(b.up,p),dot(b.front,p)];
const sun=k=>unit([sin(k*PI/2),1.46,cos(k*PI/2)]);
const TOL=.036, SHADOW_TOL=.105;
function locations(l,r=0){
  const P={};
  for(const [id,n] of Object.entries(l.nodes))P[id]=n.p;
  for(const [id,pivot,turn] of l.arms)P[id]=add(P[pivot],rotate(sub(P[id],P[pivot]),turn*r*PI/2));
  return P;
}
function socket(l,P,id,side,r){
  const turn=l.arms.find(a=>a[0]===id)?.[2]||0;
  const dir=rotate(DIR[side],turn*r*PI/2);
  const mid=add(P[id],mul(dir,.5)),half=mul(cross(Y,dir),.46);
  return {dir,mid,ends:[add(mid,half),sub(mid,half)]};
}
function seam(l,P,e,k,t,r){
  const a=socket(l,P,e.a,e.u,r), b=socket(l,P,e.b,e.v,r), view=basis(k,t);
  const distances=a.ends.map((p,i)=>{
    const [dx,dy]=project(sub(p,b.ends[1-i]),view);
    return Math.hypot(dx,dy);
  });
  // Corresponding corners must coincide, with opposed socket normals.
  // One shared midpoint would also accept a T-junction or a reversed edge.
  const error=Math.max(...distances);
  return {a,b,error,aligned:error<=TOL&&dot(a.dir,b.dir)<-.9999};
}
function shade(l,k){
  if(!l.sundial)return null;
  const [id,x,z]=l.sundial, p=l.nodes[id].p;
  const pole=add(p,[x,0,z]),tip=add(pole,[0,Math.hypot(x,z)*1.46,0]);
  const light=sun(k),shadow=sub(tip,mul(light,(tip[1]-p[1])/light[1]));
  return {pole,tip,shadow,p,id,aligned:norm(sub(shadow,p))<=SHADOW_TOL};
}
function state0(l){return {at:'S',k:l.start,t:0,r:0,bits:0}}
function land(l,s){
  let bits=s.bits;
  if(s.at===l.key)bits|=1;
  if(s.at===l.sundial?.[0]&&shade(l,s.k).aligned)bits|=2;
  return {...s,bits};
}
function graph(l,s){
  const P=locations(l,s.r),out={};
  for(const id in P)out[id]=[];
  for(const e of l.edges){
    if((e.lock&s.bits)!==e.lock)continue;
    if(e.u&&!seam(l,P,e,s.k,s.t,s.r).aligned)continue;
    out[e.a].push(e.b);out[e.b].push(e.a);
  }
  return out;
}
function paths(l,s){
  const g=graph(l,s),queue=[s.at],routes={[s.at]:[]};
  for(const id of queue)for(const n of g[id])if(!routes[n]){
    routes[n]=[...routes[id],n];queue.push(n);
  }
  return routes;
}
const stateKey=s=>[s.at,s.k,s.t,s.r,s.bits].join('/');
function choices(l,s){
  if(s.at==='O')return [];
  const out=[];
  for(const id of graph(l,s)[s.at])out.push(['go',land(l,{...s,at:id})]);
  for(const d of [-1,1])out.push(['turn',land(l,{...s,k:mod(s.k+d,4)})]);
  if(l.tilt)out.push(['tilt',{...s,t:1-s.t}]);
  if(l.switches.includes(s.at))out.push(['arm',{...s,r:1-s.r}]);
  return out;
}
// Shortest legal move from *the current position*, also used for optional hints.
function solve(l,s=state0(l),allow=null){
  const todo=[[s,[]]],seen=new Set([stateKey(s)]);
  for(const [node,route] of todo){
    if(node.at==='O')return route;
    for(const [action,next] of choices(l,node)){
      if(allow&&!allow(node,action,next))continue;
      const id=stateKey(next);
      if(!seen.has(id)){seen.add(id);todo.push([next,[...route,{action,...next}]]);}
    }
  }
  return null;
}
