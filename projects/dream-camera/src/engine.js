// Dream Camera · renderer and geometry pipeline. All lighting colors are
// expressed in display space. Deliberate soft shoulders keep the pastel inks.
const T=THREE, PI=Math.PI, TAU=2*PI, {sin,cos,abs,sqrt,min,max,pow,exp,floor,atan2}=Math;
const $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(v,a=0,b=1)=>min(b,max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const damp=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt)), wrap=a=>atan2(sin(a),cos(a));
const UP=V(0,1,0), RIGHT=V(1), AHEAD=V(0,0,-1);
const Q=(yaw=0,pitch=0,roll=0)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
const mat4=(p,q,s)=>new T.Matrix4().compose(p,q,s);
const rgb=h=>Array.isArray(h)?h:[(h>>16)/255,(h>>8&255)/255,(h&255)/255];
const dye=h=>V(...rgb(h)), tint=(h,f)=>rgb(h).map(c=>c*f), paint=(a,b,t)=>rgb(a).map((c,i)=>mix(c,rgb(b)[i],t));
function seedRand(seed){return (a=0,b=1)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return mix(a,b,seed/4294967296)}}
const texUniform=v=>({value:v});
let renderer,cam,viewCam,mirrorCam,extraCam,noise,globe,sceneTime=0,px=1,sw=0,sh=0;
let passCount=0, triangleCount=0, qualityLow=false, shadowTex=null;
const worlds=[], assets={}, portalRT=[], tempVec=V();
let reflectRT=null,remoteWaterRT=null;
const nestedRT=[];
const canvas=$('view');
const screen={width:0,height:0};
function decode64(s){
  const decoded=atob(s), buf=new Uint8Array(decoded.length);
  for(let i=0;i<decoded.length;i++)buf[i]=decoded.charCodeAt(i);
  return buf;
}
function sculpture(key){
  if(assets[key])return assets[key];
  const a=decode64(DATA[key]),d=new DataView(a.buffer),n=d.getUint32(0,true),l=d.getUint32(4,true);
  const p=new Float32Array(3*n),normal=new Float32Array(3*n),col=new Float32Array(4*n),id=new Float32Array(n);
  for(let j=0;j<n;j++){
    let i=8+j*14;
    for(let k=0;k<3;k++){p[j*3+k]=d.getInt16(i+k*2,true)/4096;normal[j*3+k]=d.getInt8(i+6+k)/127}
    for(let k=0;k<4;k++)col[j*4+k]=a[i+9+k]/255;
    id[j]=key==='whale'?8:key==='moth'?9:0;
  }
  const full=geometry(p,normal,col,id,new Uint16Array(a.buffer,8+n*14,l));
  const lite=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(full.attributes))lite.setAttribute(name,attr);
  lite.setIndex(new T.BufferAttribute(new Uint16Array(a.buffer,8+n*14+l*2),1));
  full.userData.lite=lite;
  return assets[key]=full;
}
function geometry(p,n,c,k,i){
  const g=new T.BufferGeometry();
  for(let [name,attr,size] of [['position',p,3],['normal',n,3],['ink',c,4],['kind',k,1]])g.setAttribute(name,new T.Float32BufferAttribute(attr,size));
  g.setIndex(i instanceof Uint16Array?new T.BufferAttribute(i,1):i);
  return g;
}
const primitiveCache=new Map();
function primitive(name,make){
  if(!primitiveCache.has(name))primitiveCache.set(name,make());
  return primitiveCache.get(name);
}
const boxShape=()=>primitive('cube',()=>new T.BoxGeometry(1,1,1));
const ballShape=n=>primitive('orb'+n,()=>new T.SphereGeometry(1,n,max(4,n>>1)));
const lowShape=n=>primitive('ico'+n,()=>new T.IcosahedronGeometry(1,n));
const cylShape=(n,top,bottom,open)=>primitive(['cyl',n,top,bottom,open].join('/'),()=>new T.CylinderGeometry(top,bottom,1,n,1,open));
const rotation=(r)=>!r?Q():r.isQuaternion?r:new T.Quaternion().setFromEuler(new T.Euler(...r,'YXZ'));
// Build a second index stream over the same vertices for slower GPUs.
// Each ring keeps both end points, including partial arches and open tubes.
const coarseCache=new WeakMap();
function coarseIndex(g){
  if(g.userData.lite)return g.userData.lite.index.array;
  if(coarseCache.has(g))return coarseCache.get(g);
  const out=[],p=g.parameters,part=(n,k)=>Array.from({length:k+1},(_,i)=>Math.round(i*n/k));
  const half=(n,least,f=.55)=>part(n,min(n,max(least,Math.ceil(n*f))));
  function quad(c,r,cols,sphere=false){
    for(let j=1;j<r.length;j++)for(let i=1;i<c.length;i++){
      const a=r[j-1]*cols+c[i-1],b=r[j]*cols+c[i-1],d=r[j-1]*cols+c[i],e=r[j]*cols+c[i];
      if(!sphere||j>1)out.push(a,b,d);
      if(!sphere||j<r.length-1)out.push(d,b,e);
    }
  }
  if(g.type==='SphereGeometry'){
    const w=p.widthSegments,h=p.heightSegments;
    quad(half(w,6),half(h,3),w+1,true)
  }else if(g.type==='TorusGeometry'){
    const w=p.tubularSegments,h=p.radialSegments;
    quad(half(w,Math.min(18,w),.56),half(h,3,.5),w+1)
  }else if(g.type==='TubeGeometry'){
    const w=p.radialSegments,h=p.tubularSegments;
    quad(half(w,3),half(h,4,.65),w+1)
  }else if(g.type==='CylinderGeometry'){
    const n=p.radialSegments,c=half(n,n>15?9:4,.53);
    quad(c,[0,1],n+1);
    let start=2*(n+1);
    if(!p.openEnded)for(let r of [p.radiusTop,p.radiusBottom]){
      if(!r)continue;
      for(let j=1;j<c.length;j++)out.push(start,start+n+c[j-1],start+n+c[j]);
      start+=2*n+1
    }
  }
  const simple=out.length&&out.length<g.index.count?out:null;
  coarseCache.set(g,simple);return simple
}
class Batch{
  constructor(){this.p=[];this.n=[];this.c=[];this.k=[];this.i=[];this.parts=[];this.transform=new T.Matrix4()}
  at(p,r,s,fn){
    const saved=this.transform;
    this.transform=saved.clone().multiply(mat4(V(...p),rotation(r),V(...s)));
    fn(this);this.transform=saved;
  }
  add(g,p,s,col,e=0,kind=0,r){
    let m=this.transform.clone().multiply(mat4(V(...p),rotation(r),V(...s))).elements;
    const normal=new T.Matrix3().getNormalMatrix(new T.Matrix4().fromArray(m)).elements;
    const pos=g.attributes.position.array,nor=g.attributes.normal.array, ci=g.attributes.ink?.array,cc=rgb(col),start=this.k.length;
    for(let i=0,j=0;i<pos.length;i+=3,j++){
      const x=pos[i],y=pos[i+1],z=pos[i+2],a=nor[i],b=nor[i+1],c=nor[i+2];
      this.p.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]);
      let nx=normal[0]*a+normal[3]*b+normal[6]*c,ny=normal[1]*a+normal[4]*b+normal[7]*c,nz=normal[2]*a+normal[5]*b+normal[8]*c,inv=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
      this.n.push(nx*inv,ny*inv,nz*inv);
      ci?this.c.push(ci[j*4]*cc[0],ci[j*4+1]*cc[1],ci[j*4+2]*cc[2],ci[j*4+3]):this.c.push(...cc,e);
      this.k.push(kind);
    }
    const off=this.i.length;
    if(g.index){const idx=g.index.array;for(let i=0;i<idx.length;i++)this.i.push(start+idx[i])}
    else for(let i=0;i<pos.length/3;i++)this.i.push(start+i);
    // Per-placement extents are measured in world space, not inferred
    // from the original primitive. Rotated colonnades and rods stay intact.
    this.parts.push([start,this.k.length,off,this.i.length,coarseIndex(g)]);
  }
  box(p,size,c,e=0,k=0,r){this.add(boxShape(),p,size,c,e,k,r)}
  orb(p,size,c,e=0,k=0,n=12,r){this.add(ballShape(n),p,typeof size==='number'?[size,size,size]:size,c,e,k,r)}
  rock(p,size,c,e=0,k=0,n=0,r){this.add(lowShape(n),p,size,c,e,k,r)}
  cyl(p,rt,rb,h,c,e=0,k=0,n=16,r,open=false){
    const f=max(rt,rb)||1;
    this.add(cylShape(n,Math.round(rt/f*1000)/1000,Math.round(rb/f*1000)/1000,open),p,[f,h,f],c,e,k,r)
  }
  rod(a,b,width,col,e=0,k=0,n=7,end=width){
    let d=V(...b).sub(V(...a)),len=d.length();if(len<.0001)return;
    let p=V(...a).lerp(V(...b),.5);
    this.cyl(p.toArray(),end,width,len,col,e,k,n,new T.Quaternion().setFromUnitVectors(UP,d.normalize()))
  }
  hoop(p,radius,tube,col,e=0,k=1,r,n=48,arc=TAU,start=0,sx=1,sy=1){
    const q=rotation(r).multiply(Q(0,0,start));
    const t=tube/radius;
    const g=primitive('tor'+[t.toFixed(5),n,arc],()=>new T.TorusGeometry(1,t,5,n,arc));
    this.add(g,p,[radius*sx,radius*sy,radius],col,e,k,q)
  }
  strand(pts,width,col,e=0,k=0,n=5,divs=0){
    if(pts.length<2)return;
    const curve=new T.CatmullRomCurve3(pts.map(a=>V(...a)));
    const g=new T.TubeGeometry(curve,divs||max(4,pts.length*2),width,n,false);
    this.add(g,[0,0,0],[1,1,1],col,e,k);g.dispose();
  }
  panel(pts,col,e=0,k=0){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
    const ind=[];for(let j=1;j<pts.length-1;j++)ind.push(0,j,j+1);
    g.setIndex(ind);g.computeVertexNormals();this.add(g,[0,0,0],[1,1,1],col,e,k);g.dispose()
  }
  mesh(){return geometry(this.p,this.n,this.c,this.k,this.i)}
  sectors(w){
    // Store one set of vertex buffers and one spatially sorted index.
    // Each draw range has an independent sphere for frustum/portal culling.
    const bins=new Map(),p=this.p,idx=this.i,s=w.id===0?3.72:7.3;
    function cell(x){return clamp(Math.round(x/s),-3,3)}
    for(const [start,stop,offset,end,simple] of this.parts){
      const bb=new T.Box3();
      for(let j=start;j<stop;j++)bb.expandByPoint(tempVec.fromArray(p,j*3));
      const c=bb.getCenter(V()),d=bb.getSize(V()),sz=max(d.x,d.y,d.z);
      const key=sz>3.7*s?'back':cell(c.x)+':'+cell(c.z)+':'+clamp(floor(c.y/(s*1.29)),0,2);
      if(!bins.has(key))bins.set(key,{bb:new T.Box3(),items:[]});
      const bin=bins.get(key);
      bin.bb.union(bb);
      const length=end-offset;
      const detail=(sz<.16||(sz<.67&&length>180)||(sz<1.01&&length>810))?2:sz<.53?1:0;
      bin.items.push({offset,end,detail,start,simple});
    }
    const ordered=[],sections=[];
    for(let bin of bins.values()){
      const o=ordered.length;bin.items.sort((a,b)=>a.detail-b.detail);
      let medium=0,low=0;
      for(const part of bin.items){
        for(let j=part.offset;j<part.end;j++)ordered.push(idx[j]);
        if(part.detail<=1)medium=ordered.length-o;
        if(part.detail===0)low=ordered.length-o;
      }
      const full=ordered.length-o,lite=ordered.length;
      let liteMedium=0,liteLow=0;
      for(const part of bin.items){
        if(part.simple)for(const j of part.simple)ordered.push(part.start+j);
        else for(let j=part.offset;j<part.end;j++)ordered.push(idx[j]);
        if(part.detail<=1)liteMedium=ordered.length-lite;
        if(part.detail===0)liteLow=ordered.length-lite;
      }
      sections.push({o,full,medium,low,lite,liteMedium,liteLow,liteFull:ordered.length-lite,bb:bin.bb.expandByScalar(.17)});
    }
    this.i=ordered;
    const data=this.mesh();
    w.chunks=[];
    for(let part of sections){
      const g=new T.BufferGeometry();
      g.setIndex(data.index);
      for(let [name,value] of Object.entries(data.attributes))g.setAttribute(name,value);
      g.boundingBox=part.bb;g.boundingSphere=part.bb.getBoundingSphere(new T.Sphere());
      g.setDrawRange(part.o,part.full);
      const m=new T.Mesh(g,w.mat);m.userData.cast=true;m.matrixAutoUpdate=false;
      w.scene.add(m);w.chunks.push({...part,mesh:m})
    }
    this.p=this.n=this.c=this.k=this.i=this.parts=null;
  }
  finish(w,opts={}){
    if(!this.k.length)return;
    if(this===w.b)return this.sectors(w);
    let m=new T.Mesh(this.mesh(),opts.material||w.mat);
    m.userData.cast=opts.cast!==false;
    (opts.parent||w.scene).add(m);this.p=this.n=this.c=this.k=this.i=null;return m;
  }
}
// A periodic multiscale noise atlas. The octaves share no random state
// with the geometry, so adding a prop cannot move the clouds.
function buildNoise(){
  const size=512,r=seedRand(294),a=new Uint8Array(size*size*4),maps=[];
  for(let n=4;n<=size;n*=2){let m=new Float32Array(n*n);for(let j=0;j<m.length;j++)m[j]=r();maps.push([m,n])}
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    let f=0,b=0,g=0;
    for(let j=0;j<maps.length;j++){
      let [m,n]=maps[j],u=x*n/size,v=y*n/size,x0=floor(u),y0=floor(v),x1=(x0+1)%n,y1=(y0+1)%n;
      u=smooth(0,1,u-x0);v=smooth(0,1,v-y0);
      const c=mix(mix(m[x0+y0*n],m[x1+y0*n],u),mix(m[x0+y1*n],m[x1+y1*n],u),v);
      f+=(c-.5)*.63**j;g+=(.5-abs(c-.5)*2)*.66**j;if(j>=3)b+=(c-.5)*.58**(j-3)
    }
    a[i]=255*clamp(.5+f*.63);a[i+1]=255*clamp(.5+b*.69);a[i+2]=255*clamp(.5+g*.53);a[i+3]=r(0,256);
  }
  noise=new T.DataTexture(a,size,size);noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.minFilter=T.LinearMipMapLinearFilter;noise.magFilter=T.LinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true;
}
const globalTime=texUniform(0), clip=texUniform(new T.Vector4(0,0,0,1)), fast=texUniform(0),resolution=texUniform(new T.Vector2(1,1));
const header=`
uniform float uTime, uMode, uLow, uFog;
uniform vec3 uTop, uHaze, uHorizon, uGround, uSun, uKey, uAmbient;
uniform vec4 uClip;
uniform vec2 uRes;
uniform sampler2D uNoise;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float fogAmount(float d){float t=d*uFog;return sat(1.-exp(-t*t*.58-t*.26));}
`;
const vertex=`
attribute vec4 ink;
attribute float kind;
uniform float uTime;
uniform mat4 uShadowM;
varying vec3 vP, vN, vSh;
varying vec4 vInk;
varying float vKind;
void main(){
  vec3 p=position,n=normal;vInk=ink;vKind=kind;
  if(kind>7.5 && kind<8.5){
    float tail=smoothstep(0.0,6.5,-p.x);
    float phase=uTime*1.08+p.x*.54;
    p.y+=sin(phase)*tail*1.22+.11*sin(phase);
    p.y+=smoothstep(1.4,3.6,abs(p.z))*.45*sin(1.08*uTime+.5*p.z);
    p.z+=tail*sin(phase*.7)*.68;
    n.x-=cos(phase)*tail*.54*n.y;
  }
  if(kind>8.5 && kind<9.5){
    float angle=sin(uTime*3.7+modelMatrix[3].x*.74)*.66+.32;
    p.z+=abs(p.x)*sin(angle);p.x*=cos(angle);
    n.x-=sign(p.x)*n.z*sin(angle);n.z*=cos(angle);
  }
  vec4 wp=modelMatrix*vec4(p,1.);
  if(kind>9.5 && kind<10.5)wp.xz+=vec2(.11,.06)*sin(wp.x*1.21+wp.z*.78+uTime*1.3)*smoothstep(.1,1.2,wp.y);
  vP=wp.xyz;
  vN=normalize(mat3(modelMatrix)*n);
  vSh=(uShadowM*wp).xyz*.5+.5;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const fragment=header+`
