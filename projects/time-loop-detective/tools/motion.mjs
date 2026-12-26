// Sample the production rig, then retain only the keyframes needed to keep
// transform components within small tolerances. This is for the editable
// Blender companion, not for playback in the single-file game.
import {writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {loadHall} from './headless.mjs'
import {pose} from '../src/rig.js'
import {aimLens,freshLens} from '../src/lenses.js'
import {sequence} from '../src/director.js'
import {Quaternion,Vector3} from 'three'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const w=await loadHall(),fps=24,duration=300,total=fps*duration+1
const names=Object.keys(w.o).filter(id=>w.o[id]!==w.hall)
const channels=['location','rotation_quaternion','scale','lens']
const meta=[[0,1,2],[3,4,5,6],[7,8,9],[10]]
const tracks=new Map()
for(let id of names)tracks.set(id,Array.from({length:10},()=>new Float64Array(total)))
w.camera.aspect=16/9
const lens=freshLens('director'),eyeName='Hall camera'
const basis=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2)
const cameraKeys=Array.from({length:11},()=>new Float64Array(total))
tracks.set(eyeName,cameraKeys)
const walls=Object.fromEntries(['South','SouthLamp','North','East','West','Ceiling'].map(id=>[id,[]]))
const strobe=[]
for(let f=0;f<total;f++){
  const scene=pose(w,f/fps)
  aimLens(w,lens,scene)
  const pos=w.camera.position,rot=basis.clone().multiply(w.camera.quaternion)
  if(f&&rot.w*cameraKeys[3][f-1]+rot.x*cameraKeys[4][f-1]+rot.y*cameraKeys[5][f-1]+rot.z*cameraKeys[6][f-1]<0){
    rot.set(-rot.x,-rot.y,-rot.z,-rot.w)
  }
  const mm=36/(2*w.camera.aspect*Math.tan(w.camera.fov*Math.PI/360))
  ;[pos.x,-pos.z,pos.y,rot.w,rot.x,rot.y,rot.z,1,1,1,mm].forEach((v,i)=>cameraKeys[i][f]=v)
  for(const [id,events] of Object.entries(walls)){
    const hide=!w.o[id].visible
    if(!events.length||events.at(-1)[1]!==hide)events.push([f+1,hide])
  }
  if(!strobe.length||strobe.at(-1)[1]!==scene.shutter)strobe.push([f+1,scene.shutter])
  for(let id of names){
    const o=w.o[id],p=o.position,q=o.quaternion,v=o.scale,A=tracks.get(id)
    // conjugation by a ninety-degree rotation around X
    A[0][f]=p.x;A[1][f]=-p.z;A[2][f]=p.y
    let sign=1
    if(f>0&&q.w*A[3][f-1]+q.x*A[4][f-1]-q.z*A[5][f-1]+q.y*A[6][f-1]<0)sign=-1
    A[3][f]=q.w*sign;A[4][f]=q.x*sign;A[5][f]=-q.z*sign;A[6][f]=q.y*sign
    A[7][f]=v.x;A[8][f]=v.z;A[9][f]=v.y
  }
}
function reduce(A,tolerance){
  const keep=new Set([0,total-1])
  const stack=[[0,total-1]]
  while(stack.length){
    const [a,b]=stack.pop()
    let worst=tolerance,index=-1
    for(let data of A){
      const start=data[a],k=(data[b]-start)/(b-a)
      for(let i=a+1;i<b;i++){
        const error=Math.abs(data[i]-(start+k*(i-a)))
        if(error>worst){worst=error;index=i}
      }
    }
    if(index>0){keep.add(index);stack.push([a,index],[index,b])}
  }
  return [...keep].sort((a,b)=>a-b)
}
let packed={},count=0
for(let [id,d] of tracks){
  let table={}
  for(let j=0;j<(id===eyeName?4:3);j++){
    const vals=meta[j].map(i=>d[i])
    if(vals.every(a=>a.every(x=>Math.abs(x-a[0])<1e-8)))continue
    const indices=reduce(vals,id===eyeName?[.00021,.000055,.00065,.001][j]:[.00042,.00054,.00065][j])
    let group=indices.map(f=>[f+1,...vals.map(a=>Number(a[f].toFixed(7)))])
    table[channels[j]]=group
    count+=group.length*vals.length
  }
  if(Object.keys(table).length)packed[id]=table
}
const probes=[]
for(let t of [0,18.5,49,54,72,100.5,139,143,173.5,222.25,265.5,271.5,278,281.5,287.5,291.5,300]){
  const s=pose(w,t)
  aimLens(w,lens,s)
  const pos={}
  for(let id of ['HeHead','HeRHand','LuoLHand','JiHead','Camera','Seven','WingL','WingR','Cam','Arrow','Winder','ReturnB','NestR']){
    const m=w.o[id].matrixWorld.elements
    pos[id]=[m[12],-m[14],m[13]]
  }
  const eye=w.camera.position,dir=w.camera.getWorldDirection(new Vector3())
  pos[eyeName]=[eye.x,-eye.z,eye.y]
  const focal=36/(2*w.camera.aspect*Math.tan(w.camera.fov*Math.PI/360))
  probes.push({frame:Math.round(t*fps)+1,pos,dir:[dir.x,-dir.z,dir.y],focal})
}
mkdirSync('build',{recursive:true})
const buf=gzipSync(JSON.stringify({fps,duration,total,tracks:packed,probes,walls,strobe,sequence}),{level:8})
writeFileSync('build/actions.json.gz',buf)
console.log(Object.keys(packed).length+' moving pivots, '+count+' animation keys, '+buf.length+' bytes')
