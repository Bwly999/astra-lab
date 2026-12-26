const R=makeRules(SITE)
const app=document.querySelector('#app')
const sheet=document.querySelector('#overlay')
const $=(s,root=document)=>root.querySelector(s)
const pad=n=>String(n).padStart(2,'0')
const key='lost-tomorrow/field-record-v1'
let state=R.fresh(), persistence=true, warning=''
try{
  const raw=localStorage.getItem(key)
  if(raw){
    try{state=R.restore(raw)}
    catch{warning='本机记录损坏。新调查会替换旧记录。'}
  }
}catch{persistence=false;warning='无法读取本机存档。你仍可以导出调查记录。'}
let view='home',site=0,activeSpot=-1,stage3D=null,bookPage=-1
let flashTimer=0, chosenTile=-1, tracing=false, selectedCard=-1, currentDialog=''
let selectedPlace=-1, message='', lastFocus=null
function alertLine(text,delay=2600) {
  const toast=$('#toast')
  toast.textContent=text
  toast.classList.add('visible')
  clearTimeout(flashTimer)
  flashTimer=setTimeout(()=>toast.classList.remove('visible'),delay)
}
function save(){
  try{localStorage.setItem(key,JSON.stringify(state));persistence=true}
  catch{
    if(persistence)alertLine('浏览器阻止了存储。请在设置里导出记录。',4800)
    persistence=false
  }
}
function settings(){
  document.documentElement.classList.toggle('calm',state.calm)
  document.documentElement.classList.toggle('contrast',state.highContrast)
  document.querySelectorAll('[data-action="sound"]').forEach(el=>{
    el.innerHTML=icon(state.muted?'mute':'audio')
    el.title=state.muted?'开启声音':'关闭声音'
    el.setAttribute('aria-label',el.title)
  })
}
const ambient=new Audio()
ambient.loop=true
ambient.volume=.30
function playAmbience(){
  if(state.muted||document.hidden){ambient.pause();return}
  if(!ambient.src)ambient.src='data:audio/mpeg;base64,'+ASSETS.harbor
  ambient.play().catch(()=>{})
}
const effects=new Map()
function sound(name='notch'){
  if(state.muted||document.hidden)return
  if(!effects.has(name))effects.set(name,new Audio('data:audio/mpeg;base64,'+ASSETS[name]))
  const el=effects.get(name)
  el.volume=name==='bolt' ? .48:.43
  if(!el.paused)el.currentTime=0
  el.play().catch(()=>{})
}
document.addEventListener('visibilitychange',playAmbience)
const button=(action,html,cls='',label='',attr='')=>`<button type="button" data-action="${action}" class="${cls}" ${label?'aria-label="'+label+'" title="'+label+'"':''} ${attr}>${html}</button>`
const ib=(action,img,label,cls='')=>button(action,icon(img),'icon-btn '+cls,label)
const goButton=(action,text,cls='')=>button(action,`<span>${text}</span>${icon('next',22)}`,'cta '+cls)
const flag=(a,b)=>`<div class="eyebrow"><span class="tiny-star"></span>${a}${b?'<i></i><span>'+b+'</span>':''}</div>`
const media=(name,alt='',cls='')=>`<img class="${cls}" draggable="false" alt="${alt}" src="data:image/webp;base64,${ASSETS[name]}">`
const idTag=(i)=>`<span class="tag">LT – ${pad(i+1)}</span>`
function brand(small=false){
  return button('home',mark()+`<span><strong>${small?'失落未来':'未来考古局'}</strong><small>${small?'LOST TOMORROW':'BUREAU OF ARCHAEOLOGY'}</small></span>`,'brand',small?'返回封面':'未来考古局')
}
function controls(){
  return `<div class="controls">${ib('sound',state.muted?'mute':'audio',state.muted?'开启声音':'关闭声音')}${ib('settings','gear','设置与存档')}</div>`
}
function topbar(){
  const inSite=['inspect','work','brief'].includes(view)
  return `<header class="bar">
    <div class="bar-id">${inSite?button('map',icon('back')+'<span>返回遗址</span>','return'):brand(true)}</div>
    <nav class="page-nav" aria-label="考古工具">${[
      ['map','map','遗址'],['book','book','档案册'],['links','link','联结'],['note','pencil','手记']
    ].map(([ac,ic,text])=>button(ac,icon(ic,18)+`<span>${text}</span>`,view==='map'&&ac==='map'?'current':'',text)).join('')}</nav>
    ${controls()}
  </header>`
}
function dust(n=30){
  return `<div aria-hidden="true" class="dust">${R.seq(n).map(i=>`<i style="left:${(i*631.9)%100}%;top:${(i*53.1)%100}%;animation-delay:-${i*.66}s;animation-duration:${(i%5)+7}s"></i>`).join('')}</div>`
}
function home(){
  return `<main class="cover" aria-labelledby="title">
    <div class="cover-scene">${media('arrival','红斗篷的考古员立在退潮的栈桥，黑日悬在古城巨环中央。')}<div class="shade"></div>${dust(44)}</div>
    <header class="cover-header">${brand()}${controls()}</header>
    <div class="cover-copy">
      ${flag('蚀湾遗址','FIELD RECORD  /  041')}
      <h1 id="title">失落未来</h1>
      <div class="english-name" lang="en">Lost Tomorrow</div>
      <p>一座退潮后重见天日的城。<br>一本再也没有翻到明天的历书。</p>
      <div class="actions">${goButton('start',state.title!==-1?'回看调查':state.started?'继续调查':'进入遗址','primary')}
        ${button('guide',icon('book',18)+'调查手册','plain guide-button')}
      </div>
      ${state.started?`<div class="resume-state">${state.title!==-1?'已结案':pad(state.solved.length)+' / 06　复原记录'} <i></i> ${persistence?'本机存档':'临时记录'}</div>`:''}
    </div>
    <footer class="cover-foot"><span>${icon('compass',17)} 18° 07′ S <i></i> 106° 24′ E</span><span>LT – 041　 /　 4128</span></footer>
  </main>`
}
function arrival(){
  return `<main class="prologue reveal">
    ${media('arrival','','ambient-image')}
    <article class="boarding">
      <div class="boarding-image">${sealDrawing('ship')}<small>拾光号 · 第七肋木 / 随船旧物</small></div>
      <div class="boarding-text">
        ${flag('首次登陆','4128.05.17')}
        <h1>港口没有一条船。</h1>
        <p>你是调查船「拾光」上的考古员。潮水退去，失踪九百年的露汀城露出了屋基。旧报告只留下四个字，<strong>全城覆没</strong>。</p>
        <p>还有件小事。船上代代相传的这半片铜契，和桥头石柱上的燕纹很像。你把它的拓片夹进手册。</p>
        <blockquote>先去南栈桥，看看挂在柱上的铜盘。</blockquote>
        ${goButton('land','展开遗址图','ink-btn')}
      </div>
    </article>
  </main>`
}
function siteStatus(i){
  if(state.solved.includes(i))return '已复原'
  if(!R.available(state,i))return '待勘察'
  return state.seen[i]===7?'待复原':state.seen[i]?'已取证 '+bitCount(state.seen[i])+'/3':'可调查'
}
const bitCount=n=>R.seq(3).filter(i=>n&(1<<i)).length
function lockReason(i){
  return '先复原'+SITE.requires[i].filter(j=>!state.solved.includes(j)).map(j=>'「'+sites[j].name+'」').join('和')+'。'
}
function overview(){
  const pending=R.nextSites(state)
  const i=selectedPlace>=0?selectedPlace:(pending[0]??5)
  const here=sites[i],done=state.solved.includes(i),open=R.available(state,i)
  const complete=state.solved.length===6
  const xy=SITE.locations
  const links=SITE.requires.flatMap((list,id)=>list.map(j=>[j,id]))
  const tracks=links.map(([j,id])=>{
    const [a,b]=xy[j],[x,y]=xy[id]
    return path(`M${a} ${b} L${x} ${y}`,`class="route ${state.solved.includes(j)?'known':''}"`)
  }).join('')
  return `<main class="overview reveal">
    <div class="panorama">
      <div class="panorama-art">
        ${media('survey','蚀湾遗址俯视图，六处建筑散布在环形天文台周围')}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" class="tracks">${tracks}</svg>
        ${xy.map(([x,y],j)=>{
          const has=state.solved.includes(j),free=R.available(state,j)
          return button('place-'+j,`<b>${has?icon('tick',18):free?pad(j+1):icon('lock',15)}</b><span>${sites[j].place}</span>`,
            'pin map-site '+(has?'done':free?'active':'locked')+(i===j?' selected':''),
            sites[j].place+'，'+siteStatus(j),`style="left:${x}%;top:${y}%" aria-pressed="${i===j}"`)
        }).join('')}
      </div>
      <div class="map-rose">${drawing(at(28,35,1,roots.star)+labelAt(28,9,'N',10),'0 0 56 60')}</div>
    </div>
    <div class="map-heading">${flag('遗址图','01 / 蚀湾')}<h1>露汀城</h1>
      <span class="map-progress">${R.seq(6).map(j=>`<i class="${state.solved.includes(j)?'filled':''}"></i>`).join('')} ${pad(state.solved.length)} / 06</span>
    </div>
    <div class="map-card">
      <div class="map-catalog">${idTag(i)}<span>${siteStatus(i)}</span></div>
      <h2>${here.place} <span>／ ${here.name}</span></h2>
      <p>${!open?lockReason(i):done?here.result+'。可以回看器物和调查记录。':here.intro}</p>
      <div class="map-actions">${open?goButton('enter-'+i,done?'回看器物':state.seen[i]===7?'继续复原':'调查'+here.name,'primary'):goButton('target','定位可调查地点','secondary')}
      ${done?button('read-'+i,'记录 '+icon('next',16),'plain'):''}</div>
      ${complete?button(state.title===-1?'resume-ending':'report','回到结案卷宗 '+icon('next',16),'plain map-report'):''}
    </div>
    <div class="map-key">
      <span class="map-kicker">${icon('compass',17)} ${pending.length===2?'两处遗址均可调查，先后不限':complete?'全部遗址已复原':'点选地标，查看现场'}</span>
      ${button('index','地点索引 '+icon('up',15),'plain')}
    </div>
  </main>`
}

