// Editorial rail positions keep the camera on the accessible side of the
// counter. Every bearing is a function of record time, including on rewind.
import {smooth,gate,cast,actorAt,bio,toward,separation,indicator} from './score.js'
import {Vector3 as V} from 'three'
const bearings={
  He:[
    [0,-.25],[13,-.25],[19,-1.07],[29,-1.07],[35,-.24],[62,-.24],
    [66,-.77],[66.55,-.53],[68.13,1.57],[86.3,1.57],[87.4,2.27],[88.8,3.39],[90.4,4.78],
    [93,-1.49],[108,-1.49],[111,-1.89],[124,-2.05],[148,-2.05],
    [152,-1.98],[154,-2.44],[155,-3.471],[155.5,-3.99],[156,-6.19],[157,-6.15],[158,-6.42],[161,-6.37],[169,-6.36],
    [175,-6.93],[205,-6.93],[209,-6.284],[212,-7.1],[213,-7.12],[214.5,-3.01],[221,-3.01],
    [225,-5.08],[247,-5.08],[254,-4.45],[263,-4.29],[266,-3.48],[268,-3.34],[279,-3.34],
    [283,-1.11],[285,.03],[288,1.15],[300,1.21]
  ],
  Luo:[
    [0,.23],[23,.23],[38,.58],[45,.58],[51,.243],[56,1.51],[79,1.51],[80.7,.51],[83,-.76],[84,2.11],[89,2.17],[109,2.17],
    [110,2.91],[113,2.92],[116,1.09],[120,.18],[123,-.18],[149,-.124],[156,.82],[157.74,.77],
    [159.4,-1.57],[188.62,-1.57],[190.65,.79],[192,.966],[195,.55],[237,.55],[243,.157],[245,.157],
    [251,1.577],[283,1.577],[289,2.83],[293,2.01],[300,2.01]
  ],
  Ji:[
    [0,-1.42],[10,-1.42],[14,-.80],[22,-.63],[26,-1.68],[35,-1.68],[37,-2.73],[39,-.3],[40,-.92],
    [48,-2.12],[76,-2.12],[80,-.11],[84,.26],[88,.167],[91,-1.904],
    [101,-1.72],[111,-1.72],[114,-1.33],[116.5,-1.11],[117.3,-.81],[120,-.73],[124,-.73],[127,-.66],[132,-.21],
    [144,-.17],[149,.05],[154,-.65],[164,-.95],[172,-1.16],[186,-2.15],
    [212,-2.15],[214,-2.03],[215,-.55],[218,.14],[226,.65],[229,1.31],[235,-.58],[244,-.82],
    [268,-.82],[284,-1.54],[300,-1.54]
  ]
}
function angle(id,t){
  const items=bearings[id]
  for(let i=1;i<items.length;i++){
    const [t0,a]=items[i-1],[t1,b]=items[i]
    if(t<=t1)return toward(a,b,smooth(t0,t1,t))
  }
  return items.at(-1)[1]
}
export function follow(id,f){
  const {x,z}=f.people[id],at=new V(x,1.241,z)
  const h=angle(id,f.t)
  const inside=smooth(7.03,8.25,Math.abs(x))
  // In a tight turn the dolly moves inside the brass rails, compensating
  // with the lens. At the registry it rises over the swinging book cover.
  const tight=id==='He'?gate(65.5,66.5,67.22,68.07,f.t)+gate(87.31,88.54,89.35,90.22,f.t)+gate(154.1,155.4,156.5,158.1,f.t)
    +gate(210.6,211.9,213.2,214.8,f.t)+gate(220.3,221.5,222.8,224.1,f.t)+gate(284,285.7,287.2,289,f.t)
    :id==='Ji'?gate(21.6,23.42,24.9,27.2,f.t)+gate(36.1,37.53,38.93,40.6,f.t)+gate(212.3,213.88,214.7,216.6,f.t)
    :gate(113.8,115.1,116.2,117.9,f.t)+gate(283.1,284.8,286.6,288.2,f.t)
  const desk=id==='Luo'?gate(16,18.65,21.5,24.23,f.t)+gate(37.75,39.5,43,45.7,f.t)
    +gate(214,216.44,219.5,221.8,f.t)+gate(234.66,236.5,239.7,242.3,f.t):0
  const door=id==='Luo'?gate(158.24,159.4,160.32,161.6,f.t)+gate(186.03,186.9,187.8,189.12,f.t):0
  const radius=2.39-.98*inside-1.18*tight-1.08*desk-.57*door
  const eye=at.clone().add(new V(radius*Math.sin(h),.582-.21*inside+1.177*desk+.61*tight,radius*Math.cos(h)))
  return {eye,at,f:46+inside*13+15*tight+2*desk+13*door,min:.82,wide:.77}
}
// A name stays actionable when its owner walks out of the portrait viewport.
// Reserve the zoom control, captions, visible evidence and already placed
// names. Choose the closest clear position. No previous-frame input is used.
export function placeTags(points,w,h,top,obstacles){
  const left=35,right=w-35,bottom=h-22,y0=top+20
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const reserved=obstacles.map(([l,t,r,b])=>[l-34,t-21,r+34,b+21])
  return points.map(([px,py])=>{
    const edge=px<0?'left':px>w?'right':py<0?'up':py>h?'down':''
    const x=clamp(px,left,right),y=clamp(py-24,y0,bottom)
    const xs=[x,left,right],ys=[y,y0,bottom]
    for(let [a,b,c,d] of reserved){xs.push(a,c);ys.push(b,d)}
    let u=x,v=y,score=Infinity
    for(let a of xs)if(a>=left&&a<=right){
      for(let b of ys)if(b>=y0&&b<=bottom){
        let cost=(x-a)**2+(y-b)**2
        if(cost>=score)continue
        if(reserved.some(([l,t,r,h])=>a>l&&a<r&&b>t&&b<h))continue
        u=a;v=b;score=cost
      }
    }
    reserved.push([u-67,v-40,u+67,v+40])
    return {x:u,y:v,edge,moved:u!==px||v!==py-24}
  })
}

