import {archives} from './dossier.js'
// The five-minute negative. This module is entirely independent of rendering.
// Coordinates are metres. Angles in the blocking sheet are compass degrees
// measured from the south-facing counter. No motion is integrated per frame.
export const duration=300
export const cast=['He','Luo','Ji']
export const bio={
  He:{name:'许禾',job:'修表师',color:'#8fe0cd',note:'在东边的工桌修钟。说话轻，敲东西却总要敲两下。'},
  Luo:{name:'罗笙',job:'代局长',color:'#ff9d93',note:'一向照章办事。她保管清册，也负责给归巢机芯上弦。'},
  Ji:{name:'纪闻',job:'报社摄影师',color:'#f7cd77',note:'来拍最后一班邮燕。他认定闪光能让一切都显形。'}
}
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const lerp=(a,b,u)=>a+(b-a)*u
export const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
export const gate=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t))
const rad=x=>x*Math.PI/180
export const toward=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u
const moves={
// [depart, arrive, x, z, facing at rest]
He:[
  [0,0,4.525,2.048,0],
  [15,18,3.12,1.61,-117],[32,35,4.525,2.048,0],
  [63.2,65.5,5.93,1.684,124],[65.5,67.5,6.592,.60,90],[67.5,70.4,8.49,.6,90],
  [84.2,87.2,6.493,.6,-90],[87.2,90,6.121,-1.211,-137],
  [90,93.5,4.16,-2.273,-107],[106,110.8,1.293,-2.85,-80],
  [124,127.8,.049,-1.514,0],
  [144.3,146.8,1.13,-1.733,-55],
  [153,155.6,2.332,-.693,45],[155.6,158.5,2.725,1.182,31],
  [161,164,3.397,2.125,0],
  [207,210,2.316,.55,-132],[210,213.5,2.043,-1.651,-139],
  [213.5,222.7,-3.272,-2.411,57],[231.1,234,-3.34,-1.649,57],
  [250,253.5,-5.217,-1.622,75],[263,265.1,-6.279,-1.431,40],
  [265.1,268,-6.371,.261,91],[279.4,282.29,-6.227,1.481,132],
  [287,288.3,-5.773,1.68,149]
],
Luo:[
  [0,0,-4.39,2.061,0],
  [52,55.7,-2.434,1.55,108],[79,84,-2.201,-1.396,94],
  [84,88,.087,-1.51,0],[110,114,-1.886,-1.891,-66],
  [114,119.5,-3.563,.041,-20],[119.5,123,-3.021,1.849,0],
  [151,156.5,-6.324,1.636,-104],[156.5,158.6,-6.595,.6,-90],
  [158.6,161.7,-8.46,.6,-90],
  [186,189.2,-6.595,.6,90],[189.2,191.7,-6.2,1.634,34],
  [191.7,195,-4.39,2.061,0],
  [247,251,-2.042,1.372,124],
  [287,291,-2.03,-.901,175],[291,294.6,-1.114,-2.417,153]
],
Ji:[
  [0,0,1.791,2.034,-132],[12,15,2.711,.68,-96],
  [22,25.4,2.116,-1.421,-65],[37,41.3,1.957,1.184,-126],
  [42.6,45.7,.305,1.698,-170],
  [80,84.2,2.832,1.827,140],[87,91,3.12,-.836,-80],
  [100,102.9,3.04,-1.731,-115],[114,117.6,2.122,-3.04,-132],
  [125,129.6,2.948,-.65,10],[129.6,132.6,3.044,1.304,43],
  [147,148.8,2.151,1.89,-16],[148.8,150.6,2.149,2.924,11],[150.6,153.8,1.999,4.551,-70],
  [164,171,-2.137,4.692,-79],[184,187.8,-4.273,4.725,-174],
  [216,223,-.049,4.6,101],[223,226.9,2.218,4.326,140],
  [226.9,231.5,2.155,1.838,-124],[235,237,1.227,1.711,-145],
  [280,283,.107,1.811,-111],[283,285.4,-1.128,1.972,-128]
]}
// The eye target is independent of the route. Examples include the instant
// Luo looks away from the flash, and He's glance towards the west receiver.
const gazes={
  He:[[0,4.213,1.05,2.733],[14,0,5.47,-4.5],[30,4.34,1,2.7],[48,4.28,1.19,2.686],[60,6.4,1.73,.6],[79,4.1,1.22,-2.7],[92,0,1.568,0],[114,-4,1.1,2.2],[124,-.164,.77,-.962],[144,0,3.82,0],[147,-.164,.77,-.962],[153,3.62,1.1,2.97],[175,3.59,1.27,2.72],[186,-4.92,1.61,0],[191,3.62,1.1,2.97],[207,0,3.8,0],[240,0,1.7,0],[263,0,3.89,0],[274,-2.7,3.8,0],[280,-4.92,2.36,0],[286,-4.92,1.56,0]],
  Luo:[[0,-4.144,1.1,3.06],[44,0,1.8,0],[63,.28,1.63,1.68],[71.64,-3.4,1.1,3],[74,.28,1.63,1.68],[83,.32,.78,-.971],[103,0,5.48,-4.44],[106,.32,.78,-.971],[113,-4,1.1,3],[149,-6.8,1.42,.6],[185,-4.144,1.1,3.06],[246,0,1.78,0],[267,0,3.8,0],[280,0,3.1,-4.48]],
  Ji:[[0,0,1.746,0],[13,4.34,1.61,2.1],[24,0,1.77,0],[75,.21,1.08,1.4],[80,0,4.96,-4.5],[119,0,2.52,-4.55],[125,4.41,1.46,1.82],[146,0,1.78,0],[158,-4.4,1.21,2.63],[209,0,3.73,0],[230,0,1.77,0],[267,0,3.88,0],[275,-3.39,3.83,0],[281,-4.92,2.139,0]]
}
// Turn across a waypoint instead of instantly changing bearing on arrival.
// A stop has a separate rest bearing and a lead-in to the next step.
const turns=Object.fromEntries(cast.map(id=>{
  const rows=moves[id],events=[]
  for(let i=1;i<rows.length;i++){
    const [a,b,x,z,rest]=rows[i],[,end,X,Z]=rows[i-1]
    const moving=a===end,heading=Math.atan2(x-X,z-Z)
    events.push([moving?a-.55:Math.max(a-.82,end+.54),a+(moving?.55:.32),heading])
    if(rows[i+1]?.[0]!==b)events.push([b-.45,b+.54,rad(rest)])
  }
  return [id,events]
}))
function facing(id,t){
  let angle=rad(moves[id][0][4])
  for(const [a,b,heading] of turns[id]){
    if(t<a)break
    if(t<b)return toward(angle,heading,smooth(a,b,t))
    angle=heading
  }
  return angle
}
function gaze(id,t,x,z,yaw){
  const gazeAt=([,tx,ty,tz])=>{
    const dx=tx-x,dz=tz-z
    const side=dx*Math.cos(yaw)-dz*Math.sin(yaw)
    const front=dx*Math.sin(yaw)+dz*Math.cos(yaw)
    // If a subject passes behind the actor, look ahead at the blind spot.
    // Blending angles also avoids spinning through an interpolated eye target.
    const rear=.32+.68*smooth(-.98,.05,front/Math.max(.1,Math.hypot(dx,dz)))
    return [rear*clamp(Math.atan2(side,Math.max(.79,Math.abs(front))),-.96,.96),
            Math.atan2(1.54-ty,Math.max(.52,Math.hypot(dx,dz)))]
  }
  let a=gazes[id][0]
  for(const b of gazes[id].slice(1)){
    if(t<b[0]-.7)break
    if(t<b[0]+.4){
      const next=gazeAt(b)
      return gazeAt(a).map((v,j)=>lerp(v,next[j],smooth(b[0]-.7,b[0]+.4,t)))
    }
    a=b
  }
  return gazeAt(a)
}
function walkProgress(u){
  const f=.145
  return u<f?u*u/(2*f*(1-f)):u>1-f?1-(1-u)**2/(2*f*(1-f)):(u-.5*f)/(1-f)
}
export function actorAt(id,t){
  const list=moves[id]
  const yaw=facing(id,t)
  let [,,x,z]=list[0],len=0,power=0
  for(let i=1;i<list.length;i++){
    const [a,b,X,Z]=list[i]
    if(t<a)break
    const dist=Math.hypot(X-x,Z-z)
    const u=clamp((t-a)/(b-a)),v=walkProgress(u)
    x=lerp(x,X,v);z=lerp(z,Z,v);len+=dist*v
    power=gate(a,a+.24,b-.24,b,t)*clamp(dist/(b-a)/.62,.52,1)
    if(t<b)break
  }
  return {x,z,yaw,walk:power,phase:len/.89*Math.PI*2,gaze:gaze(id,t,x,z,yaw)}
}
export const indicator=[-.164,.773,-.962]
export const separation=(person,target=indicator)=>Math.hypot(person.x-target[0],person.z-target[2])
export const shots=[72,264.35]
export const shotGlow=t=>Math.max(...shots.map(s=>gate(s-.039,s+.017,s+.115,s+.56,t)))
// The same mechanism powers the one recorded event and the separate study
// drawing. An unwound spring leaves the carrier on the pad. Winding alone
// keeps the default north route. Changing outlets needs an inserted cam.
export const recorded=Object.freeze({wound:true,cam:true,setting:1,light:true})
export const branches=['east','north','west']
export function mechanism(t,operation=recorded){
  const wind=operation.wound?smooth(96.2,104.1,t):0
  const route=operation.cam&&t>=136.8?smooth(137,142,t)*operation.setting:0
  // At release the mechanical selector is latched for the entire journey.
  const started=wind===1&&t>=260
  const outlet=started?branches[1+Math.round(route)]:'platform'
  const transfer=gate(284.51,288.69,296.2,299.3,t)
  return {wind,route,outlet,west:outlet==='west'?transfer:0,east:outlet==='east'?transfer:0,
    nest:smooth(296.66,299.93,t),shutter:operation.light?shotGlow(t):0,bird:flight(t,outlet)}
}
export function birdAt(t){return mechanism(t).bird}
function flight(t,outlet){
  if(outlet==='platform')return {x:0,y:1.768,z:0,roll:0,folded:0,turn:0,stage:'platform'}
  let x=0,y=lerp(1.768,3.854,smooth(265.4,270.72,t)),z=0
  // Fold vertically, roll inside the junction, ride foot-first along the
  // horizontal pipe. The bend straightens the courier before landing.
  let roll=-Math.PI*.5*smooth(270.72,272.32,t)
  const travel=(4.1+.82*Math.PI/2)*smooth(272.32,282.8,t)
  if(travel<=4.1)x=-travel
  else {
    const theta=(travel-4.1)/.82;roll+=theta
    x=-(4.1+.82*Math.sin(theta));y=3.034+.82*Math.cos(theta)
  }
  y-=1.506*smooth(282.8,287.82,t)
  if(outlet==='east'){x=-x;roll=-roll}
  else if(outlet==='north'){
    // Orthographic study drawing of the ordinary run through the rear tube.
    x=0;roll=0;z=-3.727*smooth(272.32,282.8,t)
    y=lerp(1.768,3.854,smooth(265.4,270.72,t))-.764*smooth(282.8,287.82,t)
  }
  const folded=gate(260,265.3,287.9,292.36,t)
  return {x,y,z,roll,folded,turn:-.35*Math.sin(Math.PI*folded)-.085*folded,stage:t<265.4?'platform':t<272.32?'rising':t<282.8?'pipe':t<287.82?'drop':'return'}
}
export function frameAt(input){
  const t=clamp(input,0,300)
  return {
    t,people:Object.fromEntries(cast.map(id=>[id,actorAt(id,t)])),...mechanism(t),
    camera:Math.max(gate(65.2,69.5,73.4,75.72,t),gate(256,260.1,266,268.11,t),gate(28,32,33.5,35.3,t)),
    ledger:Math.max(gate(18,21.3,40,43,t),gate(216,219,237,239.3,t)),
    portrait:gate(170,173.5,201,204.2,t),
    hatch:Math.max(gate(92.8,95.1,105.6,107.7,t),gate(130.28,132.81,150.21,152.53,t)),
    eastDoor:Math.max(gate(65.9,67.1,70,71.91,t),gate(83.6,84.9,86.94,89,t)),
    westDoor:Math.max(gate(156.9,158.29,161.4,163.33,t),gate(185.7,186.95,189.91,191,t)),
    instrument:t<49?'tray':t<59.9?'hand':t<132.7?'pouch':t<136.8?'hand':'dial',
    second:-Math.PI*2*t/60, minute:-Math.PI*2*(55+t/60)/60,hour:-Math.PI*2*(8+(55+t/60)/60)/12,
  }
}
export function timecode(t,precise=false){
  const v=Math.round(clamp(t,0,300)*10)
  const a=20*3600+55*60+Math.floor(v/10)
  return [Math.floor(a/3600),Math.floor(a/60)%60,a%60].map(x=>String(x).padStart(2,'0')).join(':')+(precise?'.'+v%10:'')
}
// Intimately tied to actions, but no line gives away which object to accuse.
export const voices=[
  ...archives.slice(0,7).map(({time,speaker,line},i)=>[time,[6.55,13.8,20.7,27.9,33.7,39.4,46.1][i],cast.find(id=>bio[id].name===speaker),line]),
  [48,54,'He','再校一遍。只差一格。'],
  [65,70,'Ji','劳驾，看我这边。别眨眼。'],
  [71.95,73.4,'','快门声，镁光一闪。'],
  [74.2,79.7,'Luo','把镜头拿开。我要给机芯上弦。'],
  [93,97,'','燕台背后，卷盖升起。'],
  [100,105,'','发条响了两圈，钟又走了一格。'],
  ...archives.slice(7,9).map(({time,speaker,line})=>[time,time+6.8,cast.find(id=>bio[id].name===speaker),line]),
  [131,135.5,'','一声轻响。玻璃罩没有打开。'],
  [138,143,'','金属咬合。头顶的指示盘也在转动。'],
  [151.5,156,'','弹簧回位。卷盖落锁。'],
  ...archives.slice(9).map(({time,speaker,line},i)=>[time,time+[5.5,9.3,7.1][i],cast.find(id=>bio[id].name===speaker),line]),
  [197,202,'','盒盖内，有人用金属做了一张小像。'],
  [217,224,'Luo','末班要发了，纪先生站远些。'],
  [239,244,'Ji','这次，我要把钟也拍进去。'],
  [252,257,'Luo','归巢倒计时。柜门已经锁好。'],
  [260,263.8,'','双翼缓缓收拢，气阀发出长鸣。'],
  [264.32,266,'','第二次镁光。'],
  [267,271.4,'Ji','它上去了！'],
  [273,277.5,'','一阵振动掠过头顶的铜环。'],
  [283,288,'','气闸打开。随后，一声闷响。'],
  [290,295.49,'He','这一次……总该算投到了吧。'],
  [297,300.1,'Luo','钟巢是空的！']
]
export const subtitleAt=t=>voices.find(a=>a[0]<=t&&t<a[1])
