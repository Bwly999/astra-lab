/* A narrow glTF 2.0 reader for the six in-house meshes. The archived GLBs are
 * the actual game assets. Positions, cavity and indexed faces are shared by
 * the WebGL2 and software renderers. No texture, fetch or worker is required. */
const meshNames=['tally','tablet','transit','fresco','valve','register']
function readModel(name) {
  const raw=atob(ASSETS[name])
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0))
  const buffer=bytes.buffer, head=new DataView(buffer)
  if(head.getUint32(0,true)!==0x46546c67 || head.getUint32(4,true)!==2 || head.getUint32(8,true)!==buffer.byteLength)
    throw Error('GLB header')
  const end=20+head.getUint32(12,true)
  const gl=JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
  function get(i,T,k) {
    const a=gl.accessors[i], v=gl.bufferViews[a.bufferView]
    return new T(buffer,end+8+v.byteOffset+(a.byteOffset||0),a.count*k)
  }
  const va=[],ix=[],spans=[]
  for(const p of gl.meshes[0].primitives){
    const pos=get(p.attributes.POSITION,Float32Array,3)
    const tint=get(p.attributes.COLOR_0,Uint8Array,4)
    const faces=get(p.indices,Uint16Array,1)
    const m=gl.materials[p.material].pbrMetallicRoughness
    const color=m.baseColorFactor.slice(0,3).map(x=>Math.pow(x,1/2.2))
    const start=va.length/9
    for(let i=0;i<pos.length/3;i++)va.push(pos[3*i],pos[3*i+1],pos[3*i+2],...color,
      m.metallicFactor,m.roughnessFactor,tint[i*4]/255)
    for(const id of faces)ix.push(id+start)
    for(const [slot,first,count] of p.extras?.spans||[])spans.push([slot,(start+first)*9,(start+first+count)*9])
  }
  return {v:new Float32Array(va),i:new Uint16Array(ix),rig:gl.meshes[0].extras,spans}
}

// The Blender exporter preserves which triangles belong to each brick or rotor.
// Reconstruct the player's arrangement from the original vertices on every step.
function modelMotion(data,record) {
  if(!data.rig||!record)return null
  const {pivots,operation}=data.rig
  const slide=operation==='slide'
  const distance=pivots.map(([x,y],slot)=>{
    if(slide){
      const location=record.panels.indexOf(SITE.mural.loose[slot])
      return pivots[location][0]-x
    }
    const d=(record.pipes[slot]-SITE.gate.initial[slot]+4)%4
    return (d===3?1:-d)*Math.PI/2
  })
  const rest=data.v.slice(), v=data.v
  function ease(t){
    t=Math.max(0,Math.min(1,t))
    return t*t*(3-2*t)
  }
  return function apply(t){
    // Tiles leave the rack in four planes before shuffling across each other.
    const height=ease(t/.24)*ease((1-t)/.24)
    const progress=ease((t-.24)/.52)
    for(const [slot,first,limit] of data.spans){
      if(!distance[slot])continue
      const [cx,cy]=pivots[slot]
      const dz=(.445+.37*slot)*height, dx=distance[slot]*progress
      const angle=distance[slot]*ease(t)
      const c=Math.cos(angle),s=Math.sin(angle)
      for(let j=first;j<limit;j+=9){
        if(slide){
          v[j]=rest[j]+dx
          v[j+2]=rest[j+2]+dz
        }else{
          const x=rest[j]-cx,y=rest[j+1]-cy
          v[j]=cx+c*x-s*y
          v[j+1]=cy+s*x+c*y
        }
      }
    }
  }
}
const VX = '#version 300 es\n'+String.raw`
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 pigment;
layout(location=2) in vec3 properties;
uniform mat3 frame;
uniform vec2 scale;
out vec3 P;
out vec3 V;
out vec3 C;
out vec3 M;
void main() {
  P=position;
  V=frame*P;
  C=pigment; M=properties;
  float w=1.0-V.z/7.0;
  gl_Position=vec4(V.xy*scale,-V.z*.28,w);
}
`
const FX = '#version 300 es\n'+String.raw`
precision highp float;
in vec3 P;
in vec3 V;
in vec3 C;
in vec3 M;
out vec4 frag;
uniform float raking;
uniform bool preview;
float hash(vec3 p) {
  p=fract(p*vec3(.1435,.1551,.1863));
  p+=dot(p,p.yxz+19.19);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 k=vec2(0,1);
  return mix(mix(mix(hash(i+k.xxx),hash(i+k.yxx),f.x),mix(hash(i+k.xyx),hash(i+k.yyx),f.x),f.y),
             mix(mix(hash(i+k.xxy),hash(i+k.yxy),f.x),mix(hash(i+k.xyy),hash(i+k.yyy),f.x),f.y),f.z);
}
void main(){
  vec3 eye=normalize(vec3(0,0,7)-V);
  vec3 n=normalize(cross(dFdx(V),dFdy(V)));
  if(dot(n,eye)<0.)n=-n;
  // Salt blooms, spalling and fine score marks are procedural in object space.
  float patina=noise(P*3.7)*.45,grain=.5,scratches=.5;
  if(preview){
    patina+=.275;
  }else{
    patina+=noise(P*11.)*.31+noise(P*37.)*.24;
    grain=noise(P*112.);
    scratches=noise(P*vec3(62,210,73)+P.yzx*33.);
  }
  float metal=M.x,rough=M.y;
  float tarnish=smoothstep(.46,.73,patina+.13*(grain-.5)) * metal;
  vec3 col=mix(C,vec3(.086,.346,.31),tarnish*.84);
  col*=.88+.28*grain;
  col*=.84+.28*patina;
  col*=1.-max(0.,scratches-.68)*.82;
  n=normalize(n+(vec3(scratches,grain,patina)-.5)*(.11+.18*tarnish));
  vec3 L=normalize(mix(vec3(-.56,.79,.67),vec3(-1.,.14,.16),raking));
  vec3 R=normalize(vec3(.84,.29,-.47));
  vec3 fill=normalize(vec3(.6,-.64,.34));
  float d=max(0.,dot(n,L)), f=max(0.,dot(n,fill)), rim=max(0.,dot(n,R));
  float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 env=reflect(-eye,n);
  float stripe=smoothstep(.45,.94,pow(abs(dot(env,normalize(vec3(.08,1.,.2)))),.5));
  float soft=pow(max(0.,dot(n,normalize(eye+L))),9.);
  float spec=pow(max(0.,dot(n,normalize(eye+L))),3.+27./rough);
  float edge=pow(max(0.,dot(n,normalize(eye+R))),35.);
  vec3 light=vec3(.32,.397,.44)+vec3(1.07,.915,.72)*d+vec3(.28,.38,.48)*f;
  light+=vec3(.16,.39,.45)*rim;
  vec3 lit=col*light*(1.-metal*.18);
  lit+=mix(vec3(1),col,metal*.74)*vec3(1.,.87,.71)*(soft*.26+spec*.78+metal*stripe*.27);
  lit+=vec3(.45,.81,.87)*(fresnel*.24+edge*.65);
  lit*=.21+.79*M.z;
  lit+=(hash(floor(P*1200.))-.5)*.038;
  frag=vec4(lit,1);
}
`

