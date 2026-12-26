// Each station keeps time with a different piece of exposed brasswork.
// Moving pieces are local meshes so the world batch remains immutable.
function timepieces(){
  const parts={};
  const wheel=new Mesh();
  wheel.arc(O,X,Y,.587,.044,'brass',0,TAU,36);
  wheel.arc([0,0,.012],X,Y,.564,.017,'foil',0,TAU,36);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    const at=(r,d,z=0)=>[r*cos(a+d),r*sin(a+d),z];
    wheel.pipe(O,at(.545,.018,.016),.011,'gold',5);
    wheel.tri(at(.131,.006,.008),at(.497,.015,.009),at(.516,.435,.046),i%2?'chalk':'coral');
    wheel.tri(at(.131,.006,.008),at(.516,.435,.046),at(.267,.22,.008),i%2?'salt':'rose');
    wheel.pipe(at(.112,.03,.01),at(.495,.028,.012),.014,'brass',4);
  }
  wheel.pipe([0,0,-.09],[0,0,.09],.102,'sea',12);
  wheel.ball([0,0,.107],.074,.074,.087,'foil',7,4);
  parts.wind=wheel.finish();

  const dial=new Mesh();
  dial.pipe([0,0,-.079],[0,0,.01],.473,'sea',20,.481);
  for(const [r,w,c,z] of [[.493,.058,'gold',.014],[.429,.013,'brass',.019],[.273,.014,'mint',.025],[.128,.022,'foil',.03]])
    dial.arc([0,0,z],X,Y,r,w,c,0,TAU,24);
  for(let i=0;i<24;i++){
    const a=i*TAU/24,u=r=>[cos(a)*r,sin(a)*r,.028];
    dial.pipe(u(i%3?.363:.319),u(.396),i%3?.011:.018,i%3?'mint':'foil',4);
  }
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    dial.box([cos(a)*.496,sin(a)*.496,0],.069,.068,.054,'brass',0);
  }
  parts.dial=dial.finish();
  const hour=new Mesh();
  hour.poly([[0,-.207,.077],[-.059,0,.077],[0,.383,.077],[.059,0,.077]],'foil',.27);
  hour.poly([[-.268,0,.086],[0,.053,.086],[.107,0,.086],[0,-.053,.086]],'coral');
  hour.ball([0,0,.078],.067,.067,.052,'gold',8,4);
  parts.hour=hour.finish();

  const sunwheel=new Mesh();
  sunwheel.arc(O,X,Y,.523,.043,'gold',0,TAU,32);
  sunwheel.arc([0,0,.005],X,Y,.443,.018,'foil',0,TAU,28);
  sunwheel.arc(O,X,Y,.181,.057,'brass',0,TAU,20);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    const vec=(r,d)=>[cos(a+d)*r,sin(a+d)*r,.018];
    sunwheel.tri(vec(.156,-.182),vec(.437,.109),vec(.156,.182),i%2?'gold':'foil');
  }
  sunwheel.ball(O,.143,.143,.142,'coral',10,6,.21);
  parts.solar=sunwheel.finish();
  const bell=new Mesh();
  for(const [y,r,h,end,c] of [[-.207,.297,.057,.314,'brass'],[-.175,.321,.044,.303,'foil'],[-.094,.302,.138,.225,'gold'],[.019,.231,.091,.195,'brass'],
     [.128,.199,.136,.173,'gold'],[.22,.184,.052,.121,'foil'],[.29,.083,.1,.061,'copper']])
    bell.disk([0,y,0],r,h,c,12,end);
  bell.ball([0,-.231,0],.082,.092,.082,'gold',7,4);
  bell.arc([0,.326,0],X,Y,.103,.026,'gold',0,TAU,12);
  parts.bell=bell.finish();
  return parts;
}
function installFittings(l,index,P,m){
  const gears=[];
  // The rods and their visible axles have no sockets and cannot be walked on.
  const dock=(node,dx,dy_,dz,face,size,kind,speed,coupled=0)=>{
    const p=P[node],q=move(p,dx,dy_,dz),n=rotate(Z,face);
    const c=sub(q,mul(n,.097));
    m.pipe(dy(p,-.355),c,.047,'gold',6,.041);
    m.pipe(sub(c,mul(n,.26)),q,.075,'brass',8,.051);
    gears.push({q,face,size,kind,speed,coupled});
  };
  if(index===0){
    dock('J',0,-1.91,0,PI/2,.97,'bell',.21);
    dock('B',.001,-1.619,.471,0,.77,'dial',.165);
  }
  if(index===1){
    dock('C',.508,-1.04,.521,.565,1.27,'wind',-.371);
    dock('E',.4,-1.23,-.477,PI*.8,.94,'wind',.29);
  }
  if(index===2){
    dock('F',0,-1.261,-.37,PI,.923,'bell',.12);
    dock('A',.479,-1.377,0,PI/2,.739,'dial',-.213);
  }
  if(index===3){
    dock('R',.43,-1.23,0,PI/2,.993,'dial',.21,1);
    dock('J',0,-1.76,-.337,PI,.91,'solar',-.175,-1);
  }
  if(index===4){
    dock('P',0,-1.54,.366,0,1.32,'solar',.092);
    dock('O',-.4,-1.492,0,-PI/2,.89,'dial',-.104);
  }
  if(index===5){
    dock('B',-.46,-1.206,.137,-PI/2,1.23,'wind',-.295);
    dock('R',.46,-1.141,0,PI/2,.796,'dial',.26,1);
  }
  if(index===6||index===7){
    for(const [i,node] of ['T','R'].entries()){
      const v=i===0?-1:1;
      dock(node,0,-1.39,v*.485,i===0?PI:0,.889,'dial',v*.17,v);
    }
    dock('U',-.323,-1.76,0,-PI/2,1.153,index===6?'wind':'solar',.22,1);
    if(index===7)dock('G',.398,-1.114,.111,PI/2,.887,'bell',.187);
  }
  return gears;
}
function animateFittings(out,fittings,forms,clock,phase){
  for(const {q,face,size,kind,speed,coupled} of fittings){
    const rotation=clock*speed+phase*coupled*PI;
    if(kind==='dial'){
      out.push(item(forms.dial,q,face,size));
      out.push(item(forms.hour,q,face,size,0,rotation));
    }else if(kind==='bell')out.push(item(forms.bell,q,face,size,0,.091*sin(rotation*5.4)));
    else out.push(item(forms[kind],q,face,size,0,rotation));
  }
}
