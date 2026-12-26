import {gunzipSync} from 'fflate'
import {weather} from './weather.js'
import {printAssets} from './decals.js'
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {vertex,fragment} from './enamel.js'
const V=THREE.Vector3
export const vec=a=>new V(...a)
export const xyz=(n,p=[0,0,0])=>n.localToWorld(vec(p))
export function cutaway(o,camera){
  const c=camera.position,inside=!!camera.userData.corridor
  o.SouthLamp.visible=c.z<5.23;o.South.visible=c.z<6.04;o.North.visible=c.z> -4.84
  o.East.visible=inside||c.x<7.11;o.West.visible=inside||c.x> -7.11;o.Ceiling.visible=c.y<8.21
}
export function paper(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new THREE.CanvasTexture(c)
  return t
}
function shadowMap(){
  const map=paper(768,672,(c,w,h)=>{
    c.fillStyle='white';c.fillRect(0,0,w,h)
    c.translate(w/2,h/2);c.scale(48,-48)
    function pool(x,z,a,b,strength,solid=.3){
      c.save();c.translate(x,z);c.scale(a,b)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(solid,'rgba(0,0,0,'+strength*.91+')');g.addColorStop(1,'rgba(0,0,0,0)')
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
    }
    pool(0,0,1.96,1.82,.81,.5)
    for(let s of [-1,1]){
      pool(s*4.92,0,2.14,1.87,.87,.54)
      pool(s*4.21,3.25,3.12,1.53,.92,.46)
      pool(s*6.15,-3.67,1.29,1.07,.74)
      pool(s*6.49,4.62,1.29,1.07,.74)
      pool(s*1.7,-4,.89,.77,.69)
      pool(s*4.03,-4,2.51,1.11,.88)
      pool(s*7.4,0,1.52,10,.72,.153)
      for(let [x,z] of [[1.59,2.92],[.89,3.265],[.138,3.47]])pool(s*x,z,.46,.39,.68)
    }
    for(const z of [-5.15,6.35])pool(0,z,11,1.4,.72,.12)
  })
  return map
}
async function unpack(){
  const data=document.getElementById('hall-glb')
  const v=atob(data.textContent.trim())
  const a=new Uint8Array(v.length)
  for(let i=0;i<v.length;i++)a[i]=v.charCodeAt(i)
  let raw
  if(window.DecompressionStream){
    const stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))
    raw=await new Response(stream).arrayBuffer()
  }else raw=gunzipSync(a).buffer
  data.remove()
  return (await new GLTFLoader().parseAsync(raw,'')).scene
}
export async function createWorld(canvas){
  const [hall]=await Promise.all([unpack(),document.fonts?.load('700 34px Harbour','雾港').catch(()=>{})])
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,.046,122)
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})
  scene.background=new THREE.Color(0x23475d)
  scene.add(hall)
  const o={}
  const uniforms={
    moment:{value:0},shutter:{value:0},bulb:{value:new V()},bird:{value:new V()},birdGlow:{value:0},
    p0:{value:new V()},p1:{value:new V()},p2:{value:new V()},shadowFloor:{value:shadowMap()}
  }
  const material=(defines,glass=false)=>new THREE.ShaderMaterial({vertexColors:true,vertexShader:vertex,fragmentShader:fragment,uniforms,defines,side:glass?THREE.FrontSide:THREE.DoubleSide,transparent:glass,depthWrite:!glass})
  const solid=material({}), floor=material({GROUND:1}), glass=material({GLASS:1},true)
  hall.traverse(m=>{
    o[m.name]=m
    if(m.isMesh){
      m.material=m.material.name==='Glass'?glass:m.name==='Mosaic'?floor:solid
      m.userData.pass=m.material===glass
    }
  })
  weather(scene,uniforms)
  printAssets(o,paper)
  const glow=paper(96,96,(c,w,h)=>{
    let g=c.createRadialGradient(48,48,0,48,48,48)
    for(let [p,a] of [[0,1],[.12,.61],[.24,.28],[.43,.115],[.7,.03],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  const flare=(n,loc,size,color=0xff9b41,opacity=.54)=>{
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color,blending:THREE.AdditiveBlending,opacity,depthWrite:false,transparent:true}))
    n.add(spr);spr.position.set(...loc);spr.scale.setScalar(size);spr.userData.pass=true
    return spr
  }
  for(const s of [-1,1]){
    for(let [x,y,z] of [[2.43,3.71,-4.21],[6.42,3.58,-4.2],[3.14,4.45,2.12],[6.47,4.48,3.77],[2.14,3.28,5.62]])flare(z>5?o.SouthLamp:o.Pendant,[s*x,y,z+.24],2.33)
    flare(scene,[s*5.446,1.497,3.232],1.63,0xffac5e,.59)
    flare(scene,[s*4.49,4.41,-5.4],7.44,0x63bafb,.25)
  }
  flare(o.Seven,[0,.016,.347],.39,0xff561b,.4)
  let flash=flare(o.Camera,[.149,.294,.114],3.8,0xc5ebff,0)
  function resize(density=1.6){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const scale=Math.min(devicePixelRatio,density,Math.sqrt(2230000/(w*h)))
    renderer.setPixelRatio(scale)
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  resize()
  function aim(pos,at,fov){
    camera.userData.corridor=false
    camera.position.copy(pos);camera.fov=fov;camera.lookAt(at)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  // Keep at most one continuously animated frame in flight. A software GPU
  // should not accumulate seconds of work in front of a pause or drag.
  const gl=renderer.getContext()
  let fence=null,fenceAt=0
  function ready(){
    if(!fence)return true
    if(performance.now()-fenceAt<1900&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return false
    gl.deleteSync(fence);fence=null;return true
  }
  function draw(t,track=false){
    uniforms.moment.value=t
    uniforms.bird.value.copy(o.Seven.position)
    uniforms.birdGlow.value=t>263?1.27:.247
    uniforms.bulb.value.copy(xyz(o.Camera,[.149,.294,.114]))
    flash.material.opacity=uniforms.shutter.value
    for(let [j,id] of ['He','Luo','Ji'].entries())uniforms['p'+j].value.copy(o[id].position)
    cutaway(o,camera)
    renderer.render(scene,camera)
    if(fence){gl.deleteSync(fence);fence=null}
    if(track){
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      fenceAt=performance.now()
      gl.flush()
    }
  }
  return {o,scene,hall,renderer,camera,resize,aim,draw,uniforms,flare,ready}
}