varying vec3 vP, vN, vSh;
varying vec4 vInk;
varying float vKind;
uniform vec4 uL1,uL2,uL3;
uniform vec3 uC1,uC2,uC3;
uniform sampler2D uShadow;
uniform float uShad;
float sampleShadow(vec2 off,float d){
  vec2 p=texture2D(uShadow,vSh.xy+off*uShad).rg;return step(d,p.x+p.y/255.);
}
float visibility(float lam){
  if(uShad<=0.||vSh.x<.001||vSh.y<.001||vSh.x>.999||vSh.y>.999||vSh.z>1.)return 1.;
  float z=vSh.z-uShad*(.61+.46*(1.-lam)/max(.082,lam));
  if(uLow>.5)return sampleShadow(vec2(0.),z);
  return .25*(sampleShadow(vec2(-.56,.27),z)+sampleShadow(vec2(.44,.65),z)+sampleShadow(vec2(.47,-.54),z)+sampleShadow(vec2(-.55,-.44),z));
}
vec3 lamp(vec4 lp,vec3 col,vec3 n,vec3 eye,float gloss){
  vec3 l=lp.xyz-vP;float d=length(l);l/=max(.02,d);
  float w=max(0.,1.-d*lp.w);w*=w;
  return col*w*(.32+.72*max(0.,dot(l,n))+gloss*pow(max(0.,dot(normalize(l+eye),n)),20.));
}
void main(){

  vec3 v=cameraPosition-vP;float dist=length(v);v/=max(.001,dist);
  vec3 n=normalize(vN);if(dot(v,n)<0.)n=-n;
  vec3 p=vP;float id=vKind;
  vec3 base=vInk.rgb;float emit=vInk.a;
  float metal=step(.5,id)*(1.-step(1.5,id));
  float grain=0.;
  if(uLow<.5 || (id>1.5 && id<3.5)){
    vec2 uv=(abs(n.y)>.67?p.xz:(abs(n.z)>.65?p.xy:p.zy));
    vec3 tex=texture2D(uNoise,uv*.12).rgb;
    grain=(tex.g-.5);
    if(id>1.5&&id<2.5){float wood=texture2D(uNoise,uv*vec2(.055,.9)+.035*tex.rr).g;
       base*=.91+.22*wood+.054*sin(uv.y*152.+tex.r*28.);
    }else if(id>2.5 && id<3.5){
       float vein=texture2D(uNoise,uv*.137+.039*tex.gg).r;
       base+=vec3(.044,.051,.062)*(1.-smoothstep(.007,.024,abs(vein-.45)));
       base*=.89+.2*tex.b;
    }else if(id>3.5 && id<4.5){base*=.95+.09*tex.r+.036*sin(uv.y*175.);}
    else if(id>5.5 && id<6.5){base*=.72+.56*tex.g;}
    base*=1.+grain*.064;
  }
  float fres=pow(1.-max(0.,dot(n,v)),3.);
  float lam=max(0.,dot(n,uSun));
  float shadow=visibility(lam);
  vec3 sky=mix(uGround,uAmbient,.55+.45*n.y);
  float gloss=mix(.108,1.06,metal);
  if(id>2.5 && id<3.5)gloss=.51;
  float spec=pow(sat(dot(normalize(uSun+v),n)),mix(25.,61.,metal))*shadow;
  vec3 light=sky*(.81+.19*shadow)+uKey*(max(0.,lam)*shadow*.84+.072);
  light+=lamp(uL1,uC1,n,v,gloss)+lamp(uL2,uC2,n,v,gloss)+lamp(uL3,uC3,n,v,gloss);
  vec3 color=base*light+uKey*gloss*spec;
  if(metal>.5){
    vec3 r=reflect(-v,n);
    float band=pow(1.-abs(r.y*.79-.13),6.);
    color+=base*(band*.44+fres*.39+.12);
  }
  color+=fres*(uHorizon*.095+uKey*pow(sat(dot(-uSun,v)),5.)*.39);
  if(id>7.5 && id<8.5)color+=fres*vec3(.12,.21,.19);
  color=mix(color,base,emit);
  color=mix(color,uHaze,fogAmount(dist)*(1.-emit*.22));
  gl_FragColor=vec4(min(color,vec3(1.)),1.);
}`;
const lightFrag=header+`
varying vec3 vP, vN, vSh;
varying vec4 vInk;
varying float vKind;
uniform sampler2D uShadow;
uniform float uShad;
uniform vec4 uL1,uL2,uL3;
uniform vec3 uC1,uC2,uC3;
float falloff(vec4 lp){float a=sat(1.-distance(lp.xyz,vP)*lp.w);return a*a;}
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
  if(dot(n,v)<0.)n=-n;
  float lam=sat(dot(n,uSun)),shadow=1.;
  if(min(vSh.x,vSh.y)>.001&&max(vSh.x,vSh.y)<.999){
    vec2 p=texture2D(uShadow,vSh.xy).rg;
    shadow=step(vSh.z-uShad*(.58+.41*(1.-lam)/max(.082,lam)),p.x+p.y/255.);
  }
  vec3 light=mix(uGround,uAmbient,.54+.46*n.y)*(.83+.17*shadow)+uKey*(.081+.83*lam*shadow);
  light+=.79*(uC1*falloff(uL1)+uC2*falloff(uL2)+uC3*falloff(uL3));
  float rim=1.-sat(dot(n,v));
  if(vKind>.5&&vKind<1.5)light+=vec3(.14+.45*rim*rim);
  vec3 col=mix(vInk.rgb*light,vInk.rgb,vInk.a)+.09*rim*rim*rim*uHorizon;
  col=mix(col,uHaze,fogAmount(distance(cameraPosition,vP))*(1.-vInk.a*.22));
  gl_FragColor=vec4(col,1.);
}`;
function shader(w,vs,fs,opts={},extra={}){
  return new T.ShaderMaterial({uniforms:{...w.u,...extra},vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,...opts})
}
function createWorld(id,pal){
  let w={id,scene:new T.Scene(),rnd:seedRand(2125+id*373),portals:[],solids:[],anims:[],models:[],clouds:[],lamps:[],pad:[],glows:[],wakes:[],b:new Batch()};
  worlds[id]=w;const u=w.u={uTime:globalTime,uClip:clip,uLow:fast,uRes:resolution,uNoise:texUniform(noise),uShadow:texUniform(noise),uShadowM:texUniform(new T.Matrix4()),uShad:texUniform(0),uMode:texUniform(id),uReveal:texUniform(0)};
  for(let [name,val] of Object.entries(pal))u['u'+name]=texUniform(name==='Sun'?V(...val).normalize():name==='Fog'?val:dye(val));
  for(let n=1;n<=3;n++){u['uL'+n]=texUniform(new T.Vector4(0,0,0,3));u['uC'+n]=texUniform(V())}
  w.mat=shader(w,vertex,fragment);w.lite=shader(w,vertex,lightFrag);w.mat.side=T.DoubleSide;
  w.sky=new T.Mesh(primitive('sky',()=>new T.SphereGeometry(195,32,20)),shader(w,skyVert,skyFrag,{side:T.BackSide,depthWrite:false}));
  w.sky.renderOrder=50;w.sky.frustumCulled=false;w.scene.add(w.sky);
  return w;
}
function lamp(w,i,p,c,r,str=1){
  w.u['uL'+i].value.set(...p,1/r);w.u['uC'+i].value.copy(dye(c).multiplyScalar(str));
}
const skyVert=`
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}
`;
const skyFrag=header+`
varying vec3 dir;
uniform float uReveal;
void main(){
  vec3 d=normalize(dir);float h=d.y;
  float sun=sat(dot(d,uSun)),disk=length(d-uSun);
  float alt=abs(h);
  vec3 color=mix(uHorizon,uTop,smoothstep(.015,.95,pow(alt,.66)));
  vec2 uv=d.xy/(1.+abs(d.z))*.65+.5;
  vec2 cuv=d.xz/(.38+alt)*vec2(.20,.27)+uTime*vec2(.00095,.00036);
  vec3 noise=texture2D(uNoise,cuv).rgb;
  if(uMode<.5 || abs(uMode-2.)<.5){
    vec2 g=mat2(.87,-.49,.49,.87)*uv;
    vec3 n=texture2D(uNoise,g*vec2(1.5,3.2)+.069*noise.rr).rgb;
    float arc=abs(d.y-.38*d.x+.27*d.z+.05+.35*(n.r-.5));
    float dust=exp(-arc*3.4)*(.27+.98*n.r*n.b);
    color+=dust*mix(vec3(.12,.17,.39),vec3(.35,.63,.58),noise.r);
    color+=pow(n.b,3.)*vec3(.27,.12,.26)*exp(-arc*2.3);
    color+=pow(sun,8.)*vec3(.58,.32,.15);
  }else if(abs(uMode-4.)<.5){
    color+=noise.r*noise.g*vec3(.015,.22,.24)+pow(sun,4.)*vec3(.38,.45,.18);
  }else{
    float e=texture2D(uNoise,cuv*2.2+.042*noise.bb).r;
    float clouds=smoothstep(.43,.78,noise.r*.67+e*.33+.12*noise.g);
    vec3 cloud=mix(uHaze*.79,vec3(1.,.935,.80),.27+.53*noise.b+.19*sun);
    if(uMode>4.5)cloud*=vec3(.88,.55,.72);
    color=mix(color,cloud,clouds*smoothstep(.01,.19,alt)*.76);
    float shaft=.5+.5*sin(atan(d.x-uSun.x,d.y-uSun.y)*36.+noise.r*7.);
    color+=pow(sun,14.)*vec3(.31,.19,.1)+pow(sun,3.)*(.095+.06*shaft)*vec3(1.,.66,.28);
    if(abs(uMode-3.)>.5)color=mix(color,vec3(1.,.986,.80),1.-smoothstep(.081,.086,disk));
    if(uMode>4.5 && uReveal>0.) {
       float light=exp(-abs(h-.43-.24*sin(d.x*5.+uTime*.32)-.15*noise.g)*8.);
       color+=vec3(.09,.73,.65)*light*noise.r*uReveal;
    }
  }
  color+=(hash(gl_FragCoord.xy)-.5)*.008;
  gl_FragColor=vec4(color,1.);
}`;
let shadowPass;
function prepareShadow(w,span,focus,size=1024){
  w.shadowSettings=[span,focus,size];
}
function bakeShadow(w){
  if(!w.shadowSettings || w.shadow)return;
  let [r,aim,size]=w.shadowSettings;
  if(qualityLow)size=min(size,768);
  const c=new T.OrthographicCamera(-r,r,r,-r,.1,4*r+40);
  c.position.copy(w.u.uSun.value).multiplyScalar(2*r+15).add(V(...aim));c.lookAt(V(...aim));
  c.updateMatrixWorld(); w.u.uShadowM.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const t=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
  const tmp=new T.Scene();
  if(!shadowPass)shadowPass=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){float z=gl_FragCoord.z;float f=fract(z*255.);gl_FragColor=vec4(z-f/255.,f,0.,1.);}'});
  for(let chunk of w.chunks){chunk.mesh.visible=true;chunk.mesh.geometry.setDrawRange(chunk.o,chunk.full)}
  w.scene.updateMatrixWorld();
  w.scene.traverseVisible(o=>{if(o.isMesh && o.userData.cast){const dup=new T.Mesh(o.geometry,shadowPass);dup.matrixAutoUpdate=false;dup.matrix.copy(o.matrixWorld);tmp.add(dup)}});
  renderer.setRenderTarget(t);renderer.setClearColor(0xffffff);renderer.clear();renderer.render(tmp,c);
  renderer.setRenderTarget(null);renderer.setClearColor(0x15223b);
  w.u.uShadow.value=t.texture;w.u.uShad.value=1/size;w.shadow=t;tmp.clear()
}
// Soft light is composited from analytic camera-facing quads, so it remains
// visible on hardware without HDR render targets or postprocess extensions.
const haloV=`
attribute vec3 center;
attribute vec4 radiance;
attribute vec2 corner;
attribute float radius;
varying vec2 v;
varying vec4 c;
varying vec3 p;
void main(){
  vec4 eye=viewMatrix*modelMatrix*vec4(center,1.);
  eye.xy+=radius*corner;
  v=corner;c=radiance;p=(modelMatrix*vec4(center,1.)).xyz;
  gl_Position=projectionMatrix*eye;
}`;
const haloF=`
varying vec2 v;varying vec4 c;varying vec3 p;uniform vec4 uClip;
void main(){
  if(dot(vec4(p,1.),uClip)<0.)discard;
  float r=length(v);if(r>1.)discard;
  float glow=(1.-r)*(1.-r)/(1.+r*r*19.);
  glow*=smoothstep(.087,.351,length(cameraPosition-p));
  gl_FragColor=vec4(c.rgb,glow*c.a);
}`;
function halo(w,pos,rad,color,amount=.65){w.glows.push([pos,rad,color,amount])}
function flushHalos(w,parent=w.scene){
  if(!w.glows.length)return;
  const p=[],r=[],c=[],uv=[],id=[];
  for(let [pos,rad,col,a] of w.glows){
    const i=r.length;
    for(let [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(...pos);uv.push(s,t);c.push(...rgb(col),a);r.push(rad)}
    id.push(i,i+1,i+2,i,i+2,i+3)
  }
  w.glows.length=0;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  for(let [n,data,size] of [['center',p,3],['radiance',c,4],['radius',r,1],['corner',uv,2]])g.setAttribute(n,new T.Float32BufferAttribute(data,size));
  g.setIndex(id);
  const m=new T.Mesh(g,shader(w,haloV,haloF,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  m.renderOrder=8;m.frustumCulled=false;parent.add(m);return m;
}
function motes(w,count,region,color,size=1,mode=0){
  const r=w.rnd,pts=[],ink=[];
  for(let i=0;i<count;i++){
    let p;
    if(mode===1){let y=r(-1,1),a=r(0,TAU);p=[sin(a)*sqrt(1-y*y)*165,y*165,cos(a)*sqrt(1-y*y)*165]}
    else p=[r(-region[0],region[0]),r(region[1],region[2]),r(-region[3],region[3])];
    pts.push(...p);ink.push(...rgb(color[floor(r(0,color.length))]),r(.21,1.09))
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('ink',new T.Float32BufferAttribute(ink,4));
  const m=new T.Points(g,shader(w,`
    attribute vec4 ink;
    uniform float uTime,uSize;
    uniform vec2 uRes;
    uniform float uType;
    varying vec4 c;
    varying vec3 pt;
    void main(){
      c=ink;
      vec3 p=position;
      float a=position.x*8.+position.z+uTime*(.45+ink.a);
      if(uType<.5){p+=vec3(.15*sin(a),.4*sin(.72*a),.21*cos(.4*a));}
      if(uType>.5&&uType<1.5){p+=cameraPosition;}
      if(uType>1.5){p.y=mod(p.y-uTime*.78,18.);p.x+=sin(a)*.64;p.z+=sin(a*.75)*.34;}
      pt=p;
      vec4 d=viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(uRes.y*uSize*(.35+ink.a*ink.a*1.53)/max(.8,-d.z),1.,16.);
      c.a*=.69+.3*sin(a*.83);
      gl_Position=projectionMatrix*d;
    }`,`
    varying vec4 c;varying vec3 pt;uniform vec4 uClip;uniform float uType;
    void main(){
      if((uType<.5||uType>1.5)&&dot(vec4(pt,1.),uClip)<0.)discard;
      vec2 p=gl_PointCoord-.5;float f=1.-smoothstep(.016,.52,length(p));
      gl_FragColor=vec4(c.rgb,c.a*f);
    }`,{transparent:true,blending:T.AdditiveBlending,depthWrite:false},{uType:texUniform(mode),uSize:texUniform(size)}));
  m.renderOrder=7;m.frustumCulled=false;w.scene.add(m);w.clouds.push([m,count]);return m
}
// Curved walking chart of the folded city. s is signed distance along an
// unrolled ribbon. The quarter-circle connects the plaza to the tower wall.
const FOLD=5, ARC=PI*FOLD*.5;
function bend(id,z){return id===3?clamp(-z/FOLD,0,PI*.5):0}
function chart(id,p){
  if(id!==3 || p.z>=0)return p.clone();
  const a=bend(id,p.z);
  return V(p.x,FOLD-(FOLD-p.y)*cos(a)+max(0,-p.z-ARC),-(FOLD-p.y)*sin(a));
}
function basis(id,z){return Q(0,bend(id,z))}
function lensPose(id,p,yaw,pitch=0,roll=0){
  return {p:chart(id,p),q:basis(id,p.z).multiply(Q(yaw,pitch,roll))}
}
const gates={};
function newGate(w,id,to,coords,yaw,width,height,shape='arch',opts={}){
  const at=V(...coords),zLocal=Q(yaw),world=lensPose(w.id,at,yaw);
  const g={id,to,w,at,yaw,qLocal:zLocal,invLocal:zLocal.clone().invert(),p:world.p,q:world.q,
     normal:V(0,0,1).applyQuaternion(world.q),width,height,shape,enabled:true,...opts};
  g.inv=g.q.clone().invert();
  if(!g.memory){gates[id]=g;w.portals.push(g)}
  else{w.memories.push(g);g.enabled=false}
  const a=width/2,h=height/2,s=new T.Shape();
  if(shape==='arch'){
    s.moveTo(-a,-h); s.lineTo(a,-h);s.lineTo(a,h-a);s.absarc(0,h-a,a,0,PI);s.closePath()
  }else if(g.memory){s.moveTo(-a,-h);s.lineTo(a,-h);s.lineTo(a,h);s.lineTo(-a,h);s.closePath()}else{s.absellipse(0,0,a,h,0,TAU,false)}
  g.u={gateMemory:texUniform(g.memory?1:0),gateAlpha:texUniform(1),gateCrop:texUniform(new T.Vector4(0,0,1,1)),gateView:texUniform(noise),gateOn:texUniform(0),gateTwin:texUniform(noise),twinOpacity:texUniform(0),gateColor:texUniform(dye(opts.color||0xffdfaa)),gateSize:texUniform(new T.Vector2(a,h)),gateArch:texUniform(shape==='arch'?1:0)};
  const m=shader(w,`
    varying vec3 vP;varying vec2 vCoord;
    void main(){
      vCoord=position.xy;
      vec4 wp=modelMatrix*vec4(position,1.);
      vP=wp.xyz;
      gl_Position=projectionMatrix*viewMatrix*wp;
      // Pin only the last millimetres at the near plane. This avoids
      // a missing strip of portal on the final step across the threshold.
      if(gl_Position.w>0.)gl_Position.z=max(gl_Position.z,-gl_Position.w+.0000001);
    }`,header+`
    varying vec3 vP;varying vec2 vCoord;
    uniform float gateOn,gateArch,twinOpacity,gateMemory,gateAlpha;
    uniform sampler2D gateView,gateTwin;
    uniform vec4 gateCrop;
    uniform vec3 gateColor;
    uniform vec2 gateSize;
    void main(){

      vec2 uv=gl_FragCoord.xy/uRes;
      vec2 p=vCoord/gateSize;
      float d=length(p);
      if(gateArch>.5){
        vec2 ap=vec2(p.x,max(0.,vCoord.y-(gateSize.y-gateSize.x))/gateSize.x);
        d=max(length(ap),-p.y);
      }
      if(gateMemory>.5)d=max(abs(p.x),abs(p.y));
      vec2 t=p*.15+vec2(.017,.023)*uTime;
      vec3 vapor=texture2D(uNoise,t).rgb;
      if(dot(vec4(vP,1.),uClip)<0.)discard;
      vec3 pearl=mix(uTop*.5,gateColor*.72,smoothstep(.1,1.2,vapor.r*.74+vapor.b*.44+.12*p.y));
      pearl+=gateColor*.55*pow(min(1.,d),8.);
      if(gateOn<.0001){
        if(gateMemory>.5)discard;
        gl_FragColor=vec4(pearl,1.);return;
      }
      float dist=distance(cameraPosition,vP);
      float f=smoothstep(.14,3.8,dist);
      uv+=f*f*(vapor.rg-.5)*(.004+.025*smoothstep(.85,1.,d));
      vec3 col=texture2D(gateView,(uv-gateCrop.xy)/gateCrop.zw).rgb;
      if(twinOpacity>.001)col=mix(col,texture2D(gateTwin,vec2(1.-uv.x,uv.y)).rgb,twinOpacity);
      col+=gateColor*(pow(min(1.,d),16.)*.42+.048*vapor.g)*f;
      gl_FragColor=vec4(mix(pearl,col,gateOn),gateAlpha);
    }`,{transparent:!!g.memory},g.u);
  const mesh=new T.Mesh(new T.ShapeGeometry(s,32),m);mesh.position.copy(g.p);mesh.quaternion.copy(g.q);
  mesh.frustumCulled=false;mesh.renderOrder=g.memory?3:-1;mesh.visible=!g.memory;w.scene.add(mesh);g.mesh=mesh;
  return g;
}
function linkGates(){
  for(let g of Object.values(gates)){
    const t=gates[g.to];
    if(!t||t.to!==g.id)throw Error('Unpaired portal '+g.id);
    g.dest=t;g.ratio=t.width/g.width;
    g.delta=t.q.clone().multiply(Q(PI)).multiply(g.inv);
    g.logicDelta=t.qLocal.clone().multiply(Q(PI)).multiply(g.invLocal);
  }
}
function mapView(g,from,to){
  to.position.copy(from.position).sub(g.p).applyQuaternion(g.delta).multiplyScalar(g.ratio).add(g.dest.p);
  to.quaternion.copy(g.delta).multiply(from.quaternion);
  to.projectionMatrix.copy(from.projectionMatrix);
  to.projectionMatrixInverse.copy(from.projectionMatrixInverse);
  to.updateMatrixWorld();
}
function renderPlaneReflect(from,normal,point,to){
  // A rotation-only reflected camera is right-handed. The surface shader
  // flips screen x while sampling it to restore reflection parity.
  to.position.copy(from.position).sub(point).reflect(normal).add(point);
  to.up.copy(UP).applyQuaternion(from.quaternion).reflect(normal);
  to.lookAt(AHEAD.clone().applyQuaternion(from.quaternion).reflect(normal).add(to.position));
  to.projectionMatrix.copy(from.projectionMatrix);
  // The mirrored pass also reverses the centre of an off-axis frustum.
  to.projectionMatrix.elements[8]*=-1;
  to.projectionMatrixInverse.copy(to.projectionMatrix).invert();to.updateMatrixWorld();
}
function onScreenPortal(g,camera){
  if(!g.enabled||g.normal.dot(tempVec.copy(camera.position).sub(g.p))<-.0001)return 0;
  let l=10,r=-10,t=-10,b=10;
  const a=g.width*.5,h=g.height*.5;
  const corners=[V(-a,-h),V(a,-h),V(a,h),V(-a,h)];
  for(let p of corners)p.applyQuaternion(g.q).add(g.p).applyMatrix4(camera.matrixWorldInverse);
  // Clip the four edges in eye space. A partly-behind-camera frame often
  // projects wholly off screen and must not trigger a full render target.
  const bound=p=>{
    p.applyMatrix4(camera.projectionMatrix);
    l=min(l,p.x);r=max(r,p.x);t=max(t,p.y);b=min(b,p.y)
  };
  for(let i=0;i<4;i++){
    const p=corners[i],q=corners[(i+1)%4],z=-.000004;
    if(p.z<z)bound(p.clone());
    if((p.z<z)!==(q.z<z))bound(p.clone().lerp(q,(z-p.z)/(q.z-p.z)))
  }
  // A stable off-axis sub-frustum avoids drawing all the scenery for a
  // thumbnail-sized opening. Round the crop outwards to 1/16 screen units.
  const low=x=>clamp(floor((x*.5+.46)*16)/16),high=x=>clamp(-floor(-(x*.5+.54)*16)/16);
  const x=low(l),y=low(b);
  g.crop=[x,y,high(r)-x,high(t)-y];
  return max(0,min(1,r)-max(-1,l))*max(0,min(1,t)-max(-1,b))
}
function cropView(g,c){
  let [x,y,w,h]=g.crop;
  const e=c.projectionMatrix.elements;
  e[0]/=w;e[5]/=h;e[8]=(e[8]+2*x+w-1)/w;e[9]=(e[9]+2*y+h-1)/h;
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();g.u.gateCrop.value.set(x,y,w,h);
}
// Oblique near-plane projection removes geometry between the virtual
// camera and the portal. Opaque materials retain early depth rejection.
function oblique(c,n,p){
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,p).applyMatrix4(c.matrixWorldInverse);
  const v=new T.Vector4(...plane.normal.toArray(),plane.constant);
  if(v.w>-.00015)v.w=-.00015;
  const corner=new T.Vector4(v.x>=0?1:-1,v.y>=0?1:-1,1,1).applyMatrix4(c.projectionMatrixInverse);
  const dot=v.dot(corner);if(dot<.0001)return;
  v.multiplyScalar(2/dot);
  const e=c.projectionMatrix.elements;
  e[2]=v.x;e[6]=v.y;e[10]=v.z+1;e[14]=v.w;
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
}
function setPlane(n,p,offset=0){clip.value.set(n.x,n.y,n.z,-n.dot(p)+offset)}
function clearPlane(){clip.value.set(0,0,0,1)}
function target(rt,width,height){
  width=max(16,Math.round(width));height=max(16,Math.round(height));
  if(!rt)rt=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
  if(rt.width!==width||rt.height!==height)rt.setSize(width,height);return rt;
}
function renderPass(w,c,t){
  const lighter=qualityLow||t&&t.width*t.height<sw*sh*.18;
  for(const [model,full] of w.models){
    model.geometry=lighter?full.userData.lite:full;
    model.material=qualityLow?w.lite:w.mat;
  }
  for(let chunk of w.chunks){
    const geo=chunk.mesh.geometry,s=geo.boundingSphere;
    const plane=clip.value;
    const outside=plane.x*s.center.x+plane.y*s.center.y+plane.z*s.center.z+plane.w < -s.radius;
    const distance=max(0,s.center.distanceTo(c.position)-s.radius);
    const simple=qualityLow||t&&t.width*t.height<sw*sh*.48;
    const count=lighter?(distance>6?chunk.liteLow:distance>2.4?chunk.liteMedium:chunk.liteFull)
      :(!simple?chunk.full:distance>13?chunk.low:distance>7?chunk.medium:chunk.full);
    chunk.mesh.material=lighter?w.lite:w.mat;
    geo.setDrawRange(lighter?chunk.lite:chunk.o,count);
    chunk.mesh.visible=!outside&&count!==0;
  }

  const width=t?t.width:sw,height=t?t.height:sh;
  resolution.value.set(width,height);renderer.setRenderTarget(t);renderer.clear();renderer.render(w.scene,c);
  passCount++;triangleCount+=renderer.info.render.triangles;
}
// Select screen-space windows before any draws. A pocket lens is about
// 20 pixels wide at the far side of the study. Its glass clears as you walk in.
function visibleWindows(list,c,omit=null){
  const hits=[];
  for(let g of list){
    if(g===omit||!g.enabled||!g.dest.enabled)continue;
    const amount=g===g.w.lens?1-smooth(2.25,4.75,c.position.distanceTo(g.p)):1;
    if(amount<.001)continue;
    const area=onScreenPortal(g,c);
    if(area>.00015)hits.push({g,area,crop:g.crop,amount});
  }
  return hits.sort((a,b)=>b.area-a.area)
}
function setWindows(passes,fade=1){
  for(let {g,rt,amount,crop} of passes){
    g.u.gateOn.value=amount*fade;g.u.gateView.value=rt.texture;
    g.u.gateCrop.value.set(...crop);
  }
}
function releaseWindows(passes){
  for(let {g} of passes){
    g.u.gateOn.value=0;g.u.gateView.value=noise;g.u.gateTwin.value=noise;g.u.twinOpacity.value=0;
  }
}
function waterView(w,from,rt,strength){
  renderPlaneReflect(from,UP,V(),mirrorCam);w.water.visible=false;
  oblique(mirrorCam,UP,V());setPlane(UP,V(),.01);renderPass(w,mirrorCam,rt);w.water.visible=true;
  const u=w.water.material.uniforms;
  u.surfaceMap.value=rt.texture;u.mapped.value=strength;
  u.uFoot.value.copy(from.position);
}
function releaseWater(w){
  if(!w.water)return;
  const u=w.water.material.uniforms;u.surfaceMap.value=noise;u.mapped.value=0;
}
function renderWindow(hit,from,to,rt,deep){
  const {g,crop}=hit,t=g.dest,other=t.w;
  bakeShadow(other);hit.rt=rt;g.crop=crop;
  mapView(g,from,to);cropView(g,to);const wasVisible=t.mesh.visible;t.mesh.visible=false;
  // At the threshold include secondary windows and the sea reflection.
  // A bounded, independent target pool keeps the self-fold free of feedback.
  const strength=deep?1-smooth(.37,1.95,abs(t.normal.dot(tempVec.copy(to.position).sub(t.p)))):0;
  let children=[];
  if(strength>.002){
    children=visibleWindows(other.portals,to,t).filter(h=>h.area>.002).slice(0,2);
    for(let j=0;j<children.length;j++){
      const child=children[j];
      const buffer=nestedRT[j]=target(nestedRT[j],rt.width*child.crop[2]*.82,rt.height*child.crop[3]*.82);
      renderWindow(child,to,extraCam,buffer,false);
    }
    setWindows(children,strength);
    if(other.water&&to.position.y>.035){
      remoteWaterRT=target(remoteWaterRT,rt.width*.62,rt.height*.62);
      waterView(other,to,remoteWaterRT,strength);
    }
  }
  oblique(to,t.normal,t.p);setPlane(t.normal,t.p,.003);
  renderPass(other,to,rt);
  t.mesh.visible=wasVisible;
  releaseWater(other);releaseWindows(children)
}
function draw(w){
  passCount=triangleCount=0;
  globalTime.value=sceneTime;cam.updateMatrixWorld();
  const candidates=w.portals.slice();
  if(w.memories){
    for(const mem of w.memories){
      const d=cam.position.distanceTo(mem.p);
      mem.mesh.visible=mem.enabled&&d<4.08;
      if(mem.mesh.visible){
        mem.u.gateAlpha.value=1-smooth(1.31,4.08,d);
        candidates.push(mem)
      }
    }
  }
  const passes=visibleWindows(candidates,cam).slice(0,qualityLow?2:4);
  bakeShadow(w);
  for(let j=0;j<passes.length;j++){
    const hit=passes[j],scale=qualityLow?.63:1;
    const rt=portalRT[j]=target(portalRT[j],sw*hit.crop[2]*scale,sh*hit.crop[3]*scale);
    renderWindow(hit,cam,viewCam,rt,!qualityLow&&hit.area>.37)
  }
  const blend=qualityLow&&state==='play'?smooth(0,.36,transitionTime):1;
  setWindows(passes,blend);
  const mirror=passes.find(h=>h.g.reflect)?.g;
  if(mirror&&!qualityLow){
    const dist=mirror.normal.dot(tempVec.copy(cam.position).sub(mirror.p));
    const amt=smooth(.4,5,dist)*(mirror.w.awake?.075:.245);
    if(amt>.002){
      reflectRT=target(reflectRT,sw*.38,sh*.38);
      renderPlaneReflect(cam,mirror.normal,mirror.p,mirrorCam);
      oblique(mirrorCam,mirror.normal,mirror.p);mirror.mesh.visible=false;setPlane(mirror.normal,mirror.p,.005);
      renderPass(w,mirrorCam,reflectRT);mirror.mesh.visible=true;
      mirror.u.gateTwin.value=reflectRT.texture;mirror.u.twinOpacity.value=amt;
    }
  }
  if(w.water&&cam.position.y>.035){
    const ratio=qualityLow?.30:.62;
    reflectRT=target(reflectRT,sw*ratio,sh*ratio);
    waterView(w,cam,reflectRT,blend);
  }
  clearPlane();renderPass(w,cam,null);
  releaseWater(w);releaseWindows(passes);
  if(w.memories)for(let g of w.memories)g.mesh.visible=false;
}
function resolutionChange(){
  const r=window.devicePixelRatio||1,w=innerWidth,h=innerHeight;
  screen.width=w;screen.height=h;
  const maxPixelCount=qualityLow?475000:(touch?1190000:2130000);
  px=min(qualityLow?1:1.7,r,sqrt(maxPixelCount/(w*h)));
  sw=max(2,Math.round(w*px));sh=max(2,Math.round(h*px));
  renderer.setSize(sw,sh,false);cam.aspect=w/h;
  cam.updateProjectionMatrix();
  fast.value=qualityLow?1:0;
  for(let world of worlds)for(let [cloud,n] of world.clouds)cloud.geometry.setDrawRange(0,qualityLow?floor(n*.48):n);
}
function initRenderer(){
  renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:!qualityLow,stencil:false,preserveDrawingBuffer:false});
  renderer.autoClear=false;renderer.setClearColor(0x15223b);
  cam=new T.PerspectiveCamera(65,1,.018,330);
  viewCam=cam.clone();mirrorCam=cam.clone();extraCam=cam.clone();buildNoise();resolutionChange();
}
