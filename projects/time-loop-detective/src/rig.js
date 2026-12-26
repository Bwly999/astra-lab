import {Vector3 as V} from 'three'
import {cast,clamp,smooth,gate,frameAt} from './score.js'
import {vec,xyz} from './world.js'

const down=new V(0,-1,0),pi=Math.PI
const local=(node,v)=>node.worldToLocal(v.clone())

// Solve the two-link chain in the coordinate frame of its parent. Nothing
// depends on last frame's quaternion, even after arbitrarily large jumps.
function bend(first,second,target,pole,a,b){
  const d=target.clone().sub(first.position)
  const length=clamp(d.length(),Math.abs(a-b)+.0001,a+b-.00001)
  d.normalize()
  const n=pole.addScaledVector(d,-pole.dot(d)).normalize()
  const u=(a*a-b*b+length*length)/(2*length)
  const elbow=d.clone().multiplyScalar(u).addScaledVector(n,Math.sqrt(Math.max(0,a*a-u*u)))
  first.quaternion.setFromUnitVectors(down,elbow.clone().normalize())
  const dir=d.multiplyScalar(length).sub(elbow).normalize().applyQuaternion(first.quaternion.clone().invert())
  second.quaternion.setFromUnitVectors(down,dir)
}
function body(o,id,state){
  const {t}=state, p=state.people[id],root=o[id],spine=o[id+'Spine'],head=o[id+'Head']
  const idx=cast.indexOf(id), idle=Math.sin(t*1.87+idx*3.22)
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw
  const raise=Math.cos(p.phase)*p.walk
  for(let s of [-1,1]){
    const k=id+(s<0?'R':'L'),leg=o[k+'Leg'],shin=o[k+'Shin']
    const swing=Math.max(0,s*raise)
    const bob=-.008-.028*p.walk+.015*swing*swing
    leg.position.y=.752+bob
    const z=.182*s*p.walk*Math.sin(p.phase)
    bend(leg,shin,new V(.109*s,.105+.104*swing,z),new V(.054*s,0,1),.330,.320)
    const foot=o[k+'Foot']
    foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert()
    foot.rotateX(.16*swing)
  }
  const register=gate(16,18,42,45,t)+gate(214,216,238,241,t)
  const lookDown=id==='He'?.24*gate(45,48,50,52,t)+.34*gate(128,132,143,144.4,t)+.28*gate(168,170,203,205,t)
      :id==='Luo'?.31*register+.29*gate(91,94,106,109,t):.094*state.camera
  spine.position.y=.747+.0048*idle-.025*p.walk+.011*Math.abs(raise)
  spine.rotation.set(.026+lookDown+.044*p.walk,.071*p.walk*Math.sin(p.phase),-.035*raise+.012*idle,'YXZ')
  const [rel,pitch]=p.gaze
  head.rotation.set(clamp(pitch*.71-lookDown*.46,-.46,.53)+.021*idle,clamp(rel,-.96,.96)+.046*Math.sin(t*.91+idx),.032*Math.sin(t*1.37-idx)-.018*raise,'YXZ')
  const blink=(t+idx*1.119)%(3.84+.29*idx)
  o[id+'Eyes'].scale.y=1-.936*gate(2.91,2.992,3.024,3.112,blink)
}

