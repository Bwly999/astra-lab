// Re-rendered in the same 3D engine as the playable case. No video sources,
// sprites of actors or external audio. All camera travel is in world space.
import {exportPrints} from '../src/decals.js'
import {createWorld,vec} from '../src/world.js'
import {pose} from '../src/rig.js'
import {smooth,clamp,lerp,timecode,actorAt,cast,bio} from '../src/score.js'
import {titleFrame} from '../src/reel.js'
import {Foley} from '../src/sound.js'

const title='回到五分钟前'
const source=document.querySelector('#film')
const output=document.createElement('canvas')
const c=output.getContext('2d',{alpha:false})
const shots=[
  // in, length, time range, two camera positions, two targets, lens, line, secondary
  [0,3.2,3,6.2,[2.87,3.644,11.49],[.41,3.19,10.371],[0,2.59,0],[0,2.466,0],41,'1936 年 · 雾港封馆夜','FOG HARBOUR    /    17 NOVEMBER'],
  [3.2,3.8,12,15.8,[1.133,2.064,3.102],[.079,1.888,2.997],[0,1.797,0],[0,1.838,0],25,'九点整，七号燕本该出现在钟下。','THE LAST COURIER'],
  [7,3.3,296.72,300,[1.58,3.224,-.963],[.46,3.284,-1.266],[0,3.184,-4.082],[0,3.077,-4.12],39,'今夜，钟巢是空的。','21 : 00 : 00'],
  [10.3,2.9,300,0,[1.08,5.768,-1.197],[-.521,5.338,-.241],[0,5.49,-4.583],[0,5.392,-4.51],48,'把最后五分钟，倒回去。','REWIND'],
  [13.2,2.4,70.52,72.92,[-1.672,1.83,.584],[-1.365,1.563,.538],[.252,1.398,1.649],[.294,1.472,1.68],31,'','纪闻    /    摄影师'],
  [15.6,2.7,22.1,24.8,[-3.221,2.122,4.146],[-3.727,1.726,3.698],[-4.363,1.339,2.384],[-4.394,1.416,2.234],34,'','罗笙    /    代局长'],
  [18.3,2.8,49.52,52.32,[3.587,1.633,4.091],[4.156,1.742,3.676],[4.355,1.351,2.36],[4.393,1.417,2.26],31,'','许禾   /   修表师'],
  [21.1,3.1,116,122,[.85,5.912,8.722],[-1.16,5.16,8.35],[0,1.73,-.155],[0,1.817,.065],49,'三个人，一条不会改变的时间线。','PAUSE    /    TRACE    /    REPLAY'],
  [24.2,3.7,259.95,267.31,[-.721,1.911,2.989],[.24,1.934,2.471],[0,1.785,.071],[0,1.952,.019],29,'一封没能投递的信，应该归谁？','EVIDENCE   /   07'],
  [27.9,4.1,0,4.1,[],[],[],[],0,'','']
]
const duration=32
let world
let sc=1
function paintLine(str,x,y,size,color,serif=true,left=false,spacing=1){
  c.save()
  c.fillStyle=color
  c.font=(serif?'700 ':'400 ')+size+'px '+(serif?'Harbour,"Noto Serif CJK SC",serif':'Georgia,serif')
  c.textBaseline='middle';c.textAlign=left?'left':'center'
  c.letterSpacing=spacing+'px'
  c.shadowColor='rgba(0,6,17,.9)';c.shadowBlur=6*sc;c.shadowOffsetY=2*sc
  c.fillText(str,x,y)
  c.restore()
}
function colourPass(){
  const g=c.createRadialGradient(640,342,226,640,355,778)
  g.addColorStop(0,'rgba(2,13,23,0)');g.addColorStop(.61,'rgba(2,11,23,.10)');g.addColorStop(1,'rgba(0,6,15,.78)')
  c.fillStyle=g;c.fillRect(0,0,1280,720)
  const l=c.createLinearGradient(0,377,0,701)
  l.addColorStop(0,'rgba(4,13,21,0)');l.addColorStop(.84,'rgba(2,12,21,.79)');l.addColorStop(1,'rgba(1,7,12,.92)')
  c.fillStyle=l;c.fillRect(0,377,1280,343)
}
function sym(x,y,r){
  c.save();c.translate(x,y);c.beginPath();c.moveTo(0,-r);c.lineTo(r*.66,0);c.lineTo(0,r);c.lineTo(-r*.66,0);c.closePath();c.fillStyle='#edc988';c.fill();c.restore()
}
// Project traces from the same recorded positions as the playable map.
function traces(t,u){
  const point=(p,y)=>{
    const q=vec([p.x,y,p.z]).project(world.camera)
    return [640*(q.x+1),360*(1-q.y)]
  }
  c.save()
  c.globalAlpha=.91*smooth(.04,.2,u)*(1-smooth(.85,.99,u))
  for(const id of cast){
    const p=actorAt(id,t),[x,y]=point(p,1.82)
    c.save()
    c.strokeStyle=c.fillStyle=bio[id].color
    c.shadowColor='#031220';c.shadowBlur=5
    c.lineWidth=1.84;c.lineCap='round';c.setLineDash([2.3,6])
    c.beginPath()
    for(let i=0;i<=50;i++){
      const [x0,y0]=point(actorAt(id,t-9.6*i/50),.18)
      if(i)c.lineTo(x0,y0);else c.moveTo(x0,y0)
    }
    c.stroke();c.setLineDash([])
    c.beginPath();c.arc(x,y-7,4.1,0,2*Math.PI);c.fill()
    c.lineWidth=1.5;c.beginPath();c.arc(x,y-7,9,0,2*Math.PI);c.stroke()
    c.restore()
  }
  c.restore()
}
function render(seconds,raw=false){
  const shot=shots.findLast(v=>v[0]<=seconds)
  const [start,len,a,b,p,q,u,v,fov,caption,tag]=shot
  const f=clamp((seconds-start)/len),time=lerp(a,b,start===7?Math.min(1,1.65*f):f)
  const end=shot===shots.at(-1)
  if(end)titleFrame(world,seconds-27.9)
  else{
    const frame=pose(world,time)
    world.aim(vec(p).lerp(vec(q),f),vec(u).lerp(vec(v),f),fov)
    world.draw(time)
  }
  c.save();c.scale(sc,sc)
  c.drawImage(source,0,0,1280,720)
  if(raw){c.restore();return output.toDataURL('image/jpeg',.969)}
  colourPass()
  if(start===21.1)traces(time,f)
  if(end){
    let dark=c.createLinearGradient(0,0,897,0)
    dark.addColorStop(0,'#030f18fb');dark.addColorStop(.43,'#04121be5');dark.addColorStop(1,'#01142200')
    c.fillStyle=dark;c.fillRect(0,0,1000,720)
    c.save();c.globalAlpha=smooth(0,.18,f)
    paintLine('FOG HARBOUR     •     NO. 07',326,204,16,'#e9bf7e',false,false,4.2)
    paintLine(title,326,325,71,'#ffebc2',true,false,3.2)
    paintLine('BEFORE THE BELL',326,405,24,'#efbf73',false,false,7.1)
    c.fillStyle='#bb9657';c.fillRect(188,469,119,1);c.fillRect(345,469,119,1);sym(326,469,7)
    paintLine('一部可以倒放的侦探短片',326,523,19,'#f9efdc',true,false,4.1)
    c.restore()
  }else{
    c.save()
    c.globalAlpha=smooth(0,.098,f)*(1-smooth(.905,1,f))
    if(caption){
      const sub=tag==='REWIND'?timecode(time,true)+'    REW':tag
      paintLine(sub,640,552,16,'#efc47c',false,false,4)
      paintLine(caption,640,602,35,'#fff3da',true,false,2.6)
    }else{
      c.fillStyle='#ecc079';c.fillRect(82,526,50,2);sym(145,527,5)
      paintLine(timecode(time,true),82,561,17,'#efc37f',false,true,3)
      paintLine(tag,82,603,31,'#ffedca',true,true,2.8)
    }
    c.restore()
  }
  c.fillStyle='#030b11';c.fillRect(0,0,1280,46);c.fillRect(0,674,1280,46)
  let fade=Math.max(1-smooth(0,.44,seconds),smooth(31.29,32,seconds))
  if(start===27.9||start===10.3)fade=Math.max(fade,1-smooth(0,.28,seconds-start))
  if(start===24.2||start===7)fade=Math.max(fade,smooth(len-.24,len,seconds-start))
  if(fade){c.fillStyle='rgba(3,11,17,'+fade+')';c.fillRect(0,0,1280,720)}
  c.restore()
  return output.toDataURL('image/jpeg',.972)
}
async function sound(){
  const rate=44100,ctx=new OfflineAudioContext(1,rate*duration,rate)
  const fx=new Foley(true);fx.unlock(ctx)
  fx.room.gain.value=.068
  for(let i=0;i<duration;i++)fx.fx('tick',i+.49)
  for(const [s,tag] of [[.265,'bell'],[3.34,'engage'],[7.12,'wind'],[9.04,'bell'],[10.3,'back'],[11.27,'back'],[12.28,'back'],
    [14.682,'shutter'],[15.68,'page'],[18.69,'engage'],[21.27,'wind'],[23.65,'wind'],[24.21,'valve'],[26.42,'shutter'],[26.78,'valve'],[28.22,'bell']])fx.fx(tag,s)
  fx.bus.gain.setValueAtTime(.76,0);fx.bus.gain.setValueAtTime(.76,30.9);fx.bus.gain.linearRampToValueAtTime(0,duration)
  const b=await ctx.startRendering(),a=b.getChannelData(0)
  const buf=new Int16Array(a.length)
  for(let i=0;i<a.length;i++)buf[i]=Math.round(clamp(a[i]*1.81,-1,1)*32767)
  const bytes=new Uint8Array(buf.buffer)
  let str=''
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(str)
}
async function boot(){
  await document.fonts.load('700 34px Harbour',title)
  document.querySelector('#loading').hidden=true
  world=await createWorld(source);world.resize(1)
  output.width=source.width;output.height=source.height;sc=output.width/1280
  window.preview={render,prints:exportPrints,stills:shots.map(v=>v[0]+v[1]*.5),duration,sound}
  document.body.dataset.ready='yes'
}
boot().catch(console.error)
