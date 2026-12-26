function display(){
  if(sheet.open)dismiss()
  if(stage3D){stage3D.free();stage3D=null}
  const pages={home,arrival,map:overview,inspect:inspection,work,brief,seal,ending:finale,report:()=>finale(true)}
  const simple=view==='home'||view==='arrival'
  document.body.dataset.view=view
  app.innerHTML=(simple?'':topbar())+pages[view]()
  app.querySelector('main')?.setAttribute('tabindex','-1')
  document.title=(view==='home'?'':view==='map'?'遗址图 · ':['inspect','work','brief'].includes(view)?sites[site].name+' · ':'蚀湾 · ')+'失落未来 / Lost Tomorrow'
  settings()
  if(view==='inspect'){
    stage3D=createViewer($('.object'),site,sites[site].spots,()=>state.calm,canCompare()?state:null)
    if(activeSpot!==-1)stage3D.focus(activeSpot)
  }
  window.scrollTo(0,0)
}
function goto(target,i=site){
  clearTimeout(flashTimer)
  $('#toast').classList.remove('visible')
  if(['work','inspect','brief'].includes(target)&&!R.available(state,i))target='map'
  if(target==='work'&&state.seen[i]!==7)target='inspect'
  if(target==='work'&&state.solved.includes(i))target='brief'
  if(target==='brief'&&!state.solved.includes(i))target='inspect'
  if(['ending','seal','report'].includes(target)&&!state.solved.includes(5))target='map'
  if(target==='report'&&state.title===-1)target='ending'
  if(target==='ending'&&!state.seal)target='seal'
  message=''
  if(site!==i||view!=='work')activeSpot=-1
  site=i;view=target;chosenTile=-1
  if(view==='map')selectedPlace=-1
  if(!['arrival','home'].includes(view)){
    state.last=site;state.returnTo=view;save()
  }
  display()
}
function resume(){
  if(!state.started){goto('arrival');return}
  if(state.title!==-1)return goto('report',5)
  goto(state.returnTo,state.last<0?0:state.last)
}
function setPlace(i){
  if(sheet.open)dismiss()
  if(selectedPlace===i&&R.available(state,i)){enter(i);return}
  selectedPlace=i
  const hold=window.scrollY
  // Preserve the map itself while changing the annotation and the selected pin.
  const temp=document.createElement('template')
  temp.innerHTML=overview()
  $('.map-card').replaceWith(temp.content.querySelector('.map-card'))
  document.querySelectorAll('.map-site').forEach((el,j)=>{
    el.classList.toggle('selected',i===j)
    el.setAttribute('aria-pressed',String(i===j))
  })
  window.scrollTo(0,hold)
}
function enter(i) {
  if(!R.available(state,i)){alertLine(lockReason(i));return}
  goto(state.seen[i]===7&&!state.solved.includes(i)?'work':'inspect',i)
}
function showIndex(){
  present('index','地点索引',`<div class="book-index">${sites.map((s,i)=>button('pinpoint-'+i,
    `<span>${pad(i+1)}</span><b>${s.place}</b><em>${siteStatus(i)}</em>${icon(R.available(state,i)?'next':'lock',16)}`,'folio-link')).join('')}</div>`)
}
function handle(action) {
  const [cmd,param]=action.split('-'), n=Number(param)
  if(action==='sound'||action==='audio-toggle'){
    state.muted=!state.muted;save();settings();playAmbience()
    if(sheet.open)settingsPanel()
    return
  }
  if(!state.muted){
    if(ambient.paused)playAmbience()
    if(!['submit','match','observe','more','start'].includes(cmd))sound()
  }
  if(processBook(action))return
  switch(action){
    case 'home':if(view!=='home')goto('home');break
    case 'start':sound('ratchet');resume();break
    case 'land':state.started=true;goto('map');break
    case 'settings':settingsPanel();break
    case 'guide':guide();break
    case 'about':
      present('about','失落未来',`<p class="studio">Lost Tomorrow　 / 　1.0</p>
        <p>一个原创的未来考古故事。露汀、两颗月亮、港历和这里所有的物证都出自虚构世界。游戏内的判断有固定证据，游玩时无需联网。</p>
        <p>遗址、船只和六件器物以 Blender 建模。声音由 Sound 生成并剪辑。字体使用 Noto Serif CJK、Cormorant Garamond 与 DM Mono 的离线子集。</p>
        <details><summary>作品与字体授权</summary><pre id="licenses"></pre></details>`)
      $('#licenses').textContent=LICENSES;break
    case 'motion-toggle':state.calm=!state.calm;save();settings();settingsPanel();break
    case 'contrast-toggle':state.highContrast=!state.highContrast;save();settings();settingsPanel();break
    case 'export':openExport();break
    case 'select-save':$('#save-content').focus();$('#save-content').select();break
    case 'download-save':saveFile('Lost-Tomorrow.json',JSON.stringify(state),'application/json');break
    case 'import':openImport();break
    case 'parse-save':readSave($('#save-content').value);break
    case 'accept-save':if(proposed){tracing=false;state=proposed;proposed=null;save();goto('home');playAmbience();alertLine('记录已导入。')};break
    case 'reset-confirm':
      present('reset','重新开始调查？',`<p>当前进度、联结与手记将被清空。可以先导出存档。</p>
        <div class="split-buttons">${button('export','先导出','plain')}${button('close','取消','plain')}${button('reset-confirmed','清空本机记录','danger chip')}</div>`);break
    case 'reset-confirmed':tracing=false;state=R.fresh();save();playAmbience();goto('home',0);break
    case 'map':case 'next-site':goto('map');break
    case 'target':setPlace(R.nextSites(state)[0]??5);break
    case 'index':showIndex();break
    case 'next-spot':capture(R.seq(3).find(j=>!(state.seen[site]&(1<<j))));break
    case 'work':goto('work');break
    case 'inspect':goto('inspect');break
    case 'hints':hintPanel();break
    case 'more-hint':state.hints[site]=Math.min(3,state.hints[site]+1);save();hintPanel();break
    case 'ref':showBook('folio',site);break
    case 'close':dismiss();break
    case 'seal':goto('seal',5);break
    case 'turn':state.turn=(state.turn+1)%4;message='';save()
      $('.twin').innerHTML=sealDrawing('both',state.turn);$('.feedback').textContent='';break
    case 'match':
      if(state.turn!==0){$('.feedback').textContent='断面没有吻合。转动右边的残片，对照两条燕翼。';break}
      sound('bolt');state.seal=true;goto('seal',5);break
    case 'ending':case 'replay':goto('ending',5);break
    case 'report':goto('report',5);break
    case 'resume-ending':goto(state.seal?'ending':'seal',5);break
    case 'export-report':saveFile('Lost-Tomorrow-Report.txt',reportText());break
    default:
      if(cmd==='place'||cmd==='pinpoint')setPlace(n)
      else if(cmd==='enter')enter(n)
      else if(cmd==='read')goto('brief',n)
      else if(cmd==='name'){state.title=n;goto('report',5)}
      else if(cmd==='observe')capture(n)
      else if(cmd==='tool')stage3D?.act(param)
      else if(view==='work')puzzleAction(action)
  }
}
document.addEventListener('click',event=>{
  const el=event.target.closest('button[data-action]')
  if(el&&!el.disabled)handle(el.dataset.action)
})
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||sheet.open)return
  const back={arrival:'home',map:'home',inspect:'map',work:'inspect',brief:'map',report:'map',seal:'map',ending:'map'}
  if(back[view])goto(back[view])
})
if(!state.started&&matchMedia('(prefers-reduced-motion: reduce)').matches)state.calm=true
display()
if(warning)alertLine(warning,5600)
