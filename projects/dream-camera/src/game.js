// Simulation state is independent of render rate. Paths, collision bounds and
// shots use the same scene units as the actual geometry (one metre per unit).
const names=['夜航书房','浮鲸浅海','失重星台','折页之城','镜头花园','暮色剧场'];
const english=['NIGHT STUDY','TIDAL SKY','ORRERY','FOLDED CITY','LENS GARDEN','AFTERGLOW'];
const subjects=['引路的月蛾','逐日鲸','双环合日','墙上的日蚀','花冠上的月蛾','归来的鲸'];
const descriptions=[
  '对准镜前的月蛾。银镜、右侧星门、身后红门和黄铜相机的镜头都能走进。',
  '抬头拍鲸。走向右侧石座上的小相机，你会随镜头缩小。',
  '在星环前升降、横移，让金色光核落到蓝环正中再拍。',
  '沿红毯走上墙，或从侧门折到上层，再拍下日蚀。',
  '长按上浮，升过花冠，拍下大月蛾。松手会缓慢落下。',
  '前五张底片会出现在台上。靠近可走回拍摄地。等鲸游回月前，拍下最后一帧。'
];
const echoes=['月蛾穿过了镜面','潮水送来一条石路','星环合拢了','现在，墙也有了地平线','花粉落成一场小雪','放映开始了'];
const gateTitles={brass:'走进黄铜相机',dial:'走出黄铜镜头',silver:'穿过银镜',tide:'返回银镜',dome:'走进星门',homeward:'返回书房',print:'穿过红门',study:'回到书房',little:'走进小相机',giant:'走出镜头',ebb:'踏上红毯',wall:'回到浅海',summit:'通向星台',zenith:'进入上层',spine:'折返下层',hinge:'折到上层',cell:'走向幕布',negative:'穿过花门',nadir:'走向剧场',violet:'飞向星台'};
const locationKey='dreamcamera.v1.camera';
let savedTrip=null;
const saveKey='dreamcamera.v1.ink',prefKey='dreamcamera.v1.settings';
let state='title',visited=1,photos=Array(6).fill(null),roll=[],history=[],follow=-1,wasMoving=false;
let transitionTime=0,lastAreaTime=0,remindAt=0,pendingShot=false,finishedAt=-1,aimLatched=false;
let localSave=true,lowUser=null,muted=false,quiet=matchMedia('(prefers-reduced-motion:reduce)').matches,showPath=true,hideHUD=false,zoom=false;
let photoFlash=0,travelFlash=0,hasStarted=false;
const P={id:0,p:V(0,1.61,4.75),v:V(),yaw:0,pitch:0,bob:0,phase:0,scale:1,roll:0,flyHang:0,step:0,grounded:true};
const keys=new Set(),input={x:0,y:0,ascend:false,descend:false,drag:false,moveTouch:null,viewTouch:null,lookX:0,lookY:0,fast:false};
const touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
const holding=k=>keys.has(k)?1:0;
const finished=()=>photos.every(Boolean),tally=()=>photos.filter(Boolean).length,developed=()=>photos.slice(0,5).every(Boolean);
const nowWorld=()=>worlds[P.id];
function persist(){
  try{
    localStorage.setItem(prefKey,JSON.stringify({muted,quiet,showPath,lowUser}));
    localStorage.setItem(saveKey,JSON.stringify({visited,photos:photos.map(p=>p?{id:p.id,url:p.thumb||p.url,spawn:p.spawn}:null)}));
    localSave=true;
  }catch(err){localSave=false}
}
function loadProgress(){
  try{
    const s=JSON.parse(localStorage.getItem(saveKey)||'{}');
    if(Array.isArray(s.photos)&&s.photos.length===6){
      photos=s.photos.map((a,i)=>a&&typeof a.url==='string'&&a.url.length<1700000&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(a.url)?{id:i,url:a.url,thumb:a.url,spawn:Array.isArray(a.spawn)&&a.spawn.length===5&&a.spawn.every(n=>Number.isFinite(n)&&abs(n)<150)?a.spawn:null}:null);
      if(!developed())photos[5]=null;
      visited=(Number(s.visited)||1)&63;
    }
    const p=JSON.parse(localStorage.getItem(prefKey)||'{}');
    const trip=JSON.parse(localStorage.getItem(locationKey)||'null');
    if(validPosition(trip?.here))savedTrip=trip;
    lowUser=typeof p.lowUser==='boolean'?p.lowUser:null;
    muted=!!p.muted;quiet=p.quiet??matchMedia('(prefers-reduced-motion:reduce)').matches;showPath=p.showPath!==false;
  }catch(err){localSave=false}
  qualityLow=lowUser??(touch && (navigator.deviceMemory||6)<=4);
}
function refreshWorldState(){
  for(let i=0;i<5;i++)preparePrintDoor(i,photos[i]);
  worlds[0].awake=!!photos[0];
  worlds[5].subject.visible=developed();
  worlds[5].u.uReveal.value=finished()?1:developed()?.58:0;
  for(let w of worlds)w.awake=!!photos[w.id];
}
function setPose(id,spawn=worlds[id].spawn){
  P.id=id;P.p.set(spawn[0],spawn[1],spawn[2]);P.v.set(0,0,0);
  P.yaw=spawn[3];P.pitch=spawn[4];P.scale=1;P.bob=P.phase=P.step=P.flyHang=P.roll=0;
  P.grounded=true;zoom=false;transitionTime=0;input.lookX=input.lookY=0;
}
function bookmark(){
  return {id:P.id,spawn:[P.p.x,P.p.y,P.p.z,P.yaw,P.pitch]}
}
// The checkpoint is small and separate from the image data. In particular,
// do not re-encode the full album when a mobile browser backgrounds a tab.
function validPosition(v){
  if(!v||!Number.isInteger(v.id)||v.id<0||v.id>5||!Array.isArray(v.spawn)||v.spawn.length!==5)return false;
  if(!v.spawn.every(n=>Number.isFinite(n)&&abs(n)<150))return false;
  const [x,y,z,yaw,pitch]=v.spawn,w=worlds[v.id];
  if(abs(pitch)>1.44||abs(yaw)>6.4)return false;
  if(!w)return true;
  const [x0,x1,z0,z1]=w.bounds;
  return x>=x0&&x<=x1&&z>=z0&&z<=z1&&y>=-5.65&&y<=13.6;
}
function savePosition(){
  if(!hasStarted||!localSave)return;
  try{
    const here=bookmark();
    if(!tally()&&!history.length&&P.id===0&&here.spawn.every((v,j)=>abs(v-worlds[0].spawn[j])<.01))localStorage.removeItem(locationKey);
    else if(validPosition(here))localStorage.setItem(locationKey,JSON.stringify({here,past:history.slice(-32)}));
  }catch(err){localSave=false}
}
function resumeTrip(){
  if(!validPosition(savedTrip?.here)){savedTrip=null;return false}
  const {here,past}=savedTrip;savedTrip=null;
  setPose(here.id,here.spawn);
  history=Array.isArray(past)?past.filter(validPosition).slice(-32):[];
  P.scale=cameraScale();P.flyHang=1.6;P.grounded=!nowWorld().float&&P.p.y<=nowWorld().eye+.01;
  if(follow===P.id)follow=-1;
  return true
}
function addHistory(item=bookmark()){
  history.push(item);if(history.length>32)history.shift()
}
function arrive(id,via=null){
  const fresh=!(visited&(1<<id));visited|=1<<id;
  if(fresh)persist();
  if(follow===id)follow=-1;
  transitionTime=0;lastAreaTime=sceneTime;aimLatched=false;
  if(quiet===false)travelFlash=via?.shape==='lens'?.21:.103;
  audioEngine?.region(id);audioEngine?.cross(id,via?.shape==='lens');
  announceArea(via);savePosition()
}
function returnOne(){
  const last=history.pop();
  if(last){setPose(last.id,last.spawn);arrive(last.id);toast('已回到上一个入口')}
  else{resetPlace();toast('已回到本区起点')}
}
function resetPlace(){setPose(P.id);arrive(P.id)}
function returnHome(){if(P.id!==0)addHistory();setPose(0);arrive(0)}
function renew(){
  photos=Array(6).fill(null);visited=1;roll=[];history=[];finishedAt=-1;follow=-1;savedTrip=null;
  for(let j=0;j<5;j++)framePhoto(worlds[5],j,null);
  persist();refreshWorldState();setPose(0);arrive(0);
}
function gateLocal(g,pos){return pos.clone().sub(g.at).applyQuaternion(g.invLocal)}
function insideGate(g,p,pad=0){
  const x=abs(p.x),y=p.y,w=g.width*.5-pad,h=g.height*.5-pad;
  if(x>w||abs(y)>h)return false;
  if(g.memory)return true;
  if(g.shape==='arch')return y<=h-w || x*x+(y-h+w)**2<=w*w;
  return (x/w)**2+(y/h)**2<=1
}
function crossGate(g,at){
  const t=g.dest,sz=g.ratio,reverse=gateLocal(g,at);
  // Return leaves the player facing the door, just outside its rim.
  reverse.z=g.shape==='lens'?1.17:1.06;
  const src=reverse.applyQuaternion(g.qLocal).add(g.at);
  if(!g.w.float)src.y=g.w.eye;
  addHistory({id:P.id,spawn:[src.x,src.y,src.z,g.yaw,0]});
  if(g.memory){
    const local=gateLocal(g,at);local.y+=g.at.y-1.61;
    P.p.copy(t.at).add(local.applyQuaternion(g.logicDelta));
    const orient=g.logicDelta.clone().multiply(Q(P.yaw,P.pitch,P.roll));
    const angles=new T.Euler().setFromQuaternion(orient,'YXZ');
    P.v.applyQuaternion(Q(g.exitYaw-g.yaw)).multiplyScalar(.61);
    P.yaw=angles.y;P.pitch=clamp(angles.x,-1.43,1.43);P.roll=angles.z;
    P.scale=1;P.id=t.w.id;P.bob=0;P.flyHang=1.6;
    arrive(P.id,g);toast('走进第 '+String(P.id+1).padStart(2,'0')+' 帧  ·  '+names[P.id]);
    return;
  }
  P.p.copy(at.clone().sub(g.at).applyQuaternion(g.logicDelta).multiplyScalar(sz).add(t.at));
  P.v.applyQuaternion(g.logicDelta).multiplyScalar(sz);
  P.yaw=wrap(P.yaw+t.yaw+PI-g.yaw);P.id=t.w.id;
  P.p.addScaledVector(V(0,0,1).applyQuaternion(t.qLocal),.003*min(1,sz));
  P.scale=t===t.w.lens?1/t.ratio:1;
  P.grounded=false;P.bob=0;P.flyHang=0;
  if(t.w.float)P.v.y*=.22;
  else P.v.y=clamp(P.v.y,-.46,1.3);
  if(g===g.w.lens)P.v.clampLength(0,6.2);
  arrive(P.id,g)
}
function resolveMotion(before,move){
  let w=nowWorld(),p=P.p,r=.205*P.scale;
  p.add(move);
  // A swept segment is tested before any discrete overlap test: even a
  // fast step cannot skip a thin portal or its aperture boundary.
  const active=w.memories?[...w.portals,...w.memories.filter(g=>g.enabled)]:w.portals;
  for(let g of active){
    const a=gateLocal(g,before),b=gateLocal(g,p);
    if(min(abs(a.z),abs(b.z))>1&&a.z*b.z>0)continue;
    const inside=insideGate(g,b,r*.69),back=(a.z<0&&b.z>=0);
    if(a.z>=0&&b.z<=0&&a.z>b.z){
      const t=a.z/(a.z-b.z);
      if(g.enabled&&insideGate(g,a.clone().lerp(b,t),r*.69)){
        crossGate(g,p.clone());return true;
      }
    }
    const hw=g.width/2,hh=g.height/2,outer=g===w.lens?.478*g.width/.618:.27;
    if(abs(b.x)>hw+outer+r||abs(b.y)>hh+outer+r)continue;
    if(!g.enabled||!inside||a.z<0||back){
      const thick=g===w.lens?(a.z<0?.716:.094)*g.width/.618:.178;
      if(abs(b.z)<r+thick||a.z*b.z<0){
        let side=a.z>=0?1:-1;
        if(insideGate(g,a,r*.69)&&a.z>0&&a.z<r+thick&&!inside){
          b.x=clamp(b.x,-hw+r,hw-r);
          if(!insideGate(g,b,r*.69))b.y=a.y;
        }else b.z=side*(r+thick);
        p.copy(b.applyQuaternion(g.qLocal).add(g.at))
      }
    }
  }
  const [xmin,xmax,zmin,zmax]=w.bounds;
  p.x=clamp(p.x,xmin+r,xmax-r);p.z=clamp(p.z,zmin+r,zmax-r);
  for(let o of w.solids){
    if(o.frame?.enabled||p.y-w.eye>o.h||p.y<o.bottom)continue;
    let dx=p.x-o.x,dz=p.z-o.z;
    if(o.r){
      const len=sqrt(dx*dx+dz*dz);
      if(len<r+o.r){
        const normal=V(dx,0,dz).normalize();if(len<.0001)normal.x=1;
        p.addScaledVector(normal,o.r+r-len)
      }
    }else{
      const ax=o.w+r-abs(dx),az=o.d+r-abs(dz);
      if(ax>0&&az>0){if(ax<az)p.x+=ax*(dx<0?-1:1);else p.z+=az*(dz<0?-1:1)}
    }
  }
  return false;
}
function cameraScale(){
  const g=nowWorld().lens;
  if(!g)return 1;
  const q=gateLocal(g,P.p);
  if(q.z<0)return 1;
  return mix(1/g.ratio,1,smooth(.041,2.05,sqrt(q.z*q.z+q.x*q.x*3.3)));
}
function step(dt){
  const w=nowWorld(),isFloating=w.float,isLight=w.lightGravity;
  const up=input.ascend||keys.has('Space'),down=input.descend||keys.has('ControlLeft')||keys.has('KeyC')||keys.has('KeyQ');
  P.roll=damp(P.roll,0,6,dt);
  const lookRate=(zoom?.74:1.43)*dt;
  P.yaw=wrap(P.yaw+(holding('ArrowLeft')-holding('ArrowRight'))*lookRate);
  P.pitch=clamp(P.pitch+(holding('ArrowUp')-holding('ArrowDown'))*lookRate,-1.43,1.43);
  P.scale=cameraScale();
  const walk=input.y+holding('KeyW')-holding('KeyS'),strafe=input.x+holding('KeyD')-holding('KeyA');
  const running=holding('ShiftLeft')||holding('ShiftRight')||input.fast;
  const speed=(isFloating?4.62:isLight?3.66:3.57)*(running?1.65:1)*(zoom?.57:1)*P.scale;
  const dir=V(strafe,0,-walk).applyQuaternion(Q(P.yaw,isFloating?P.pitch:0));
  if(isFloating)dir.y+=(up?1:0)-(down?1:0);
  dir.clampLength(0,1).multiplyScalar(speed);
  const k=isFloating?6.8:13.9;
  P.v.x=damp(P.v.x,dir.x,k,dt);P.v.z=damp(P.v.z,dir.z,k,dt);
  if(isFloating)P.v.y=damp(P.v.y,dir.y,6.8,dt);
  else if(isLight){
    if(up){P.v.y=damp(P.v.y,3.52,6,dt);P.flyHang=1.36}
    else if(down){P.v.y=damp(P.v.y,-3.97,6,dt);P.flyHang=0}
    else if(P.flyHang>0){P.v.y=damp(P.v.y,0,6.8,dt);P.flyHang-=dt}
    else P.v.y=max(-2.96,P.v.y-2.74*dt)
  }else{
    if(up&&P.grounded&&!P.wasUp&&P.scale>.91){P.v.y=4.36;P.grounded=false;audioEngine?.foot(w.id,.7)}
    P.v.y=max(-9,P.v.y-13.9*dt)
  }
  P.wasUp=up;
  const before=P.p.clone(),move=P.v.clone().multiplyScalar(dt);
  if(w.lens&&P.scale<.9999){
    const g=w.lens,coord=gateLocal(g,P.p),d=coord.z;
    // A gentle magnetic centre tracks the narrowing optical axis only
    // when approaching the front of the lens. The player may back away.
    if(d>=0&&d<2.36&&abs(coord.x)<.53+d*.35&&P.v.dot(g.normal)<-.04){
      const correction=-coord.x*(1-exp(-dt*(2.1+7.2*(1-P.scale))));
      move.addScaledVector(RIGHT.clone().applyQuaternion(g.qLocal),correction);
    }
    if(P.scale<.92){
      const y=mix(w.eye,g.at.y,smooth(.08,.67,1-P.scale));
      move.y=damp(P.p.y,y,13.5,dt)-P.p.y;P.v.y=0;
    }
  }
  if(resolveMotion(before,move))return;
  if(isFloating){
    P.p.y=clamp(P.p.y,-5.57,13.49);
    for(let g of w.portals){
      let a=gateLocal(g,P.p);
      if(abs(a.x)<2.36&&abs(a.z)<2.46&&a.y>-g.height*.5-.13&&a.y<-.23){
        const base=g.at.y-g.height*.5;
        P.p.y=max(base+.43,P.p.y);
      }
    }
  }else{
    if(P.p.y<=w.eye){P.p.y=w.eye;P.v.y=0;P.grounded=true}
    else P.grounded=false;
    const ceil=isLight?6.51:w.eye+2.54;
    if(P.p.y>ceil){P.p.y=ceil;P.v.y=min(0,P.v.y)}
  }
  const distance=before.distanceTo(P.p)/P.scale;
  P.step+=distance;P.phase+=distance*2.72;
  const moving=distance>.18*dt&&!isFloating&&P.grounded;
  P.bob=damp(P.bob,moving&&!quiet?.024:0,10,dt);
  if(moving&&P.step>1.65){P.step%=1.65;audioEngine?.foot(w.id,clamp(P.v.length()/3.6,.29,1))}
  transitionTime+=dt;
}
function advance(dt){
  if(state==='play'){
    P.yaw=wrap(P.yaw-input.lookX);P.pitch=clamp(P.pitch-input.lookY,-1.43,1.43);
    input.lookX=input.lookY=0;
    let remaining=dt;
    while(remaining>1e-7){let d=min(1/90,remaining);step(d);remaining-=d}
  }
  if(state==='play'||state==='title'){
    sceneTime+=dt;
    for(let w of worlds)for(let fn of w.anims)fn(sceneTime,dt);
    if(worlds[0].awake){
      let m=worlds[0].subject;
      const travel=smooth(0,1.87,sceneTime-(worlds[0].shotAt??-7));
      m.position.x+=travel*2.87;m.position.y+=travel*2.38;m.position.z-=travel*.43;
    }
    const w=worlds[1];
    w.causeway.position.y=damp(w.causeway.position.y,w.awake?0:-.87,2.28,dt);
    if(P.id===1)w.water.material.uniforms.uFoot.value.copy(P.p);
    if(finished()&&finishedAt>=0)worlds[5].u.uReveal.value=smooth(finishedAt,finishedAt+1.52,sceneTime);
  }
  photoFlash=max(0,photoFlash-dt*2.65);travelFlash=max(0,travelFlash-dt*.78);
  updateCamera(dt)
}
function updateCamera(dt){
  if(state==='title'){
    const portrait=screen.width<screen.height;
    cam.position.set(portrait?-.04:-1.23,1.69,portrait?3.94:4.16);
    cam.quaternion.copy(Q((portrait?.04:.226)+(quiet?0:.015*sin(sceneTime*.24)),portrait?-.09:.089));
    cam.fov=portrait?84:67;
  }else{
    const p=P.p.clone();p.y+=P.bob*sin(P.phase*2)*P.scale;
    const pose=lensPose(P.id,p,P.yaw,P.pitch,P.roll);
    cam.position.copy(pose.p);cam.quaternion.copy(pose.q);
    const wide=screen.width<screen.height;
    const fov=(wide?83:66)*(zoom?.59:1);
    cam.fov=damp(cam.fov,fov,15,dt)
  }
  cam.near=.014*max(P.scale,.12);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
}
// The objective is always a real object in the view. The projection test is
// independent of field of view and includes a parallax condition in orbit.
// A subject behind a portal is in the wrong space even if its bearing
// happens to coincide with the viewfinder. Test the actual framed opening.
function maskedByDoor(w,p){
  for(const g of w.portals){
    const start=cam.position.clone().sub(g.p),end=p.clone().sub(g.p);
    const near=start.dot(g.normal),far=end.dot(g.normal);
    if(near*far>=0)continue;
    const crossing=start.lerp(end,near/(near-far)).applyQuaternion(g.inv);
    if(insideGate(g,crossing,-.018))return true;
  }
  return false
}
function shootability(){
  const w=nowWorld(),p=w.subjectPoint().clone(),d=p.clone().sub(cam.position),dist=d.length();
  const axis=AHEAD.clone().applyQuaternion(cam.quaternion);
  const facing=d.normalize().dot(axis);
  let framed=facing>cos((touch?.159:.12)*(zoom?.73:1)),allowed=true,reason='';
  if(w.id===0&&cam.position.z<-2.97){allowed=false;reason='回到银镜前拍月蛾'}
  if(w.id===1&&P.p.z<-15.77){allowed=false;reason='退回石路，从侧面拍鲸'}
  if(w.id===2){
    const s=w.sight;
    if(P.p.z<s.z+.79){allowed=false;reason='回到蓝环与书房之间'}
    else{
      const fraction=(P.p.z-s.z)/(P.p.z-p.z);
      const dx=mix(P.p.x,p.x,fraction)-s.x,dy=mix(P.p.y,p.y,fraction)-s.y;
      allowed=dx*dx+dy*dy<.354*.354;
      if(!allowed){
        if(abs(dx)>abs(dy))reason=dx>0?'移向星环左侧，让两心重合':'移向星环右侧，让两心重合';
        else reason=dy>0?'下降一点，让光核对准蓝环':'上升一点，让光核对准蓝环';
      }
    }
  }
  if(w.id===3&&P.p.z>-ARC-.34){allowed=false;reason='沿红毯走上墙，或穿过侧门'}
  if(w.id===4&&P.p.y<4.16){allowed=false;reason=touch?'按住 ↑ 上浮，越过花冠':'按住空格上浮，越过花冠'}
  if(w.id===5&&!developed()){allowed=false;reason='还差 '+(5-tally())+' 张底片，鲸才会回来'}
  if(w.id===5&&P.p.z<-4.46){allowed=false;reason='站回红毯，拍下归鲸'}
  if(dist<.36){allowed=false;reason='退远一点，再取景'}
  if(framed&&allowed&&maskedByDoor(w,p)){allowed=false;reason='入口遮住了取景，换个角度'}
  const ready=allowed&&framed;
  return {framed,allowed,ready,p,reason,dist,facing};
}
function nextGate(to){
  if(to===P.id)return null;
  const queue=[[P.id,null]],seen=new Set([P.id]);
  while(queue.length){
    const [id,first]=queue.shift();
    for(let g of worlds[id].portals){
      const dest=g.dest.w.id;
      if(!g.enabled||seen.has(dest))continue;
      if(dest===to)return first||g;
      seen.add(dest);queue.push([dest,first||g]);
    }
  }
  return null;
}
// Recommended circuits favour a fresh neighbouring view. No order is enforced.
const suggested=[[1,2,5],[3,4,0],[3,5,0],[2,1],[5,1],[0,2,4]];
function pathGoal(){
  if(follow>=0&&follow!==P.id)return nextGate(follow);
  if(!photos[P.id]&&(P.id!==5||developed()))return null;
  if(finished())return null;
  let to=suggested[P.id].find(i=>!photos[i]&&(i!==5||developed()));
  if(to===undefined){
    // The exhibition may serve as a shortcut before the last exposure.
    to=photos.findIndex(p=>!p);
    if(P.id===4&&to!==1&&!photos[2])to=5;
  }
  return nextGate(to)
}
function goalDescription(info){
  let route=pathGoal(),target,short='',gate=null,focus=false;
  if(route){
    target=route.p.clone();gate=route;
    short=gateTitles[route.id]+'  ·  '+names[route.dest.w.id];
    if(['nadir','zenith','homeward'].includes(route.id))short+='  ·  '+(touch?'↑ ↓ 调高度':'空格 / C 调高度');
    if(route===route.w.lens&&P.scale<.79)short='继续向前  ·  现在是原来的 1 / '+Math.round(1/P.scale);
    if(route.id==='summit'&&P.p.z>-ARC) {target=chart(3,V(0,1.61,-2.8));short='先沿红毯走上墙'}
    if(route.id==='wall'&&P.p.z< -6.7){target=chart(3,V(0,1.61,-5.3));short='沿红毯走下墙'}
  }else if(!photos[P.id]){
    target=info.p;focus=info.facing>.69;
    short=info.reason||('对准'+subjects[P.id]+'  ·  '+(touch?'轻触快门':'E 拍摄'));
    if(info.ready)short='已对焦  ·  '+(touch?'轻触快门':'按 E 拍摄');
    if(P.id===3&&!info.allowed) {target=chart(3,V(0,1.61,P.p.z>0?-.6:-ARC-1.25));focus=false}
    if(P.id===2&&!info.allowed&&P.p.z<-.32){
      target=V(0,3.44,4.9);focus=false
    }
  }else{short=sceneTime-lastAreaTime<3.4?'底片已集齐  ·  可以继续漫游':''}
  if(P.id===5){
    const near=worlds[5].memories.find(g=>g.enabled&&g.p.distanceTo(P.p)<3.46&&gateLocal(g,P.p).z>0);
    if(near&&follow<0&&(!info.framed||!info.allowed||photos[5])){
      target=near.p;short='走进第 '+(near.slot+1)+' 帧  ·  返回拍照地点';gate=near
    }
  }
  if(gate&&target&&target.distanceTo(gate.p)<.1){
    const a=gateLocal(gate,P.p);
    if(a.z>=0&&a.z<max(.61,gate.width*.57)&&insideGate(gate,a,P.scale*.13)
        &&gate.normal.dot(AHEAD.clone().applyQuaternion(cam.quaternion))<-.24)target=null;
  }
  return {target,short,gate,focus};
}
function requestedShot(){if(state==='play'&&!pendingShot&&photoFlash<.05)pendingShot=true}
function copyImage(src,longest,q){
  const c=document.createElement('canvas'),ratio=min(1,longest/max(src.width,src.height));
  c.width=max(1,Math.round(src.width*ratio));c.height=max(1,Math.round(src.height*ratio));
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',q)
}
function expose(){
  pendingShot=false;
  let info=shootability(),key=info.ready&&!photos[P.id],photo={...bookmark(),url:copyImage(canvas,1600,.92),thumb:copyImage(canvas,820,.806)};
  if(key){
    photos[P.id]=photo;
    if(P.id<5)framePhoto(worlds[5],P.id,photo.thumb);
    nowWorld().shotAt=sceneTime;refreshWorldState();persist();savePosition();
    if(finished())finishedAt=sceneTime;
    toast(echoes[P.id]+'   '+tally()+' / 6',2.67,photo);
  }else{
    roll.unshift(photo);roll.length=min(roll.length,10);
    const note=!photos[P.id]&&info.framed&&info.reason?info.reason:'照片已放入相册';
    toast(note,1.92,photo)
  }
  photoFlash=quiet?.11:.47;audioEngine?.shutter(key);updateProgress();
}
function fullResetUI(){
  input.x=input.y=input.lookX=input.lookY=0;input.ascend=input.descend=input.fast=false;
  keys.clear();P.wasUp=false;input.moveTouch=input.viewTouch=null;
  const s=$('stick');s.style.left=s.style.top='';s.classList.remove('engaged');$('knob').style.transform='';
}
