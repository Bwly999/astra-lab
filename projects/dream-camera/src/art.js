// Workshop · a shared vocabulary of optical instruments, materials and plants.
const GOLD=0xd59749, BRASS=0x996038, STAR=0xffe2a4, PEARL=0xfff3d1, BONE=0xeccaa1, INK=0x193047, JADE=0x35777b, ROUGE=0xbd4136, MAHOGANY=0x682e28;
const HORIZONTAL=[PI/2,0,0];
function sculptureMesh(w,key,pos,size=1,yaw=0){
  const m=new T.Mesh(sculpture(key),w.mat);w.models.push([m,m.geometry]);
  m.position.set(...pos);m.scale.setScalar(size);m.rotation.y=yaw;w.scene.add(m);return m
}
function solid(w,x,z,r,h=5,bottom=-3){w.solids.push({x,z,r,h,bottom})}
function block(w,x,z,width,depth,h=5,bottom=-3){w.solids.push({x,z,w:width/2,d:depth/2,h,bottom})}
function diamond(b,p,size,col=STAR,e=1,k=0,r=Q()){
  b.add(primitive('gem',()=>new T.OctahedronGeometry(1)),p,[size*.49,size,size*.45],col,e,k,r)
}
function sparkle(b,p,r,c=STAR){
  diamond(b,p,r,c,1);
  diamond(b,p,r*.74,c,1,0,[0,0,PI/2]);
}
function obelisk(b,x,y,z,h,s,c){
  b.cyl([x,y+h*.45,z],s*.55,s,h*.9,c,.07,3,5);
  b.cyl([x,y+h*.95,z],.002,s*.55,h*.1,c,.1,3,5);
  for(let k of [.07,.86])b.cyl([x,y+h*k,z],s*(1.1-k*.5),s*(1.1-k*.5),h*.02,GOLD,.39,1,5)
}
function lathe(b,x,y,z,list,n=24){
  for(let i=1;i<list.length;i++){
    const [py,pr]=list[i-1],[ny,nr,col,emit=0,k=0]=list[i];
    b.cyl([x,y+(ny+py)/2,z],nr,pr,ny-py,col,emit,k,n)
  }
}
function column(b,x,y,z,h,r,c=BONE,order=1,n=12){
  b.box([x,y+.21*r,z],[2.65*r,.42*r,2.65*r],c,0,3);
  lathe(b,x,y,z,[[.41*r,1.33*r],[.63*r,1.32*r,c],[.82*r,1.07*r,c],[.95*r,1.07*r,BRASS,.25,1],
    [1.13*r,r,c],[h-1.5*r,r*.81,c,.018,3],[h-1.29*r,.94*r,c],[h-r,.93*r,GOLD,.14,1],
    [h-.47*r,1.29*r,c],[h-.35*r,1.3*r,c]],n);
  b.box([x,y+h-.174*r,z],[2.68*r,.35*r,2.68*r],c,0,3);
  if(order)for(let j=0;j<8;j++){
    let a=j*PI/4,ux=cos(a),uz=sin(a);
    b.rod([x+ux*.96*r,y+r*1.3,z+uz*.96*r],[x+ux*.79*r,y+h-r*1.47,z+uz*.79*r],r*.056,tint(c,.79),.06,0,5)
  }
}
// Extruded arch bands. Their end blocks are wedge shaped rather than
// overlapping boxes, so arch silhouettes stay clean when viewed edge-on.
function arcBand(b,o,r,t,d,col,e=0,k=0,segments=24,start=0,end=PI){
  const pos=[],idx=[];
  for(let j=0;j<=segments;j++){
    let a=mix(start,end,j/segments);
    for(let z of [-d/2,d/2])for(let rr of [r,r+t])pos.push(o[0]+cos(a)*rr,o[1]+sin(a)*rr,o[2]+z);
    if(j>0){
      const i=j*4;for(let [x,y] of [[0,1],[1,3],[3,2],[2,0]])idx.push(i+x-4,i+y-4,i+y,i+x-4,i+y,i+x)
    }
  }
  const n=segments*4;idx.push(0,2,1,2,3,1,n,n+1,n+2,n+1,n+3,n+2);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const flat=g.toNonIndexed();flat.computeVertexNormals();b.add(flat,[0,0,0],[1,1,1],col,e,k);flat.dispose();g.dispose();
}
function arch(b,x,y,z,r,w,d,c,trim=GOLD,ornate=1){
  arcBand(b,[x,y,z],r,w,d,c,.025,3);
  arcBand(b,[x,y,z],r-.005,.07*w,d+.09,trim,.24,1);
  if(ornate){
    arcBand(b,[x,y,z],r+w*.79,.08*w,d+.065,trim,.29,1);
    for(let j=1;j<16;j++){
      let t=j*PI/16;
      b.box([x+(r+.5*w)*cos(t),y+(r+.5*w)*sin(t),z],[w*(j===8?1.42:.87),j===8?.44*w:.042*w,d+.033],j===8?trim:tint(c,.63),.15,1,[0,0,t])
    }
  }
}
function gateFrame(g,col=BRASS,style=0){
  const w=g.w,b=w.b,a=g.width/2,h=g.height/2,s=g.shape==='arch'?h-a:0;
  const c=style===1?0xb4e9d8:STAR;
  b.at(g.p.toArray(),g.q,[1,1,1],()=>{
    if(g.shape==='arch'){
      arch(b,0,s,-.065,a,.225,.29,col,GOLD);
      for(let sign of [-1,1]){
        const x=sign*(a+.109);
        b.box([x,(s-h)*.5,-.065],[.23,h+s,.295],col,.18,1);
        for(let dx of [-.093,.079])b.box([x+sign*dx,(s-h)*.5,.101],[.029,h+s,.045],GOLD,.52,1);
        for(let f of [.09,.25,.85,1]){
          b.box([x,-h+(s+h)*f,.015],[.328,.06,.39],GOLD,.32,1)
        }
        b.rod([sign*a,-h,.12],[sign*a,s,.12],.019,c,1);
        b.orb([x,s,.151],.087,c,.95,1);
      }
      b.hoop([0,s,.116],a,.021,c,.98,1,null,42,PI);
      b.box([0,-h+.024,.07],[a*2,.035,.19],c,.86,1);
      for(let j=0;j<=20;j++){
        let t=j*PI/20;
        b.rod([(a+.235)*cos(t),s+(a+.235)*sin(t),0],[(a+.235+(j%5?.109:.344))*cos(t),s+(a+.235+(j%5?.109:.344))*sin(t),0],j%5?.009:.018,GOLD,.62,1,5)
      }
      sparkle(b,[0,h+.58,.05],.23,c);
    }else{
      for(let j of [0,.06,.19])b.hoop([0,0,.016],a+j,j===.06?.072:.021,j===0?c:col,j===0?1:.37,1,null,68,TAU,0,1,h/a);
      for(let j=0;j<48;j++){
        let t=j*TAU/48;
        b.rod([(a+.08)*cos(t),(h+.08)*sin(t),.05],[(a+(j%4?.18:.27))*cos(t),(h+(j%4?.18:.27))*sin(t),.05],.009,STAR,.96,1,4)
      }
    }
  });
  for(let x of [-a,a])halo(w,V(x,s,.22).applyQuaternion(g.q).add(g.p).toArray(),.67,c,.47)
}
function dial(b,x,y,z,r,width,col=GOLD,divisions=48,inner=true){
  b.hoop([x,y,z],r,width,col,.58,1,HORIZONTAL,72);
  b.hoop([x,y,z],r*.92,width*.5,col,.45,1,HORIZONTAL,72);
  if(inner)b.hoop([x,y,z],r*.61,width*.38,col,.6,1,HORIZONTAL,64);
  for(let i=0;i<divisions;i++){
    let a=TAU*i/divisions,rr=r*(i%6===0?.833:.951);
    b.rod([x+sin(a)*rr,y,z+cos(a)*rr],[x+sin(a)*r*1.026,y,z+cos(a)*r*1.026],width*(i%6===0?.84:.49),col,.66,1,4);
    if(i%(divisions/4)===0 && inner)diamond(b,[x+sin(a)*r*.69,y,z+cos(a)*r*.69],r*.151,col,.64,1,[PI/2,a,0])
  }
}
function plinth(b,x,y,z,f=1,col=INK){
  b.at([x,y,z],null,[f,f,f],()=>{
    lathe(b,0,0,0,[[0,.73],[.12,.73,col],[.17,.66,GOLD,.24,1],[.33,.49,col],[.97,.38,col,.07,3],[1.04,.44,GOLD,.4,1],[1.12,.6,col],[1.19,.61,GOLD,.21,1],[1.22,.6,col]],24);
    for(let i=0;i<12;i++){
      let a=i*PI/6;b.rod([.47*cos(a),.32,.47*sin(a)],[.37*cos(a),.99,.37*sin(a)],.016,GOLD,.27,1,5)
    }
  })
}
function lampPost(w,b,x,y,z,size=1,c=STAR){
  b.at([x,y,z],null,[size,size,size],()=>{
    lathe(b,0,0,0,[[0,.25],[.08,.24,BRASS],[.27,.096,INK],[.37,.089,GOLD,.4,1],[1.75,.039,INK],[1.84,.074,BRASS],[1.98,.195,GOLD,.37,1],[2.06,.19,BRASS],[2.33,.152,c,.97],[2.38,.218,GOLD,.46,1],[2.54,.045,INK],[2.64,0,GOLD,.58,1]],10);
    for(let a=0;a<TAU;a+=PI/2)b.rod([.19*cos(a),2.01,.19*sin(a)],[.17*cos(a),2.36,.17*sin(a)],.012,BRASS,.26,1);
  });halo(w,[x,y+size*2.21,z],size*1.54,c,1.31)
}
function tree(w,b,x,y,z,s,col=0x236061){
  let r=w.rnd;
  b.rod([x,y,z],[x+r(-.08,.08)*s,y+s*.83,z],.033*s,MAHOGANY,.03,2,6,.013*s);
  for(let j=0;j<6;j++){
    let t=j/6,wd=(.124-.08*t)*s;
    b.rock([x+r(-.03,.03)*s,y+(t*.57+.31)*s,z],[wd,s*.23,wd],tint(col,r(.85,1.28)),.048,6,1,[.07,r(.1,3),.055])
  }
}
function vine(b,path,c,thick=.035){b.strand(path,thick,c,.08,0,5,path.length*2)}
function leaf(b,p,d,s,c,e=.09,curve=.42,sw=1){
  const root=V(...p),v=V(...d).normalize(),side=v.clone().cross(UP).normalize().multiplyScalar(s*.185*sw);
  const a=root.clone(),b1=root.clone().addScaledVector(v,s*.38);b1.y+=s*curve*.65;
  const c1=root.clone().addScaledVector(v,s*.76);c1.y+=s*curve*.55;
  const end=root.clone().addScaledVector(v,s);
  const q=[a,b1,c1,end];let f=(j,m)=>q[j].clone().addScaledVector(side,j===0||j===3?0:m*(j===1?1:.68)).addScaledVector(UP,(j===0||j===3||m===0)?0:-s*.06).toArray();
  for(let j=0;j<3;j++)for(let m of [-1,1])b.panel([f(j,0),f(j,m),f(j+1,m),f(j+1,0)],tint(c,m>0?.94:1.06),e,10);
}
function tuft(w,b,x,y,z,s,c,n=7){
  const r=w.rnd;
  for(let j=0;j<n;j++){
    let a=j*2.40,len=s*r(.62,1.24);
    leaf(b,[x,y,z],[sin(a),r(-.22,1.41),cos(a)],len,tint(c,r(.77,1.29)),.07,r(.2,.49),r(.5,1.2))
  }
}
function planter(w,b,x,y,z,s=1){
  b.at([x,y,z],null,[s,s,s],()=>{
    lathe(b,0,0,0,[[0,.236],[.075,.245,GOLD,.33,1],[.42,.385,JADE],[.608,.32,JADE],[.635,.347,GOLD,.49,1],[.66,.35,BRASS],[.68,.31,INK]]);
    tuft(w,b,0,.65,0,.91,0x43846c,12)
  })
}
function arcStairs(w,b,x,z,y,num,width,depth,rise,c,dy=0){
  for(let i=0;i<num;i++){
    let top=y+rise*(i+1);b.box([x,top-rise*.5,z-depth*(i+.5)],[width,rise+.015,depth+.012],tint(c,i%2?.96:1),.06,3);
    b.box([x,top+.003,z-depth*i-.024],[width,.017,.048],GOLD,.41,1)
  }
}
function flight(w,x,y,z,r,s,count,c,spin=.025){
  const b=new Batch(),rand=w.rnd;
  for(let i=0;i<count;i++){
    let a=rand(-1.13,1.13),f=rand(.7,1.19);
    b.at([cos(a)*r*rand(.79,1.12),rand(-r*.15,r*.15),sin(a)*r],Q(-a,rand(-.24,.24),rand(-.6,.6)),[s*f,s*f,s*f],()=>{
      for(let j of [-1,1]){
        b.panel([[0,0,.46],[j*.52,.17,.11],[0,0,-.17]],c,.28);
        b.panel([[0,0,.46],[j*.52,.17,.11],[j*.99,.09,-.39]],c,.28);
      }
    })
  }
  const m=b.finish(w,{cast:false});m.position.set(x,y,z);w.anims.push(t=>{m.rotation.y=t*spin;m.position.y=y+.48*sin(t*.46)})
}
function floatMoth(w,p,s=1,ang=0){
  const m=sculptureMesh(w,'moth',p,s,ang); const r=w.rnd(0,5);
  w.anims.push(t=>{m.position.x=p[0]+.34*s*sin(t*.74+r);m.position.y=p[1]+.34*s*sin(t*1.51+r);m.position.z=p[2]+.24*s*cos(t*.96+r);m.rotation.set(.28*sin(t*1.23),ang+.34*cos(t*.91+r),.21*sin(r+t*.6))});
  return m
}
function planet(w,p,r,tilt=-.29,ringed=true,flavor=0){
  const group=new T.Group();group.position.set(...p);group.rotation.z=tilt;w.scene.add(group);
  const vs=`
    varying vec3 vP,n,l;
    void main(){vec4 point=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);l=position;vP=point.xyz;gl_Position=projectionMatrix*viewMatrix*point;}
  `;
  let m=shader(w,vs,header+`
    varying vec3 vP,n,l;
    uniform float flavor;
    void main(){
      if(dot(vec4(vP,1.),uClip)<0.) discard;
      vec3 v=normalize(cameraPosition-vP);
      vec3 nn=normalize(n),local=normalize(l);
      float lat=local.y;
      vec2 uv=vec2(atan(local.x,local.z)/6.283185+.00077*uTime,asin(clamp(lat,-1.,1.))*.39);
      vec3 atlas=texture2D(uNoise,uv*vec2(4.,3.)).rgb;
      float t=lat+.07*(atlas.x-.5)+.026*(atlas.g-.5);
      vec3 belt=texture2D(uNoise,vec2(uv.x,t)*vec2(1.,4.5)).rgb;
      float bands=.43+.125*sin(t*51.)+.063*cos(112.*t)+.050*sin(t*328.)+.15*cos(t*18.7)+.50*(belt.r-.5)+.13*atlas.g;
      vec3 c=mix(vec3(.68,.19,.105),vec3(1.,.86,.56),sat(bands));
      if(flavor>.5)c=mix(vec3(.1,.37,.55),vec3(.69,1.,.91),sat(bands+.38*(atlas.b-.5)));
      vec3 lightDir=normalize(vec3(-.84,.63,.11));
      float shade=smoothstep(-.33,.65,dot(nn,lightDir));
      vec3 dark=vec3(.045,.047,.147)+.15*c;
      c=mix(dark,c,shade);
      float f=pow(1.-sat(dot(nn,v)),2.);
      c+=f*(.32+.72*shade)*vec3(.75,.69,.7);
      c+=pow(1.-sat(dot(nn,v)),7.)*vec3(1.,.82,.32);
      gl_FragColor=vec4(c,1.);
    }`,{side:T.FrontSide},{flavor:texUniform(flavor)});
  const ball=new T.Mesh(ballShape(64),m);ball.scale.setScalar(r);group.add(ball);
  if(ringed){
    const rm=shader(w,vs,header+`
      varying vec3 vP,n,l;
      void main(){
        if(dot(vec4(vP,1.),uClip)<0.)discard;
        float s=length(l.xy);
        float noise=texture2D(uNoise,vec2(s*3.,.45)).g;
        float strength=.26+.35*noise+.12*sin(86.*s)+.10*sin(261.*s+noise)+.08*cos(s*669.);
        strength*=smoothstep(1.25,1.31,s)*(1.-smoothstep(2.08,2.18,s));
        strength*=.18+.82*smoothstep(.014,.021,abs(s-1.74));
        if(s>1.88)strength*=.52;
        vec3 c=mix(vec3(.76,.47,.35),vec3(1.,.93,.8),sat(noise+.16));
        c*=.39+.61*smoothstep(-.65,.46,-l.x);
        gl_FragColor=vec4(c,strength);
      }`,{transparent:true,depthWrite:false});
    const ring=new T.Mesh(new T.RingGeometry(1.24,2.19,148,1),rm);ring.scale.setScalar(r);ring.rotation.x=PI*.5-.235;group.add(ring);
    ring.renderOrder=2;
  }
  return group;
}
function lake(w,size=210){
  const m=shader(w,`
    varying vec3 wp;
    void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}
  `,header+`
    varying vec3 wp;
    uniform sampler2D surfaceMap;
    uniform float mapped;
    uniform vec3 uFoot;
    void main(){
      if(dot(vec4(wp,1.),uClip)<0.)discard;
      vec3 view=cameraPosition-wp;float range=length(view);view/=max(.0001,range);
      vec2 base=wp.xz;
      vec3 n1=texture2D(uNoise,base*vec2(.028,.064)+uTime*vec2(.009,.004)).rgb;
      vec3 n2=texture2D(uNoise,base*.087-uTime*vec2(.004,.016)).rgb;
      float wave=n1.g*.51+n2.g*.49;
      vec2 ripple=vec2(n2.r+n1.g,n1.r+n2.g)-1.;
      float stepD=length(base-uFoot.xz);
      float pulse=sin(20.*stepD-6.*uTime)*exp(-.95*stepD);
      ripple.y+=pulse*.37;
      vec2 uv=gl_FragCoord.xy/uRes;
      uv.x=1.-uv.x;
      uv+=ripple*vec2(.011,.042)*(.32+.68*smoothstep(0.,6.,range));
      vec3 mirror=mix(uHaze,uTop,.31+.31*sin(view.x*3.));
      if(mapped>.001)mirror=mix(mirror,texture2D(surfaceMap,clamp(uv,vec2(.001),vec2(.999))).rgb,mapped);
      vec3 body=mix(vec3(.075,.345,.39),vec3(.27,.69,.66),wave);
      float fres=pow(1.-sat(view.y),2.);
      vec3 col=mix(body,mirror,.43+.50*fres);
      vec3 ref=reflect(-view,normalize(vec3(.04*ripple.x,1.,.14*ripple.y)));
      float ray=pow(max(0.,dot(ref,uSun)),82.);
      col+=vec3(1.,.74,.46)*ray*(.25+smoothstep(.51,.69,wave));
      col+=pow(abs(1.-2.*n1.b),7.)*.15;
      col+=vec3(.31,.49,.57)*max(0.,pulse)*.62;
      col=mix(col,uHorizon,smoothstep(41.,92.,range)*.84);
      gl_FragColor=vec4(col,1.);
    }`,{side:T.DoubleSide},{surfaceMap:texUniform(noise),mapped:texUniform(0),uFoot:texUniform(V())});
  w.water=new T.Mesh(new T.PlaneGeometry(size,size),m);
  w.water.rotation.x=-PI/2;w.scene.add(w.water)
}
function veil(w,corners,col,alpha=.17,power=1){
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(corners.flat(),3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
  g.setIndex([0,1,2,0,2,3]);
  let m=new T.Mesh(g,shader(w,`
    varying vec2 st;varying vec3 wp;
    void main(){st=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}
  `,header+`
    varying vec2 st;varying vec3 wp;uniform vec3 tint;uniform float a,power;
    void main(){
      if(dot(vec4(wp,1.),uClip)<0.)discard;
      float n=texture2D(uNoise,vec2(st.x*.8+uTime*.003,st.y*.03)).g;
      float w=sin(3.141592*st.x)*pow(1.-st.y,power);
      gl_FragColor=vec4(tint,a*w*(.6+n*.77));
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending},{tint:texUniform(dye(col)),a:texUniform(alpha),power:texUniform(power)}));
  m.renderOrder=4;w.scene.add(m);return m;
}
// Utility for printed labels, framing clues, and the developed photographs.
function texturePanel(w,texture,p,width,h,q,brightness=1,transparent=false){
  let m=shader(w,`
    varying vec2 st;varying vec3 wp;
    void main(){st=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}
  `,header+`
    varying vec2 st;varying vec3 wp;uniform sampler2D picture;uniform float exposure;
    void main(){
      if(dot(vec4(wp,1.),uClip)<0.)discard;
      vec4 col=texture2D(picture,st);if(col.a<.02)discard;
      gl_FragColor=vec4(mix(col.rgb*exposure,uHaze,fogAmount(length(wp-cameraPosition))),col.a);
    }`,{transparent,side:T.FrontSide,depthWrite:!transparent},{picture:texUniform(texture),exposure:texUniform(brightness)});
  let mesh=new T.Mesh(new T.PlaneGeometry(width,h),m);mesh.position.set(...p);mesh.quaternion.copy(rotation(q));w.scene.add(mesh);return mesh
}
function makePrint(width,height,draw){
  let c=document.createElement('canvas');c.width=width;c.height=height;draw(c.getContext('2d'),width,height);
  let tex=new T.CanvasTexture(c);tex.anisotropy=2;return tex;
}
