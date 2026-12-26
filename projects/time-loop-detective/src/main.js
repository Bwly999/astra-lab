import {recordLens} from './director.js'
import {study} from './schematic.js'
import {archives} from './dossier.js'
import {planTrail} from './tracking.js'
import {createWorld} from './world.js'
import {pose} from './rig.js'
import {titleFrame,filmFrame,lengths} from './reel.js'
import {facts,factIds,assess} from './evidence.js'
import {cast,bio,clamp,timecode,subtitleAt} from './score.js'
import {views,viewName,freshLens,aimLens,exposure,touched} from './lenses.js'
import {save,blank,restore,snapshot,exportNotes,readNotes} from './journal.js'
import {Foley} from './sound.js'
import {icon} from './icons.js'
import {$,$$,toast,screen,decorate} from './chrome.js'
import * as sheets from './sheets.js'

const canvas=$('#film')
let data=restore()
const s={mode:'menu',t:0,playing:false,dir:1,rate:1,lens:freshLens('hall'),clip:null,index:0,
  dirty:true,resize:true,chapter:0,tier:0,persist:true,overlay:null,resumePlay:false,
  rolling:0,lastCut:-1,markers:new Map(),dragging:false,elapsed:0,eco:false}
const audio=new Foley(data.options.audio)
let w,incoming=null
let lastRender=-1,prev=performance.now(),avg=24,frames=0
let deckMeta='',captionKey='',tipKey='',filmDelay=0

