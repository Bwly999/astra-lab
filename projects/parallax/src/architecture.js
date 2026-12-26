// Quays, aqueducts, coral orchards and tide dials. The plans here determine
// only ornament. Every walkable face comes from the geometric graph.
const harbor=[
  {spans:['SA','CO'],towers:'B',domes:[[-1.15,.16,-2.12,.74],[5.09,1.6,-1.95,.67]],
    groves:[[-1.48,-.34,.07,1.01],[4.71,2.4,.49,.93],[3.12,2.66,-2.46,.67]],flags:'AC'},
  {spans:['SA','BC','EF'],towers:'DO',domes:[[4.87,2.4,-4.28,.8],[-.94,3.41,-5.75,.75]],
    groves:[[-.51,-.27,1.14,.9],[2.31,1.93,-3.6,.75],[1.34,4.3,-6.92,.85]],flags:'BE'},
  {spans:['SD','BK','EO'],towers:'A',domes:[[.98,.06,.14,.94],[-3.44,1.25,-5.1,.75]],
    groves:[[4.88,1.87,-2.91,1.04],[.28,.21,-2.94,.57],[-5.48,2.04,-3.16,.67]],flags:'KE'},
  {spans:['SR','BK','DO'],towers:'',domes:[[3.03,2.7,2.86,.79],[-3.12,2.1,-4.9,.8]],
    groves:[[-1.69,-.27,.89,.85],[4.95,2.43,2.85,.87],[-1.18,2.7,-5.61,.68]],flags:'RJ'},
  {spans:['SA','BC','DO'],towers:'',domes:[[2.07,3.36,1,.86],[.94,-.6,.13,.64]],
    groves:[[4.97,1.9,-3.93,.81],[-1.27,-.37,-.35,.9],[3.79,3.78,1.55,.72]],flags:'AD'},
  {spans:['SA','BC','EO'],towers:'R',domes:[[1.9,5.09,-8.42,.91],[1.09,-.31,1,.8]],
    groves:[[-1.4,2.73,-2.85,.92],[4.23,5.5,-7.04,.84]],flags:'BE'},
  {spans:['SR','RT','BK','DP'],towers:'O',domes:[[-2.44,3.12,4.6,.88],[.13,.23,-3.78,.63],[6.48,2.1,-4.96,.7]],
    groves:[[-2.24,.13,-.9,.7],[-1.03,3.66,4.23,.72],[3.44,2.39,-4.87,.83]],flags:'UBD'},
  {spans:['SA','BR','RT','EP','FK','GO'],towers:'',domes:[[1.42,5.42,-5.59,.81],[9,4.76,-3.6,.7],[.98,-.53,.06,.92]],
    groves:[[-.93,-.3,-.78,.85],[3.54,1.83,-1.94,.69],[6.3,5.09,5.49,.86],[3.29,5.93,-5.94,.69]],flags:'BFU'}
];
function orchard(m,p,size,seed){
  const rnd=randOf(seed);
  const b=(x,y,z)=>move(p,x*size,y*size,z*size);
  m.pipe(b(0,0,0),b(.036,.61,.015),.066*size,'wood',7,.039*size);
  const leaves=['coral','rose','pink','red','terracotta','peach','coral'];
  for(let j=0;j<7;j++){
    const a=j*2.4,x=cos(a)*(j===6?.06:.32),z=sin(a)*(j===6?.06:.29),h=.51+.31*rnd()+(j===6?.36:0);
    const joint=b(x*.67,h-.18,z*.7),q=b(x,h,z);
    m.pipe(b(.03,.34,.02),joint,.034*size,'wood',5,.021*size);
    m.pipe(joint,q,.024*size,'copper',5,.012*size);
    m.ball(q,(.236+.094*rnd())*size,(.18+.11*rnd())*size,.237*size,leaves[j],6,3);
    if(j%2)m.ball(dy(q,.132*size),.14*size,.134*size,.139*size,'shell',5,3);
  }
}
function garden(m,p,scale,seed){
  const rnd=randOf(seed);
  m.disk(dy(p,-.195),.245*scale,.29,'marl',8,.51*scale);
  m.disk(dy(p,-.062),.54*scale,.1,'salt',10,.55*scale);
  m.disk(dy(p,-.021),.443*scale,.08,'sage',10);
  for(let j=0;j<9;j++){
    const a=j*2.4;
    const q=move(p,.425*scale*cos(a),0,.425*scale*sin(a));
    m.ball(q,.121*scale,.074*scale,.121*scale,j%2?'sage':'leaf',5,3);
    if(j%3!==0){
      const len=.35+rnd()*.63;
      const t=move(q,cos(a)*.1,0,sin(a)*.1);
      m.pipe(t,dy(t,-len),.025,'moss',4,.011);
      for(let i=0;i<4;i++)m.ball(move(t,rnd()*.1-.05,-len*i*.25,rnd()*.1-.05),.064,.122,.061,i%2?'sage':'leaf',4,2);
    }
  }
  orchard(m,p,scale,seed+112);
}
function pier(m,p,base,width=.72,color='salt',plain=false){
  const [x,top,z]=p,H=top-base;
  if(H<.1)return;
  const at=y=>[x,y,z],w=width;
  m.block(at(base+H/2),w,H,w,color,.048);
  m.block(at(top-.094),w+.06,.14,w+.06,'sand');
  m.block(at(top-.033),w+.11,.064,w+.11,'salt',.049,.01);
  m.block(at(base+.109),w+.23,.227,w+.23,'blue',.07);
  m.block(at(base+.298),w+.117,.173,w+.117,'sea');
  m.block(at(base+.431),w+.082,.083,w+.082,'gold',.037,.01);
  if(plain||H<1.25)return;
  const n=Math.max(1,Math.floor((H-.53)/1.76)),h=(H-.66)/n;
  for(let j=0;j<n;j++){
    const bot=base+.475+j*h;
    if(j>0){
      m.box(at(bot),w+.044,.109,w+.044,'marl');
      m.box(at(bot+.041),w+.062,.046,w+.062,'salt');
    }
    for(let f=0;f<4;f++){
      const a=f*PI/2,dir=rotate(Z,a),u=rotate(X,a),c=add(at(bot+h*.51),mul(dir,w*.5+.005));
      const windowHeight=Math.min(h*.48,.864),r=w*.13;
      m.box(c,2*r,windowHeight,.026,'blue',a);
      m.arc(add(c,mul(dir,.016)).map((v,i)=>i===1?v+windowHeight*.49:v),u,Y,r,r,'blue',0,PI,8);
      m.box(add(c,mul(dir,.016)),r*.43,windowHeight*.68,.021,j%3?'jade':'foil',a,.08);
      m.box(dy(c,-windowHeight*.52),r*2.9,.056,.089,'lime',a);
      if(w>.68)for(const sign of [-1,1]){
        m.box(add(c,mul(u,sign*w*.38)),.051,h*.88,.048,'lime',a);
      }
    }
  }
}
// An extruded voussoir arch. The space beneath is open from both sides.
function arcade(m,a,b,floor,seed){
  const diff=sub(b,a),d=Math.hypot(diff[0],diff[2]),u=unit([diff[0],0,diff[2]]),v=cross(u,Y);
  const center=lerp(a,b,.5),top=Math.min(a[1],b[1])-.37,r=d*.5-.197,base=top-r-.16,depth=.304;
  const at=(x,y,z)=>add(add([center[0],y,center[2]],mul(u,x)),mul(v,z));
  const angle=Math.atan2(-u[2],u[0]);
  for(const [s,p] of [[-1,a],[1,b]]){
    const x=d*.5*s,h=p[1]-.279-floor;
    m.block(at(x,floor+h*.5,0),.482,h,.482,'salt',.05,.014);
    for(const [y,w,hue] of [[floor+.154,.66,'sea'],[floor+.32,.582,'marl'],[base-.085,.56,'lime'],[base,.625,'salt'],[p[1]-.403,.67,'marl']]){
      m.block(at(x,y,0),w,.117,w,hue,.057,.012);
    }
    for(const f of [-1,1]){
      m.box(at(x,(floor+base)*.5,.247*f),.139,base-floor-.45,.021,'marl',angle);
      m.box(at(x,(floor+base)*.5,.261*f),.054,base-floor-.52,.014,'sea',angle);
    }
    if(p[1]-.32>top)m.box(at(x,(top+p[1]-.31)*.5,0),.66,p[1]-.31-top,.66,'salt',angle);
  }
  const arch=(radius,y)=>{
    const n=16;
    for(let i=0;i<n;i++){
      const a=i*PI/n,b=(i+1)*PI/n;
      const x=cos(a)*radius,x2=cos(b)*radius,h=y+sin(a)*radius,g=y+sin(b)*radius;
      if(i!==7&&i!==8)m.quad(at(x,h,-depth),at(x2,g,-depth),at(x2,g,depth),at(x,h,depth),'marl');
      else m.quad(at(x,h,-depth),at(x2,g,-depth),at(x2,g,depth),at(x,h,depth),'lime');
      for(const s of [-1,1]){
        m.quad(at(x,h,depth*s),at(x2,g,depth*s),at(x2,top,depth*s),at(x,top,depth*s),'salt');
        const edge=radius+.074,C=[at(x,h,(depth+.009)*s),at(x2,g,(depth+.009)*s),at(cos(b)*edge,y+sin(b)*edge,(depth+.009)*s),at(cos(a)*edge,y+sin(a)*edge,(depth+.009)*s)];
        m.poly(C,i%2?'sand':'lime');
      }
    }
  };
  arch(r,base);
  m.box(at(0,top-.035,0),d+.45,.084,.73,'lime',angle);
  m.box(at(0,top+.031,0),d+.48,.054,.764,'salt',angle);
  if(d>1.8&&base-floor>1.55){
    const y=base-1.43;
    m.box(at(0,y+.04,0),d+.57,.14,.586,'marl',angle);
    m.box(at(0,y+.106,0),d+.59,.043,.617,'salt',angle);
    for(const s of [-1,1])m.arc(at(0,y-.68,.245*s),u,Y,.756,.111,'salt',0,PI,20);
    for(let j=-1;j<=1;j++)m.box(at(j*.67,y-.416,0),.112,.893,.36,'lime',angle);
  }
  if(d>1.1){
    const bottom=base-.37;
    m.pipe(at(0,top-.152,0),at(0,bottom,0),.012,'brass',5);
    m.diamond(at(0,bottom-.151,0),.111,.199,seed%2?'gold':'jade');
    m.disk(at(0,bottom-.126,0),.133,.047,'foil',7);
  }
}
function hangingFlag(m,p,dir,seed){
  const tangent=cross(dir,Y),a=Math.atan2(dir[0],dir[2]);
  const top=add(dy(p,-.251),mul(dir,.515));
  const point=(x,h)=>add(add(dy(top,-h),mul(dir,.024+.063*sin(4.3*h))),mul(tangent,x));
  m.pipe(point(-.264,0),point(.264,0),.023,'brass',6);
  const len=seed%2?1.31:1.72;
  for(let i=0;i<7;i++){
    const h=len*i/7,k=len*(i+1)/7;
    m.quad(point(-.184,h),point(.184,h),point(.184,k),point(-.184,k),i===5?'gold':(i%2?'rose':'red'));
  }
  m.tri(point(-.184,len),point(.184,len),point(0,len+.23),'rose');
  m.box(add(point(0,len*.36),mul(dir,.015)),.052,.46,.019,'foil',a,.18);
}
function tile(m,p,type,seed){
  m.block(dy(p,-.282),.842,.161,.842,'marl',.056,.018);
  m.block(dy(p,-.192),.962,.082,.962,type==='arm'?'sea':'lime',.04,.012);
  m.block(dy(p,-.146),.978,.03,.978,'gold',.039,.006);
  m.block(dy(p,-.071),.999,.14,.999,type==='arm'?'jade':'salt',.034,.012);
  if(type==='regular'){
    m.box(dy(p,.004),.825,.008,.825,seed%2?'chalk':'fff5dd');
    for(const x of [-1,1])for(const z of [-1,1]){
      m.box(move(p,x*.404,.011,z*.404),.039,.009,.039,'brass',PI/4);
    }
    m.box(dy(p,.011),.108,.009,.108,'sand',PI/4);
    m.box(dy(p,.016),.058,.006,.058,'chalk',PI/4);
  }else if(type==='arm'){
    m.disk(dy(p,-.381),.245,.18,'deep',12,.372);
    m.disk(dy(p,-.49),.227,.044,'gold',12);
    m.box(dy(p,.011),.601,.018,.601,'mint',PI/4);
    m.box(dy(p,.022),.498,.014,.498,'sea',PI/4);
  }
}
function stair(m,p,b){
  const dir=unit([b[0]-p[0],0,b[2]-p[2]]),a=Math.atan2(dir[0],dir[2]),h=b[1]-p[1];
  for(let j=0;j<4;j++){
    const c=add(p,mul(dir,.165+.096*j)),H=h*(j+1)/4;
    m.box(dy(c,H*.5),.83,H,.101,'lime',a);
    m.box(dy(c,H+.003),.842,.024,.102,'chalk',a);
    for(const d of [-1,1]){
      m.box(dy(add(c,mul(cross(Y,dir),d*.391)),H+.016),.027,.009,.101,'gold',a);
    }
  }
}
function emblem(m,kind){
  if(kind==='seal'){
    m.disk([0,.065,0],.35,.119,'sea',12,.307);
    m.disk([0,.135,0],.279,.034,'gold',12);
    m.disk([0,.159,0],.237,.021,'deep',12);
  }
  if(kind==='sun'){
    m.disk([0,.02,0],.4,.04,'sea',16);
    m.disk([0,.047,0],.367,.023,'gold',16);
    m.disk([0,.066,0],.327,.023,'chalk',16);
    m.arc([0,.081,0],X,Z,.22,.021,'brass',0,TAU,24);
    m.disk([0,.084,0],.083,.023,'gold',12);
    for(let j=0;j<8;j++)m.box(rotate([0,.083,.256],j*PI/4),.021,.012,.105,'brass',j*PI/4);
  }
}
function portMesh(lit){
  const m=new Mesh(),color=lit?'aqua':'brass';
  m.box([0,.028,.453],.932,.038,.088,lit?'jade':'sea');
  m.box([0,.049,.461],.862,.014,.03,lit?'white':'foil',0,.48);
  for(const sign of [-1,1]){
    const p=[sign*.409,.038,.441];
    m.disk(p,.055,.089,'gold',6);
    m.diamond(dy(p,.064),.052,.074,lit?'aqua':'foil',.44);
    m.pipe([sign*.097,.046,.264],[0,.046,.369],.025,color,5,.025,.32);
  }
  if(lit)m.box([0,.054,.5],.909,.015,.039,'aqua',0,1);
  return m.finish();
}
function gateMesh(){
  const m=new Mesh();
  for(const x of [-.365,.365]){
    m.box([x,.381,0],.093,.72,.089,'sea');
    m.disk([x,.742,0],.077,.08,'gold',8);
    m.diamond([x,.847,0],.061,.102,'coral');
  }
  for(const y of [.145,.539])m.box([0,y,0],.752,.052,.06,'brass');
  for(let j=-2;j<=2;j++)m.box([j*.129,.342,0],.032,.396,.034,'gold');
  m.box([0,.35,.024],.242,.242,.084,'terracotta',PI/4);
  m.diamond([0,.359,.104],.082,.124,'foil',.63);
  return m.finish();
}
// A hanging keel links each pair of feet. The cast brass plumb lines are
// deliberately vertical even on the rotating decks.
function keel(m,a,b,floor,seed,bounds){
  const d=sub(b,a),len=Math.hypot(d[0],d[2]),rotation=Math.atan2(-d[2],d[0]);
  const at=(x,y,z=0)=>add([(a[0]+b[0])/2,floor+y,(a[2]+b[2])/2],rotate([x,0,z],rotation));
  const w=len+.89;
  for(const [y,h,edge,z,c] of [[.134,.151,.02,.879,'salt'],[.024,.088,0,.886,'sand'],[-.058,.082,-.052,.828,'teal'],
      [-.126,.066,-.097,.804,'gold'],[-.201,.111,-.123,.732,'sea'],[-.324,.156,-.245,.606,'blue']]){
    m.box(at(0,y),w+edge,h,z,c==='teal'?'jade':c,rotation);
  }
  for(const s of [-1,1]){
    m.box(at(0,-.314,s*.307),w-.278,.031,.013,'brass',rotation);
    if(len>0)for(let i=0;i<7;i++){
      const x=len*(i/6-.5);
      m.diamond(at(x,-.16,s*.403),.048,.07,i%3?'foil':'mint');
    }
    m.disk(at(s*len*.45,-.419),.199,.149,'sea',8,.287);
    m.disk(at(s*len*.45,-.518),.141,.052,'foil',8,.179);
    m.pipe(at(s*len*.45,-.521),at(s*len*.45,-.812),.113,'brass',8,.015);
  }
  const h=.95+.19*(seed%3);
  m.disk(at(0,-.425),.292,.229,'sea',8,.376);
  m.disk(at(0,-.568),.171,.068,'gold',10,.253);
  m.pipe(at(0,-.563),at(0,-h),.03,'brass',5,.023);
  m.diamond(at(0,-h),.128,.238,'foil');
  m.disk(at(0,-h+.016),.154,.029,'copper',10);
  bounds.push(at(0,-h-.188),at(-w*.5,-.283),at(w*.5,-.283));
}
function balcony(m,point,P,s,seed,bounds){
  const list=Object.values(P).filter(p=>p[1]>point[1]-.54);
  let nearest=list.sort((a,b)=>norm(sub(a,point))-norm(sub(b,point)))[0]||P.S;
  const ya=point[1]-.4*s,anchor=[nearest[0],Math.min(ya,nearest[1]-.256),nearest[2]];
  const p=dy(point,-.397*s);
  m.pipe(p,anchor,.105*s,'sea',8,.122*s);
  m.pipe(dy(p,-.45*s),dy(anchor,-.027*s),.036*s,'gold',6,.059*s);
  m.disk(p,.349*s,.213*s,'blue',8,.463*s);
  m.disk(dy(p,-.14*s),.246*s,.092*s,'gold',8,.31*s);
  m.pipe(dy(p,-.168*s),dy(p,-.73*s),.237*s,'sea',8,.028*s);
  m.diamond(dy(p,-.762*s),.067*s,.132*s,'gold');
  bounds.push(dy(p,-.906*s));
}
function buildWorld(l,index){
  const m=new Mesh(),decor=harbor[index],floor=Math.min(...Object.values(l.nodes).map(n=>n.p[1]))-2.27;
  const P=locations(l),arm=new Mesh();
  for(const [id,p] of Object.entries(P)){
    if(l.arms.some(([i])=>i===id))continue;
    const kind=l.switches.includes(id)||id===l.key||id===l.sundial?.[0]?'special':'regular';
    tile(m,p,kind,id.charCodeAt(0));
    if(id===l.key||id===l.sundial?.[0]){
      const old=m.data.length;emblem(m,id===l.key?'seal':'sun');
      for(let i=old;i<m.data.length;i+=10)for(let j=0;j<3;j++)m.data[i+j]+=p[j];
    }
    if(l.switches.includes(id)){
      m.asset('compass',p,0,1);
      m.disk(dy(p,-.427),.415,.22,'sea',12,.454);
      m.disk(dy(p,-.549),.35,.05,'gold',12);
    }
  }
  tile(arm,O,'arm',0);
  for(const e of l.edges)if(!e.u){
    const a=P[e.a],b=P[e.b];
    if(abs(a[1]-b[1])>.01)stair(m,...(a[1]<b[1]?[a,b]:[b,a]));
  }
  const bounds=[];
  for(const [i,pair] of decor.spans.entries()){
    const a=P[pair[0]],b=P[pair[1]],base=Math.min(a[1],b[1])-2.03-((i+index*2)%4)*.236;
    arcade(m,a,b,base,index+i);
    keel(m,a,b,base,index+i,bounds);
    if(norm(sub(a,b))>1.8){
      const q=lerp(a,b,.5),top=Math.min(a[1],b[1])-.36,H=q[1]-.28-top;
      if(H>.067)m.box([q[0],top+H*.5,q[2]],.69,H,.69,'lime');
    }
  }
  for(const id of decor.towers){
    const p=P[id],base=p[1]-2.61;
    pier(m,dy(p,-.31),base);
    keel(m,p,p,base,index,bounds);
  }
  for(const [i,[x,y,z,s]] of decor.domes.entries()){
    const p=[x,y,z];
    pier(m,p,y-.93*s,.746*s,i%2?'lime':'salt',true);
    balcony(m,dy(p,-.535*s),P,s,index+i,bounds);
    m.asset('cupola',p,(index+i)*.5,s);
  }
  for(const [i,[x,y,z,s]] of decor.groves.entries()){
    const p=[x,y,z];
    balcony(m,p,P,s,index+i,bounds);
    garden(m,p,s,174+index*37+i);
  }
  for(const [i,id] of [...decor.flags].entries()){
    hangingFlag(m,P[id],i%2?X:Z,index+i);
    hangingFlag(m,P[id],i%2?mul(X,-1):mul(Z,-1),index+3+i);
  }
  if(l.sundial){
    const {pole,tip,p}=shade(l,0),d=unit(sub(pole,p));
    m.pipe(dy(p,-.218),dy(pole,-.218),.109,'sea',8);
    m.disk(dy(pole,-.147),.319,.282,'sea',10,.348);
    m.disk(dy(pole,-.015),.361,.052,'gold',10);
    m.pipe(pole,tip,.074,'brass',8,.033);
    m.diamond(tip,.134,.206,'gold');
    m.disk(tip,.157,.037,'foil',10);
    m.pipe(dy(pole,-.33),dy(pole,-1.04),.068,'gold',7,.018);
    m.diamond(dy(pole,-1.061),.107,.201,'jade');
    m.box(dy(lerp(p,pole,.5),-.041),.215,.081,1.38,'lime',Math.atan2(d[0],d[2]));
  }
  const key=new Mesh();
  key.diamond(O,.217,.405,'aqua',.54);
  key.arc(O,X,Y,.327,.032,'foil',0,TAU,16,.55);
  const needle=new Mesh();
  needle.box([0,.096,.5],.053,.014,1,'navy');
  needle.diamond([0,.109,1],.076,.044,'sea');
  const floorLight=new Mesh();
  floorLight.arc([0,.017,0],X,Z,.319,.037,'aqua',0,TAU,24,.71);
  const fittings=installFittings(l,index,P,m);
  return {fittings,fixed:m.finish(),arm:arm.finish(),key:key.finish(),needle:needle.finish(),floorLight:floorLight.finish(),
    ports:[portMesh(false),portMesh(true)],gate:gateMesh(),floor,decor,bounds};
}
