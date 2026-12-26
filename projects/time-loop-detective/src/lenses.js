import {recordLens} from './director.js'
import {firstSurface} from './visibility.js'
import {follow} from './tracking.js'
import {Vector3 as V, Spherical,Raycaster,Vector2} from 'three'
import {cast,bio,clamp,lerp,smooth} from './score.js'
import {vec,xyz,cutaway} from './world.js'

// Each lens is a physical vantage and a centre of orbit, never a pre-render.
// Key photographs remain obtainable from any unobstructed, close-enough angle.
export const views={
 hall:{n:'邮厅全景',sub:'中央与两翼',eye:[1.59,3.38,11.98],at:[0,2.46,.08],f:42,min:8.5,wide:1.48},
 bird:{n:'中央燕台',sub:'玻璃罩与翼纹',eye:[.772,2.09,3.62],at:[0,1.79,0],f:32,min:1.34,wide:.88},
 dial:{n:'燕台背板',sub:'北侧检修口',eye:[-1.587,1.26,-2.749],at:[-.093,.866,-.988],f:32,min:.83,wide:.88},
 bench:{n:'东翼工桌',sub:'修表工具',eye:[3.808,2.361,4.515],at:[4.037,1.245,2.755],f:41,min:1.03,wide:1.129},
 book:{n:'西侧柜台',sub:'封存登记处',eye:[-3.841,2.60,4.556],at:[-4.33,1.118,3.185],f:44,min:1.015,wide:.99},
 rail:{n:'空中邮路',sub:'三向分流管',eye:[-1.3,4.673,6.045],at:[-.74,3.747,-.039],f:36,min:2.4,wide:1.61},
 west:{n:'西退信匣',sub:'月牙徽记',eye:[-4.222,2.046,2.424],at:[-4.95,1.566,.245],f:39,min:1.07,wide:.92},
 east:{n:'东典藏匣',sub:'菱形徽记',eye:[4.176,2.084,2.391],at:[4.91,1.615,.253],f:39,min:1.07,wide:.92},
 clock:{n:'北墙钟巢',sub:'交接窗',eye:[1.843,3.243,-1.052],at:[0,3.49,-4.044],f:50,min:1.94,wide:1.06},
 plan:{n:'俯瞰邮厅',sub:'人物动线',eye:[.08,14.562,4.17],at:[0,.782,.56],f:39,min:7.06,wide:1.49},
}
export const viewName=id=>id==='director'?'整卷回放':views[id]?.n||(bio[id]?.name+' · 跟拍')
export const freshLens=id=>({id,yaw:0,tilt:0,zoom:1})
export function sanitizeLens(l){
  if(!l||typeof l.id!=='string'||(!Object.hasOwn(views,l.id)&&!cast.includes(l.id)&&l.id!=='director'))return freshLens('hall')
  return {id:l.id,yaw:clamp(+l.yaw||0,-6.29,6.29),tilt:clamp(+l.tilt||0,-1.5,1.5),zoom:clamp(+l.zoom||1,.45,3.3)}
}
export function solveCamera(world,l,f,aspect=world.camera.aspect){
  l=recordLens(l,f.t)
  const v=views[l.id],ref=v?{...v,eye:vec(v.eye),at:vec(v.at)}:follow(l.id,f)
  if(l.id==='bench'){
    const a=smooth(165.6,173.3,f.t)*(1-smooth(204.2,209.5,f.t))
    ref.eye.lerp(vec([3.15,2.529,4.416]),a)
    ref.at.lerp(vec([3.579,1.312,2.916]),a)
    ref.f=lerp(ref.f,32,a)
  }
  if(l.id==='book'){
    ref.at.x=-4.166
    ref.at.z=3.124
  }
  if(l.id==='dial'){
    const a=smooth(112,119,f.t)
    ref.eye.x=lerp(1.734,-1.587,a)
    ref.at.x=lerp(.119,-.093,a)
  }
  if(l.id==='rail'){
    const u=smooth(271.5,281.8,f.t)
    ref.at.x=-3.99*u
    ref.eye.x=ref.at.x+1.11
    ref.eye.y=3.01
    ref.eye.z=4.78
    ref.wide=1.35
  }
  const at=ref.at,az=new Spherical().setFromVector3(ref.eye.sub(at))
  az.theta+=l.yaw;az.phi=clamp(az.phi+l.tilt,.085,1.793)
  const wide=clamp(ref.wide/aspect,1,1.994)
  az.radius=Math.max(ref.min,az.radius/Math.max(.45,l.zoom))
  const eye=at.clone().add(new V().setFromSpherical(az))
  eye.y=Math.max(.26,eye.y)
  let vfov=Math.atan(Math.tan(ref.f*Math.PI/360)*wide)*360/Math.PI
  return {eye,at,fov:clamp(vfov,20,80)}
}
export function aimLens(world,l,f){
  l=recordLens(l,f.t)
  const a=solveCamera(world,l,f)
  world.aim(a.eye,a.at,a.fov)
  world.camera.userData.corridor=cast.includes(l.id)&&Math.abs(f.people[l.id].x)>6.94
  cutaway(world.o,world.camera)
}
// Tap handling uses the actual set of meshes rendered this frame. Glass,
// decals and atmospheric particles transmit the ray. Hidden walls do not.
const ray=new Raycaster()
export function touched(world,clientX,clientY,rect){
  ray.setFromCamera(new Vector2((clientX-rect.left)*2/rect.width-1,-(clientY-rect.top)*2/rect.height+1),world.camera)
  ray.far=50
  const hit=firstSurface(world,ray)
  if(!hit)return null
  let node=hit.object
  while(node.parent&&node.parent!==world.hall)node=node.parent
  return {top:node.name,name:hit.object.name,p:hit.point}
}
export function project(world,point){
  const q=point.clone().project(world.camera)
  return {x:q.x*.5+.5,y:.5-q.y*.5,inFrame:q.z>0&&q.z<1&&Math.abs(q.x)<.985&&Math.abs(q.y)<.986}
}
export function exposure(world,clue,frame){
  const {camera,o}=world
  if(!clue.active(frame))return null
  const point=clue.point?clue.point(o,frame):xyz(o[clue.node],clue.offset||[0,0,0])
  const p=project(world,point)
  if(!p.inFrame)return null
  const dir=camera.position.clone().sub(point),dist=dir.length()
  dir.normalize()
  if(clue.front&&dir.dot(vec(clue.front))<(clue.dot??.25))return null
  // Ratio of a metre on the film plane to the short side of the viewport.
  let r=1/(2*dist*Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect))
  if(r<clue.near)return null
  ray.set(camera.position,dir.negate());ray.far=dist+.035
  const first=firstSurface(world,ray)
  if(first&&first.distance<dist-(clue.slack||.066)){
    let cursor=first.object,match=false
    while(cursor&&cursor!==world.hall){
      if(cursor.name===clue.node||clue.through?.includes(cursor.name)){match=true;break}
      cursor=cursor.parent
    }
    if(!match)return null
  }
  return {...p,dist,coverage:r}
}