function saveGame(){
  const success=save(data)
  if(!success&&s.persist)toast('浏览器限制本地存储，本次调查仍可继续。',3600)
  s.persist=success
}
function badges(){
  $('#total').textContent=Object.keys(data.notes).length
  $('#solved').textContent=data.sealed.filter(Boolean).length+'/3'
  $('#pinFlags').innerHTML=[
    ...Object.values(data.notes).map(r=>'<i class="pic" style="left:'+r.t/3+'%"></i>'),
    ...data.pins.map(r=>'<i style="left:'+r.t/3+'%"></i>')
  ].join('')
  $('#resume').hidden=!data.rounds
  for(const el of $$('.sound')){
    el.innerHTML=icon(data.options.audio?'volume':'mute')
    el.setAttribute('aria-label',data.options.audio?'关闭音效':'开启音效')
  }
}
function close(continuePlay=false){
  $('#overlay').hidden=true
  $('#panel').replaceChildren()
  s.overlay=null;incoming=null
  if(continuePlay&&s.resumePlay&&s.mode==='field')setPlay(true)
  s.resumePlay=false;prev=performance.now()
}
function popup(name,draw){
  if(!s.overlay){s.resumePlay=s.playing;if(s.playing)setPlay(false)}
  s.overlay=name
  draw()
}
function dirtySize(){s.dirty=s.resize=true}
function size(){
  const q=data.options.quality
  const scale=q==='sharp'?2:q==='eco'?.77:s.eco?(s.mode==='field'&&!s.playing?1.3:.72):1.56
  w.resize(scale)
  s.resize=false
}
function iris(a){
  $('#iris').style.opacity=String(a)
}
function mode(name){
  close();s.mode=name;s.playing=false;s.clip=null;s.rolling=0;s.lastCut=-1
  $('#toast').hidden=true;screen(name);dirtySize();iris(0)
  s.elapsed=0;prev=performance.now();lastRender=-1
  tipKey=captionKey=deckMeta=''
}
function startRoll(name){
  mode(name)
  $('#shotName').textContent=({opening:'第七邮厅   /   封馆之夜',reveal:'还原现场   /   最后一班',return:'蜡筒回声   /   07',seal:'验信清册   /   07'})[name]
  $('#shotDate').textContent='';$('#shotText').textContent=''
  filmDelay=.04
}
function enter(resume=false){
  mode('field')
  if(!resume||!data.rounds)data.rounds++
  s.t=0;s.dir=1;s.rate=1
  s.lens=freshLens(data.notes.jewel?'hall':'bird')
  s.chapter=Math.max(0,data.sealed.findIndex(v=>!v));s.helpChapter=s.chapter
  if(!data.notes.jewel)data.guide=0
  badges();syncDeck();saveGame()
}
function endRoll(){
  const end=s.mode
  if(end==='opening'){enter();return}
  if(end==='reveal'){
    mode('field');s.t=300;s.lens=freshLens('clock')
    popup('choice',sheets.truthChoice);return
  }
  if(!['return','seal'].includes(end))return
  if(!data.ends.includes(end))data.ends.push(end)
  saveGame();mode('field')
  s.t=300;s.lens=freshLens('hall')
  popup('ending',()=>sheets.epilogue(data,end))
}
function roll(dt){
  if(s.rolling>=lengths[s.mode]){endRoll();return}
  if(filmDelay>0)filmDelay-=dt
  else s.rolling+=dt
  const k=filmFrame(w,s.mode,s.rolling,data.options.fx)
  if(k.index!==s.lastCut){
    s.lastCut=k.index;$('#shotDate').textContent=k.stamp;$('#shotText').textContent=k.line
    audio.fx(k.sound)
  }
  $('#filmtrack').style.setProperty('--progress',(s.rolling/lengths[s.mode]*100)+'%')
  iris(data.options.fx&&!(k.index===0&&k.u<.5)?k.fade*.89:0)
}
function setPlay(value){
  if(value){
    if(s.dir>0&&s.t>=300){
      s.t=0;data.rounds++;saveGame()
      toast('第 '+data.rounds+' 轮 · 手记已保留')
    }else if(s.dir<0&&s.t<=0)s.t=300
  }
  if(s.playing!==value&&s.eco)dirtySize()
  s.playing=value;if(value)s.dirty=true
  prev=performance.now()
  if(s.mode==='field')syncDeck()
}
function seek(time,stop=true){
  s.clip=null
  if(stop)setPlay(false)
  s.t=clamp(time,0,300);s.dirty=true
  if(s.mode==='field')syncDeck()
}
function go(lens,t,again=false){
  const resume=s.resumePlay
  close()
  if(lens){s.lens=typeof lens==='string'?freshLens(lens):{...lens};s.inspect=null}
  if(t!=null)seek(t)
  if(resume&&again)setPlay(true)
  deckMeta='';s.dirty=true;syncDeck()
}
function replay(record,halfRate=true){
  go(record.lens,record.t-5)
  s.clip={from:s.t,to:Math.min(300,record.t+5)}
  s.dir=1;s.rate=halfRate?.5:1;setPlay(true)
}
function actionIcon(selector,key,label){
  const el=$(selector);el.innerHTML=icon(key)
  el.setAttribute('aria-label',label);el.title=label
}
function syncDeck(){
  const id=s.lens.id,stamp=timecode(s.t,true)
  if(!s.dragging)$('#time').value=s.t
  $('#played').style.width=s.t/3+'%'
  $('#clock').innerHTML=stamp.slice(0,8)+'<small>'+stamp.slice(8)+'</small>'
  let left=Math.max(0,Math.ceil(300-s.t))
  $('#remaining').textContent=s.t===300?'整点 · 钟巢开启':'距封馆 '+String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
  const current=recordLens(s.lens,s.t).id
  let seq=[id,current,s.playing,s.dir,s.rate,s.clip?.to].join(',')
  if(seq!==deckMeta){
    deckMeta=seq
    let index=Object.keys(views).indexOf(id)
    $('.lensindex').textContent=id==='director'?'映':index>=0?String(index+1).padStart(2,'0'):'◎'
    $('#camName').textContent=viewName(current)
    $('#rate').textContent=s.rate+'×'
    actionIcon('.play',s.playing?'pause':'play',s.playing?'暂停':'播放')
    actionIcon('.dir',s.dir===1?'backward':'forward',s.dir===1?'倒放':'正放')
    $('.dir').classList.toggle('active',s.dir===-1)
  }
  $('#clipStatus').hidden=!s.clip
  if(s.clip)$('#clipStatus').textContent='片段重播   '+timecode(s.clip.from)+' — '+timecode(s.clip.to)
  const event=data.options.dialogue?subtitleAt(s.t):null
  const key=event?.[0]??-1
  if(key!==captionKey){
    captionKey=key
    if(event){
      let who=bio[event[2]]
      $('#speech').innerHTML=(who?'<small style="color:'+who.color+'">'+who.name+'</small>':'')+event[3]
    }
  }
  guide()
  $('#speech').hidden=!event||!$('#guide').hidden
}
function guide(){
  let text=''
  if(s.t>=300&&!s.playing)text='封馆钟响。进入下一轮，手记会保留。 <button data-do="cycle">再来一次 '+icon('restart',15)+'</button>'
  else if(data.options.assist&&!s.playing&&!s.clip){
    if(!data.notes.jewel&&s.t<5&&s.lens.id==='bird')text='<span>第一张照片</span>　点铜燕胸前的'+(data.options.markers?'金色框':'红菱晶')+'，记住它的标记。'
    else if(data.guide===1&&s.t<17)text='拖动下方时间轴，或切到西侧柜台看局长翻开清册。<button data-do="guide2">试试切镜头 '+icon('next',14)+'</button>'
    else if(data.guide===2&&s.lens.id==='book'&&s.t<17)text='按播放，或把时间拖到 <span>20:55:25</span>，再看清册。'
    else if(data.guide===3)text='下一步由你调查。难找的时刻，可以从「提示」或声迹索引入手。<button data-do="guideOff">知道了</button>'
  }
  if(text!==tipKey){tipKey=text;$('#guide').innerHTML=text}
  $('#guide').hidden=!text
}
function mark(f){
  const visible=new Map()
  const width=canvas.clientWidth,height=canvas.clientHeight
  for(let [id,clue] of Object.entries(facts)){
    let p=exposure(w,clue,f)
    if(!p||p.y*height<52||p.y*height>height-23||p.x*width<12||p.x*width>width-12)continue
    visible.set(id,p)
  }
  for(const [id,p] of visible){
    const el=$('[data-id="'+id+'"]')
    el.hidden=!data.options.markers;el.style.left=p.x*width+'px';el.style.top=p.y*height+'px'
    el.classList.toggle('found',!!data.notes[id])
    el.setAttribute('aria-label',data.notes[id]?'复查 '+facts[id].title:'拍下现场细节')
  }
  for(const id of s.markers.keys())if(!visible.has(id))$('[data-id="'+id+'"]').hidden=true
  s.markers=visible
}
function fieldDraw(){
  const f=pose(w,s.t)
  if(!data.options.fx)w.uniforms.shutter.value=0
  aimLens(w,s.lens,f);w.draw(s.t,s.playing);mark(f);syncDeck()
  $('#planOverlay').hidden=s.lens.id!=='plan'
  if(s.lens.id==='plan')planTrail($('#planOverlay'),w,f,s.inspect)
  s.dirty=false
  return f
}
function tick(now){
  requestAnimationFrame(tick)
  if(!w||document.hidden)return
  if(s.resize){size();s.dirty=true}
  if(!s.dirty&&(s.playing||s.mode!=='field')&&!w.ready())return
  const dt=clamp((now-prev)*.001,0,1.15);prev=now
  if(!s.overlay){
    s.elapsed+=dt
    if(s.mode==='field'){
      if(s.playing&&!s.dragging){
        const prevTime=s.t
        s.t=clamp(s.t+dt*s.rate*s.dir,s.clip?.from??0,s.clip?.to??300)
        audio.follow(prevTime,s.t)
        if(s.clip&&(s.t===s.clip.from&&s.dir<0||s.t===s.clip.to&&s.dir>0)){s.clip=null;setPlay(false);toast('片段结束')}
        else if(s.t>=300&&s.dir>0||s.t<=0&&s.dir<0){setPlay(false);if(s.t<=0)s.dir=1}
        s.dirty=true
      }
      if(!s.dirty)return
    }else if(s.mode==='menu'){
      if(!s.dirty&&(!data.options.fx||now-lastRender<1000/24))return
    }
  }else if(!s.dirty)return
  if(s.mode==='field')fieldDraw()
  else if(s.mode==='menu')titleFrame(w,s.elapsed,data.options.fx)
  else {const prior=s.mode;roll(dt);if(prior!==s.mode)return}
  s.dirty=false
  if(s.playing||s.mode!=='field'){
    if(lastRender>0&&now-lastRender>0&&now-lastRender<1500){
      avg=.86*avg+.14*(now-lastRender)
      frames++
    }
    if(frames>4&&avg>82&&!s.eco&&data.options.quality==='auto'){s.eco=true;dirtySize()}
  }
  lastRender=now
}
function capture(id){
  const f=fieldDraw(),point=exposure(w,facts[id],f)
  if(!point){toast('目标已离开画面。倒回几秒，或换个角度。');return}
  setPlay(false)
  const fresh=!data.notes[id]
  if(fresh){
    data.notes[id]={t:s.t,lens:{...recordLens(s.lens,s.t)},aspect:w.camera.aspect,img:snapshot(canvas,point)}
    if(id==='jewel'&&Object.keys(data.notes).length===1)data.guide=1
    else if(data.guide<3)data.guide=3
    saveGame();audio.fx('shutter');badges();s.dirty=true
  }
  popup('read',()=>sheets.readSheet(id,data.notes[id],'close',fresh))
}
function pin(){
  if(data.pins.length>=24){toast('已有 24 个书签，请先移除一个。');return}
  if(data.pins.some(p=>Math.abs(p.t-s.t)<.05&&p.lens.id===s.lens.id)){toast('这个时刻已经标记过了。');return}
  fieldDraw()
  data.pins.push({t:s.t,lens:{...s.lens},aspect:w.camera.aspect,img:snapshot(canvas)})
  saveGame();badges();audio.fx('engage');toast('已标记 '+timecode(s.t,true)+' · 在手记中重播')
  if(s.overlay==='pins')sheets.notesSheet(data,'pins')
}
function notes(tab='photos'){popup(tab,()=>sheets.notesSheet(data,tab))}
function board(message=''){popup('board',()=>sheets.deduction(data,s.chapter,s.t,message))}
function hint(i=s.chapter,tier=0){
  if(i<3)s.chapter=i
  s.helpChapter=i;s.tier=tier;popup('hint',()=>sheets.hints(data,i,tier))
}
function setOpt(key,v){
  data.options[key]=v
  if(key==='audio')audio.set(v)
  if(key==='quality'){s.eco=false;frames=0;avg=24;dirtySize()}
  saveGame();badges();s.dirty=true
}
function verify(){
  const i=s.chapter
  const message=assess(i,data.forms[i],data.notes)
  if(message){audio.fx('back');board(message);return}
  data.sealed[i]=true;audio.fx('engage')
  saveGame();badges();board()
}
function backup(){
  const url=URL.createObjectURL(new Blob([exportNotes(data)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download='Before-the-Bell-Notebook.json'
  document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),45000)
}
async function receive(file){
  if(!file)return
  if(file.size>8*1048576){toast('文件大于 8 MB，请检查手记。');return}
  try{
    const text=await file.text()
    if(s.overlay!=='info')return
    incoming=readNotes(text,w)
    popup('incoming',()=>sheets.confirmImport(incoming))
  }catch(e){
    incoming=null
    toast('未导入 · '+e.message,3600)
  }finally{s.dirty=true}
}
function act(key){
  if(!key||!w)return
  if(data.guide===3&&!s.overlay&&s.mode==='field'&&!['sound','info'].includes(key)){data.guide=4;guide()}
  audio.unlock()
  const [cmd,x,y]=key.split('-')
  if(cmd==='snap'){capture(x);return}
  if(cmd==='sound'){setOpt('audio',!data.options.audio);toast(data.options.audio?'环境音效已开启':'已静音');return}
  if(!['play','rate','earlier','later','pin','step'].includes(cmd))audio.fx('tap')
  switch(cmd){
    case 'home':mode('menu');badges();return
    case 'begin':startRoll('opening');return
    case 'resume':enter(true);return
    case 'skip':endRoll();return
    case 'close':close();return
    case 'info':incoming=null;popup('info',()=>sheets.infoSheet(data,s.persist,s.mode==='menu'));return
    case 'exportNotes':backup();return
    case 'loadNotes':$('#loadFile').click();return
    case 'replaceNotes':if(incoming){
      incoming.options=data.options;data=incoming;incoming=null
      enter(true);notes();toast('已导入手记')
    }return
    case 'eraseCheck':popup('erase',sheets.eraseConfirm);return
    case 'erase':{const opt=data.options;data=blank();data.options=opt;saveGame();mode('menu');badges();return}
    case 'play':setPlay(!s.playing);return
    case 'cycle':s.dir=1;s.clip=null;setPlay(true);return
    case 'director':if(data.sealed.every(Boolean)){
      s.rate=1;s.dir=1;data.guide=4
      go('director',0);setPlay(true)
      toast('整卷回放 · 可随时暂停或倒放',2400)
    }return
    case 'earlier':seek(s.t-5);return
    case 'later':seek(s.t+5);return
    case 'dir':s.dir*=-1;s.clip=null;setPlay(true);audio.fx('back');toast(s.dir<0?'倒放中':'正放中',950);return
    case 'speed':popup('rate',()=>sheets.speedSheet(s.rate));return
    case 'rate':s.rate=+x;close(true);syncDeck();return
    case 'zoomIn':zoom(1.22);return
    case 'zoomOut':zoom(.818);return
    case 'resetView':s.lens=freshLens(s.lens.id);s.dirty=true;return
    case 'views':popup('views',()=>sheets.cameras(s.lens,data.sealed.every(Boolean)));return
    case 'view':go(x,null,true);return
    case 'people':popup('people',()=>sheets.profiles(s.lens));return
    case 'seek':popup('seek',()=>sheets.seekSheet(s.t));return
    case 'step':{
      const v=clamp((+$('#mm').value||60)*60+Number($('#ss').value||0)-3300+Number(key.slice(5)),0,300)
      seek(Math.round(v*10)/10);sheets.seekSheet(s.t);return
    }
    case 'locate':{
      const code=$('#mm').value,mm=code==='0'||code==='00'?60:+code,ss=+$('#ss').value
      if(!Number.isInteger(mm)||mm<55||mm>60||!Number.isFinite(ss)||ss<0||ss>=60||mm===60&&ss!==0){toast('请填入 20:55 至 20:59 的分秒，或 00 分 00 秒到达整点。');return}
      go(null,Math.round(((mm-55)*60+ss)*10)/10);return
    }
    case 'jump':go(null,+x);return
    case 'first':go('bird',0);return
    case 'pin':pin();return
    case 'del':data.pins.splice(+x-1,1);saveGame();badges();notes('pins');return
    case 'clip':replay(data.pins[+x],false);return
    case 'notes':notes();return
    case 'pins':notes('pins');return
    case 'pair':notes('pair');return
    case 'voices':notes('voices');return
    case 'voice':{
      const line=archives.find(a=>a.time===+x)
      const id=cast.find(id=>bio[id].name===line?.speaker)
      if(id){
        data.guide=4;setOpt('dialogue',true)
        go(id,line.time+.2);s.dir=1;s.rate=1;setPlay(true)
      }
      return
    }
    case 'coda':if(data.ends.length&&Object.keys(data.notes).length===factIds.length)popup('coda',sheets.extraLetter);return
    case 'read':popup('read',()=>sheets.readSheet(x,data.notes[x],'notes'));return
    case 'replay':replay(data.notes[x]);return
    case 'visit':go(data.notes[x].lens,data.notes[x].t);return
    case 'guide2':data.guide=2;go('book',s.t);return
    case 'guideOff':data.guide=4;saveGame();guide();return
    case 'hint':hint();return
    case 'hints':hint(+x);return
    case 'more':hint(s.helpChapter,s.tier+1);return
    case 'align':go(facts[x].lens,facts[x].focus);return
    case 'board':board();return
    case 'schematic':popup('schematic',()=>study(data.notes));return
    case 'survey':{
      const {person,when}=data.forms[0].fields
      if(person!=null&&when!=null){
        go('plan',when);s.inspect=cast[person];data.guide=4;s.dirty=true
      }
      return
    }
    case 'chapter':s.chapter=+x;board();return
    case 'slot':popup('slot',()=>sheets.proofSheet(data,s.chapter,+x));return
    case 'pick':data.forms[s.chapter].proof[+x]=y;saveGame();board();return
    case 'verify':verify();return
    case 'amend':data.sealed[s.chapter]=false;badges();saveGame();board();return
    case 'reveal':if(data.sealed.every(Boolean))startRoll('reveal');return
    case 'ending':if(data.sealed.every(Boolean))startRoll(x);return
    case 'choose':if(data.sealed.every(Boolean))popup('choice',sheets.truthChoice);return
  }
}
function zoom(mult){s.lens.zoom=clamp(s.lens.zoom*mult,.55,3.3);s.dirty=true}
function tapWorld(x,y){
  for(let [id,p] of s.markers){
    if(Math.hypot(p.x*canvas.clientWidth-x,p.y*canvas.clientHeight-y)<41){capture(id);return}
  }
  const hit=touched(w,x,y,canvas.getBoundingClientRect())
  if(!hit)return
  for(const [key] of s.markers){
    const node=facts[key].node
    if(node===hit.name||node===hit.top){capture(key);return}
  }
  const id=hit.top
  if(cast.includes(id)){
    go(id);toast(bio[id].name+' · '+bio[id].job+'　已跟拍');return
  }
  let dest=({Plinth:'bird',Seven:'bird',Console:'dial',Cam:'bench',CamTray:'bench',Bench:'bench',Portrait:'bench',Claims:'book',Receipt:'book',Ledger:'book',Clock:'clock',Nest:'clock',Rails:'rail',Return:'west',Archive:'east'})[id]
  if(id==='Cam')dest=s.t>132.7?'dial':'bench'
  if(id==='Seven')dest=s.t>284?'west':s.t>268?'rail':'bird'
  if(dest&&dest!==s.lens.id){go(dest);return}
  if(dest){
    const details={
      east:'东匣刻着蓝菱徽记。这里专收转入典藏的邮品。',
      west:'西侧的月牙窗只在收到邮件时短暂开启，里边还有一道玻璃。',
      rail:'邮管有三个出口。分流箱正面的小指针指向下一班的去路。',
      clock:'北墙的双扉只在整点打开。可以停在 21:00:00 查看。',
      dial:'这里有两套机关。留意卷盖升起时，两只手分别碰过什么。',
      book:'一本封存清册，旁边有张待领凭单。点开手记可以对照原件。',
      bench:'工作台上有两块衬垫。看看修表师在不同时间拿起过什么。',
      bird:'这只铜燕的翅膀能折叠。看看它离开玻璃罩前做了什么。'
    }
    toast(details[dest]||'拖动绕看，或换个时刻。',3350)
  }
}
function bind(){
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-do]')
    if(el&&!el.disabled)act(el.dataset.do)
  })
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('.expose')&&s.playing)setPlay(false)
  })
  document.addEventListener('input',e=>{
    if(e.target.id==='mm'){
      const v=e.target.value
      $('#hh').textContent=v==='00'||v==='0'||v==='60'?'21':'20'
    }
  })
  document.addEventListener('change',e=>{
    const el=e.target
    if(el.id==='loadFile'){receive(el.files[0]);el.value='';return}
    if(el.dataset.field){
      data.forms[s.chapter].fields[el.dataset.field]=el.value===''?null:Number(el.value);sheets.positionCheck(data);saveGame()
    }else if(el.dataset.compare!=null)sheets.compareSide(data,el.dataset.compare,el.value)
    else if(el.dataset.opt)setOpt(el.dataset.opt,el.type==='checkbox'?el.checked:el.value)
  })
  const range=$('#time')
  range.addEventListener('pointerdown',()=>{s.dragging=true;audio.unlock();setPlay(false);s.clip=null})
  range.addEventListener('input',()=>seek(+range.value))
  for(let type of ['pointerup','pointercancel','lostpointercapture'])range.addEventListener(type,()=>{s.dragging=false})
  const fingers=new Map()
  let start=null,moved=false
  canvas.addEventListener('pointerdown',e=>{
    if(s.mode!=='field'||s.overlay)return
    if(s.playing&&[...s.markers.values()].some(p=>Math.hypot(p.x*canvas.clientWidth-e.clientX,p.y*canvas.clientHeight-e.clientY)<41))setPlay(false)
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    if(fingers.size===1){start=[e.clientX,e.clientY];moved=false}
    else moved=true
  })
  canvas.addEventListener('pointermove',e=>{
    if(!fingers.has(e.pointerId))return
    const [x,y]=fingers.get(e.pointerId)
    if(!moved&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)return
    moved=true
    if(fingers.size===2){
      const p=[...fingers.entries()].find(([id])=>id!==e.pointerId)[1]
      zoom(Math.hypot(e.clientX-p[0],e.clientY-p[1])/Math.max(1,Math.hypot(x-p[0],y-p[1])))
    }else{
      s.lens.yaw=(s.lens.yaw-(e.clientX-x)*.0068)%(2*Math.PI)
      s.lens.tilt=clamp(s.lens.tilt-(e.clientY-y)*.0052,-1.4,1.27);s.dirty=true
    }
    fingers.set(e.pointerId,[e.clientX,e.clientY])
  })
  function finish(e){
    if(!fingers.has(e.pointerId))return
    fingers.delete(e.pointerId)
    if(e.type==='pointercancel')moved=true
  }
  canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish)
  // Touch browsers dispatch a compatibility click after pointerup. Opening a
  // sheet earlier would let that same tap land on its backdrop and close it.
  canvas.addEventListener('click',e=>{
    if(!moved&&!fingers.size&&s.mode==='field'&&!s.overlay)tapWorld(e.clientX,e.clientY)
  })
  canvas.addEventListener('wheel',e=>{
    if(s.mode==='field'&&!s.overlay){e.preventDefault();zoom(Math.exp(-e.deltaY*.00114))}
  },{passive:false})
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(s.overlay)act($('#veil').dataset.do)
      else if(s.mode==='field')act('info')
      else if(s.mode!=='menu')act('skip')
      return
    }
    if(s.mode!=='field'||s.overlay||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(s.t+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.1:5));return}
    const key=({' ':'play',r:'dir',b:'pin',n:'notes',d:'board',h:'hint',c:'views',p:'people','+':'zoomIn','-':'zoomOut'})[e.key.toLowerCase()]
    if(key){e.preventDefault();act(key)}
  })
  document.addEventListener('visibilitychange',()=>{
    audio.muteBackground(document.hidden);prev=performance.now()
    if(document.hidden&&s.mode==='field')setPlay(false)
  })
  window.addEventListener('resize',dirtySize)
  canvas.addEventListener('webglcontextrestored',dirtySize)
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlay(false);toast('画面正在重建，手记已保留。',4500)})
}
async function start(){
  decorate();screen('menu')
  w=await createWorld(canvas)
  badges();bind();size();titleFrame(w,0,data.options.fx)
  s.dirty=false;$('#loading').hidden=true
  prev=performance.now();requestAnimationFrame(tick)
}
start().catch(e=>{
  console.error(e)
  $('#loading').textContent='邮厅未能打开。\n请用支持 WebGL 2 的新版 Chrome 或 Safari 直接打开下载的 HTML。\n'+e.message
})
