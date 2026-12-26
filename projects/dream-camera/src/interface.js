// Camera controls, travel notebook, and the contact sheet.
const icon=k=>'<svg class="icon" aria-hidden="true"><use href="#i-'+k+'"></use></svg>';
const number=i=>String(i+1).padStart(2,'0');
const setText=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const bySelector=s=>Array.from(document.querySelectorAll(s));
let toastEnd=0,toastStart=0,announceEnd=0,soundIssue=false,previous='title',modalPage='',modalFocus=null;
let savedStart=0,zoomHeld=false,shotIndex=0,currentDetail=[],cameraReady=false;
const tips=['拖动转身，靠近镜面','脚下的水也能行走','朝视线飞行，可自由升降','红毯通往另一面重力','你已缩小到约七分之一','相册的最后一页'];
function toast(text,duration=2,photo=null){
  const box=$('message');setText(box.querySelector('span'),text);box.hidden=false;
  $('memory').hidden=!photo;
  if(photo)$('memory').src=photo.thumb||photo.url;
  toastStart=sceneTime;toastEnd=sceneTime+duration;announceEnd=-1;
}
function announceArea(via=null){
  const id=P.id;
  $('announce').hidden=false;
  setText($('areaName'),names[id]);setText($('areaEn'),number(id)+'  /  '+english[id]);
  let hint=id===0&&photos[0]?'黄铜相机里还藏着一扇门':tips[id];
  if(via?.id==='hinge'||via?.id==='spine')hint=via.id==='hinge'?'同一座城，已到墙上':'从墙面折回地面';
  if(via?.id==='giant'||via?.id==='dial')hint='离开了镜头，尺度复原';
  setText($('areaTip'),hint);
  toastEnd=-1;announceEnd=sceneTime+2.28;updateProgress()
}
function updateProgress(){
  setText($('area'),names[P.id]);
  $('progress').innerHTML=photos.map(p=>'<i class="'+(p?'filled':'')+'"></i>').join('')+'<span id="count">'+tally()+'/6</span>';
  $('down').hidden=P.id!==2&&P.id!==4;
  $('enterText').textContent=tally()>0||savedTrip?'继续梦游':'进入梦境'
}
function syncPrefs(){
  document.body.classList.toggle('touch',touch);
  for(let button of bySelector('.muteToggle')){
    button.innerHTML=icon(muted||soundIssue?'muted':'sound');button.title=muted?'开启声音 M':'静音 M';button.setAttribute('aria-label',button.title)
  }
  setText($('qualityTitle'),qualityLow?'画质 · 轻量':'画质 · 精细');
  setText($('startKeys'),touch?'左手移动　·　右手转向　·　轻触快门':'WASD 移动　·　拖动转向　·　E 拍摄');
  $('hud').classList.toggle('clean',hideHUD);$('showHud').hidden=!hideHUD;updateProgress();
}
function toggleAudio(){
  muted=!muted;
  if(!muted)startSound();
  audioEngine?.volume(!muted);persist();syncPrefs()
}
function toggleQuality(){
  qualityLow=!qualityLow;lowUser=qualityLow;persist();syncPrefs();resolutionChange();dirty=true;
}
function startPlaying(){
  if(!cameraReady)return;
  $('title').hidden=true;$('hud').hidden=false;
  state='play';hasStarted=true;fullResetUI();setPose(0);
  const resumed=resumeTrip();
  transitionTime=1;startSound();
  lastAreaTime=sceneTime;remindAt=sceneTime+3.5;updateProgress();syncPrefs();dirty=true;
  if(resumed)toast('已回到'+names[P.id]+'  ·  '+tally()+' / 6',2.4);
  else if(!tally())toast('取景时，让月蛾停在准星里',2.93);
  else if(finished())toast('六帧已集齐，欢迎回来');
  else toast('已找回 '+tally()+' 张底片');
  document.activeElement?.blur()
}
function placeMark(point,text=''){
  const mark=$('floatingMark'),edge=$('edge');
  const p=point.clone().applyMatrix4(cam.matrixWorldInverse),behind=p.z>=0;
  const dir=atan2(p.x,p.y);p.applyMatrix4(cam.projectionMatrix);
  let x=p.x,y=p.y;
  if(behind){x=sin(dir)||.1;y=cos(dir)*.26;if(abs(x)<.33)x=x<0?-1:1}
  const center=abs(x)<.074&&abs(y)<.094;
  const top=screen.height<500?.53:.64,bottom=screen.width<520?.43:.65;
  if(behind||abs(x)>.83||y>top||y< -bottom){
    const a=max(abs(x)/.8,abs(y)/(y>0?top:bottom),.00001);
    edge.style.left=(.5+x/a*.5)*100+'%';edge.style.top=(.5-y/a*.5)*100+'%';
    edge.style.transform='translate(-50%,-50%) rotate('+atan2(x*screen.width,y*screen.height)+'rad)';
    edge.hidden=false;mark.hidden=true
  }else{
    edge.hidden=true;mark.hidden=center;
    if(!center){mark.style.left=(.5+x*.5)*100+'%';mark.style.top=(.5-y*.5)*100+'%';setText(mark.querySelector('span'),text)}
  }
}
function updateHUD(){
  if(state!=='play')return;
  const hud=$('hud'),info=shootability(),goal=goalDescription(info);
  const locked=info.ready&&!photos[P.id]&&follow<0;
  hud.classList.toggle('ready',locked);hud.classList.toggle('zoomed',zoom);
  setText($('zoom'),zoom?'1.8×':'1×');
  const bubble=$('message'),greet=$('announce');
  bubble.hidden=sceneTime>toastEnd;greet.hidden=sceneTime>announceEnd;
  if(!bubble.hidden)bubble.style.opacity=quiet?1:clamp((toastEnd-sceneTime)*4.2);
  if(!greet.hidden)greet.style.opacity=quiet?1:min(smooth(0,.27,2.28+sceneTime-announceEnd),smooth(0,.42,announceEnd-sceneTime));
  let hint=goal.short;
  if(P.id===2&&!photos[2]&&!info.allowed&&follow<0&&transitionTime>3&&P.p.z>-.31)hint+=touch?'  ·  ↑ ↓':'  ·  空格 / C';
  if(!bubble.hidden&&photoFlash>0)hint='';
  $('hintBox').hidden=!showPath||!hint;
  setText($('hint'),hint||'');
  if(showPath&&goal.target&&!locked&&greet.hidden&&bubble.hidden){
    let g=goal.gate;
    placeMark(goal.target,g&&goal.target.distanceTo(g.p)<.1?names[g.dest.w.id]:'');
  }else{$('floatingMark').hidden=$('edge').hidden=true}
  let tele='';
  if(P.id===2)tele='高度 '+P.p.y.toFixed(1)+' m　空格 ↑　C ↓';
  else if(P.id===3)tele='重力角  '+Math.round(bend(3,P.p.z)*180/PI)+'°';
  else if(P.id===4)tele='1 / 7　长按空格上浮';
  else if(P.scale<.92)tele='1 / '+(1/P.scale).toFixed(1);
  else if(sceneTime-lastAreaTime<6)tele='拖动转向　·　F 变焦';
  setText($('tele'),tele);
  $('flash').style.opacity=(photoFlash+travelFlash).toFixed(3)
}
function openPanel(page='map'){
  if(state!=='menu'){
    if(state==='play')savePosition();
    previous=state;modalFocus=document.activeElement;
    state='menu';fullResetUI();pendingShot=false;
    if(document.pointerLockElement===canvas)document.exitPointerLock?.();
    $('hud').hidden=true;$('title').hidden=true;$('modal').hidden=false;$('flash').style.opacity=0;
    $('close').focus({preventScroll:true});
  }
  showPage(page)
}
function closePanel(){
  state=previous;$('modal').hidden=true;$('hud').hidden=state!=='play';$('title').hidden=state!=='title';
  fullResetUI();syncPrefs();modalPage='';dirty=true;
  if(modalFocus&&modalFocus.isConnected&&document.activeElement?.matches(':focus-visible'))modalFocus.focus({preventScroll:true});
  else document.activeElement?.blur()
}
function action(id,text,primary=false,disabled=false){return '<button class="'+(primary?'primary':'secondary')+'" data-do="'+id+'"'+(disabled?' disabled':'')+'>'+text+'</button>'}
function row(...items){return '<div class="buttonRow">'+items.join('')+'</div>'}
function mapPage(){
  let cards=worlds.map((w,i)=>'<button data-do="plan'+i+'" class="areaCard '+(P.id===i?'here':'')+'"><span class="mono">'+number(i)+'</span><span>'+names[i]+'<small>'+(photos[i]?'已显影':visited&(1<<i)?'已抵达':'未抵达')+(i===P.id?' · 此处':'')+'</small></span>'+icon(photos[i]?'star':'next')+'</button>');
  const sel=follow>=0?follow:P.id;
  return '<p>拍齐五处景物，回到暮色剧场寻找最后一帧。选一处梦境可查看相连的入口。</p><div class="mapList">'+cards.join('')+'</div><div id="plan">'+describePlan(sel)+'</div>'
    +row(action('continue',previous==='title'?'进入梦境':'继续探索',true),action('reset','回到本区起点',false,previous==='title'),action('home','回书房',false,previous==='title'||P.id===0))
}
function describePlan(i){
  const same=P.id===i;
  return '<strong>'+number(i)+'　'+subjects[i]+'</strong><p>'+descriptions[i]+'</p><div class="mono">相连　'+worlds[i].portals.map(g=>g.dest.w.id).filter(n=>n!==i).map(n=>names[n]).join(' · ')+'</div>'
    +(same?(follow!==-1?row(action('unpin','取消导航')):''):row(action('nav'+i,'引路到这里',true),previous==='play'&&follow>=0?action('unpin','取消导航'):''))
}
function guidePage(){
  const items=touch?
    [['左半屏滑动','移动。向外推满摇杆可加速。'],['右半屏拖动','转动相机。门里的景象会随位置变化。'],['快门 / 1×','拍摄 / 切换焦距。准星变成金圈时能收集底片。'],['↑ / ↓','跳跃。在星台和花园长按升降。'],['左上角地名','查看旅图，选择想探索的世界。'],['右上角回箭头','退回刚才穿过的入口。打开菜单可回本区起点。']]:
    [['W A S D　/　Shift','前后左右移动。按住 Shift 加速。'],['鼠标拖动 / 方向键','转动相机。双击画面可锁定鼠标，按 Esc 释放。'],['E　/　F','拍摄 / 变焦。锁定鼠标后也可左键拍、右键变焦。'],['空格　/　C','空格跳跃。在星台和花园长按空格上升，C 下降。'],['B　/　R','回退到上个入口 / 回本区起点。'],['Tab　/　P　/　Esc','旅图 / 相册 / 菜单。'],['M　/　H　/　L','静音 / 隐藏界面 / 切换轻量画质。']];
  return '<div class="guideList">'+items.map(([a,b])=>'<span>'+a+'</span><span>'+b+'</span>').join('')+'</div>'
    +'<p>金色菱形标出目标，边缘箭头指向画外。直接走进门里的风景。准星变成金圈时拍下主角，从相册选中任意一张照片可以返回拍摄地。在剧场里，你也能直接走进显影的照片。</p>'
    +'<p>天空和地板都能改变。穿过书房银镜去浅海，右转找到星门和黄铜相机，转身可去剧场。十组固定入口都能原路返回。</p>'
    +row(action('continue',previous==='title'?'进入梦境':'继续探索',true),action('toMap','查看旅图'))
}
function setting(key,name,value,warn=false){
  return '<button class="setting '+(warn?'warn':'')+'" data-do="'+key+'">'+name+'<i>'+value+'</i></button>'
}
function settingsPage(){
  return setting('quality','画质',qualityLow?'轻量 · 降低分辨率与反射':'精细 · 实时倒影')
    +setting('mute','环境音与音效',soundIssue?'声音未加载':muted?'已关闭':'已开启')
    +setting('direct','目标引导',showPath?'显示':'隐藏')
    +setting('quiet','减少镜头晃动与闪光',quiet?'开启':'关闭')
    +(document.fullscreenEnabled?setting('full','全屏',document.fullscreenElement?'退出':'进入'):'')
    +(previous==='play'?setting('clearUI','纯净画面',touch?'点右上角恢复':'H 恢复'):'')
    +setting('resetConfirm','清除本机梦境记录','重新开始',true)
    +'<p class="weak">'+(localSave?'底片、位置和回退记录保存在本机浏览器。换文件位置或清除站点数据可能使记录丢失。':'当前浏览器没有保存记录，仅本次打开有效。')+' 照片只来自游戏，不需要相机权限。</p>'
    +row(action('continue',previous==='title'?'进入梦境':'继续探索',true),action('reset','本区起点',false,previous==='title'),action('home','回书房',false,previous==='title'||P.id===0))
}
function filmPage(){
  let card=(p,i,kind)=>'<button class="frame" data-do="'+kind+i+'"'+(!p?' disabled':'')+'>'+(p?'<img src="'+p.thumb+'" alt="'+names[p.id]+'">':'<span class="blank">'+icon('star')+'</span>')+'<small>'+number(i)+'　'+(kind==='still'?subjects[i]:names[p.id])+'</small></button>';
  return '<h3>梦境底片　'+tally()+' / 6</h3><div class="gallery">'+photos.map((p,i)=>card(p,i,'still')).join('')+'</div>'
    +row(finished()?action('ending','再看终章',true):action('toMap','查看旅图'),action('saveStrip','保存合照',false,!tally()))
    +'<hr><h3>随手拍　'+roll.length+' / 10</h3><p>只保留本次漫游最近十张。轻触照片可查看、保存。</p>'
    +(roll.length?'<div class="gallery">'+roll.map((p,i)=>card(p,i,'free')).join('')+'</div>':'')
}
function showPage(page){
  modalPage=page;
  for(let el of bySelector('#tabs button'))el.classList.toggle('active',el.dataset.page===page);
  $('tabs').hidden=['ending','confirm','detail','sheet'].includes(page);
  setText($('modalTitle'),({ending:'第六帧　归潮',confirm:'重新开始',detail:'查看底片',sheet:'梦境合照'})[page]||'梦境手记');
  const dest=$('content');dest.scrollTop=0;
  if(page==='map')dest.innerHTML=mapPage();
  if(page==='guide')dest.innerHTML=guidePage();
  if(page==='settings')dest.innerHTML=settingsPage();
  if(page==='film')dest.innerHTML=filmPage();
  if(page==='confirm')dest.innerHTML='<p>六张底片、随手拍和本机探索记录都会清空。已经保存到设备的照片会保留。</p>'+row(action('cancel','取消',true),action('erase','清空并重新开始'));
  if(page==='ending')dest.innerHTML='<p class="story">幕布上，鲸从你拍下的五个世界游过。<br>它越游越小，最后停在快门上，收起了翅膀。</p><div class="gallery">'+photos.map((p,i)=>'<button class="frame" data-do="still'+i+'"><img src="'+p.thumb+'" alt="'+subjects[i]+'"><small>'+number(i)+'　'+subjects[i]+'</small></button>').join('')+'</div>'+row(action('saveStrip','保存六帧合照',true),action('continue','留在梦里'),action('home','回书房'));
  if(page==='detail')showDetail();
  if(page==='sheet')makeSheet();
}
function showDetail(){
  const p=currentDetail[shotIndex];
  $('content').innerHTML='<img class="detailPhoto" src="'+p.url+'" alt="'+names[p.id]+'"><div class="buttonRow toolrow">'+action('returnFilm','相册')+action('prev','‹')+'<span>'+number(shotIndex)+' / '+currentDetail.length+'</span>'+action('next','›')+'<a class="secondary" href="'+p.url+'" download="Dream-'+number(p.id)+'-'+(shotIndex+1)+'.jpg">'+icon('save')+'保存</a></div>'+(p.spawn?row(action('recall','回到拍摄地',true)):'');
}
async function makeSheet(){
  let zone=$('content');zone.innerHTML='<p>正在冲印…</p>';
  const c=document.createElement('canvas');c.width=2100;c.height=1440;
  const ctx=c.getContext('2d');ctx.fillStyle='#0e1d28';ctx.fillRect(0,0,2100,1440);
  ctx.lineWidth=2;ctx.strokeStyle='#b59861';ctx.strokeRect(42,42,2016,1356);
  ctx.fillStyle='#ffdfa2';ctx.font='56px serif';ctx.fillText('梦 境 摄 像 机',103,164);
  ctx.font='26px monospace';ctx.textAlign='right';ctx.fillText('D R E A M    C A M E R A   /   '+tally()+'   F R A M E S',1992,153);ctx.textAlign='left';
  for(let i=0;i<6;i++){
    let x=105+641*(i%3),y=242+553*floor(i/3);
    ctx.fillStyle='#142938';ctx.fillRect(x,y,608,436);
    if(photos[i]){
      let img=new Image();img.src=photos[i].url;await img.decode();
      let factor=min(608/img.width,436/img.height),w=factor*img.width,h=factor*img.height;
      ctx.drawImage(img,x+(608-w)/2,y+(436-h)/2,w,h)
    }
    ctx.fillStyle='#fcedcf';ctx.font='29px serif';ctx.fillText(number(i)+'   /   '+names[i],x,y+486);
  }
  if(modalPage!=='sheet')return;
  let url=c.toDataURL('image/jpeg',.95);zone.innerHTML='<img class="detailPhoto" src="'+url+'" alt="梦境合照"><div class="buttonRow"><a class="primary" download="Dream-Contact-Sheet.jpg" href="'+url+'">'+icon('save')+'保存图片</a>'+action('returnFilm','回相册')+'</div>';
}
async function panelAction(cmd){
  if(cmd.startsWith('plan')){
    const i=Number(cmd.at(-1));$('plan').innerHTML=describePlan(i);
    bySelector('.areaCard').forEach((el,j)=>el.classList.toggle('here',i===j));
    $('plan').scrollIntoView({block:'nearest'});return
  }
  if(cmd.startsWith('nav')){
    const destination=Number(cmd.at(-1));follow=destination;showPath=true;closePanel();
    if(previous==='title')startPlaying();
    toast((P.id===destination?'已在 ':'引路至 ')+names[destination]);return
  }
  if(cmd.startsWith('still')||cmd.startsWith('free')){
    let book=cmd.startsWith('free')?roll:photos,at=book[Number(cmd.match(/\d+$/)[0])];
    currentDetail=book.filter(Boolean);shotIndex=currentDetail.indexOf(at);showPage('detail');return;
  }
  switch(cmd){
    case 'recall':{
      const item=currentDetail[shotIndex];closePanel();if(previous==='title')startPlaying();
      addHistory();setPose(item.id,item.spawn);P.flyHang=1.6;arrive(P.id);toast('回到按下快门的地方');return
    }
    case 'toMap':showPage('map');return;
    case 'returnFilm':showPage('film');return;
    case 'prev':case 'next':shotIndex=(shotIndex+(cmd==='prev'?-1:1)+currentDetail.length)%currentDetail.length;showDetail();return;
    case 'ending':showPage('ending');return;
    case 'saveStrip':showPage('sheet');return;
    case 'continue':closePanel();if(previous==='title')startPlaying();return;
    case 'unpin':follow=-1;showPage('map');return;
    case 'home':closePanel();if(previous==='title')startPlaying();returnHome();return;
    case 'reset':closePanel();resetPlace();return;
    case 'quality':toggleQuality();break;
    case 'mute':toggleAudio();break;
    case 'direct':showPath=!showPath;break;
    case 'quiet':quiet=!quiet;break;
    case 'full':try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}break;
    case 'clearUI':hideHUD=true;closePanel();return;
    case 'resetConfirm':showPage('confirm');return;
    case 'erase':closePanel();if(previous==='title')startPlaying();renew();return;
  }
  persist();showPage('settings')
}
function bindUI(){
  $('enter').onclick=startPlaying;
  $('how').onclick=()=>openPanel('guide');
  $('menu').onclick=()=>openPanel('settings');
  $('album').onclick=()=>openPanel('film');
  $('compass').onclick=()=>openPanel('map');
  $('close').onclick=closePanel;
  $('showHud').onclick=()=>{hideHUD=false;syncPrefs()};
  $('modal').onclick=e=>{if(e.target===$('modal'))closePanel()};
  $('content').onclick=e=>{
    const btn=e.target.closest('[data-do]');if(btn)panelAction(btn.dataset.do);
  };
  for(let btn of bySelector('#tabs button'))btn.onclick=()=>showPage(btn.dataset.page);
  for(let btn of bySelector('.muteToggle'))btn.onclick=toggleAudio;
  $('qualityTitle').onclick=toggleQuality;
  $('back').onclick=returnOne;
  $('shutter').onclick=requestedShot;
  $('zoom').onclick=()=>{zoom=!zoom};
  for(let [id,prop] of [['up','ascend'],['down','descend']]){
    const btn=$(id);
    btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);input[prop]=true});
    for(let event of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(event,()=>{input[prop]=false});
  }
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return;
    const code=e.code;
    if(state==='menu'){
      if(code==='Escape'){e.preventDefault();if(['sheet','detail'].includes(modalPage))showPage('film');else closePanel()}
      else if((code==='ArrowLeft'||code==='ArrowRight')&&modalPage==='detail')panelAction(code==='ArrowLeft'?'prev':'next');
      return;
    }
    if(state==='title'){
      if((code==='Enter'||code==='Space')&&document.activeElement===document.body){e.preventDefault();startPlaying()}
      return;
    }
    if(code==='Tab'||code==='Space'||code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    keys.add(code);
    switch(code){
      case 'KeyE':requestedShot();break;
      case 'KeyF':zoom=!zoom;break;
      case 'KeyB':returnOne();break;
      case 'KeyR':resetPlace();break;
      case 'KeyP':openPanel('film');break;
      case 'Tab':openPanel('map');break;
      case 'Escape':if(!document.pointerLockElement)openPanel('settings');break;
      case 'KeyH':hideHUD=!hideHUD;syncPrefs();break;
      case 'KeyL':toggleQuality();toast(qualityLow?'已切换轻量画质':'已切换精细画质');break;
      case 'KeyM':toggleAudio();break;
    }
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',fullResetUI);
  window.addEventListener('pagehide',savePosition);
  document.addEventListener('visibilitychange',()=>{
    fullResetUI();
    if(document.hidden){savePosition();audioEngine?.ctx.suspend().catch(()=>{})}
    else if(audioEngine)audioEngine.ctx.resume().catch(()=>{});
    lastTime=performance.now()
  });
  window.addEventListener('resize',()=>{resolutionChange();dirty=true;fullResetUI()});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('dblclick',e=>{
    if(state==='play'&&e.pointerType!=='touch'&&!touch&&canvas.requestPointerLock)try{canvas.requestPointerLock()?.catch(()=>toast('可继续按住拖动转向'))}catch{}
  });
  const turn=(x,y,f)=>{input.lookX+=x*f*(zoom?.63:1);input.lookY+=y*f*(zoom?.63:1)};
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&state==='play')turn(e.movementX,e.movementY,.00252)});
  canvas.addEventListener('pointerdown',e=>{
    if(state!=='play')return;
    e.preventDefault();
    if(e.pointerType==='mouse'&&e.button===2){zoom=!zoom;return}
    if(document.pointerLockElement===canvas){requestedShot();return}
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType!=='mouse'&&e.clientX<screen.width*.45&&input.moveTouch===null){
      input.moveTouch=e.pointerId;input.x0=e.clientX;input.y0=e.clientY;
      const stick=$('stick');
      stick.style.left=e.clientX-stick.offsetWidth/2+'px';stick.style.top=e.clientY-stick.offsetHeight/2+'px';
      stick.classList.add('engaged')
    }else if(input.viewTouch===null){input.viewTouch=e.pointerId;input.startX=e.clientX;input.startY=e.clientY}
  });
  canvas.addEventListener('pointermove',e=>{
    if(state!=='play'||document.pointerLockElement===canvas)return;
    if(e.pointerId===input.moveTouch){
      const x=e.clientX-input.x0,y=e.clientY-input.y0,r=Math.hypot(x,y),radius=clamp(screen.height*.109,33,47);
      let amt=clamp((r-3)/radius),den=max(.01,r);
      input.x=x/den*amt;input.y=-y/den*amt;input.fast=r>radius*1.89;
      $('knob').style.transform='translate('+input.x*radius*.79+'px,'+(-input.y*radius*.79)+'px)'
    }else if(e.pointerId===input.viewTouch){
      turn(e.clientX-input.startX,e.clientY-input.startY,e.pointerType==='mouse'?.0041:clamp(3.91/screen.width,.0031,.0072));
      input.startX=e.clientX;input.startY=e.clientY
    }
  });
  for(let event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(input.viewTouch===e.pointerId)input.viewTouch=null;
    if(input.moveTouch===e.pointerId){
      input.moveTouch=null;input.x=input.y=0;input.fast=false;
      $('knob').style.transform='';const s=$('stick');s.style.left=s.style.top='';s.classList.remove('engaged')
    }
  });
  canvas.addEventListener('wheel',e=>{if(state==='play'){e.preventDefault();zoom=e.deltaY<0}},{passive:false});
}
