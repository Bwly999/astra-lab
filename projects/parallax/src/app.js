const $=id=>document.getElementById(id);
const icon=id=>'<svg aria-hidden="true" class="ic"><use href="#i-'+id+'"/></svg>';
const label=(id,value)=>{$(id).title=value;$(id).setAttribute('aria-label',value);};
const STORE='tide.parallax.1';
function loadProfile(){
  const a={won:0,active:0,stops:{},language:0,sound:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,quality:0,read:false};
  try{
    const saved=JSON.parse(localStorage.getItem(STORE)||'null');
    if(!saved)return a;
    if(Number.isInteger(saved.won))a.won=clamp(saved.won,0,8);
    if(Number.isInteger(saved.active))a.active=clamp(saved.active,0,Math.min(a.won,7));
    if([0,1].includes(saved.language))a.language=saved.language;
    if([0,1,2].includes(saved.quality))a.quality=saved.quality;
    for(const k of ['sound','reduced','read'])if(typeof saved[k]==='boolean')a[k]=saved[k];
    for(let i=0;i<=a.won&&i<8;i++){
      const s=saved.stops?.[i],l=levels[i];
      if(validStop(l,s))a.stops[i]={at:s.at,k:s.k,t:s.t,r:s.r,bits:s.bits};
    }
  }catch{}
  return a;
}
function tickMarks(){
  let html='';
  for(let i=-12;i<=12;i++){
    const a=i*.101,n=i%4===0?9:4;
    html+='<path d="M'+(62+56*sin(a))+' '+(64-56*cos(a))+'l'+(-n*sin(a))+' '+(n*cos(a))+'" stroke="#fff0c6" stroke-width="'+(n>5?1.7:1)+'" opacity="'+(n>5?.94:.54)+'"/>';
  }
  return html;
}
function gems(n){return Array.from({length:8},(_,i)=>'<i class="gem'+(i<n?' on':'')+'"></i>').join('');}
class Voyage{
  constructor(){
    this.profile=loadProfile();this.music=new TideSound();this.music.enabled=this.profile.sound;
    this.installWorld();this.M=models();
    this.time=0;this.flares=[];this.last=0;this.lastDraw=0;this.autoLow=!!this.renderer.cpu;this.slow=!!this.renderer.cpu;
    this.timing=[];this.history=[];this.modal=null;this.storageError=false;
    this.hintAt=null;this.hover=null;this.focus=null;
    this.mode='title';this.endTime=0;
    for(const b of document.querySelectorAll('[data-icon]'))b.innerHTML=icon(b.dataset.icon);
    $('ticks').innerHTML=tickMarks();
    this.bind();this.load(0,'title');this.resize();this.refresh();
    requestAnimationFrame(t=>this.tick(t));
  }
  text(id){return words[id][this.profile.language];}
  line(k){return chapters[this.index][k*2+this.profile.language];}
  save(){
    try{localStorage.setItem(STORE,JSON.stringify(this.profile));}
    catch{this.storageError=true;}
  }
  checkpoint(){
    if(this.mode==='play'&&this.state.at!=='O'){
      this.profile.active=this.index;this.profile.stops[this.index]={...this.state};
    }
    this.save();
  }
  load(i,mode='play'){
    this.pending=null;this.drag=null;this.depth=null;this.hover=null;this.focus=null;this.hintAt=null;
    this.history=[];this.flares=[];this.note='';this.noteUntil=0;
    this.renderer.clear();this.index=i;this.l=levels[i];this.world=buildWorld(this.l,i);this.canReach=null;
    this.state=mode==='play'&&this.profile.stops[i]?{...this.profile.stops[i]}:state0(this.l);
    this.setView();this.facing=yaw(this.state.k)-.44;this.change(mode);
    if(mode==='play'){this.checkpoint();this.updateTargets();}
  }
  setView(){
    this.k=this.state.k;this.t=this.state.t;this.r=this.state.r;
    this.P=locations(this.l,this.r);
  }
  change(mode){
    this.mode=mode;document.body.dataset.mode=mode;
    $('mast').inert=mode==='pass';
    document.body.classList.toggle('night',mode!=='end'&&themeAt(this.index).night);
    this.depth=null;this.hintAt=null;this.focus=null;this.hover=null;
    $('waypoints').replaceChildren();
    if(mode==='end')this.endTime=0;
    if(this.w)this.backdrop();
    this.refresh();
    this.dirty=true;
  }
  flash(){
    if(this.profile.reduced)return;
    const c=$('wipe');c.classList.remove('anim');void c.offsetHeight;c.classList.add('anim');
  }
  get light(){
    return !!this.renderer.cpu||this.profile.quality===2||this.profile.quality===0&&this.autoLow;
  }
  resize(){
    const w=this.w=window.innerWidth||1,h=this.h=window.innerHeight||1,d=window.devicePixelRatio||1;
    const ratio=this.ratio=Math.min(2.25,Math.max(1,d),Math.sqrt(3600000/(w*h)));
    const r=this.light?Math.min(1.18,ratio,Math.sqrt(900000/(w*h))):ratio;
    for(const c of [$('sky'),$('effects'),$('world')]){
      const f=c===$('world')?r:ratio;c.width=Math.ceil(w*f);c.height=Math.ceil(h*f);
    }
    this.backdrop();this.depth=null;this.canReach=null;this.dirty=true;
    if(this.mode==='play'&&!this.moving())this.updateTargets();
  }
  backdrop(){
    this.palette=themeAt(this.mode==='end'?8:this.index);
    paintSea($('sky'),this.w,this.h,this.ratio,this.mode==='end'?8:this.index,this.mode);
  }
  moving(){return !!(this.pending||this.drag?.axis);}
  idle(){return this.mode==='play'&&!this.modal&&!this.pending&&!this.drag&&$('opener').hidden;}
  start(){
    this.music.wake();this.music.fx('tick');
    const index=this.profile.won===8&&!Object.keys(this.profile.stops).length?0:this.profile.active;
    this.load(index);
    if(!this.profile.read&&!this.profile.reduced){
      $('opener').hidden=false;
      this.storyTimeout=window.setTimeout(()=>this.skip(),3800);
    }else {this.profile.read=true;this.save();this.flash();}
  }
  skip(){
    if($('opener').hidden)return;
    clearTimeout(this.storyTimeout);$('opener').hidden=true;
    this.profile.read=true;this.save();this.flash();
  }
  title(){
    this.close();this.load(0,'title');this.flash();
  }
  complete(){
    const a=this.profile;
    a.won=Math.max(a.won,this.index+1);
    delete a.stops[this.index];
    a.active=has(a.stops,a.won)?a.won:Math.min(a.won,7);
    this.save();this.pending=null;this.change('pass');this.music.fx('win');
  }
  advance(){
    if(this.mode!=='pass')return;
    if(this.index===7){this.change('end');this.music.fx('join');}
    else this.load(this.index+1);
    this.flash();
  }
  refresh(){
    const p=this.profile,en=p.language===1,T=id=>this.text(id);
    document.documentElement.lang=en?'en':'zh-Hans';
    document.body.classList.toggle('still',p.reduced);
    for(const e of document.querySelectorAll('[data-t]'))e.textContent=T(e.dataset.t);
    for(const e of document.querySelectorAll('[data-label]'))label(e.id,T(e.dataset.label));
    $('world').setAttribute('aria-label',en?'Tide station · 3D':'量潮台 · 3D');
    $('lang').textContent=en?'中':'EN';label('lang',en?'简体中文':'English');
    $('sound').innerHTML=icon(p.sound?'sound':'off');label('sound',T(p.sound?'mute':'unmute'));
    $('sound').setAttribute('aria-pressed',String(p.sound));
    $('coverProgress').innerHTML=gems(p.won);$('coverProgress').setAttribute('aria-label',p.won+' / 8');
    $('startText').textContent=T(p.won===8&&!Object.keys(p.stops).length?'replay':p.won||p.read?'resume':'start');
    $('stationNo').textContent=two(this.index+1)+' / 08';
    $('stationSig').textContent=en?'TIDE STATION':chapters[this.index][1];
    $('station').textContent=this.line(0);
    $('motion').checked=p.reduced;
    document.title=en?'PARALLAX · 失重回廊':'失重回廊 · PARALLAX';
    $('letterHead').textContent=T('fragment')+'   ·   '+roman[this.index];
    $('letterBody').textContent=this.line(2);
    $('nextText').textContent=T(this.index===7?'last':'next');$('collected').innerHTML=gems(this.index+1);
    this.controls();
    if(this.modal)this.sheet();
  }
  get stationReady(){
    return !this.pending&&this.mode==='play'&&this.l.switches.includes(this.state.at);
  }
  hintDefault(){
    const s=this.state,l=this.l,T=id=>this.text(id);
    if(this.storageError&&!this.warned){this.warned=true;return T('noSave');}
    if(this.music.failed&&!this.musicWarned){this.musicWarned=true;return T('noSound');}
    if(s.at===l.sundial?.[0]&&!(s.bits&2))return T('dial');
    if(l.switches.includes(s.at))return T('onPivot');
    const P=locations(l,s.r),routes=paths(l,s);
    if(l.edges.some(e=>e.u&&routes[e.a]&&routes[e.b]&&seam(l,P,e,s.k,s.t,s.r).aligned))return T('bridge');
    if(routes.O&&this.index===0)return T('walk');
    return this.line(1);
  }
  controls(){
    const s=this.state,T=id=>this.text(id);
    $('tilt').hidden=!this.l.tilt;$('tilt').classList.toggle('high',!!s.t);
    label('tilt',T(s.t?'tiltLow':'tiltHigh'));
    $('pivot').hidden=!this.stationReady;
    $('bearing').textContent=T('bearing')[mod(s.k,4)];
    $('elevation').textContent=this.l.tilt?T(s.t?'up':'down'):(this.profile.language?'TURN':'转 向');
    $('undo').disabled=!this.history.length;
    $('notice').textContent=this.note||this.hintDefault();
    const task=(name,svg,b)=>'<span class="quest'+(s.bits&b?' got':'')+'">'+icon(s.bits&b?'check':svg)+T(name)+'</span>';
    $('tasks').innerHTML=(this.l.key?task('recovered','seal',1):'')+(this.l.sundial?task('catch','sun',2):'');
    this.dirty=true;
  }
  tell(message,seconds=3.6,id=null){
    this.note=message;this.noteUntil=performance.now()+seconds*1000;this.hintAt=id;
    $('notice').textContent=message;$('notice').classList.remove('pop');void $('notice').offsetWidth;$('notice').classList.add('pop');
    this.dirty=true;
  }
  cleanNote(){this.note='';this.hintAt=null;this.noteUntil=0;this.controls();}
  flare(xy,fail=false){
    if(!this.profile.reduced)this.flares.push({at:xy,fail,time:performance.now(),duration:fail?400:950});
    this.dirty=true;
  }
  sheet(){
    const atlas=this.modal==='atlas',T=id=>this.text(id),p=this.profile;
    $('sheetTitle').textContent=T(atlas?'mapHead':'guide');
    $('atlasBody').hidden=!atlas;$('guideBody').hidden=atlas;
    $('returnTitle').hidden=this.mode==='title';
    if(atlas){
      $('stations').replaceChildren();
      levels.forEach((l,i)=>{
        const b=document.createElement('button');b.disabled=i>p.won;
        b.className='station'+(this.mode==='play'&&i===this.index?' chosen':'');
        b.innerHTML='<small>'+two(i+1)+'</small><b>'+chapters[i][p.language]+'</b>'+(i<p.won?icon('check'):'');
        b.addEventListener('click',()=>{if(i>p.won)return;this.music.wake();this.close();this.load(i);this.flash();});
        $('stations').append(b);
      });
      $('archive').textContent=p.won+' / 8   ·   '+T('done')+(p.won?'　'+T('any'):'');
      $('codeCaption').textContent=(this.storageError?T('noSave')+' ':'')+T('codeHelp');
      $('ticket').value=ticket(p.won,p.active,p.stops[p.active]||state0(levels[p.active]));
      $('ticket').setAttribute('aria-label',T('passport'));$('codeError').hidden=true;
      $('passport').open=false;$('mail').open=false;$('mail').hidden=!p.won;
      $('fragments').innerHTML=chapters.slice(0,p.won).map((line,j)=>'<p><small>'+roman[j]+'　'+line[p.language]+'</small>'+line[4+p.language]+'</p>').join('');
    }else{
      $('lessons').innerHTML=T('instructions').map(([title,line])=>'<p><b>'+title+'</b>'+line+'</p>').join('');
      $('quality').innerHTML=T('qualities').map((word,i)=>'<option value="'+i+'">'+word+'</option>').join('');
      $('quality').value=p.quality;$('quality').setAttribute('aria-label',T('quality'));
    }
  }
  open(name){
    if(this.pending||this.drag||this.mode==='pass')return;
    this.modal=name;this.priorFocus=document.activeElement;
    this.sheet();$('veil').hidden=false;$('sheet').scrollTop=0;$('close').focus({preventScroll:true});
    this.music.fx('tick');
  }
  close(){
    if(!this.modal)return;
    this.modal=null;$('veil').hidden=true;this.dirty=true;
    if(this.priorFocus?.isConnected)this.priorFocus.focus({preventScroll:true});
  }
  makeCamera(){
    return cameraFor(this.l,this.world,this.P,this.k,this.t,this.w,this.h,this.mode,this.time);
  }
  updateTargets(){
    if(!this.w||this.mode!=='play')return;
    const cam=this.cam=this.makeCamera(),s=this.state,l=this.l;
    const key=[s.k,s.r,s.t,this.w,this.h].join('_');
    const buffer=this.depth?.key===key?this.depth.depth:null;
    this.depth=targets(l,this.world,this.P,s,cam,buffer);
    this.depth.key=key;
    const root=$('waypoints');root.replaceChildren();
    for(const target of this.depth.out){
      const id=target.id,active=s.at===id&&l.switches.includes(id);
      if(!target.reachable||id===s.at&&!active)continue;
      const b=document.createElement('button');
      b.setAttribute('aria-label',this.text(active?'arm':id==='O'?'goal':id===l.key?'seal':id===l.sundial?.[0]?'gnomon':l.switches.includes(id)?'pivot':'mark')+' '+id);
      b.dataset.node=id;
      b.style.left=target.hit.x+'px';b.style.top=target.hit.y+'px';
      b.onclick=()=>this.destination(id);b.onfocus=()=>{this.focus=id;this.dirty=true;};
      b.onblur=()=>{this.focus=null;this.dirty=true;};
      root.append(b);
    }
    this.dirty=true;
  }
  record(){
    this.history.push({...this.state,face:this.facing});
    if(this.history.length>120)this.history.shift();
    this.cleanNote();
  }
  rewind(reset){
    if(this.mode!=='play'||this.modal||this.drag)return;
    const s=reset?state0(this.l):this.history.pop();
    if(!s)return;
    this.pending=null;
    if(reset)this.history=[];
    this.facing=s.face??yaw(s.k)-.44;delete s.face;
    this.state=s;this.flares=[];this.setView();this.checkpoint();
    this.cleanNote();this.updateTargets();this.music.fx('tick');if(reset)this.flash();
  }
  shift(kind,target,snap=false){
    if(!this.idle())return;
    const s=this.state,l=this.l;
    if(kind==='r'&&!l.switches.includes(s.at)||kind==='t'&&!l.tilt)return;
    if(kind!=='k')target=clamp(target,0,1);
    const next=kind==='k'?mod(target,4):target;
    if(next===s[kind]&&!snap)return;
    if(next!==s[kind])this.record();
    this.pending={kind,target,next,from:this[kind],elapsed:0,duration:this.profile.reduced?.045:snap?.255:kind==='r'?.535:.474};
    this.controls();this.music.fx(kind==='r'?'shift':'tick');
  }
  destination(id){
    if(!this.idle()||!id||!this.depth)return;
    const s=this.state,l=this.l;
    if(!this.depth.out.some(q=>q.id===id))return;
    if(id===s.at){
      if(l.switches.includes(id))this.shift('r',1-s.r);
      else if(l.sundial?.[0]===id&&!(s.bits&2))this.tell(this.text('dial'));
      else this.tell(this.hintDefault(),2);
      return;
    }
    const route=paths(l,s)[id];
    if(!route){
      let reason='far';
      if(id==='O'||l.edges.some(e=>e.lock&&e.b===id)){
        if(l.key&&!(s.bits&1))reason='locked';
        else if(l.sundial&&!(s.bits&2))reason='locked2';
      }
      this.tell(this.text(reason),2.7);this.flare(this.cam.xy(this.P[id]),true);return;
    }
    this.record();this.music.fx('foot');
    this.flare(this.cam.xy(dy(this.P[id],walkHeight(l,id))));
    this.pending={kind:'walk',route:[...route],elapsed:0,duration:this.profile.reduced?.076:.305};
    this.controls();this.hover=null;
  }
  latch(){
    const bits=this.state.bits;
    this.state=land(this.l,this.state);
    if(bits===this.state.bits)return;
    this.flare(this.cam.xy(this.P[this.state.at]));this.music.fx('join');
    this.tell(this.text((bits^this.state.bits)&2?'shadow':'key'),3.6);
  }
  progress(delta){
    const a=this.pending;
    if(!a)return;
    a.elapsed+=delta;
    const t=clamp(a.elapsed/a.duration);
    if(a.kind==='walk'){
      if(t<1)return;
      const id=a.route.shift();
      this.facing=crossing(this.l,this.P,this.state.at,id,1,this.r).a;
      this.state={...this.state,at:id};this.latch();this.music.fx('foot');
      if(id==='O'){
        this.pending={kind:'win',elapsed:0,duration:this.profile.reduced?.092:.91};
        this.flare(this.cam.xy(dy(this.P.O,.97)));return;
      }
      if(a.route.length){a.elapsed=Math.min(.055,a.elapsed-a.duration);return;}
    }else if(a.kind==='win'){
      if(t>=1)this.complete();
      return;
    }else{
      this[a.kind]=mix(a.from,a.target,ease(t));
      if(a.kind==='r')this.P=locations(this.l,this.r);
      if(t<1)return;
      this.state={...this.state,[a.kind]:a.next};this.setView();this.latch();
      if(this.l.edges.some(e=>e.u&&!(e.lock&~this.state.bits)&&seam(this.l,this.P,e,this.k,this.t,this.r).aligned))this.music.fx('join');
    }
    this.pending=null;this.checkpoint();this.controls();this.updateTargets();
  }
  suggest(){
    if(!this.idle())return;
    const s=this.state,l=this.l,T=id=>this.text(id),vs=this.depth.out;
    const visible=id=>vs.some(n=>n.id===id&&n.reachable&&pick(this.depth,this.cam,n.hit.x,n.hit.y,s.at)===id);
    if(!this.canReach)this.canReach=poseVisibility(l,this.world,this.w,this.h);
    const next=nextHint(l,s,visible,(a,action,b)=>action!=='go'||(a===s?visible(b.at):this.canReach(a,action,b)));
    if(!next){this.tell(this.hintDefault());return;}
    if(next.action==='go'){
      this.tell(T('point'),7,next.at);
    }else if(next.action==='arm')this.tell(T('hintTwist'),6,s.at);
    else if(next.action==='tilt')this.tell(T(next.t?'tiltHigh':'tiltLow'),6);
    else this.tell(T('hintTurn')+T('bearing')[next.k]+(this.profile.language?'':' 方向'),6);
    this.music.fx('tick');
  }
  pointerDown(e){
    if(!e.isPrimary){
      if(e.pointerType==='touch')this.cancelGesture();
      return;
    }
    if(!this.idle()||e.button!==0)return;
    this.music.wake();
    this.drag={x:e.clientX,y:e.clientY,id:e.pointerId,axis:null,element:e.currentTarget,k:this.k,t:this.t};
    e.currentTarget.setPointerCapture(e.pointerId);this.hover=null;
  }
  pointerMove(e){
    const d=this.drag;
    if(!d){
      if(e.pointerType==='mouse'&&this.idle()&&this.depth){
        const hit=pick(this.depth,this.cam,e.clientX,e.clientY,this.state.at);
        if(this.hover!==hit){this.hover=hit;$('world').style.cursor=hit?'pointer':'grab';this.dirty=true;}
      }
      return;
    }
    if(e.pointerId!==d.id)return;
    const x=e.clientX-d.x,y=e.clientY-d.y;
    if(!d.axis&&Math.hypot(x,y)>8){
      d.axis=abs(y)>abs(x)*1.22?(this.l.tilt?'t':'cancel'):'k';
      this.cleanNote();
    }
    if(d.axis==='k')this.k=d.k-clamp(x/clamp(this.w*.283,106,237),-1.75,1.75);
    if(d.axis==='t')this.t=clamp(d.t-y/clamp(this.h*.175,83,155));
    if(d.axis)this.dirty=true;
  }
  cancelGesture(){
    if(this.drag)this.pointerUp({pointerId:this.drag.id},true);
  }
  pointerUp(e,cancel=false){
    const d=this.drag;
    if(!d||d.id!==e.pointerId)return;
    if(!cancel)this.pointerMove(e);
    this.drag=null;
    if(d.element.hasPointerCapture(d.id))d.element.releasePointerCapture(d.id);
    if(cancel||d.axis==='cancel'){
      this.setView();
      if(!this.depth)this.updateTargets();
      this.dirty=true;return;
    }
    const x=e.clientX-d.x,y=e.clientY-d.y;
    if(d.axis==='k'){
      const shift=abs(x)<24?0:Math.sign(-x)*clamp(Math.round(abs(this.k-d.k)),1,2);
      this.shift('k',d.k+shift,true);
    }else if(d.axis==='t'){
      this.shift('t',abs(y)<25?d.t:y<0?1:0,true);
    }else if(d.element===$('world')&&this.depth){
      const id=pick(this.depth,this.cam,e.clientX,e.clientY,this.state.at);
      if(id)this.destination(id);
      else this.flare([e.clientX,e.clientY],true);
    }
  }
  bindSurface(c){
    c.addEventListener('pointerdown',e=>this.pointerDown(e));
    c.addEventListener('pointermove',e=>this.pointerMove(e));
    c.addEventListener('pointerup',e=>this.pointerUp(e));
    c.addEventListener('pointercancel',e=>this.pointerUp(e,true));
    c.addEventListener('lostpointercapture',e=>this.pointerUp(e,true));
    c.addEventListener('contextmenu',e=>e.preventDefault());
  }
  installWorld(){
    const c=$('world');
    // A canvas that acquired WebGL cannot be reused for a 2D context. Keep
    // the voyage and inputs intact even if shader setup or recovery fails.
    const paper=()=>{
      if(c!==$('world'))return;
      if(this.drag?.element===c){this.drag=null;this.setView();}
      const next=c.cloneNode(false);c.replaceWith(next);
      this.renderer=new Projector(next,true);
      this.autoLow=this.slow=true;this.bindSurface(next);
      if(this.w)this.resize();
    };
    try{this.renderer=new Projector(c);}catch{paper();return;}
    this.bindSurface(c);
    if(!this.renderer.gl)return;
    let fallback;
    c.addEventListener('webglcontextlost',e=>{
      e.preventDefault();fallback=window.setTimeout(paper,1600);
    });
    c.addEventListener('webglcontextrestored',()=>{
      clearTimeout(fallback);
      if(c!==$('world'))return;
      try{this.renderer=new Projector(c);}catch{paper();return;}
      this.resize();
    });
  }
  bind(){
    const click=(id,fun)=>$(id).addEventListener('click',fun);
    click('lang',()=>{this.profile.language=1-this.profile.language;this.note='';this.hintAt=null;this.refresh();this.save();if(this.idle())this.updateTargets();});
    click('sound',()=>{this.profile.sound=!this.profile.sound;this.music.set(this.profile.sound);this.refresh();this.save();});
    $('ticket').addEventListener('focus',()=>{$('ticket').select();});
    $('ticket').addEventListener('input',()=>{$('codeError').hidden=true;});
    click('restore',()=>{
      const record=readTicket($('ticket').value);
      if(!record){$('codeError').hidden=false;return;}
      const p=this.profile;p.won=Math.max(p.won,record.won);p.active=record.index;
      p.stops[record.index]=record.stop;p.read=true;this.music.wake();
      this.close();this.load(record.index);this.flash();
    });
    click('guide',()=>this.open('guide'));click('map',()=>this.open('atlas'));click('endMap',()=>this.open('atlas'));
    click('close',()=>this.close());click('veil',e=>{if(e.target===$('veil'))this.close();});
    click('homeEnd',()=>this.title());click('returnTitle',()=>this.title());
    click('start',()=>this.start());click('opener',()=>this.skip());click('continue',()=>this.advance());
    click('turnLeft',()=>this.shift('k',this.state.k-1));click('turnRight',()=>this.shift('k',this.state.k+1));
    click('pivot',()=>this.shift('r',1-this.state.r));click('tilt',()=>this.shift('t',1-this.state.t));
    click('undo',()=>this.rewind(false));click('reset',()=>this.rewind(true));click('hint',()=>this.suggest());
    $('motion').onchange=()=>{this.profile.reduced=$('motion').checked;this.refresh();this.save();};
    $('quality').onchange=()=>{this.profile.quality=Number($('quality').value);this.resize();this.save();};
    this.bindSurface($('wheel'));
    document.addEventListener('keydown',e=>this.key(e));
    window.addEventListener('resize',()=>{this.cancelGesture();this.resize();});
    window.addEventListener('blur',()=>this.cancelGesture());
    document.addEventListener('visibilitychange',()=>{
      this.last=0;
      if(document.hidden){this.cancelGesture();this.music.ctx?.suspend().catch(()=>{});}
      else if(this.music.ctx&&this.music.enabled)this.music.wake();
    });
  }
  key(e){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const key=e.key.toLowerCase();
    if(this.modal){
      if(key==='escape')this.close();
      if(key==='tab'){
        const all=[...$('sheet').querySelectorAll('button:not(:disabled), input, select, summary')].filter(b=>b.getClientRects().length);
        if(e.shiftKey&&document.activeElement===all[0]){all.at(-1)?.focus();e.preventDefault();}
        else if(!e.shiftKey&&document.activeElement===all.at(-1)){all[0]?.focus();e.preventDefault();}
      }
      return;
    }
    if(!$('opener').hidden){this.skip();e.preventDefault();return;}
    if(key==='m'){$('sound').click();return;}
    if(e.repeat)return;
    if((key==='enter'||key===' ')&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.getClientRects().length)return;
    if(this.mode==='title'&&key==='enter'){this.start();return;}
    if(this.mode==='pass'&&(key==='enter'||key===' ')){this.advance();return;}
    if(this.mode!=='play')return;
    const buttons={arrowleft:'turnLeft',arrowright:'turnRight',' ':'pivot',r:'reset',u:'undo',h:'hint',escape:'map','?':'guide'};
    if(key==='arrowup'||key==='arrowdown'){e.preventDefault();this.shift('t',key==='arrowup'?1:0);return;}
    if(buttons[key]){e.preventDefault();$(buttons[key]).click();}
  }
  pose(){
    const a=this.pending,s=this.state,l=this.l;
    if(a?.kind==='walk')return crossing(l,this.P,s.at,a.route[0],clamp(a.elapsed/a.duration),this.r);
    const p=dy(this.P[s.at],walkHeight(l,s.at)),still=this.profile.reduced;
    if(a?.kind==='win'){
      const t=ease(clamp(a.elapsed/a.duration));
      return {p:dy(p,t*.927),size:1-t,a:this.facing+PI*t,glow:t};
    }
    const face=this.mode==='title'?yaw(this.k)-.451:this.facing;
    return {p:dy(p,still?0:.008*sin(this.time*3)),size:1,a:face+(still?0:.082*sin(this.time*1.6)),idle:true};
  }
  render(){
    if(this.mode==='title'){
      this.k=this.profile.reduced||this.slow?.031:.02+.134*sin(this.time*.21);
      this.t=0;this.r=0;this.P=locations(this.l,0);
    }
    const cam=this.cam=this.makeCamera(),pose=this.pose();
    const scene=this.mode==='end'?finalScene(this.M,cam,this.time):drawList(this.l,this.world,this.M,this.P,this.state,cam,pose,this.time,this.mode,this.r);
    if(!this.slow||this.dirty||this.moving()||this.mode==='end'){
      this.renderer.draw(scene.out,cam,this.palette,this.light);
    }
    overlay($('effects').getContext('2d'),this,cam,scene,this.P,pose,this.time);
    const offset=mod(this.k-this.state.k+2,4)-2;
    $('needle').style.transform='rotate('+clamp(offset*47,-62,62)+'deg)';
    this.dirty=false;
  }
  tick(now){
    requestAnimationFrame(t=>this.tick(t));
    const elapsed=now-(this.lastDraw||now-100);
    if(this.note&&now>=this.noteUntil)this.cleanNote();
    if(document.hidden)return;
    const moving=this.moving(),stopped=this.modal||this.mode==='pass'||this.profile.reduced;
    if(!this.dirty&&!moving&&(!this.flares.length&&stopped||elapsed<(this.slow?133:this.light?64:40)))return;
    const dt=this.last?clamp((now-this.last)*.001,0,.28):0;
    this.last=this.lastDraw=now;
    if(!this.profile.reduced)this.time+=dt;
    if(this.mode==='end')this.endTime=this.profile.reduced?5:this.endTime+dt;
    if(this.pending)this.progress(dt);
    if(!this.light&&this.profile.quality===0&&!stopped&&!moving&&elapsed<2500){
      this.timing.push(elapsed);
      if(this.timing.length===8){
        const avg=this.timing.reduce((a,b)=>a+b,0)/8;
        if(avg>86){this.autoLow=true;this.slow=avg>135;this.resize();}
        this.timing=[];
      }
    }
    this.render();
  }
}
new Voyage();