export function planTrail(element,w,f,subject){
  const sw=w.renderer.domElement.clientWidth,sh=w.renderer.domElement.clientHeight
  function pixel(x,y,z){
    const p=new V(x,y,z).project(w.camera)
    return [Math.round((.5+p.x/2)*sw),Math.round((.5-p.y/2)*sh)]
  }
  let svg=''
  const key=element.querySelector('.rulerKey')
  key.textContent='近 12 秒足迹 · 点姓名跟拍'
  if(subject){
    const p=f.people[subject],[ax,ay]=pixel(p.x,.34,p.z)
    const [bx,by]=pixel(...indicator),color=bio[subject].color
    key.textContent=bio[subject].name+'  ·  距背板 '+separation(p).toFixed(2)+' 米  ·  近 12 秒足迹'
    svg+='<line x1="'+ax+'" y1="'+ay+'" x2="'+bx+'" y2="'+by+'" stroke="'+color+'" stroke-width="1.6"/>'
    svg+='<circle cx="'+bx+'" cy="'+by+'" r="6" stroke="'+color+'" fill="#173139" stroke-width="2"/>'
  }
  const rect=el=>{const {left,top,right,bottom}=el.getBoundingClientRect();return [left,top,right,bottom]}
  const avoid=[rect(key),...Array.from(document.querySelectorAll('#zoom,#sceneBottom,.expose:not([hidden])'),rect)]
  const heads=cast.map(id=>pixel(f.people[id].x,1.893,f.people[id].z))
  const tags=placeTags(heads,sw,element.clientHeight,avoid[0][1],avoid)
  for(const [j,id] of cast.entries()){
    const color=bio[id].color
    const pts=[]
    for(let k=0;k<=32;k++){
      const p=actorAt(id,Math.max(0,f.t-k*.375))
      pts.push(pixel(p.x,.26,p.z).join(','))
    }
    const [px,py]=heads[j],tag=tags[j]
    svg+='<polyline points="'+pts.join(' ')+'" stroke="'+color+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 5" stroke-width="2.5" fill="none"/>'
    const b=element.querySelector('[data-actor="'+id+'"]')
    b.style.left=tag.x+'px';b.style.top=tag.y+'px'
    b.dataset.edge=tag.edge
    b.classList.toggle('offset',tag.moved)
    if(tag.moved&&!tag.edge){
      svg+='<line x1="'+tag.x+'" y1="'+tag.y+'" x2="'+px+'" y2="'+py+'" stroke="'+color+'" stroke-width="1.4"/>'
      svg+='<circle cx="'+px+'" cy="'+py+'" r="3" fill="'+color+'"/>'
    }
  }
  const q=element.querySelector('svg')
  q.setAttribute('viewBox','0 0 '+sw+' '+sh)
  q.innerHTML=svg
}
