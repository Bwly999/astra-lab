// A seeded screen-space gouache wash. Kept in a separate canvas and redrawn
// only when the viewport, chapter or lighting changes.
const dyes=[
  // sky, lower sky, horizon, shallows, sea, deep, cloud, shade, sun, mountains
  ['7bbad0','bce0db','ffe3b9','97d9c8','3d99a1','103958','fff1d9','b2ccca','fff3cd','658fa1'],
  ['6599b9','ece3cf','ffd6a5','86d7d6','2e909e','103e54','fff1da','d0b2b8','fff3c5','657791'],
  ['9c9ebc','e6c9cb','ffcf9f','a8cec5','657e9d','273557','fde1c9','c8acc1','fff6c4','7c7192'],
  ['4987a6','9cd9dd','f9dfbc','8de1c8','238988','0a3848','fbeccf','abc8c6','ffedaf','598798'],
  ['ee917d','ffc891','ffe3ae','ffbf89','927182','34243e','ffe1b8','d58a81','fff8c8','9c6676'],
  ['587caa','9eaec9','f7cdc4','bfcddb','4b7a9d','18284e','ffe2d9','9d99bd','ffe9c4','696989'],
  ['1a3456','55538d','f5aaa1','b17b92','44497c','121d40','e3aec3','64639b','ffe4aa','51497c'],
  ['122f4a','336681','e39887','9f8b93','2c6178','0e253a','f3bd9c','496386','fff0b7','495a76'],
  ['79c2cf','c4e6d6','ffe5b2','a1ebcc','33999b','123b4e','fff3db','b6d4c7','fffce3','6e9d98']
];
function themeAt(i){
  const [sky,low,pearl,water,lagoon,abyss,cloud,shadow,disk,cliff]=dyes[i];
  const night=i===6||i===7;
  const fill=night?[.477,.556,.81]:[.55,.669,.845];
  const direct=night?[1.04,.76,.54]:[.915,.727,.448];
  return {sky,low,pearl,water,lagoon,abyss,cloud,shadow,disk,cliff,night,fill,direct};
}
const paint=(c,a=1)=>'rgba('+rgb(c).map(k=>Math.round(255*k)).join(',')+','+clamp(a)+')';
function path2(ctx,pts,fill,stroke,width=1,close=true){
  ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);if(close)ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
}
function circle2(ctx,x,y,r,color,stroke,w=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);
  if(color){ctx.fillStyle=color;ctx.fill();}
  if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();}
}
function halo(ctx,x,y,r,c,opacity){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,paint(c,opacity));g.addColorStop(.34,paint(c,.45*opacity));g.addColorStop(1,paint(c,0));
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function star2(ctx,x,y,s,c){
  path2(ctx,[[x,y-s],[x+s*.17,y-s*.19],[x+s*.67,y],[x+s*.17,y+s*.19],[x,y+s],[x-s*.17,y+s*.19],[x-s*.67,y],[x-s*.17,y-s*.19]],c);
}
function washes(ctx,x,y,w,h,theme,rand,opacity){
  ctx.save();ctx.globalAlpha=opacity;
  // Long watercolour cloud shelves broken by small, lit, scalloped tops.
  for(let j=0;j<3;j++){
    const k=j/3,hh=h*(1-k*.48),yy=y+k*h*.12;
    const col=j===0?theme.cloud:j===1?theme.shadow:theme.cloud;
    ctx.beginPath();ctx.moveTo(x-w*.64,yy);ctx.lineTo(x-w*.46,yy-hh*.075);
    for(let i=-4;i<=4;i++){
      const a=x+w*(i-.5)/10,b=x+w*(i+.5)/10;
      const q=hh*(1-abs(i)*.186)*(.23+rand()*.6);
      ctx.bezierCurveTo(a-w*.021,yy-q*.79,b+w*.018,yy-q,b,yy-q*.47);
    }
    ctx.lineTo(x+w*.62,yy);ctx.lineTo(x+w*.14,yy+hh*.063);ctx.closePath();
    ctx.fillStyle=paint(col,j===1?.31:j===2?.44:.94);ctx.fill();
  }
  for(let i=0;i<10;i++){
    const a=x+(rand()-.5)*w*.91,b=y+h*(rand()*.31-.1),v=w*(.03+rand()*.32);
    path2(ctx,[[a-v*.5,b],[a,b-h*.034],[a+v*.7,b],[a+v*.19,b+h*.017]],paint(theme.cloud,.7));
  }
  ctx.restore();
}
function coast(ctx,x,base,h,c,rand,scale,dir){
  ctx.save();ctx.translate(x,base);ctx.scale(dir,1);
  const paintHouse=(x,w,height,kind)=>{
    ctx.fillStyle=c;ctx.fillRect(x-w/2,-height,w,height+1);
    if(kind===0)path2(ctx,[[x-w*.67,-height],[x,-height-w*.82],[x+w*.67,-height]],c);
    else if(kind===1){
      circle2(ctx,x,-height,w*.5,c);
      ctx.fillRect(x-.5,-height-w*1.05,1,w);
      ctx.fillRect(x-w*.63,-height,w*1.26,w*.14);
    }else ctx.fillRect(x-w*.58,-height-2,w*1.16,2.6);
  };
  const width=scale*.35;
  for(let i=0;i<9;i++){
    const k=i/9,ht=(.4+.83*rand())*h*(1-.84*k),j=width*k;
    path2(ctx,[[j,-ht*.51],[j+width*.13,-ht*.27],[j+width*.213,0],[j,0]],c);
    for(let u=0;u<4;u++)paintHouse(j+u*width*.032,width*(.016+rand()*.029),ht*(.37+rand()*.4),Math.floor(rand()*3));
  }
  paintHouse(.23*width,width*.041,h*1.12,1);
  paintHouse(.288*width,width*.025,h*.85,0);
  ctx.restore();
}
function paintSea(canvas,w,h,pixel,index,mode){
  const ctx=canvas.getContext('2d'),theme=themeAt(index),rand=randOf(41+index*457);
  const intro=mode==='title',ending=mode==='end',portrait=w<h*.88,q=Math.min(w,h);
  const base=h*(portrait?.592:.612),sx=w*(ending?.51:intro&&!portrait?.752:.667),sy=h*(portrait?.335:.283);
  ctx.setTransform(pixel,0,0,pixel,0,0);
  const sky=ctx.createLinearGradient(0,0,0,base);
  for(const [y,c] of [[0,theme.sky],[.565,theme.low],[1,theme.pearl]])sky.addColorStop(y,paint(c));
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,base+1);
  for(let i=0;i<160;i++){
    const y=rand()*base;
    ctx.fillStyle=paint(theme.cloud,rand()*.056);ctx.fillRect(rand()*w,y,(.09+rand()*.19)*w,.42+rand()*2);
  }
  for(let i=0;i<(theme.night?164:43);i++){
    const x=rand()*w,y=rand()*base*.86;
    if(i%13===0)star2(ctx,x,y,1+rand()*4.5,paint(theme.disk,.67));
    else circle2(ctx,x,y,rand()*.93,paint(theme.disk,.39+rand()*.52));
  }
  halo(ctx,sx,sy,q*.511,theme.disk,theme.night?.47:.79);
  for(const r of [.181,.192,.277,.396]){
    circle2(ctx,sx,sy,q*r,null,paint(theme.disk,.47),r===.192?1.3:.66);
  }
  for(let i=0;i<72;i++){
    const a=i*TAU/72;
    const p=r=>[sx+q*cos(a)*r,sy+q*sin(a)*r];
    path2(ctx,[p(.183),p(i%6===0?.209:.19)],null,paint(theme.disk,.73),i%6===0?1.35:.74,false);
    if(i%9===0){const [x,y]=p(.277);star2(ctx,x,y,q*.008,paint(theme.disk,.94));}
  }
  const R=q*(ending?.141:.115);
  circle2(ctx,sx,sy,R,paint(theme.disk,.98));
  for(let i=0;i<18;i++){
    const x=sx+(rand()-.5)*R*5,y=sy+R*(rand()*1.33-.32);
    ctx.fillStyle=paint(theme.cloud,rand()*.41);ctx.fillRect(x,y,R*(.29+rand()*.98),rand()*2.6);
  }
  washes(ctx,w*.085,h*.346,q*.671,h*.122,theme,rand,.53);
  washes(ctx,w*.921,h*.316,q*.497,h*.09,theme,rand,.67);
  washes(ctx,w*.43,h*.453,q*.491,h*.073,theme,rand,.57);
  for(let i=0;i<12;i++)washes(ctx,w*rand(),h*(.476+rand()*.081),q*(.14+rand()*.49),(.033+rand()*.078)*h,theme,rand,.53);
  // Several layers of distant islands give a parallax reference behind the clockwork.
  for(let layer=0;layer<3;layer++){
    const ridge=[[-1,base+1]];
    for(let j=0;j<=96;j++){
      const t=j/96;
      const y=base-h*(.023+(.43+sin(t*16+layer)*.38+rand()*.18)*(.123-.032*layer))*(.43+abs(t-.55));
      ridge.push([w*t,y]);
    }
    ridge.push([w+1,base+1]);
    path2(ctx,ridge,paint(theme.cliff,.103+layer*.066));
  }
  coast(ctx,0,base,h*.138,paint(theme.cliff,.325),rand,q,1);
  coast(ctx,w,base,h*.165,paint(theme.cliff,.39),rand,q,-1);
  const sea=ctx.createLinearGradient(0,base,0,h);
  for(const [x,c] of [[0,theme.water],[.33,theme.lagoon],[1,theme.abyss]])sea.addColorStop(x,paint(c));
  ctx.fillStyle=sea;ctx.fillRect(0,base,w,h-base);
  ctx.fillStyle=paint(theme.disk,.84);ctx.fillRect(0,base,w,.86);
  for(let i=0;i<1340;i++){
    const k=rand(),y=base+(h-base)*k*k,x=w*rand(),len=q*(.002+.052*rand()**2)*(.5+k);
    const a=rand()*.23*(1-k*.75);
    ctx.fillStyle=paint(i%4===0?theme.abyss:theme.cloud,a);ctx.fillRect(x,y,len,.32+rand()*(.5+k));
  }
  for(let i=0;i<232;i++){
    const d=rand(),y=base+d*(h-base)*.87,x=sx+(rand()-.5)*q*(.084+.41*d);
    const len=(.008+rand()*.083)*q;
    path2(ctx,[[x-len*.58,y],[x,y-(.56+rand()*1.3)],[x+len*.52,y],[x,y+.45]],paint(theme.disk,(1-d)**2*rand()*.87));
  }
  ctx.save();
  const haze=ctx.createLinearGradient(0,base-h*.056,0,base+h*.039);
  haze.addColorStop(0,paint(theme.pearl,0));haze.addColorStop(.54,paint(theme.pearl,.34));haze.addColorStop(1,paint(theme.pearl,0));
  ctx.fillStyle=haze;ctx.fillRect(0,base-h*.056,w,h*.095);
  ctx.restore();
  // Sparse tooth, generated locally, so the gradient stays clean on a tall phone.
  const noise=document.createElement('canvas');noise.width=noise.height=128;
  const nctx=noise.getContext('2d'),d=nctx.createImageData(128,128);
  for(let i=0;i<d.data.length;i+=4){
    d.data[i]=d.data[i+1]=d.data[i+2]=rand()<.5?255:0;d.data[i+3]=Math.floor(rand()*9);
  }
  nctx.putImageData(d,0,0);ctx.fillStyle=ctx.createPattern(noise,'repeat');ctx.fillRect(0,0,w,h);
}
function gulls(ctx,w,h,t,count=8){
  const q=Math.min(w,h);
  for(let i=0;i<count;i++){
    const s=q*(.0065+.0028*sin(i*3.72))* (i>7?1.44:1);
    const x=mod(.133+.024*i+.043*sin(4.323*i)+t*(.009+.0006*(i%3))+.65*Math.floor(i/5),1.12)*w-.055*w;
    const y=h*(.316-.064*cos(i*3.265)+.006*sin(t*.7+i)+.108*(i>7));
    const flap=.32+.3*sin(t*2.45+i*.7);
    path2(ctx,[[x-s,y-s*flap],[x-s*.32,y-s*.18],[x,y+s*.13],[x+s*.31,y-s*.16],[x+s,y-s*flap],[x+s*.47,y+s*.09],[x,y+s*.36],[x-s*.34,y+s*.044]],paint('20455b',.7));
  }
}
