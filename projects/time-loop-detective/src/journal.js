import {facts,validStamp,newForm,assess,chapters} from './evidence.js'
import {sanitizeLens,aimLens,exposure} from './lenses.js'
import {pose} from './rig.js'
const key='fogharbour.19361117.v2'
export function blank(){
  return {notes:{},pins:[],forms:newForm(),sealed:[false,false,false],ends:[],rounds:0,guide:0,
    options:{audio:true,dialogue:true,fx:true,quality:'auto',assist:true,markers:true}}
}
function cleanEntry(o){
  if(!o||!Number.isFinite(o.t)||o.t<0||o.t>300)return null
  const img=typeof o.img==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]{8,180000}$/.test(o.img)?o.img:''
  const aspect=Number.isFinite(o.aspect)&&o.aspect>=.15&&o.aspect<=8?o.aspect:null
  return {t:o.t,lens:sanitizeLens(o.lens),img,aspect}
}
export function sanitize(input){
  const d=blank()
  if(typeof input!=='object'||!input)return d
  for(let [id,entry] of Object.entries(input.notes||{})){
    const e=cleanEntry(entry)
    if(e&&validStamp(id,e.t))d.notes[id]=e
  }
  if(Array.isArray(input.pins))d.pins=input.pins.slice(0,24).map(cleanEntry).filter(Boolean)
  if(Array.isArray(input.ends))d.ends=['return','seal'].filter(k=>input.ends.includes(k))
  d.rounds=Math.min(999999,Math.max(0,Math.floor(+input.rounds||0)))
  d.guide=Math.min(4,Math.max(0,Math.floor(+input.guide||0)))
  chapters.forEach((c,i)=>{
    const x=input.forms?.[i]
    if(!x)return
    for(let [field,,choices] of c.lines){
      let v=x.fields?.[field]
      if(field==='when'?Number.isFinite(v)&&v>=0&&v<=300:Number.isInteger(v)&&v>=0&&v<choices.length)
        d.forms[i].fields[field]=v
    }
    d.forms[i].proof=c.slots.map((_,j)=>{
      const id=x.proof?.[j]
      return typeof id==='string'&&Object.hasOwn(d.notes,id)?id:null
    })
    d.sealed[i]=!!input.sealed?.[i]&&!assess(i,d.forms[i],d.notes)
  })
  if(!d.sealed.every(Boolean))d.ends=[]
  for(let k of ['audio','dialogue','assist','fx','markers'])if(typeof input.options?.[k]==='boolean')d.options[k]=input.options[k]
  if(['auto','sharp','eco'].includes(input.options?.quality))d.options.quality=input.options.quality
  return d
}
// A local, explicit transfer. This contains only the case data and thumbnails
// rendered from the game. Browser preferences stay with the receiving device.
export function exportNotes(data){
  const {notes,pins,forms,sealed,ends,rounds,guide}=data
  return JSON.stringify({format:'fog-harbour-07',version:1,notes,pins,forms,sealed,ends,rounds,guide})
}
export function readNotes(text,world){
  if(typeof text!=='string'||text.length>8*1048576)throw Error('手记文件过大。')
  let raw
  try{raw=JSON.parse(text)}catch{throw Error('手记文件格式不正确。')}
  if(raw?.format!=='fog-harbour-07'||raw.version!==1||!raw.notes||!Array.isArray(raw.pins)||!Array.isArray(raw.forms))throw Error('请选取本游戏导出的 JSON 手记。')
  const d=sanitize(raw),keys=Object.keys(d.notes)
  if(keys.length!==Object.keys(raw.notes).length||d.pins.length!==raw.pins.length)throw Error('照片时间或书签超出了这五分钟。')
  // Re-check view direction, size and occlusion at the ORIGINAL aspect ratio.
  // A snapshot taken in portrait must remain admissible on a wide monitor.
  const aspect=world.camera.aspect
  try{
    for(const id of keys){
      const note=d.notes[id],f=pose(world,note.t)
      world.camera.aspect=note.aspect||aspect
      aimLens(world,note.lens,f)
      if(!exposure(world,facts[id],f))throw Error('照片的拍摄位置与现场不符。')
    }
  }finally{world.camera.aspect=aspect;world.camera.updateProjectionMatrix()}
  return d
}
export function restore(){
  try{return sanitize(JSON.parse(localStorage.getItem(key)))}catch{return blank()}
}
export function save(d){
  try{localStorage.setItem(key,JSON.stringify(d));return true}
  catch{
    try{localStorage.setItem(key,JSON.stringify(d,(k,v)=>k==='img'?'':v));return true}
    catch{return false}
  }
}
export function snapshot(canvas,focus={x:.5,y:.5}){
  const c=document.createElement('canvas'),w=canvas.width,h=canvas.height
  // Letterbox tall footage to retain enough context around small objects.
  let cw=Math.min(w,h*1.62),ch=Math.min(h,w/1.36)
  c.width=460;c.height=Math.round(ch/cw*460)
  let dx=Math.max(0,Math.min(w-cw,focus.x*w-cw/2))
  let dy=Math.max(0,Math.min(h-ch,focus.y*h-ch/2))
  c.getContext('2d').drawImage(canvas,dx,dy,cw,ch,0,0,c.width,c.height)
  try{return c.toDataURL('image/jpeg',.83)}catch{return ''}
}
