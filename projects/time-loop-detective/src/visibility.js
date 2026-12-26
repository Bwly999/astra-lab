import {Box3,Matrix4,Ray,Vector3 as V} from 'three'

// Uniform local-space buckets keep tap/visibility tests inexpensive on the
// phone. Each cell bounds the complete triangles, so straddling edges cannot
// produce gaps. The index stays valid under rotation, walking and shutters.
const buckets=new WeakMap()
const a=new V(),b=new V(),c=new V(),q=new V(),inverse=new Matrix4(),local=new Ray()
function index(geometry){
  if(buckets.has(geometry))return buckets.get(geometry)
  geometry.computeBoundingBox()
  const bounds=geometry.boundingBox,n=geometry.index.array,p=geometry.attributes.position
  const size=bounds.getSize(new V()),mn=bounds.min
  let ratio=Math.cbrt(n.length/280/(Math.max(.2,size.x)*Math.max(.2,size.y)*Math.max(.2,size.z)))
  let grid=[size.x,size.y,size.z].map(l=>Math.min(20,Math.max(1,Math.floor(l*ratio)))/Math.max(.0001,l))
  const dict=new Map()
  for(let i=0;i<n.length;i+=3){
    a.fromBufferAttribute(p,n[i]);b.fromBufferAttribute(p,n[i+1]);c.fromBufferAttribute(p,n[i+2])
    const x=Math.floor(((a.x+b.x+c.x)/3-mn.x)*grid[0])
    const y=Math.floor(((a.y+b.y+c.y)/3-mn.y)*grid[1])
    const z=Math.floor(((a.z+b.z+c.z)/3-mn.z)*grid[2])
    const hash=x+64*y+4096*z
    let g=dict.get(hash)
    if(!g){g={list:[],box:new Box3()};dict.set(hash,g)}
    g.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);g.list.push(i)
  }
  const data={groups:[...dict.values()],bounds,n,p}
  buckets.set(geometry,data)
  return data
}
export function firstSurface(world,ray){
  let best=null,dist=ray.far
  world.hall.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.userData.pass)return
    const {groups,bounds,n,p}=index(mesh.geometry)
    inverse.copy(mesh.matrixWorld).invert()
    local.copy(ray.ray).applyMatrix4(inverse)
    if(!local.intersectsBox(bounds))return
    for(const cell of groups){
      if(!local.intersectsBox(cell.box))continue
      for(let i of cell.list){
        a.fromBufferAttribute(p,n[i]);b.fromBufferAttribute(p,n[i+1]);c.fromBufferAttribute(p,n[i+2])
        if(!local.intersectTriangle(a,b,c,false,q))continue
        q.applyMatrix4(mesh.matrixWorld)
        const d=ray.ray.origin.distanceTo(q)
        if(d>=dist||d<world.camera.near)continue
        best={object:mesh,point:q.clone(),distance:d};dist=d
      }
    }
  })
  return best
}
