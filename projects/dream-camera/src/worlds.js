// Six continuous dreams. Props are batched by their role in the lighting,
// so the decorative detail does not cost a draw call per piece.
function curtain(b,x,y,z,side,drop=7.8,w=1.64){
  let prev;
  for(let i=0;i<=32;i++){
    let u=i/32,fold=sin(u*PI*11.5),arr=[];
    for(let j=0;j<=10;j++){
      const t=j/10,flare=.27+.73*pow(abs(t-.39)*1.58,1.57);
      arr.push([x+side*(w*(u-.2)*flare+.14*cos(t*TAU)),y+t*drop+.105*fold*(1-t),z+fold*.131+.14*cos(t*6.38)])
    }
    if(i)for(let j=0;j<10;j++){
      const c=tint(0x9d2732,.95+.27*fold+.11*cos(u*PI*35));
      b.panel([prev[j],arr[j],arr[j+1],prev[j+1]],c,.08,4)
    }
    if(i===32)vine(b,arr,STAR,.018);
    if(i) b.rod(prev[0],arr[0],.021,GOLD,.41,1);
    prev=arr;
  }
  b.orb([x+side*.237,y+.39*drop,z-.02],[w*.22,.073,.239],GOLD,.29,1);
  b.rod([x+side*.23,y+.39*drop,z+.22],[x+side*.25,y+.28*drop,z+.26],.022,STAR,.35,1);
  b.cyl([x+side*.25,y+.28*drop,z+.26],.063,.13,.31,GOLD,.4,1,10)
}
function book(b,p,size,col,angle=0){
  b.at(p,Q(angle),[size,size,size],()=>{
    b.box([0,0,0],[.53,.104,.395],0xe4c594,.03);
    for(let y of [-.061,.061])b.box([0,y,0],[.555,.022,.428],col,.04,2);
    b.box([0,0,.203],[.566,.139,.029],col,.06,2);
    for(let x of [-.21,.21])b.box([x,0,.221],[.019,.131,.008],GOLD,.46,1)
  })
}
function bookcase(w,x,y,z,angle=0,levels=5,span=3.2){
  const b=w.b,r=w.rnd,h=levels*.656;
  b.at([x,y,z],Q(angle),[1,1,1],()=>{
    b.box([0,h/2,-.292],[span,h,.126],0x371c26,.02,2);
    for(let side of [-1,1]){
      b.box([side*span/2,h/2,0],[.142,h,.78],0x64382a,.06,2);
      b.box([side*span/2,h/2,.397],[.026,h,.046],GOLD,.24,1)
    }
    for(let j=0;j<=levels;j++){
      let h=j*.656;
      b.box([0,h,0],[span+.19,.079,.784],0x6e3f2f,.03,2);
      b.box([0,h,.39],[span+.17,.018,.016],GOLD,.22,1);
      if(j===levels)break;
      for(let x=-span*.5+.113;x<span*.5-.24;){
        const width=r(.082,.183),height=r(.327,.576),depth=r(.273,.49),col=[0x853631,0x175464,0x884623,0xbe763d,0x423d48,0x3e6a58,0xa15338][floor(r(0,7))];
        b.box([x+width*.5,h+.04+height*.5,depth*.5-.148],[width-.012,height,depth],col,.05,2);
        for(let t of [.16,.79])b.box([x+width*.5,h+.04+height*t,depth-.147],[width*.86,.015,.011],GOLD,.22,1);
        x+=width
      }
    }
  })
}
function orrery(w,p,size=1){
  const b=new Batch();
  b.at(p,null,[size,size,size],()=>{
    b.orb([0,0,0],.41,0xffbd70,.97,0,24);
    for(let j=0;j<5;j++){
      let r=.75+j*.265,t=j*1.87;
      b.at([0,0,0],Q(.47*j,.33+.27*j,.13*j),[1,1,1],()=>{
        b.hoop([0,0,0],r,j===4?.02:.012,GOLD,.73,1,null,64);
        b.orb([cos(t)*r,sin(t)*r,0],.091+.035*j,[0x90b3d7,0xcc7041,0x629da8,0xd7af6e,0x7cae99][j],.26,1,16);
        if(j===3)b.hoop([cos(t)*r,sin(t)*r,0],.318,.029,BONE,.82,1,[1.25,0,.46],32)
      })
    }
  });
  let m=b.finish(w,{cast:false});m.geometry.translate(-p[0],-p[1],-p[2]);m.position.set(...p);
  w.anims.push(t=>{m.rotation.y=t*.13;m.rotation.z=.23*sin(t*.27)});
  halo(w,p,2.28*size,0xff9843,.97)
}
function buildHome(){
  const w=createWorld(0,{Top:0x090f32,Horizon:0x302c60,Haze:0x54465e,Ground:0x75516a,Sun:[.78,.62,-.65],Ambient:0x799bbc,Key:0xffcf86,Fog:.025});
  w.bounds=[-6.25,6.58,-5.23,8.035];w.spawn=[0,1.61,4.75,0,.047];w.eye=1.61;
  const b=w.b,r=w.rnd,deep=0x133445,wall=0x20606a,trim=0xb4783f,board=0x783c2b;
  const m=newGate(w,'silver','tide',[0,2.57,-3.82],0,4.14,5.14,'arch',{reflect:true,color:0xffcf98});
  const a=newGate(w,'dome','homeward',[6.22,2.32,1.78],-PI/2,3.46,4.64,'arch',{color:0x73e7ff});
  const f=newGate(w,'print','study',[0,2.24,7.66],PI,3.35,4.48,'arch',{color:0xffba84});
  gateFrame(m,0x9d542c);gateFrame(a,0x386779,1);gateFrame(f,0x92372c);
  for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    const x=(i-5.5)*1.14,z=1.25+(j-5.5)*1.15;
    b.box([x,-.095,z],[1.132,.183,1.142],tint((i+j)%2?0x1e4551:0x295568,r(.87,1.09)),.02,3);
    if(i&&j)b.box([x-.57,.002,z-.575],[.112,.017,.112],trim,.21,1,[0,.7854,0]);
  }
  b.box([0,-.28,1],[14,.22,14.3],0x07101d);
  // Mosaic of the lens, with hand-laid inlaid brass ticks.
  b.cyl([0,.016,.32],2.72,2.72,.031,0x11303e,.06,3,80);
  dial(b,0,.041,.32,2.65,.016,GOLD,72,true);dial(b,0,.047,.32,1.16,.01,0xa97e4b,32,false);
  for(let j=0;j<12;j++){
    const t=TAU*j/12,d=j%3===0?2.1:1.6;
    b.at([0,0,.32],Q(t),[1,1,1],()=>{
      b.panel([[0,.054,d],[-.118,.054,.35],[0,.054,.09]],0xffcf80,.45,1);
      b.panel([[0,.054,d],[.118,.054,.35],[0,.054,.09]],0x92562d,.27,1);
    })
  }
  // A carpet leads into the projection room behind the player.
  b.box([0,.008,5.41],[3.75,.014,4.54],0x86302e,.1,4);
  for(let x of [-1.79,-1.68,1.68,1.79])b.box([x,.017,5.41],[.038,.008,4.54],GOLD,.48,1);
  b.box([0,3.5,-5.55],[5.07,7,.31],deep,.07,3);
  for(let s of [-1,1]){
    const x=4.62*s,z=-5.56;
    b.box([x,.42,z],[4.39,.87,.43],deep,.04,3);
    b.box([x,.94,z],[4.51,.155,.64],trim,.13,1);
    arch(b,x,5.58,z,1.88,.33,.54,wall,GOLD);
    for(let dx of [-2.07,2.07])column(b,x+dx,0,z,5.58,.25,wall);
    for(let dx of [-.65,.65])b.box([x+dx,3.315,z],[.054,4.56,.094],GOLD,.28,1);
    b.box([x,5.57,z],[3.89,.053,.113],GOLD,.48,1);
    for(let j=-2;j<=2;j++){
      b.rod([x,5.57,z],[x+1.88*sin(j*PI/6),5.58+1.88*cos(j*PI/6),z],.018,GOLD,.51,1);
    }
    curtain(b,2.59*s,.04,-4.44,s,7.32,1.36);
    b.box([2.365*s,3.6,-5.19],[.21,7.24,.22],BRASS,.18,1);
    b.box([4.25*s,3.83,8.08],[5.14,7.75,.29],deep,.05,3);
    for(let j=0;j<4;j++)b.box([s*(2.31+j*1.19),3.63,7.894],[.057,7.35,.087],trim,.17,1);
    for(let z of [-5.19,-.56,4,7.8])column(b,6.5*s,0,z,6.54,.258,wall);
    for(let k=0;k<3;k++){
      const z=-2.86+k*4.6;
      b.at([6.56*s,0,z],Q(-s*PI/2),[1,1,1],()=>{
        arch(b,0,5.79,0,2.02,.33,.58,wall,GOLD);
        if(!(s===1&&k===1)){
          b.box([0,.472,0],[4.53,.93,.32],deep,.09,3);
          b.box([0,.963,.04],[4.44,.091,.54],trim,.14,1);
          b.box([0,5.78,0],[4.53,.09,.12],GOLD,.36,1);
          for(let x of [-1,0,1])b.box([x,3.31,0],[.069,4.71,.076],GOLD,.37,1);
        }
      })
    }
    b.box([6.62*s,7.97,1.1],[.65,.68,14.5],wall,.03,3);
    b.box([6.33*s,7.69,1.1],[.12,.108,14.2],GOLD,.31,1);
    b.box([0,7.97,1.16+6.81*s],[13.67,.65,.49],wall,.02,3)
  }
  b.box([0,4,8.18],[4.15,8.28,.245],0x102534,.06,2);
  b.box([-6.74,3.5,1.14],[.25,7.8,13.35],deep,.08,3);
  // A suspended observatory, open to space in every direction.
  for(let j=0;j<12;j++){
    let t=TAU*j/12;
    b.at([0,8,1.18],Q(t),[1,1,1],()=>{
      b.hoop([0,0,0],6.43,.058,GOLD,.32,1,null,24,PI*.5,0,1,.52)
    })
  }
  for(let i of [2.18,4.76,6.38])b.hoop([0,8+sqrt(42-i*i)*.52,1.18],i,.068,trim,.37,1,HORIZONTAL,72);
  b.rod([3.64,5,-.73],[3.64,9.8,-.73],.018,GOLD,.6,1);
  orrery(w,[3.64,4.97,-.73],.84);
  bookcase(w,-5.94,.038,-2.95,PI/2,7,3.97);
  bookcase(w,-5.94,.038,1.76,PI/2,7,4.12);
  bookcase(w,-5.94,.038,5.94,PI/2,6,3.68);
  block(w,-6,1.33,1.04,13.67);
  // Desk, ledgers, plate camera and reading lamp.
  b.at([-3.94,0,-.78],Q(.37),[1,1,1],()=>{
    b.box([0,1,0],[2.82,.163,1.27],board,.035,2);
    b.box([0,.915,0],[2.75,.071,1.26],GOLD,.24,1);
    for(let x of [-1.17,1.17])for(let z of [-.482,.482]){
      lathe(b,x,0,z,[[0,.095],[.125,.087,GOLD,.25,1],[.682,.067,board],[.89,.156,board]],8)
    }
    for(let j=0;j<4;j++)book(b,[.94,1.16+j*.155,.039],1.09,[JADE,MAHOGANY,INK,ROUGE][j],r(-.38,.38));
    for(let j of [-1,1]){
      b.box([-.11+.232*j,1.148,.22],[.461,.073,.556],BONE,.15,0,[0,0,.139*j]);
      for(let i=0;i<6;i++)b.box([-.11+.244*j,1.194,i*.067+.041],[.326,.005,.012],0x99674c,.11,0,[0,0,.139*j]);
    }
    lathe(b,-.894,1.08,-.03,[[0,.249],[.069,.228,GOLD,.43,1],[.133,.061,BRASS],[.64,.036,GOLD,.62,1],[.696,.446,0xef7a41,.73],[1.192,.22,0xffcb79,.96,4],[1.22,.23,GOLD,.63,1],[1.36,.03,GOLD,.36,1]]);
  });
  block(w,-3.96,-.75,2.87,1.37,1.19);
  sculptureMesh(w,'chair',[-3.55,.01,.57],1.16,PI+.17);solid(w,-3.55,.57,.53,1.68);
  halo(w,[-4.76,1.97,-.493],2.64,0xff9140,1.14);
  lamp(w,1,[-4.67,2.17,-.33],0xff9439,6.2,1.88);
  lamp(w,2,[0,2.47,-3.38],0xffaf67,6.2,1.04);
  lamp(w,3,[4.4,3.21,.5],0x7cecff,5.59,.81);
  planter(w,b,3.37,0,-3.64,1.5);solid(w,3.37,-3.64,.49,1.26);
  planter(w,b,-2.84,0,-2.98,1.03);solid(w,-2.84,-2.98,.41,.82);
  plinth(b,4.37,0,-1.31,1.27,0x275460);
  // Both cameras have a working lens. The desk model is a smaller casting.
  sculptureMesh(w,'camera',[4.23,1.871,-1.008],.736,-.66);
  const axis=V(0,0,.015).applyQuaternion(Q(-.66)).add(V(4.23,1.871,-1.008));
  w.lens=newGate(w,'brass','dial',axis.toArray(),-.66,.618*.736,.618*.736,'lens',{color:0x80efc2});
  b.hoop(axis.toArray(),.317*.736,.0064,0xb8fffa,1,1,[0,-.66,0]);
  halo(w,[4.17,1.87,-.919],.48,0x9af4dd,.55);
  for(let s of [-1,1]){
    lampPost(w,b,s*2.46,0,6.6,1.36);solid(w,s*2.46,6.6,.29,3.46)
  }
  for(let j=0;j<21;j++){
    let x=r(-5.31,5.41),y=r(5.85,8.83),z=r(-4.9,5.24);
    b.rod([x,y,z],[x,9.98,z],.006,GOLD,.61,1,4);
    sparkle(b,[x,y,z],r(.068,.195));halo(w,[x,y,z],.56,0xffb560,.45);
  }
  for(let j=0;j<13;j++){
    let x=r(-5.1,-2.95),y=r(2.85,5.15),z=r(-3.3,3.15);
    b.at([x,y,z],Q(r(-1,1),r(-1,1),r(-.65,.65)),[1,1,1],()=>book(b,[0,0,0],r(.64,1.23),[ROUGE,JADE,GOLD][j%3],0))
  }
  planet(w,[32,17,-55],14,-.33);
  motes(w,4900,null,[0xffefc2,0xfcfeff,0xb0e6ff,0xffd0c9],.271,1);
  motes(w,430,[6.59,.19,8,7.66],[0xffca73,0xffd7c2,0xc5effe],.019);
  for(let i=0;i<5;i++){
    let x=3.1+i*.66,dx=.56+r(0,.34);
    veil(w,[[x,6.2,-5],[x+dx,6.2,-5],[x-4.21+dx,.1,2.91],[x-4.21,.1,2.91]],0x98cdec,r(.026,.081),.78)
  }
  w.subject=floatMoth(w,[0,1.96,-2.02],.42);
  w.subjectPoint=()=>w.subject.position;
  w.b.finish(w);flushHalos(w);prepareShadow(w,11,[0,1.8,.54],1536);
}
function buildTide(){
  const w=createWorld(1,{Top:0x449eb5,Horizon:0xffbf94,Haze:0xffc4ad,Ground:0xbb9393,Sun:[-.43,.22,-.93],Ambient:0xb0c3d5,Key:0xffe0a8,Fog:.024});
  w.bounds=[-21.3,21.3,-23,16.6];w.spawn=[0,1.61,8.78,0,.119];w.eye=1.61;
  let b=w.b,r=w.rnd;
  const m=newGate(w,'tide','silver',[0,2.57,10],PI,4.14,5.14,'arch',{color:0x8ad4ef});
  const gate=newGate(w,'ebb','wall',[0,2.34,-12],0,4.12,4.68,'arch',{color:0xffc66b});
  const lens=newGate(w,'little','giant',[9.66,1.61,1.85],-PI/2,.618,.618,'lens',{color:0x80efc2});
  gateFrame(m,0xa16548);gateFrame(gate,0xd09667);
  w.lens=lens;
  sculptureMesh(w,'camera',[9.68,1.61,1.85],1,-PI/2);
  plinth(b,10,0,1.85,.949,0xb06950);
  for(let i=0;i<3;i++)b.cyl([10,-.07-i*.082,1.85],1.18+.28*i,1.25+.28*i,.15,0x9f7360,.09,3,28);
  b.hoop([9.64,1.61,1.85],.317,.009,0xb8fffa,1,1,[0,-PI/2,0]);
  halo(w,[9.46,1.61,1.85],.65,0x9af4dd,.55);
  lake(w,220);
  lamp(w,1,[9,2,1.78],0x7fffee,3.1,.98);
  lamp(w,2,[0,.61,-9],0xffaf54,5.3,.91);
  lamp(w,3,[0,1.27,9.42],0xff9963,4,.70);
  // The vanishing colonnade becomes a shore when the whale is exposed.
  for(let s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=(i<2?5.22:i===2?6.94:9.47)*s;
      let z=10.7-i*5.3,h=i===0?5.33:7.89;
      column(b,x,-.14,z,h+.14,.38,0xe6c2a3,1);
      solid(w,x,z,.48,h);
      if(i===0||i===3){
        b.at([x,0,z-2.65],Q(PI/2),[1,1,1],()=>arch(b,0,h,0,2.64,.49,.79,0xf2c9a5,0xae6d46));
        if(i!==3)b.box([x,h+3.36,z-2.65],[.98,.42,5.79],BONE,.05,3)
      }
      if(i===4)obelisk(b,x,h,z,3.42,.48,0xb85c40);
      else if(i===3)b.orb([x,h+.37,z],.38,GOLD,.65,1);
      if(i%2===0){
        b.cyl([x,-.053,z],1.1,1.27,.28,0xdbb491,.05,3,16)
      }
    }
    for(let i=0;i<4;i++){
      let z=7.9-i*4.54,x=(2.63+.25*cos(i))*s;
      b.cyl([x,-.14,z],.72,.86,.35,0xe6c3a7,.09,3,12);
      lampPost(w,b,x,.038,z,.82);solid(w,x,z,.17,2.3)
    }
    for(let j=0;j<6;j++){
      const x=s*r(11.8,18.6),z=r(-19,11);
      let radius=r(1.29,3.4),h=r(.22,1.23);
      b.rock([x,-.126,z],[radius*1.37,h,radius],0x9c6a60,.07,6,1);
      solid(w,x,z,radius*.89,h);
      for(let k=0;k<4;k++)tree(w,b,x+r(-1,1),0,z+r(-.88,.88),r(2.6,6.1),k%2?0x1e6260:0x387b67)
    }
    for(let j=0;j<9;j++){
      let x=s*r(10,54),z=r(-61,-20),h=r(5.6,23.5),rad=r(1.8,5.8);
      b.rock([x,-1.12,z],[rad,h,rad],0x936675,.039,6,1,[.05,r(0,4),r(-.14,.142)]);
      b.rock([x+rad*.25,0,z+rad],[rad*.8,h*.71,rad*.7],0x795671,.05,6,1)
    }
  }
  for(let j=0;j<58;j++){
    const a=r(0,TAU),s=r(39,73),x=sin(a)*s,z=cos(a)*s,h=r(5.42,16.52);
    b.cyl([x,.45,z],.24*h,.64*h,h,0xb48685,.029,6,6,[.02,a,.032]);
    if(j%3===0)tree(w,b,x,h*.52,z,6,0x305853)
  }
  for(let j=0;j<12;j++){
    const z=9.63-j*1.08;
    b.box([0,-.087,z],[2.98,.299,1.051],j%2?0xb75348:0xc26650,.075,3);
    for(let s of [-1,1])b.box([s*1.346,.068,z],[.034,.015,1.048],0xffb75a,.57,1)
  }
  for(let j=0;j<6;j++)b.box([3.13+j*1.043,-.083,1.87],[.953,.216,1.51],0xe3bca0,.06,3);
  b.cyl([0,-.079,1.85],2.78,2.88,.34,0xf2c49a,.118,3,54);
  dial(b,0,.119,1.85,2.63,.022,0xb06836,60);
  for(let j=0;j<58;j++){
    const x=(j%2?1:-1)*r(1.88,16),z=r(-15,13),size=r(.18,.63);
    b.cyl([x,.026,z],size,size,.035,j%2?0x3e8271:0x519e7d,.13,0,9);
    if(j%3===0){
      for(let i=0;i<7;i++){
        let a=i*TAU/7;
        b.rock([x+size*.29*cos(a),.109,z+size*.29*sin(a)],[size*.29,size*.29,size*.154],i%2?0xffb3ab:0xffddc6,.57,0,0,[0,-a,a*.061])
      }
      b.orb([x,.165,z],.112,0xffdb80,.9,0,7)
    }
  }
  // The last nine steps and arch rise together after the photograph.
  const path=new Batch();
  for(let i=0;i<10;i++){
    path.box([0,-.104,-2.97-i*1.038],[3.03,.32,1.015],i%2?0xce7755:0xc66752,.08,3);
    for(let s of [-1,1])path.box([1.34*s,.078,-2.97-i*1.038],[.047,.017,1.011],0xffda78,.74,1)
  }
  w.causeway=path.finish(w,{cast:false});
  w.causeway.position.y=-.87;
  w.subject=sculptureMesh(w,'whale',[0,8.31,-17.38],1.91,-.15);
  w.subjectPoint=()=>w.subject.position.clone().add(V(1.41,0,0));
  w.anims.push(t=>{
    let m=w.subject;
    m.position.set(3.11*sin(t*.092)+.12,8.42+.74*sin(t*.33),-17.27+1.1*cos(t*.12));
    m.rotation.set(-.011+.167*sin(t*.18),-.36+.22*cos(t*.184),.102*sin(t*.47)+.051)
  });
  for(let j=0;j<6;j++){
    const x=-24+j*9,y=r(5,15),z=r(-29,-14);
    const f=new Batch();
    f.orb([0,0,0],[.54,.69,.54],0xdc5937,.61,4,12);
    for(let k=0;k<4;k++)f.rod([.36*cos(k*PI/2),-.5,.36*sin(k*PI/2)],[0,-.91,0],.013,BRASS,.52);
    f.box([0,-.95,0],[.22,.19,.22],BRASS,.22);
    const m=f.finish(w,{cast:false});m.position.set(x,y,z);w.anims.push(t=>{m.position.x=x+1.4*sin(t*.12+j);m.position.y=y+.5*cos(t*.23+j)})
  }
  flight(w,-4,7,-5,14,.39,26,0x1d3d48,.062);
  flight(w,-5,4,-8,7,.24,19,0xffedc4,-.102);
  motes(w,395,[19,.2,11,19],[0xfff6bf,0xffd99a,0xfff7e1],.027);
  w.b.finish(w);flushHalos(w);prepareShadow(w,20,[0,1.8,-1],1536)
}
function buildOrbit(){
  const w=createWorld(2,{Top:0x080b25,Horizon:0x302253,Haze:0x423b72,Ground:0x604774,Sun:[-.91,.36,-.44],Ambient:0x8ba4df,Key:0xffc789,Fog:.013});
  w.bounds=[-23,22,-25,13];w.spawn=[0,1.61,6.9,0,.157];w.eye=1.61;w.float=true;
  let b=w.b,r=w.rnd;
  const a=newGate(w,'homeward','dome',[0,2.32,8],PI,3.46,4.64,'arch',{color:0xffbc78});
  const f=newGate(w,'zenith','summit',[10.4,5.55,-6.24],-PI/2,4.28,5.07,'arch',{color:0xffce85});
  const g=newGate(w,'nadir','violet',[-11.83,1.77,-2.4],PI/2,3.76,4.53,'arch',{color:0xff88b4});
  for(let gate of w.portals){
    gateFrame(gate,0x455273,1);
    const x=gate.p.x,y=gate.p.y-gate.height*.5,z=gate.p.z;
    b.cyl([x,y-.15,z],2.88,2.61,.29,INK,.13,3,40);
    b.cyl([x,y-.365,z],2.64,2.69,.18,GOLD,.35,1,40);
    b.cyl([x,y-.81,z],2.44,.51,.88,0x1d314a,.17,1,12);
    b.rock([x,y-2.07,z],[.87,1.46,.87],0x3f3b65,.23,6,1);
    dial(b,x,y+.016,z,2.59,.017,0xfdb872,36)
  }
  // Suspended instrument field. The bronze arcs are solid geometry
  // surrounding the flight volume. The outer shells are distant sky objects.
  planet(w,[24,13.5,-45],15.65,-.36,true,0);
  planet(w,[-33,-22.5,9],13.5,.27,false,1);
  planet(w,[-17.5,9,-31],3.81,.41,true,1);
  planet(w,[14,-9,24],6.49,.25,false);
  motes(w,12500,null,[0xffedcb,0xffffff,0x97dfff,0xfcd0f4,0xaffeff],.29,1);
  motes(w,1100,[25,-9,18,27],[0xffc17f,0xffe4ba,0x74efff],.021);
  // Floating broken marble stair, including fragments beneath the player.
  for(let i=0;i<8;i++){
    const x=.16*sin(i),y=.099*i,z=5.69-1.19*i,a=sin(i*.78)*.116;
    b.box([x,y,z],[2.81,.176,1.021],i%2?0x315264:0x35455c,.16,3,[.022*i,a,.02*sin(i)]);
    for(let h of [-1,1])b.box([x+1.296*h,y+.07,z],[.035,.064,.99],GOLD,.69,1,[.022*i,a,.02*sin(i)]);
    b.box([x,y-.148,z],[2.27,.078,.91],BRASS,.35,1,[.022*i,a,.02*sin(i)])
  }
  for(let n=0;n<4;n++){
    const col=n%2?0x53bacc:0xf29a5a;
    b.hoop([0,-2,-7],7.93+3.84*n,.034+n*.005,col,.77,1,[1.27+.147*n,.24*n,.19*n],122,TAU*.89,.36);
    b.hoop([0,-2,-7],8.08+3.84*n,.014,STAR,.73,1,[1.27+.147*n,.24*n,.19*n],122,TAU*.79,.55);
  }
  for(let j=0;j<209;j++){
    const t=j*2.39,rad=r(12,48),x=cos(t)*rad,z=sin(t)*rad,y=r(-13.5,3.67)-x*.18,h=r(.12,1.17)**3;
    if(abs(x)<12&&abs(z)<11)continue;
    b.rock([x,y,z],[h*.96,h*r(.67,1.54),h*.83],j%2?0x574962:0x6b6171,.07,6,j%4===0?1:0,[t,y,.38]);
  }
  for(let i=0;i<49;i++){
    const a=i*2.4,radius=r(9.22,22),x=cos(a)*radius,z=sin(a)*radius,y=r(-6.73,7.64);
    if(abs(x)<3.12&&z<6.1)continue;
    b.at([x,y,z],Q(a,r(-1,1),r(-1,1)),[1,1,1],()=>{
      let tile=r(.61,1.84);
      b.box([0,0,0],[tile,.194,tile*.8],i%2?0x504e79:0x426583,.09,3);
      b.box([0,.021,0],[tile*1.027,.041,tile*.82],GOLD,.49,1)
    })
  }
  // A camera target behind a nearer orbital sight. The two are collinear
  // only in the correct viewing volume. Both can be seen from the air.
  const point=V(0,5.32,-8.67),ring=V(0,4.18,-1.12);
  w.subjectPoint=()=>point;w.sight=ring;
  for(let [radius,col,width] of [[1.48,GOLD,.087],[1.59,STAR,.018],[1.72,0x66d8ea,.025]]){
    b.hoop(ring.toArray(),radius,width,col,.78,1,null,72)
  }
  for(let j=0;j<36;j++){
    let a=j*TAU/36;
    const rr=j%9===0?1.104:1.413;
    b.rod([sin(a)*rr,ring.y+cos(a)*rr,ring.z],[sin(a)*1.48,ring.y+cos(a)*1.48,ring.z],j%9===0?.031:.016,STAR,.95,1,5);
    if(j%9===0)diamond(b,[sin(a)*1.82,ring.y+cos(a)*1.82,ring.z],.172,STAR,1,1,[0,0,-a])
  }
  const ast=new Batch();
  for(let k=0;k<5;k++){
    ast.at(point.toArray(),Q(k*.63,.27*k,k*.33),[1,1,1],()=>{
      ast.hoop([0,0,0],1.66+k*.25,.037,k%2?0xd4bb7b:0x84ebef,.74,1,null,64);
      ast.orb([(1.66+k*.25)*cos(k*1.72),(1.66+k*.25)*sin(k*1.72),0],.196,0xffdeb4,.87,1)
    })
  }
  const device=ast.finish(w,{cast:false});device.geometry.translate(-point.x,-point.y,-point.z);device.position.copy(point);
  w.anims.push(t=>{device.rotation.set(.21*t,t*.17,t*.106)});
  b.orb(point.toArray(),.78,0xffeaad,1,0,32);
  halo(w,[0,5.32,-7.87],5.76,0xffae4d,1.73);
  halo(w,[-12.87,8.34,-33],8.76,0x55d2ff,.73);
  for(let i=0;i<14;i++){
    let t=i*.51,rr=7.1+i*.25,x=rr*cos(t),y=6.8+rr*sin(t),z=-16+r(-1.62,1.42);
    sparkle(b,[x,y,z],.161,0xaafaff);
    halo(w,[x,y,z],.81,0x80f9ff,.59)
  }
  lamp(w,1,point.toArray(),0xff8a4f,12,1.42);
  lamp(w,2,[0,3.2,1],0x77ffec,6.88,1.23);
  lamp(w,3,[-10.26,1.61,-2.4],0xff7bce,6.71,1.11);
  b.finish(w);flushHalos(w);prepareShadow(w,18,[0,2,-1],1024)
}
function buildFold(){
  const w=createWorld(3,{Top:0x174e93,Horizon:0xf4ba86,Haze:0xf7b293,Ground:0xb996ae,Sun:[.72,.61,.29],Ambient:0x96a9ec,Key:0xffde99,Fog:.021});
  const b=w.b,r=w.rnd,stone=0xffe1ad,red=0xd55231,blue=0x1c416a;
  w.bounds=[-9.64,9.64,-20.92,11.7];w.spawn=[0,1.61,7.69,0,.126];w.eye=1.61;
  newGate(w,'wall','ebb',[0,2.34,9.62],PI,4.12,4.68,'arch',{color:0xffb78c});
  newGate(w,'summit','zenith',[5.62,2.535,-18.84],0,4.28,5.07,'arch',{color:0x9df0ff});
  newGate(w,'hinge','spine',[8.85,2.21,4.51],-PI/2,3.76,4.42,'arch',{color:0x48f9f6});
  newGate(w,'spine','hinge',[-8.85,2.21,-13.7],PI/2,3.76,4.42,'arch',{color:0x48f9f6});
  for(let g of w.portals)gateFrame(g,0x76402f,1);
  // Each tile follows the same map as the player. This is an actual bend in
  // the architecture, including a vertical upper court with its own horizon.
  const courses=[];
  for(let z=12;z>0;z-=1.2)if(z>1)courses.push(z);
  for(let j=0;j<32;j++)courses.push(-j*ARC/32);
  for(let j=0;j<=12;j++)courses.push(-ARC-j*1.17);
  for(let i=0;i<courses.length-1;i++){
    const z0=courses[i],z1=courses[i+1],z=(z0+z1)/2,d=z0-z1;
    const curved=z0<=0&&z1>=-ARC;
    const at=chart(3,V(0,-.116,z)),rot=basis(3,z);
    b.at(at.toArray(),rot,[1,1,1],()=>{
      const j=curved?floor(i/4):i;
      for(let k=-6;k<=6;k++){
        let c=abs(k)<1?red:(abs(k)===1?0xb54736:abs(k)===2?blue:(j+k)%2===0?stone:0xf4d6a9);
        b.box([k*1.51,0,0],[1.499,.229,d+(curved?.008:-.012)],c,.04,3);
      }
      for(let x of [-3.77,-2.27,-2.16,2.16,2.27,3.77])b.box([x,.117,0],[.044,.018,d+.015],GOLD,.71,1);
      if(curved?i%4===2:true){
        const cc=curved?0xffde92:STAR;
        for(let s of [-1,1])b.rod([0,.151,-.26],[.46*s,.151,.05],.024,cc,.81,1,5);
        for(let x of [-3.015,3.015])diamond(b,[x,.12,0],.24,cc,.52,1,HORIZONTAL)
      }
      if(curved){
        for(let side of [-1,1]){
          b.box([9.78*side,.37,0],[.31,.93,d+.015],blue,.03,3);
          b.box([9.78*side,.88,0],[.4,.09,d+.011],GOLD,.49,1)
        }
      }
    })
  }
  function portico(at,rot,scale,mirrored=false){
    b.at(at,rot,[scale,scale,scale],()=>{
      for(let i=-2;i<=2;i++)column(b,i*4.27,0,0,4.93,.33,stone,0,10);
      for(let i=0;i<4;i++){
        const x=(i-1.5)*4.27;
        arch(b,x,4.93,0,1.92,.38,.66,stone,GOLD,0)
      }
      b.box([0,7.39,0],[17.99,.58,1.02],stone,.07,3);
      b.box([0,7.78,0],[18.42,.24,1.16],blue,.06,3);
      for(let j=-4;j<=4;j++)b.cyl([j*2.097,8.21,0],.146,.21,.7,red,.05,0,8)
    })
  }
  for(let side of [-1,1]){
    const yaw=-side*PI/2;
    portico([side*11.23,-.52,5.34],Q(yaw),1.19);
    portico([side*11.59,10.87,-5],Q(0,PI/2).multiply(Q(yaw)),1.41);
    for(let j=0;j<7;j++){
      let x=side*r(13.3,24.7),y=r(-5,20),z=r(-16.7,11.11);
      b.at([x,y,z],Q(j*.64,j%2?PI/2:0,j%3===0?PI/2:0),[1,1,1],()=>{
        arcStairs(w,b,0,0,0,15,2.86,.69,.32,stone);
        b.box([0,4.29,-12.31],[3.2,.91,4.56],blue,.04,3);
        obelisk(b,0,4.72,-12.23,3.76,.473,0xe36d35)
      })
    }
    for(let i=0;i<5;i++){
      const x=side*(9.75+r(2,5.4)),y=r(3.85,16),z=r(4,14);
      b.box([x,y,z],[3.66,5.95,4.31],i%2?0xd35a36:0xf5d8a7,.04,3,[.03,i,.14]);
      b.orb([x,y+3.7,z],1.18,blue,.14,1,14)
    }
    for(let i of [0,1]){
      let z=i===0?1.03:-9.73;
      b.at(chart(3,V(4.85*side,0,z)).toArray(),basis(3,z),[1,1,1],()=>{
        obelisk(b,0,0,0,3.9,.365,stone);
        b.orb([0,3.89,0],.22,0xff753e,.89,1,10);
      });solid(w,4.85*side,z,.39,4.05)
    }
    // Banners hang in both local gravity fields.
    for(let i=0;i<3;i++){
      const x=side*(6.1+i*1.38),z=i%2?-2.9:-1.8,top=10+i*1.51,h=5.68+i;
      b.rod([x-.67,top,z],[x+.67,top,z],.043,GOLD,.51,1);
      for(let k=0;k<10;k++){
        const edge=(j,u)=>[x+u*.51+.071*cos(j),top-h*j/10,z+.21*sin(j*.83+i)];
        b.panel([edge(k,-1),edge(k,1),edge(k+1,1),edge(k+1,-1)],k===8?GOLD:i%2?blue:red,k===8?.59:.051,4)
      }
    }
  }
  for(let j=0;j<10;j++){
    let t=TAU*j/10,radius=36;
    portico([radius*sin(t),r(-2,19),radius*cos(t)],Q(t,j%2?PI/2:0,PI*(j%3===0)),1.29)
  }
  for(let j=0;j<39;j++){
    let x=r(-28,28),y=r(6.1,26),z=r(1.81,22.9),s=r(.07,.53);
    if(abs(x)<6&&z<6)continue;
    b.box([x,y,z],[s,s,s],j%3===0?red:blue,.12,3,[x,y,z])
  }
  // Sundial at the new zenith.
  const center=V(-.28,41,1.66);
  w.subjectPoint=()=>center;
  b.orb(center.toArray(),6.32,0x11162c,.97,0,48);
  for(let [rad,width,col] of [[6.64,.33,0xffb15f],[6.93,.128,0xffecac],[7.65,.049,0xffdeb1],[9.48,.044,STAR]]){
    b.hoop(center.toArray(),rad,width,col,1,1,HORIZONTAL,94)
  }
  for(let j=0;j<64;j++){
    const t=j*TAU/64,rad=j%4===0?10.53:8.23;
    b.rod([center.x+7.27*cos(t),41,center.z+7.27*sin(t)],[center.x+rad*cos(t),41,center.z+rad*sin(t)],j%4===0?.069:.029,STAR,1,1,5)
  }
  for(let j=0;j<8;j++){
    const t=j*PI/4;halo(w,[center.x+6.89*cos(t),40,center.z+6.89*sin(t)],6.86,0xff9a45,.72)
  }
  lamp(w,1,[0,4,.4],0xffc471,6.76,.44);lamp(w,2,[0,11,-.48],0x69cbff,7,.47);
  lamp(w,3,[0,19,-.7],0xff5e2c,7,.81);
  motes(w,531,[18,0,26,15],[0xffdd91,0xa0fbff,0xffb57a],.018);
  flight(w,8,9,6,6,.34,17,0x824536,.12);
  b.finish(w);flushHalos(w);prepareShadow(w,22,[0,6,3],1536)
}
function buildGarden(){
  const w=createWorld(4,{Top:0x033932,Horizon:0x185459,Haze:0x1c6866,Ground:0x49586e,Sun:[.32,.87,-.33],Ambient:0x83bec4,Key:0xffff9b,Fog:.055});
  w.bounds=[-15.6,15.6,-16.1,10.9];w.spawn=[0,1.61,6.18,0,.213];w.eye=1.61;w.lightGravity=true;
  let b=w.b,r=w.rnd;
  const m=newGate(w,'giant','little',[0,1.61,7.81],PI,4.37,4.37,'lens',{color:0xffb462});
  const f=newGate(w,'cell','negative',[-6.66,2.27,-10.69],.32,3.82,4.54,'arch',{color:0xf99ecc});
  const second=newGate(w,'dial','brass',[5.13,1.61,4.82],-2.75,4.37*.736,4.37*.736,'lens',{color:0x87ddec});
  gateFrame(m,0xc58a47);gateFrame(f,0x734252);gateFrame(second,0x477679,1);
  b.at(second.p.toArray(),second.q,[1,1,1],()=>{
    for(let k=0;k<3;k++)b.hoop([0,0,-.114-.18*k],1.93+.052*k,.123,k===1?GOLD:INK,.34,1,null,58);
    for(let i=0;i<12;i++)b.at([0,0,0],Q(0,0,i*PI/6),[1,1,1],()=>{
      b.box([0,2.05,-.284],[.296,.41,.54],i%3?0x327070:GOLD,.29,1);
      b.box([0,2.062,.009],[.035,.242,.062],STAR,.84,1);
    });
  });
  // A genuine return aperture, machined into the inside of the giant lens.
  for(let k=0;k<4;k++){
    b.hoop([0,1.61,7.9+k*.19],2.33+k*.12,.139,k%2?GOLD:INK,.25,1,null,68);
  }
  for(let j=0;j<26;j++){
    let a=j*TAU/26;
    b.at([0,1.61,8.25],Q(0,0,a),[1,1,1],()=>{
      b.box([0,3.18,0],[.57,1.22,.571],0x345357,.12,1,[0,0,.14]);
      b.box([0,3.52,-.287],[.114,.294,.058],GOLD,.51,1)
    })
  }
  b.cyl([0,-.175,-1.5],27.6,27.6,.35,0x103a38,.12,6,70);
  // Pocket watch set into the moss, with an independently turning second hand.
  const dialCenter=[.1,.025,.43];
  b.cyl(dialCenter,4.13,4.33,.094,0x163448,.072,3,64);
  b.hoop([.1,.071,.43],4.07,.126,GOLD,.27,1,HORIZONTAL,72);
  dial(b,.1,.091,.43,3.85,.024,0xffcb77,60);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    for(let j=0;j<(i%3===0?3:1);j++){
      b.at(dialCenter,Q(a),[1,1,1],()=>{
        b.box([.099*(j-1),.081,3.032],[.041,.053,.375],STAR,.71,1)
      })
    }
  }
  for(let kk=0;kk<3;kk++){
    let hand=new Batch(),len=[1.98,2.69,3.43][kk],c=[GOLD,STAR,0xff634e][kk];
    hand.panel([[0,0,-.33],[-.124,0,.265],[0,0,len],[.124,0,.265]],c,.78,1);
    const h=hand.finish(w,{cast:false});h.position.set(.1,.136+.014*kk,.43);
    w.anims.push(t=>{h.rotation.y=2.4+2.12*kk+t*[.0017,.011,.19][kk]})
  }
  b.orb([.10,.16,.43],[.295,.146,.295],0xfc9055,.83,1,14);
  halo(w,[.1,.31,.43],1.41,0xffbe67,.87);
  function mushroom(x,y,z,H,W,pink=false,detail=true){
    let c=pink?0xff7561:0x56f9d1,hat=pink?0xcc3e51:0x186d69,stem=pink?0xde8997:0x7fc5a8;
    b.at([x,y,z],Q(r(0,6),r(-.111,.111),r(-.15,.15)),[W,H,W],()=>{
      lathe(b,0,0,0,[[0,.31],[.112,.23,stem,.09],[.513,.121,stem,.105],[.761,.198,stem,.27],[.802,.373,c,.51],[.75,.93,c,.83]],13);
      b.orb([0,.754,0],[.979,.049,.979],c,.81,0,16);
      b.orb([0,.817,0],[1,.173,1],hat,.22,4,18);
      b.hoop([0,.769,0],.939,.035,c,.98,1,HORIZONTAL,32);
      if(detail){
        for(let j=0;j<16;j++){
          const a=j*TAU/16,d=j%2?.73:.58;
          b.rod([.23*cos(a),.724,.23*sin(a)],[.93*cos(a),.733,.93*sin(a)],.018,0xffd691,.67,1,4);
          b.orb([d*cos(a),.817+.169*sqrt(1-d*d),d*sin(a)],[.058,.016,.058],c,.85,0,6);
        }
      }
    });
    if(detail)halo(w,[x,y+H*.68,z],W*2.08,c,.88)
  }
  for(let s of [-1,1]){
    for(let j=0;j<7;j++){
      let x=s*r(4.74,14.12),z=-14.19+j*3.42,ht=r(3.58,10.24),wd=ht*r(.29,.45);
      if((s<0&&z< -5&&x>-9.71)||abs(z)<2.8&&abs(x)<6.62)x+=s*3.41;
      mushroom(x,0,z,ht,wd,j%3===0);
      solid(w,x,z,wd*.22,ht);
      for(let k=0;k<3;k++){
        let X=x+r(-1.24,1.32),Z=z+r(-1.61,1.33);
        mushroom(X,0,Z,r(.51,1.4),r(.33,.59),k%2===0,false);
        b.rock([X,-.13,Z],[1.46,.68,1.15],0x285b49,.04,6,1)
      }
    }
  }
  // A giant moonflower. Petals are folded along a central rib.
  const stem=splinePlant(1.21,-5.98,3.9);
  function splinePlant(x,z,h){
    b.strand([[x,0,z],[x-.79,h*.47,z+.29],[x+.24,h*.74,z],[x,h,z]],.184,0x448866,.27,0,8,18);
    for(let i=0;i<5;i++)leaf(b,[x-.49,.52+i*.46,z],[cos(i*2.46),.64,sin(i*2.46)],2.23,0x278053,.34,.40,1.38);
    return V(x,h,z);
  }
  for(let j=0;j<22;j++){
    const a=j*2.39996,h=j%2?1.64:.92,sz=j%2?3.29:2.46,wide=sz*.266;
    b.at(stem.toArray(),Q(a,.09,.08),[1,1,1],()=>{
      for(let s of [-1,1]){
        b.panel([[0,.01,.03],[s*wide,.42,sz*.49],[s*.83*wide,h*.61,sz*.83],[0,h,sz],[0,h*.44,sz*.61]],j%2?(s===1?0xf6c3ab:0xe4b6d1):0xac78bd,.44,4);
      }
      b.strand([[0,.02,.04],[.1,h*.32,sz*.44],[.041,h*.6,sz*.75],[0,h,sz]],.018,STAR,.77,0,4,7);
    })
  }
  w.subject=floatMoth(w,[1.21,6.86,-5.98],1.72,-.09);w.subjectPoint=()=>w.subject.position;
  b.hoop([1.21,6.86,-6.72],3.04,.033,0xfaf0a3,.93,1,null,72);
  b.hoop([1.21,6.86,-6.72],3.24,.012,0x88ffeb,.94,1,null,72);
  halo(w,[1.21,6,-5.4],4.33,0xffd368,.68);
  lamp(w,1,[1.31,5.6,-4.61],0xffb35e,8.4,1.38);
  lamp(w,2,[-4.26,2.4,1.38],0x57ffcf,7.94,1.24);
  lamp(w,3,[6.11,2.9,.42],0xff6b6f,9.14,1.26);
  for(let i=0;i<69;i++){
    const a=r(0,TAU),rad=r(5.11,18.57),x=cos(a)*rad,z=sin(a)*rad-1.2;
    if((abs(x)<2.36&&z>4.7)||(x< -3.1&&x> -9&&z< -4.1))continue;
    tuft(w,b,x,-.18,z,r(.8,2.58),[0x266956,0x337956,0x389677,0x276447][i%4],6)
  }
  for(let i=0;i<26;i++){
    const a=i*2.4,x=cos(a)*r(16,22),z=sin(a)*r(17,26),h=r(14,23.6);
    b.strand([[x,-1,z],[x-1.2,h*.39,z+.8],[x+.91,h*.67,z+.07],[x*.42,h,z*.42]],r(.37,.99),0x193534,.06,6,7,10);
    b.rock([x*.57,h,z*.57],[8.5,3.87,7.34],0x296049,.17,6,1,[.11,a,.23]);
    for(let k=0;k<2;k++){
      const xx=x*.72+k*1.2,zz=z*.68+k*1.27,yy=r(7.76,15.37);
      b.rod([xx,21,zz],[xx,yy,zz],.023,JADE,.31);
      diamond(b,[xx,yy,zz],.31,0xedffa8,.97);halo(w,[xx,yy,zz],2.36,0x8fffa2,.62)
    }
  }
  for(let j=0;j<7;j++)floatMoth(w,[r(-9.6,9.6),r(1.66,6.8),r(-7.6,6.6)],r(.14,.33),r(-1.32,1.32));
  for(let i=0;i<7;i++){
    let x=r(-8,8),z=r(-14,-5);
    veil(w,[[x+3,17,z-4],[x+5,17,z-4],[x+1,.07,z+3],[x-5,.07,z+3]],0x7dffe1,.16,.67)
  }
  motes(w,1651,[16,.2,12,16],[0xe1ffab,0x9dffed,0xffb289],.029);
  b.finish(w);flushHalos(w);prepareShadow(w,18,[0,3,-1],1024)
}
function developTexture(i,src){
  let tex=makePrint(640,384,(ctx,W,H)=>{
    const col=['#2a4248','#6b4744','#292e5c','#743e33','#17504e','#5b2342'][i],accent=['#efc675','#ffc09e','#85d5ff','#fbb071','#acffcd','#ff9ca9'][i];
    let grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#101421');grad.addColorStop(1,col);
    ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);ctx.strokeStyle=accent;
    ctx.lineWidth=1.7;ctx.strokeRect(18,18,W-36,H-36);ctx.strokeRect(26,26,W-52,H-52);
    ctx.translate(W/2,H/2);
    for(let j=0;j<48;j++){
      ctx.rotate(PI/24);ctx.beginPath();ctx.moveTo(0,j%6===0?103:121);ctx.lineTo(0,131);ctx.stroke();
    }
    for(let r of [90,94,118]){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()}
    ctx.font='italic 78px serif';ctx.textAlign='center';ctx.fillStyle=accent;ctx.fillText('0'+(i+1),0,26);
  });
  if(src){
    let img=new Image();
    img.onload=()=>{
      let ctx=tex.image.getContext('2d'),W=640,H=384;
      const ratio=min(W/img.width,H/img.height);
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#111121';ctx.fillRect(0,0,W,H);
      ctx.drawImage(img,(W-img.width*ratio)/2,(H-img.height*ratio)/2,img.width*ratio,img.height*ratio);
      tex.needsUpdate=true;
    };
    img.src=src;
  }
  return tex
}
function framePhoto(w,i,src){
  const tex=developTexture(i,src),uniform=w.stills[i].material.uniforms.picture;
  uniform.value.dispose();uniform.value=tex;
}
// A developed print can be walked through. Its virtual plane is centred
// on the camera pose that made this particular photograph. The player may
// therefore return to a personally chosen viewpoint, even across gravity.
function preparePrintDoor(i,photo){
  const m=worlds[5].memories[i];
  m.enabled=!!photo?.spawn;
  if(!m.enabled){m.mesh.visible=false;return}
  const [x,y,z,yaw,pitch]=photo.spawn,subjective=V(x,y,z);
  const pose=lensPose(i,subjective,yaw,pitch),q=pose.q.clone().multiply(Q(PI));
  const dy=m.at.y-1.61;
  m.dest={w:worlds[i],at:subjective,p:pose.p.clone().addScaledVector(UP.clone().applyQuaternion(pose.q),dy),
    q,normal:AHEAD.clone().applyQuaternion(pose.q),mesh:{visible:true},enabled:true,yaw:yaw-PI};
  m.delta=pose.q.clone().multiply(m.inv);
  m.logicDelta=Q(yaw,pitch).multiply(m.invLocal);m.ratio=1;
  m.exitYaw=yaw;
}
function buildArchive(){
  const w=createWorld(5,{Top:0x171632,Horizon:0xe47f75,Haze:0xdf8c90,Ground:0x704063,Sun:[-.73,.225,-.97],Ambient:0xa17fbb,Key:0xffb581,Fog:.016});
  let b=w.b,r=w.rnd;
  w.bounds=[-8.37,8.37,-9.13,12.49];w.spawn=[0,1.61,9.46,0,.153];w.eye=1.61;
  newGate(w,'negative','cell',[0,2.27,11.26],PI,3.82,4.54,'arch',{color:0x90fed1});
  newGate(w,'study','print',[7.66,2.24,2.85],-PI/2,3.35,4.48,'arch',{color:0xffbd79});
  newGate(w,'violet','nadir',[-7.66,2.265,2.85],PI/2,3.76,4.53,'arch',{color:0xa2a4ff});
  for(let g of w.portals)gateFrame(g,0x95394c);
  motes(w,5200,null,[0xffeab7,0xfcbaba,0xffdbf7],.246,1);
  motes(w,590,[14,0,19,16],[0xffbcae,0xffe6cd,0xffa0cf],.032,2);
  b.box([0,-.318,1.7],[17.48,.528,22.38],0x432138,.07,2);
  for(let i=0;i<34;i++){
    b.box([i*.51-8.415,-.031,1.7],[.504,.064,22.39],tint(0x653638,r(.81,1.11)),.061,2)
  }
  b.box([0,.016,5],[3.29,.032,15.73],0xa9293c,.12,4);
  for(let x of [-1.54,-1.43,1.43,1.54])b.box([x,.037,5],[.038,.016,15.66],0xffb453,.67,1);
  for(let side of [-1,1]){
    curtain(b,7.85*side,.1,-5.2,-side,12.1,3.3);
    for(let dx of [6.77,8.01]){
      column(b,side*dx,-.11,-6.29,11.63,.434,0x5b2940);
      solid(w,side*dx,-6.29,.49,12)
    }
    // Rows of seats leave crossing aisles for the side portals.
    for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const x=side*(2.84+j*1.31),z=5.03+i*1.79;
      b.add(sculpture('chair'),[x,.041,z],[1.04,1.04,1.04],0xffffff,0,0,Q(PI-side*.081));
      solid(w,x,z,.49,1.54)
    }
    for(let i=0;i<5;i++){
      const z=-4+i*3.42;
      if(i===2)continue;
      lampPost(w,b,side*7.86,.05,z,1.23,0xffb46b);solid(w,side*7.86,z,.264,3.33);
    }
    for(let i=0;i<5;i++){
      const z=-4+i*3.42;
      column(b,side*10.39,-5,z,14.48,.451,0x53283b,0);
      if(i<4)b.at([side*10.39,0,z+1.71],Q(PI/2),[1,1,1],()=>arch(b,0,9.48,0,1.63,.36,.78,0xb76557,GOLD,0))
    }
    for(let i=0;i<5;i++){
      b.hoop([0,8.12,-6.45],7.38+i*.259,.066,i%2?0xdd5844:GOLD,.69,1,null,64,PI);
    }
  }
  dial(b,0,.063,-1.44,3.13,.019,0xffc46d,48,false);
  for(let i=0;i<4;i++){
    let rad=4.36+i*.27;
    b.hoop([0,6.88,-9.24],rad,i%2?.03:.091,i%2?GOLD:STAR,.79,1,null,92)
  }
  // The sleeping moon and twelve brass clock teeth.
  for(let i=0;i<60;i++){
    let a=i*TAU/60;
    b.rod([cos(a)*(i%5===0?3.99:4.41),6.88+sin(a)*(i%5===0?3.99:4.41),-9.21],[cos(a)*4.82,6.88+sin(a)*4.82,-9.21],.024,STAR,.95,1,5);
  }
  b.orb([0,6.88,-11.21],[3.97,3.97,.72],0xffd39d,.96,0,54);
  b.orb([.75,7.45,-10.47],[3.55,3.55,.62],0x471f46,.92,0,54);
  halo(w,[-2.96,5.44,-10],5.55,0xffad6c,.62);
  for(let i=0;i<34;i++){
    const x=r(-8.2,8.2),y=r(8.96,14.39),z=r(-7.75,11.44);
    b.rod([x,y,z],[x,17,z],.008,GOLD,.44,1,4);
    sparkle(b,[x,y,z],r(.13,.41));halo(w,[x,y,z],1,0xffad6e,.53)
  }
  // Real contact prints. Gaps between the five hanging frames stay passable.
  w.stills=[];w.memories=[];
  for(let i=0;i<5;i++){
    const x=(i-2)*2.96,z=-5.71+abs(i-2)**2*.51,p=[x,1.927,z],q=Q(.242*(2-i));
    b.at(p,q,[1,1,1],()=>{
      b.box([0,0,-.134],[2.659,1.726,.192],0x321e31,.095,2);
      for(let s of [-1,1]){
        b.box([1.286*s,0,0],[.082,1.71,.091],GOLD,.57,1);
        b.box([0,.817*s,0],[2.61,.081,.109],GOLD,.54,1);
        b.rod([1.12*s,.82,0],[1.12*s,11.44,0],.011,GOLD,.62,1,4)
      }
      sparkle(b,[0,-1.013,0],.113);
    });
    const photo=texturePanel(w,developTexture(i),V(...p).add(V(0,0,.025).applyQuaternion(q)).toArray(),2.55,1.57,q);
    w.stills.push(photo);
    const threshold=V(...p).add(V(0,0,.047).applyQuaternion(q));
    const m=newGate(w,'still'+i,null,threshold.toArray(),.242*(2-i),2.55,1.57,'print',{memory:true,slot:i,color:0xffeab8});
    w.solids.push({x,z,w:1.22,d:.19,h:2.71,bottom:1.07,frame:m})
  }
  // An orbiting film strip on the far side of the theatre.
  for(let i=0;i<59;i++){
    const t=i*.105,rad=24+3.7*cos(t*2.93),height=5.72+6.5*sin(t*3.22+.44);
    b.at([cos(t)*rad,height,sin(t)*rad],Q(PI*.5-t,.12,.46*cos(t*3)),[1,1,1],()=>{
      b.box([0,0,0],[2.8,1.81,.091],0x321b30,.16,0);
      b.box([0,0,.048],[2.31,1.43,.047],0x93394c,.35,4);
      for(let j of [-1,1])for(let k=0;k<4;k++)b.box([-1.04+k*.68,j*.79,-.052],[.25,.106,.017],STAR,.91,1)
    })
  }
  for(let j=0;j<84;j++){
    const t=j*2.39,rad=r(18,67),y=r(-11.7,-5),s=r(3.81,13.5);
    b.rock([cos(t)*rad,y,sin(t)*rad],[s,s*.49,s],0xf9a496,.41,0,1,[.24,t,.13]);
  }
  const moon=V(0,6.43,-8.92);
  w.subject=sculptureMesh(w,'whale',moon.toArray(),.94,.07);
  w.subjectPoint=()=>w.subject.position;
  w.anims.push(t=>{
    const m=w.subject;m.position.set(.35+.77*sin(t*.24),6.53+.35*cos(t*.49),-8.19+.37*sin(t*.29));
    m.rotation.set(-.159+.13*sin(t*.19),-.27+.17*cos(t*.34),.076*sin(t*.59));
  });
  lamp(w,1,[0,5.72,-5.93],0xffcc84,11.26,1.27);
  lamp(w,2,[-7,2.7,3],0xce64ff,9.6,.87);lamp(w,3,[7,2.7,3],0xff9356,9.6,1.04);
  b.finish(w);flushHalos(w);prepareShadow(w,17,[0,4,0],1024)
}
function buildWorlds(){buildHome();buildTide();buildOrbit();buildFold();buildGarden();buildArchive();linkGates()}