function prop(o,f){
  const {t,route}=f
  o.Hour.rotation.z=f.hour;o.Minute.rotation.z=f.minute;o.Seconds.rotation.z=f.second
  o.Arrow.rotation.z=o.Flag.rotation.z=route*pi/2
  o.Winder.rotation.z=f.wind*pi*4
  o.Cover.scale.y=1-.978*f.hatch
  o.Grip.position.y=.746+.354*f.hatch
  o.LedgerLid.rotation.z=f.ledger*1.77
  o.LocketLid.rotation.x=f.portrait*-1.96
  for(let s of [-1,1]){
    let d=s<0?'A':'B'
    o['Return'+d].position.x=s*(.283+.554*f.west)
    o['Nest'+(s<0?'L':'R')].position.x=s*(.471+.951*f.nest)
    o['East'+d].position.z=s*1.096*f.eastDoor
    o['West'+d].position.z=-s*1.096*f.westDoor
  }
  const {x,y,z,folded,turn}=f.bird
  o.Seven.position.set(x,y,z)
  o.Seven.rotation.set(0,.091*Math.sin(t*.77)*(1-folded)+turn,f.bird.roll,'ZXY')
  const fold=folded+.43*smooth(287.9,292.36,t)
  for(let s of [-1,1]){
    let wing=o[s<0?'WingL':'WingR']
    wing.rotation.set(-.432*fold,0,s*(1.29*fold+.043*Math.sin(t*2.06)*(1-fold)), 'XYZ')
  }
  const held=f.camera
  o.Camera.position.set(-.01,.253+.481*held,.252+.099*held)
  o.Camera.rotation.x=.43-.594*held
  const socket=vec([-.164,.773,-1.012])
  const key=vec([4.312,1.186,2.672])
  const pocket=xyz(o.HeSpine,[.171,.153,.187])
  const lift=vec([4.318,1.374,2.468])
  const inserted=smooth(132.72,136.78,t)
  key.lerp(lift,smooth(49,51.33,t)).lerp(pocket,smooth(57.76,59.92,t))
  key.lerp(socket,inserted)
  key.y+=.217*4*inserted*(1-inserted)
  key.z+=.055*4*inserted*(1-inserted)
  o.Cam.position.copy(key)
  o.Cam.rotation.set(0,o.He.rotation.y*gate(57.76,59.92,132.72,136.78,t),.12*(1-inserted)+route*pi*.5)
}
function arms(o,id,f){
  let {t}=f,p=f.people[id]
  const spine=o[id+'Spine']
  for(let s of [-1,1]){
    const k=id+(s<0?'R':'L')
    const hand=new V(s*(.261+.016*Math.sin(t*1.135)), -.102+.031*p.walk, .036-.234*s*p.walk*Math.sin(p.phase))
    const reach=(v,weight)=>{if(weight>0)hand.lerp(local(spine,v),weight)}
    if(id==='Ji'){
      reach(xyz(o.Camera,[s*.179,-.012,.005]),1)
    }else if(id==='He'){
      if(s<0){
        const key=o.Cam.position
        const weight=gate(46.21,48.96,59.9,61.41,t)+gate(130.94,132.65,142.511,144.03,t)
        reach(key.clone().add(new V(.011,-.039,-.052)),weight)
        reach(vec([4.206,1.097+Math.abs(Math.sin(6.1*t))*.046,2.64]),gate(1,3.2,8,10,t)+gate(37.2,39,41,42.42,t))
      }else{
        reach(xyz(o.Grip,[0,.012,-.033]),gate(129.06,130.28,132.84,134.45,t))
        reach(xyz(o.LocketLid,[.159,.039,.116]),gate(168.1,170,174,176,t)+gate(199,201,204.2,205.9,t))
        hand.lerp(new V(.151,.479,.236),.968*gate(179,181,193,197,t))
        hand.lerp(new V(.171,.382,.506),gate(289,291,295,297,t))
      }
    }else{
      if(s>0){
        const wind=gate(95.1,96.25,104.1,105.27,t)
        let a=f.wind*pi*4
        reach(vec([.311+.075*Math.cos(a),.76+.075*Math.sin(a),-1.054]),wind)
        reach(xyz(o.Grip,[0,.012,-.033]),gate(91.49,92.8,95.14,96.25,t)+gate(104.1,105.59,107.7,109.34,t))
        hand.lerp(new V(.343,.349,.421),.9*gate(73.1,74.3,76.83,78.1,t))
      }else{
        reach(xyz(o.LedgerLid,[.137,.064,-.246]),gate(16,18,21.4,23.8,t)+gate(38.38,40,43,44.82,t)+gate(214.2,216,219,221.04,t)+gate(235.5,237,239.3,241,t))
        hand.lerp(new V(-.142,.551,.329),gate(71.74,72.46,73.5,74.4,t))
        hand.lerp(new V(-.137,.572,.268),gate(296.5,298,300,302,t))
      }
    }
    bend(o[k+'Arm'],o[k+'Fore'],hand,new V(s*.61,-.86,-.7),.313,.334)
  }
}
export function pose(w,t){
  const f=frameAt(t),o=w.o
  for(const id of cast)body(o,id,f)
  prop(o,f)
  for(const id of cast)arms(o,id,f)
  w.uniforms.shutter.value=f.shutter
  w.hall.updateMatrixWorld(true)
  return f
}