function webRenderer(canvas,data) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'})
  if(!gl) return null
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,VX],[gl.FRAGMENT_SHADER,FX]]) {
    const sh=gl.createShader(type)
    gl.shaderSource(sh,source)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program,sh)
    gl.deleteShader(sh)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const vb=gl.createBuffer(), ib=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,vb)
  gl.bufferData(gl.ARRAY_BUFFER,data.v,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.i,gl.STATIC_DRAW)
  for(let i=0;i<3;i++){
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)
    gl.enableVertexAttribArray(i)
  }
  const F=gl.getUniformLocation(program,'frame')
  const S=gl.getUniformLocation(program,'scale')
  const R=gl.getUniformLocation(program,'raking')
  const Q=gl.getUniformLocation(program,'preview')
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  return {
    kind:'WebGL2',
    update(){gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.v)},
    draw(frame,sx,sy,rake,moving){
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(F,false,frame)
      gl.uniform2f(S,sx,sy)
      gl.uniform1f(R,rake?1:0)
      gl.uniform1i(Q,moving?1:0)
      gl.drawElements(gl.TRIANGLES,data.i.length,gl.UNSIGNED_SHORT,0)
    },
    free(){
      gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

// A compact Z-buffer for devices which decline WebGL. Update only on input.
function softRenderer(canvas,data) {
  const ctx=canvas.getContext('2d',{alpha:true})
  const v=data.v, indices=data.i, proj=new Float32Array(v.length/3)
  let pixels,depth
  return {
    kind:'CPU',update(){},
    draw(m,sx,sy,rake){
      const W=canvas.width,H=canvas.height
      if(!pixels||pixels.width!==W||pixels.height!==H){
        pixels=ctx.createImageData(W,H);depth=new Float32Array(W*H)
      }
      const rgba=pixels.data
      rgba.fill(0);depth.fill(-10)
      for(let j=0;j<v.length;j+=9){
        const x=v[j],y=v[j+1],z=v[j+2], k=j/3
        const d=m[2]*x+m[5]*y+m[8]*z
        proj[k]=W*.5*(1+(m[0]*x+m[3]*y+m[6]*z)*sx/(1-d/7))
        proj[k+1]=H*.5*(1-(m[1]*x+m[4]*y+m[7]*z)*sy/(1-d/7))
        proj[k+2]=d
      }
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
        const x=proj[a], y=proj[a+1], z=proj[a+2]
        const bx=proj[b]-x, by=proj[b+1]-y,bz=proj[b+2]-z
        const cx=proj[c]-x, cy=proj[c+1]-y,cz=proj[c+2]-z
        const den=bx*cy-cx*by
        if(Math.abs(den)<.0001)continue
        const x0=Math.max(0,Math.floor(x+Math.min(0,bx,cx))), x1=Math.min(W-1,Math.ceil(x+Math.max(0,bx,cx)))
        const y0=Math.max(0,Math.floor(y+Math.min(0,by,cy))), y1=Math.min(H-1,Math.ceil(y+Math.max(0,by,cy)))
        if(x1<x0||y1<y0)continue
        const X=(by*cz-bz*cy)*W*sx*.5/den, Y=(bx*cz-bz*cx)*H*sy*.5/den
        const L=Math.sqrt(X*X+Y*Y+1)
        const key=Math.max(0,((rake ? .16:.57)-X*(rake ? .97:.54)+Y*(rake ? .15:.62))/L)
        const rim=Math.max(0,(X*.8+Y*.48-.29)/L)
        const ao=.4+.2*(v[3*a+8]+v[3*b+8]+v[3*c+8])
        const color=3*a+3
        const shine=115*Math.pow(key,18)*v[color+3]+rim*35
        const r=(v[color]*(103+key*235)+shine)*ao
        const g=(v[color+1]*(131+key*187)+shine)*ao
        const bl=(v[color+2]*(144+key*152)+shine)*ao
        for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++) {
          const dx=px+.5-x,dy=py+.5-y
          const u=(dx*cy-dy*cx)/den, w=(dy*bx-dx*by)/den
          if(u<0||w<0||u+w>1)continue
          const index=py*W+px, pos=z+bz*u+cz*w
          if(pos<depth[index])continue
          depth[index]=pos
          const k=index*4, grain=((px*83+py*41+px*py*7)%19-9)*.65
          rgba[k]=r+grain;rgba[k+1]=g+grain;rgba[k+2]=bl+grain;rgba[k+3]=255
        }
      }
      ctx.putImageData(pixels,0,0)
    },free(){pixels=null;depth=null}
  }
}