function fieldNote(i,n) {
  if(n===-1){
    const description=canCompare()?'模型保留了你在复原台上的操作。切换上方两种状态，检查'+(i===3?'彩砖边缘的两道水纹。':'各个闸芯的管口。'):
      state.seen[i]===7?'三张拓片已收齐。点上方标签回看细节，或旋转模型，寻找新的发现。':
      '选择一个编号观察点，读出藏在器物上的记录。可以直接点模型上的标记，也可以用上面的三个标签。'
    return `<div class="field-note empty"><span class="line-icon">${icon(canCompare()?'cube':'lens',24)}</span><p>${description}</p></div>`
  }
  const spot=sites[i].spots[n]
  return `<div class="field-note"><div class="print-strip">${figure(spot.art)}</div><p>${spot.text}</p></div>`
}
function pinButtons(i){
  return sites[i].spots.map((spot,n)=>button('observe-'+n,`<span>${pad(n+1)}</span>${spot.label}${state.seen[i]&(1<<n)?icon('tick',14):''}`,
    'spot-btn'+(n===activeSpot?' selected':''),spot.label,`aria-pressed="${n===activeSpot}"`)).join('')
}
function fieldActions(){
  const remaining=3-bitCount(state.seen[site])
  return `<div class="row-annot"><span>${remaining?'还差 '+remaining+' 处观察点':'本件拓片已齐'}</span>${button('ref','查看拓片 '+icon('book',16),'plain')}</div>
    ${state.solved.includes(site)?goButton('read-'+site,'调查记录','ink-btn full'):remaining?
    goButton('next-spot',remaining===3?'开始观察':'下一处观察点','ink-btn full'):goButton('work',site===5?'整理判断':canCompare()?'返回复原台':'开始复原','ink-btn full')}`
}
function canCompare(){
  return state.seen[site]===7&&(
    (site===3&&!R.eq(state.panels,SITE.mural.loose))||
    (site===4&&!R.eq(state.pipes,SITE.gate.initial)))
}
function inspection(){
  const s=sites[site]
  return `<main class="workspace exhibit reveal">
    <section class="specimen${canCompare()?' has-variant':''}">
      <div class="scale-label">${idTag(site)}
        ${canCompare()?`<div class="compare-tools" role="group" aria-label="模型对照">
          ${button('tool-original','出土原状','', '显示出土原状','data-tool="original" aria-pressed="false"')}
          ${button('tool-restored',state.solved.includes(site)?'复原结果':'当前拼法','','显示当前操作结果','data-tool="restored" aria-pressed="true"')}
        </div>`:`<span>${s.material}</span>`}</div>
      <div class="object-space">
        <div class="bench" aria-hidden="true">${drawing(circle(200,200,194)+circle(200,200,188,'none','stroke-dasharray="1 11.3"')+path('M0 200h20m360 0h20M200 0v20m0 360v20'),'0 0 400 400')}</div>
        <div class="object${state.seen[site]===7?' recorded':''}" tabindex="0" role="group" aria-label="${s.name}立体模型。可拖动旋转、双指缩放或用方向键操作。">
          <canvas aria-hidden="true"></canvas>
          ${s.spots.map((q,n)=>button('observe-'+n,pad(n+1),'inspection-pin'+(state.seen[site]&(1<<n)?' seen':''),'观察'+q.label,`data-pin="${n}" hidden tabindex="-1"`)).join('')}
        </div>
      </div>
      <div class="tools-bar">
        <span class="serial-scale"><i></i>${s.size}</span>
        <div class="tools">${[['flip','翻面'],['rake','侧光'],['minus','缩小'],['plus','放大'],['reset','重置视角']].map(([ac,t],n)=>
          button('tool-'+ac,icon(['flip','lamp','minus','plus','rotate'][n],18)+(n<2?'<span>'+t+'</span>':''),'tool',t,`data-tool="${ac}"${ac==='rake'?' aria-pressed="false"':''}`)).join('')}</div>
        <span class="angle"><span data-angle>000°</span> / 360°</span>
      </div>
      <span class="manip">拖动旋转 · 双指或滚轮缩放</span>
    </section>
    <aside class="paper findings">
      <div class="paper-top">${flag('现场 '+pad(site+1),s.place)} <span class="folio">${pad(site+1)} / 06</span></div>
      <h1>${s.name}</h1><span class="specimen-en">${s.en}</span>
      <p class="lead">${s.intro}</p>
      <div class="spots">${pinButtons(site)}</div>
      <div id="evidence" aria-live="polite">${fieldNote(site,activeSpot)}</div>
      <div class="field-actions">${fieldActions()}</div>
    </aside>
  </main>`
}
function capture(n){
  const focused=document.activeElement?.dataset.action
  const first=!(state.seen[site]&(1<<n))
  R.observe(state,site,n)
  activeSpot=n
  if(state.seen[site]===7)$('.object').classList.add('recorded')
  stage3D.focus(n)
  if(first)sound('ratchet')
  $('.spots').innerHTML=pinButtons(site)
  $('#evidence').innerHTML=fieldNote(site,n)
  $('.field-actions').innerHTML=fieldActions()
  $('[data-pin="'+n+'"]').classList.add('seen')
  if(focused==='next-spot')$('.field-actions .cta')?.focus({preventScroll:true})
  else if(focused==='observe-'+n)$('.spots [data-action="'+focused+'"]')?.focus({preventScroll:true})
  save()
}
function conclusion(i){
  const s=sites[i]
  return `<div class="conclusion"><h2>${s.result}</h2>
    <p>${s.record}</p><blockquote>${s.fragment}</blockquote></div>`
}
function brief(){
  const s=sites[site], next=R.nextSites(state)
  const cards=R.earned(state).filter(i=>exhibits[i][3]===site)
  return `<main class="brief-page reveal">${media('survey','','ambient-image')}
    <article class="paper report-slip">
      ${instrument(site)}
      <div class="paper-top">${flag('复原记录',s.place)}${idTag(site)}</div>
      ${conclusion(site)}
      <div class="chips">${cards.map(i=>button('card-'+i,icon('book',15)+' 已收录 · '+exhibits[i][0],'chip')).join('')}</div>
      <div class="split-buttons">
      ${button('enter-'+site,icon('cube',17)+(canCompare()?' 对照三维复原':' 回看器物'),'plain')}
      ${site===5?goButton('seal','比对最后一件遗物','ink-btn'):goButton('next-site',next.length>1?'选择下一处现场':'返回遗址图','ink-btn')}
      </div>
    </article>
  </main>`
}
function seal(){
  return `<main class="workspace seal-page reveal">
    <section class="compare">
      ${flag('第七泊','COUNTERSEAL')}
      <div class="twin ${state.seal?'met':''}">${sealDrawing('both',state.turn)}</div>
      <div class="compare-legend"><span>遗址 · 残契</span><i></i><span>拾光号 · 旧物</span></div>
      ${state.seal?'':button('turn',icon('rotate')+' 转动船上的半片','outline')}
    </section>
    <aside class="paper findings">
      ${flag('尾声','最后的拓片')}
      <h1>${state.seal?'留下的半只燕':'第七根肋木'}</h1>
      ${state.seal?`<p>断面九处起伏逐一吻合。从岸上这半边起，四组刻数连成二、零、五、三。断掉的两笔恰好补齐一只燕子。</p>
      <p>铜契的一半已随船漂了不知多少年，直到今天，才遇上码头留下的另一半。</p>
      <blockquote>至少有一件东西，从露汀的十七夜，走到了我们的今天。</blockquote>
      ${goButton('ending','翻到下一页','ink-btn full')}`:`
      <p>你从手册里取出登岸前夹好的拓片。它来自「拾光」的第七根肋木。修船的人换过每一根梁，却从没丢掉这片断铜。</p>
      <p>让铜契断口贴合，再看看两片上的线条能不能接成一个完整图案。</p>
      <div class="feedback" role="status">${message}</div>
      ${goButton('match','合契','ink-btn full')}`}
    </aside>
  </main>`
}
function finale(report=false){
  const title=state.title===1?'第十八夜':'漂流的露汀'
  return `<main class="ending reveal ${report?'reported':''}">
    <div class="ending-scene">${media('wake','重建画面中，七条挂着帆的街区驶离铜环。')}${dust()}</div>
    <article>
      ${flag(report?'调查已归档':'据物证复原','LT / 041')}
      <h1>${report?title:'失落的明天'}</h1>
      ${report?`<p>露汀的最后一晚，七条街一同离开了港口。至少有一片随街而去的铜契，留在了今天的调查船上。</p>
      <p>${state.title===1?'你在末页留出一格，给那些在海上醒来的人。':'你把一张航海图和城市平面图装订在了一起。'}</p>
      <p class="caveat">仍未证实　余下船只的去向、幸存人数，以及我们与他们的血缘。</p>
      <div class="end-buttons">${goButton('export-report','保存调查报告','primary')}${button('map','回到遗址','plain')}${button('replay','重读尾声','plain')}${state.memory.length===6?button('postscript','读附页','plain'):''}</div>`:`
      <p>他们把屋子也带走了。港历只替停在这里的人记日，于是第十八夜，在露汀的纸上永远空了下来。</p>
      <p>船舱深处传来一声轻响。第七根肋木又在涨潮时动了一下。</p>
      <blockquote>“到了明天，我们家还住在这条街吗？”</blockquote>
      <span class="signature">为你的报告落款</span>
      <div class="end-buttons">${button('name-0','《漂流的露汀》','outline')}${button('name-1','《第十八夜》','outline')}</div>`}
    </article>
    <small class="reconstruction">露汀城 · 离港复原图</small>
  </main>`
}
