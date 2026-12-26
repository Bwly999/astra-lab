const iconPaths={
  back:'M20 12H4m7-7-7 7 7 7',next:'M4 12h16m-7-7 7 7-7 7',
  cross:'M5 5l14 14M5 19 19 5',tick:'M4 12l5 5L20 6',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
  book:'M12 6c-3-3-7-2-10-2v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3 0-7-1-10 2v14',
  pencil:'m4 15 12-12 5 5L9 20l-6 1zM14 5l5 5M4 15l5 5',
  home:'M3 11l9-8 9 8M5 9v12h5v-7h4v7h5V9',
  gear:'M3 7h4m5 0h9M3 17h10m5 0h3M7 4h5v6H7zM13 14h5v6h-5z',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l5 6m0-6-5 6',
  audio:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  rotate:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  flip:'M12 2v20M2 17V8l7-4v16zm20 0V8l-7-4v16z',
  lamp:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6M17.4 17.4 19 19M5 19l1.6-1.6M17.4 6.6 19 5M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0M12 6v12',
  help:'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0m6-3a3 3 0 1 1 4.2 2.8Q12 12 12 14m0 3v.2',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  link:'M10 14l4-4M8.7 8.7 13 4.4a4.7 4.7 0 1 1 6.6 6.6L16 14.6M15.3 15.3 11 19.6A4.7 4.7 0 1 1 4.4 13L8 9.4',
  save:'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',load:'M4 16v5h16v-5M12 16V3m-5 5 5-5 5 5',
  compass:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5 4 2-6 6-2-2 6z',
  cube:'M2.8 6.8 12 2l9.2 4.8v10.4L12 22l-9.2-4.8zM3 7l9 5 9-5m-9 5v10'
}
const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+iconPaths[name]+'"/></svg>'
const path=(d,extra='')=>'<path d="'+d+'" '+extra+'/>'
const circle=(x,y,r,fill='none',attributes='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+attributes+'/>'
function drawing(inside,viewBox='0 0 300 84',name='',label=''){
  return '<svg class="'+name+'" viewBox="'+viewBox+'" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" '+(label?'role="img" aria-label="'+label+'"':'aria-hidden="true"')+'>'+inside+'</svg>'
}
const at=(x,y,k,content)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+content+'</g>'
const labelAt=(x,y,text,sz=12,cl='')=>'<text class="'+cl+'" x="'+x+'" y="'+y+'" font-size="'+sz+'" text-anchor="middle" fill="currentColor" stroke="none">'+text+'</text>'
const mark=()=>drawing(
  circle(24,24,20)+circle(24,24,15,'none','stroke-dasharray="58 6 25 7"')+
  path('M24 0v12M0 24h7m34 0h7M24 36v12M11 18l8 2 5 5 5-5 8-2-8 7-5 8-5-8z')+circle(24,14,1.4,'currentColor'),
  '0 0 48 48','identity')
const roots={
  roof:path('M-19 0 0-15 19 0h-5v11h-28V0zM0 11V2'),
  boat:path('M-21-8-12 8h24L21-8M-18-3h36'),
  water:path('M-23-3q6-7 12 0t12 0 12 0 12 0M-23 5q6-7 12 0t12 0 12 0 12 0'),
  bird:path('M-26-10-12-8 0 4 12-8 26-10 12 1 5 11 0 8-5 11-12 1z'),
  star:path('M0-22 3-3 16 0 3 3 0 22-3 3-16 0-3-3zM-10-10 10 10M-10 10 10-10'),
  pool:circle(0,0,12)+circle(0,0,7)
}
const glyph=(v,x=0,y=0,k=1)=>{
  const n=v%SITE.code.bundle, b=Math.floor(v/SITE.code.bundle)
  let s=v?'':circle(0,0,8)
  for(let i=0;i<b;i++){
    const off=n?7:(i-(b-1)/2)*10
    s+=path('M-15 '+off+'h30','stroke-width="4"')
  }
  for(let j=0;j<n;j++)s+=circle((j-(n-1)/2)*11,n&&b?-5:0,3.35,'currentColor','stroke="none"')
  return at(x,y,k,s)
}
const numericAlt=v=>v===0?'空圈':(v>=4?Math.floor(v/4)+'横':'')+(v%4?v%4+'钉':'')
const compound=(kind,x,y,z=1)=>at(x,y,z,
  kind===0?at(0,-12,.86,roots.boat)+at(0,10,.81,roots.roof):
  kind===1?at(0,-9,.8,roots.roof)+at(0,10,1,roots.boat):
  at(-12,-3,.55,roots.roof)+at(13,2,.63,roots.boat))
function codeStrip() {
  return path('M224 16l-7 6 7 6m-10-12-7 6 7 6','class="accent" stroke-width="3"')+
    path('M200 22H75l9-6m-9 6 9 6')+
    SITE.code.plates.map(([b,d],i)=>at(92+58*i,54,1,
      '<rect x="-26" y="-19" width="52" height="38" rx="2"/>'+glyph(b*4+d))).join('')
}
function figure(art,cls='etch') {
  let svg='',alt=''
  switch(art){
    case 'sample':
      svg=SITE.code.sample.map((v,i)=>at(60+60*i,34,1.07,
        '<rect x="-24" y="-24" width="48" height="46" rx="2"/>'+glyph(v)+labelAt(0,39,v,13))).join('')
      alt='空圈、单钉、单横、横上加钉，依次对应 0、1、4、5';break
    case 'direction':
      svg=path('M227 30l-12 12 12 12m-19-24-12 12 12 12','class="accent" stroke-width="4"')+path('M178 42H71l18-13M71 42l18 13');alt='右侧双缺，箭尖向左';break
    case 'code':
      svg=codeStrip();alt='左至右为'+SITE.code.plates.map(([b,d])=>numericAlt(b*4+d)).join('、')+'，双缺在右';break
    case 'channel':
      svg=at(35,41,.81,roots.water)+path('M59 41h134l34-20h14M193 41l34 21h14')+
        at(265,21,.81,roots.boat)+at(265,62,.98,roots.pool)+
        [84,126,168].map(x=>circle(x,41,13,'var(--paper)')+labelAt(x,46,'?',13)).join('')
      alt='潮口经过三处水标后，可能流向船坞或水池';break
    case 'course':
      svg=at(42,41,.81,roots.water)+path('M67 41h161')+at(251,41,.83,roots.boat)+
        R.digits.map((n,i)=>at(95+50*i,41,.88,circle(0,0,23,'var(--paper)')+glyph(n))).join('')
      alt='引水由潮口经过七、五、二，抵达舟形坞口';break
    case 'bearing':
      svg=at(151,44,1,roots.star)+labelAt(151,15,'N',12)+path('M145 44H84m73 0h58')+at(58,44,1,roots.boat)+at(242,44,1,roots.pool)+labelAt(58,71,'西坞')+labelAt(242,71,'东池');break
    case 'salt':
      svg=path('M40 63l39-5 20-16 35 4 49-17 27 6 48-14M40 69l40-5 21-15 33 4 49-17 27 6 48-14M106 40 93 24l6-9 16 28m7-2 2-21 8-6 1 26m42-15-8-12 8-6 4 15M71 17q64 14 84 38t53 22m-65-35 44 15 25-6')
      break
    case 'red':case 'white':{
      const [a,b]=SITE.sky[art]
      svg=circle(50,32,12,art==='red'?'#be5835':'#fff7da')+
        '<rect x="87" y="9" width="156" height="44" rx="4"/>'+path('M165 9V53')+
        glyph(a,127,31)+glyph(b,204,31)+labelAt(127,72,'首夜')+labelAt(205,72,'间隔')
      alt='首夜'+numericAlt(a)+'，间隔'+numericAlt(b)
      break
    }
    case 'transit':
      svg=circle(149,42,34)+circle(149,42,21)+path('M74 42h120m-120 0 11-7m-11 7 11 7')+circle(115,42,7,'#bd5436')+circle(128,42,5,'#fff6db')+labelAt(222,47,'过槛');break
    case 'seam':svg=path('M44 49q12-9 23 0t23 0M100 49q16 13 32 0t33-13M181 36q13-5 32 6t40-5M49 56q11-8 21 0t21 0M100 56q16 13 32 0t33-13M181 43q13-5 32 6t40-5M95 12v61m78-61v61');break
    case 'bridge':svg=compound(1,102,38)+compound(1,198,38)+path('M116 39h68m-68 5h68m-68 5h68')+at(102,69,.8,roots.water)+at(198,69,.8,roots.water);break
    case 'house':svg=at(71,34,1.14,roots.roof)+labelAt(71,70,'屋')+at(149,34,1.14,roots.boat)+labelAt(149,70,'舟')+compound(1,228,34)+labelAt(228,70,'合文');break
    case 'inlet':svg=path('M154 8v66h-54m54-50h-54M128 40h-28M145 14l9 11 9-11M103 17l-11 7 11 7M103 67l-11 7 11 7')+at(72,24,.62,roots.boat)+at(72,71,.62,roots.boat)+at(207,42,.85,roots.pool)+path('M165 42h29m-18-7v14m4-14v14');break
    case 'ration':svg=at(88,40,1.43,roots.pool)+path('M117 40h50M140 28v24m7-24v24')+glyph(4,204,41,1.4)+labelAt(244,46,'夜',15);break
    case 'cleats':svg=path('M29 41h242')+Array.from({length:7},(_,i)=>circle(48+i*34,41,12,'var(--paper)')+circle(48+i*34,41,6)).join('');break
    case 'register':svg=compound(1,113,23,.86)+compound(1,113,63,.86)+path('M151 4v76')+glyph(7,193,23)+glyph(0,193,63);alt='同一个屋舟组合字，后接七和空圈';break
    case 'date':svg=path('M60 65h167m-12-24h25M65 14h130')+Array.from({length:7},(_,i)=>path('M'+(71+i*19)+' 25v28')).join('')+circle(228,41,17);break
    case 'half':svg=at(150,42,.47,counterseal(false));break
    default:svg=at(150,42,1.02,roots.bird)
  }
  return drawing(svg,'0 0 300 84',cls,alt)
}

function counterseal(right) {
  const d=right?1:-1, v=SITE.seal.mark
  const cut=SITE.seal.crack.map((x,i)=>x+','+(-80+i*20)).join(' ')
  const rim='M'+cut+' L'+(55*d)+' 80 '+(61*d)+' 74 '+(61*d)+' -74 '+(55*d)+' -80Z'
  return path(rim,'fill="currentColor" fill-opacity=".1" stroke-width="2"')+
    path('M0 -72H'+(53*d)+'V72H0M0 21h'+(53*d))+
    path('M0 -6l'+(22*d)+' -21 '+(24*d)+' -5 '+(-25*d)+' 19 '+(-11*d)+' 17 '+(-10*d)+' -6','stroke-width="3"')+
    (right?glyph(v[2],15,47,.64)+glyph(v[3],40,47,.64):glyph(v[0],-41,47,.64)+glyph(v[1],-16,47,.64))+
    [65,-65].map(y=>circle(45*d,y,2)).join('')+
    Array.from({length:11},(_,i)=>path('M'+(10*d+3.6*d*i)+' -60v'+(i%3?4:8))).join('')
}
function sealDrawing(which,turn=0) {
  const left=which==='ship'?'':counterseal(false)
  const right=which==='ruin'?'':'<g class="counter" transform="rotate('+(turn*90)+' 32 0)">'+counterseal(true)+'</g>'
  return drawing(left+right, '-114 -104 228 208','seal-art', '燕纹断契，转动船上残片以接续断口与图案')
}

function frieze(part) {
  const [left,right]=SITE.mural.seams[part]
  const water='M0 '+(left+33)+'C29 '+(left+5)+' 71 '+(right+61)+' 100 '+(right+33)
  let subject=part===0?at(50,38,1.48,roots.roof):
    part===1?compound(1,50,36,1.41):
    part===2?compound(1,24,38,1.02)+compound(1,76,38,1.02)+path('M34 38h32'):
      at(50,49,1.54,roots.boat)+path('M44 44V15l29 10-29 7')
  const strip=Array.from({length:8},(_,i)=>path('M'+(7+i*12)+' 4l4 4-4 4-4-4z')).join('')
  return drawing(subject+'<g stroke-width="3.4" class="water-line">'+path(water)+path(water,'transform="translate(0 9)"')+
    '</g>'+strip,'0 0 100 143','frieze',['屋顶','屋与肋板','连桥','扬帆'][part]+'，水线左高标 '+left+' 右高标 '+right)
}
function instrument(i) {
  const lines=[]
  for(let j=0;j<48;j++){
    const a=j*Math.PI/24,r=j%2?87:83
    lines.push(path('M'+(100+r*Math.cos(a))+' '+(100+r*Math.sin(a))+'L'+(100+91*Math.cos(a))+' '+(100+91*Math.sin(a))))
  }
  const mark=i===0?roots.bird:i===1?roots.water:i===2?roots.star:i===3?roots.roof:i===4?roots.pool:roots.boat
  return drawing(circle(100,100,94)+circle(100,100,79)+lines.join('')+at(100,100,2.29,mark),'0 0 200 200','device-mark')
}