function createViewer(stage,index,views,calm,record) {
  const data=readModel(meshNames[index])
  const pose=modelMotion(data,record)
  let targetPose=1,posing=false
  if(pose){pose(1);stage.dataset.arrangement='restored'}
  let canvas=stage.querySelector('canvas'), renderer, disposed=false
  let yaw=-.33, pitch=.17, zoom=1, rake=false, raf=0
  const pins=Array.from(stage.querySelectorAll('[data-pin]'))
  const pointers=new Map()
  function useSoftware() {
    renderer?.free()
    const next=canvas.cloneNode(false)
    canvas.replaceWith(next)
    canvas=next
    renderer=softRenderer(canvas,data)
    stage.dataset.engine=renderer.kind
  }
  try { renderer=webRenderer(canvas,data) }catch(e){ console.warn('3D',e.message) }
  if(!renderer)useSoftware()
  else canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(!disposed){useSoftware();draw()}
  })
  stage.dataset.engine=renderer.kind
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
  function draw(animating=false) {
    if(disposed)return
    const box=stage.getBoundingClientRect(),w=box.width,h=box.height
    if(!w||!h)return
    const moving=animating===true||pointers.size>0
    const cap=renderer.kind==='CPU'?(moving?480:860):(moving?610:1400)
    const scale=Math.min(devicePixelRatio||1,cap/Math.max(w,h))
    const W=Math.max(1,Math.round(w*scale)),H=Math.max(1,Math.round(h*scale))
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch)
    const m=[a,d*b,-c*b,0,c,d,b,-d*a,c*a]
    const s=.598*Math.min(w,h)*zoom, sx=s/w,sy=s/h
    renderer.draw(m,sx,sy,rake,moving)
    for(let i=0;i<pins.length;i++) {
      const p=pins[i], [x,y,z]=views[i].point
      const depth=m[2]*x+m[5]*y+m[8]*z, persp=1-depth/7
      const px=(w+s*(m[0]*x+m[3]*y+m[6]*z)/persp)*.5
      const py=(h-s*(m[1]*x+m[4]*y+m[7]*z)/persp)*.5
      const facing=views[i].back?-1:1
      p.hidden=(facing*m[8]<.16 || px<17||py<17||px>w-17||py>h-17||zoom>1.32)
      if(!p.hidden)p.style.transform='translate('+px+'px,'+py+'px) translate(-50%,-50%)'
    }
    stage.dataset.yaw=Math.round(yaw*180/Math.PI)
    stage.dataset.zoom=zoom.toFixed(2)
    const readout=stage.closest('.specimen').querySelector('[data-angle]')
    if(readout)readout.textContent=String(((Math.round(yaw*180/Math.PI)%360)+360)%360).padStart(3,'0')+'°'
  }
  function stop(){
    cancelAnimationFrame(raf)
    if(posing){pose(targetPose);renderer.update();posing=false;draw()}
  }
  function compare(next){
    if(!pose||next===targetPose)return
    stop()
    const initial=targetPose
    targetPose=next
    stage.dataset.arrangement=next?'restored':'original'
    const wrap=stage.closest('.specimen')
    wrap.querySelector('[data-tool="original"]').setAttribute('aria-pressed',String(!next))
    wrap.querySelector('[data-tool="restored"]').setAttribute('aria-pressed',String(!!next))
    const duration=calm()||renderer.kind==='CPU'?0:(data.rig.operation==='slide'?920:530)
    const start=performance.now()
    function step(now){
      const t=duration?clamp((now-start)/duration,0,1):1
      posing=t<1
      pose(initial+(next-initial)*t);renderer.update()
      draw(posing)
      if(posing)raf=requestAnimationFrame(step)
    }
    step(start)
  }
  function queue(){stop();raf=requestAnimationFrame(draw)}
  function fly(y,p,z) {
    stop()
    const duration=calm()||renderer.kind==='CPU'?0:490
    const begin=performance.now()
    const Y=yaw,P=pitch,Z=zoom
    const dy=Math.atan2(Math.sin(y-Y),Math.cos(y-Y))
    function step(now) {
      const t=duration?Math.min(1,Math.max(0,(now-begin)/duration)):1
      const k=t*t*(3-2*t)
      yaw=Y+dy*k;pitch=P+(p-P)*k;zoom=Z+(z-Z)*k
      draw(t<1)
      if(t<1)raf=requestAnimationFrame(step)
    }
    step(begin)
  }
  function focus(i) {
    const v=views[i]
    pins.forEach((p,n)=>p.classList.toggle('selected',n===i))
    fly((v.back?Math.PI:0)+(v.yaw||0),v.pitch||0,v.zoom||1.03)
  }
  function act(which) {
    if(which==='original'||which==='restored'){compare(which==='restored'?1:0);return}
    if(which==='reset'){fly(-.31,.15,1);return}
    if(which==='flip'){fly(yaw+Math.PI,0,1);return}
    if(which==='rake'){
      rake=!rake
      const button=stage.closest('.specimen').querySelector('[data-tool="rake"]')
      if(button)button.setAttribute('aria-pressed',String(rake))
    }
    if(which==='plus'||which==='minus')zoom=clamp(zoom*(which==='plus'?1.19:1/1.19),.72,2.45)
    if(which==='left')yaw-=.21
    if(which==='right')yaw+=.21
    if(which==='up')pitch=clamp(pitch-.14,-1.38,1.38)
    if(which==='down')pitch=clamp(pitch+.14,-1.38,1.38)
    queue()
  }
  function span() {
    const [a,b]=pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return
    stop()
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    stage.classList.add('grabbing')
    stage.focus({preventScroll:true})
  })
  stage.addEventListener('pointermove',e=>{
    const from=pointers.get(e.pointerId)
    if(!from)return
    const p={x:e.clientX,y:e.clientY}
    const prevSpan=pointers.size===2?span():0
    pointers.set(e.pointerId,p)
    if(prevSpan>1)zoom=clamp(zoom*span()/prevSpan,.72,2.45)
    else if(pointers.size===1){
      yaw+=(p.x-from.x)*.012
      pitch=clamp(pitch+(p.y-from.y)*.009,-1.38,1.38)
    }
    queue()
  })
  function end(e){
    if(pointers.delete(e.pointerId)&&!pointers.size){
      stage.classList.remove('grabbing');queue()
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,end)
  stage.addEventListener('wheel',e=>{
    if(e.ctrlKey)return
    e.preventDefault()
    zoom=clamp(zoom*Math.exp(-.0015*e.deltaY),.72,2.45);queue()
  },{passive:false})
  stage.addEventListener('keydown',e=>{
    if(e.target!==stage)return
    const which={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',
      '+':'plus','=':'plus','-':'minus','0':'reset',f:'flip'}[e.key]
    if(which){e.preventDefault();act(which)}
  })
  const observer=new ResizeObserver(draw)
  observer.observe(stage);draw()
  return {focus,act,free(){disposed=true;stop();observer.disconnect();renderer.free()}}
}
