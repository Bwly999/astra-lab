import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera} from 'three'
export async function loadHall(){
  const a=gunzipSync(readFileSync(new URL('../assets/hall.glb.gz',import.meta.url)))
  const glb=await new GLTFLoader().parseAsync(a.buffer.slice(a.byteOffset,a.byteOffset+a.length),'')
  const camera=new PerspectiveCamera(42,1,.046,122)
  const w={hall:glb.scene,o:{},camera,uniforms:{shutter:{value:0}}}
  w.hall.traverse(obj=>{
    w.o[obj.name]=obj
    if(obj.material?.name==='Glass')obj.userData.pass=true
  })
  w.aim=(pos,at,fov)=>{
    camera.position.copy(pos);camera.fov=fov;camera.lookAt(at)
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
    camera.userData.corridor=false
  }
  return w
}
