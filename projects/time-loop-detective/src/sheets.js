import {originalPrint} from './decals.js'
import {comparison,archives,coda} from './dossier.js'
import {icon,seal} from './icons.js'
import {panel,tap,cta,para,$} from './chrome.js'
import {timecode,bio,cast,actorAt,separation} from './score.js'
import {views,viewName} from './lenses.js'
import {facts,chapters,cues,required} from './evidence.js'
const num=n=>('0'+n).slice(-2)
const line=(left,right)=>'<div class="sectionlabel"><span>'+left+'</span><span>'+right+'</span></div>'
const wide=(...children)=>'<div class="actions">'+children.join('')+'</div>'
const quote=msg=>'<div class="memo">'+msg+'</div>'
const smallHint=txt=>'<p class="muted">'+txt+'</p>'
const stamps=d=>Object.entries(d.notes).sort((a,b)=>a[1].t-b[1].t)
const signed=d=>d.sealed.filter(Boolean).length
const bars=(a)=>'<div class="tabs">'+a.map(([id,t,active])=>'<button data-do="'+id+'" class="'+(active?'on':'')+'">'+t+'</button>').join('')+'</div>'
const picture=(record,cls='')=>record?.img?'<img class="still '+cls+'" alt="现场留影" src="'+record.img+'">':'<span class="still emptyPhoto">'+icon('film',28)+'</span>'
function pinrow(id,r,name,remove=false){
  return `<div class="rowwrap"><button data-do="${id}" class="photoRow">${picture(r)}
    <span><strong>${name}</strong><small>${timecode(r.t,true)} · ${viewName(r.lens.id)}</small></span>${icon('next',14)}</button>
    ${remove?tap('del-'+remove,'移除书签','close','trash'):''}</div>`
}
export function cameras(lens,solved=false){
  const v=Object.entries(views).map(([id,v],i)=>`
    <button data-do="view-${id}" class="lensitem ${id===lens.id?'active':''}">
      <span class="idmark">${num(i+1)}</span>
      <span><strong>${v.n}</strong><small>${v.sub}</small></span></button>`).join('')
  panel('切换镜头','OBSERVATION  /  10',`
    ${solved?wide(cta('director','从头回放整卷 · 自动切镜头','film','ghost')):''}
    <div class="choices">${v}</div>
    ${smallHint('拖动画面可围绕目标旋转，双指或滚轮可缩放。换镜头保留当前时刻。点击右侧准星回到原机位。')}
    ${wide(cta('people','跟拍人物','person','ghost'),cta('seek','寻找时刻','clock','ghost'))}`)
}
export function profiles(lens){
  const people=cast.map((id,i)=>{
    const p=bio[id]
    return `<button data-do="view-${id}" class="profile ${id===lens.id?'active':''}">
      <span class="badge" style="--accent:${p.color}">${p.name.charAt(0)}</span>
      <span><strong>${p.name} <small>${p.job}</small></strong><span>${p.note}</span></span>${icon('next',16)}
    </button>`
  }).join('')
  panel('人物跟拍','THREE WITNESSES',people+smallHint('选中人物后，镜头会跟着走。拖动改变观察方向，留意他们手里拿的东西。')+wide(cta('view-hall','返回全景','lens','ghost')))
}
export function speedSheet(rate){
  panel('播放速度','TRANSPORT',`<div class="speeds">${[.25,.5,1,2,4,8,16,32].map(r=>'<button class="'+(r===rate?'active':'')+'" data-do="rate-'+r+'">'+r+'×</button>').join('')}</div>`+smallHint('速度也适用于倒放。取证时建议用 0.5×，或拖到附近再逐帧微调。'),{cls:'compact'})
}
export function seekSheet(t){
  t=Math.round(t*10)/10
  const markers=cues.map(([v,txt])=>`<button data-do="jump-${v}" class="cue"><time>${timecode(v)}</time><span>${txt}</span></button>`).join('')
  panel('校准时刻','TIME CODE   /   0.1 s',`
    <div class="centertime"><output id="seekText">${timecode(t,true)}</output></div>
    <div class="stepper">${[-1,-.1,.1,1].map(v=>`<button data-do="step-${v}">${v>0?'+':''}${v}s</button>`).join('')}</div>
    <div class="timeinput"><label><span id="hh">${t===300?'21':'20'}</span> 时 <input id="mm" min="0" max="60" inputmode="numeric" type="number" value="${t===300?'00':55+Math.floor(t/60)}"> 分</label>
    <label><input id="ss" inputmode="decimal" min="0" max="59.9" step=".1" type="number" value="${(t%60).toFixed(1)}"> 秒</label>${cta('locate','定位','target','ghost')}</div>
    ${smallHint('输入 55 至 59 分，或 00 分 00 秒到达整点。点下列声迹也能跳到事件附近。')}
    ${line('声迹索引','20:55 — 21:00')}
    <div class="choices cues">${markers}</div>
  `)
}
export function readSheet(id,record,back='close',fresh=false){
  const f=facts[id]
  const prefix=fresh?'已存入手记':'现场留影',print=originalPrint(id)
  panel(f.title,prefix+'    /    '+timecode(record.t,true),`
   <div class="shot">${picture(record)}<span>${viewName(record.lens.id)}</span></div>
   ${print?'<details class="document"><summary>放大查看原件</summary><img alt="'+f.title+'原件" src="'+print+'"></details>':''}
   ${para(f.text)}
   ${wide(cta('visit-'+id,'回到此帧','target','ghost'),cta('replay-'+id,'慢放片段','replay','ghost'))}
   ${wide(cta('notes','手记','book','ghost'),cta('close','继续调查','arrow'))}
  `,{cls:'photoPanel',close:back})
}
export function notesSheet(d,tab='photos'){
  const shots=stamps(d)
  let body=bars([['notes','证据 '+shots.length,tab==='photos'],['pins','书签 '+d.pins.length,tab==='pins'],['pair','对照',tab==='pair'],['voices','证词',tab==='voices']])
  if(tab==='photos'){
    body+=smallHint('现场照片按发生时间排列。点开可复查细节、回到原机位或慢放。')
    if(d.ends.length&&shots.length===Object.keys(facts).length)body+=wide(cta('coda','暗房来信 · 查看附页','book','ghost'))
    else if(d.ends.length)body+=quote('还有 '+(Object.keys(facts).length-shots.length)+' 张照片未发现。集齐后，手记会多出一封暗房来信。')
    body+=shots.length?shots.map(([id,r])=>pinrow('read-'+id,r,facts[id].title)).join(''):quote('手记还是空的。去中央燕台，点一下铜燕胸前的红菱晶。')
    if(!shots.length)body+=wide(cta('first','观察七号燕','target'))
  }else if(tab==='pins'){
    body+=smallHint('书签保留当时的视角和前后各五秒。点开重播，播放途中可拖动、倒放或暂停。')
    body+=d.pins.length?d.pins.map((r,i)=>pinrow('clip-'+i,r,'片段 '+num(i+1),i+1)).join(''):quote('还没有标记。点时间轴下方的书签图标，保存值得复看的片段。')
    body+=wide(cta('pin','标记现在','pin','ghost'))
  }else if(tab==='voices'){
    body+=smallHint('对话不能代替物证。选一段，就能跟拍说话人，重看当时的字幕。')
    body+=archives.map(({time,speaker,title,line})=>'<button class="voiceline" data-do="voice-'+time+'"><span><time>'+timecode(time)+'</time><strong>'+speaker+' · '+title+'</strong></span><span>「'+line+'」</span></button>').join('')
  }else{
    if(shots.length<2)body+=quote('至少收录两张现场照片，就能把两个时刻并排核对。')
    else{
      let choices=shots.map(([id,r])=>'<option value="'+id+'">'+facts[id].title+'</option>').join('')
      body+='<div id="relation" class="memo"></div><div class="pair">'+[0,1].map(i=>'<article><select aria-label="对照照片 '+(i+1)+'" data-compare="'+i+'">'+choices+'</select><div id="side'+i+'"></div></article>').join('')+'</div>'
    }
  }
  if(tab!=='pins')body+=wide(cta('board','打开推理簿','board'))
  panel('验信手记','NOTEBOOK   /   '+num(shots.length)+' OF '+num(Object.keys(facts).length),body,{cls:tab==='pair'?'double':''})
  if(tab==='pair'&&shots.length>=2)for(let i of [0,1]){
    const id=shots[i][0]
    $('[data-compare="'+i+'"]').value=id
    compareSide(d,i,id)
  }
}
export function compareSide(d,side,id){
  const r=d.notes[id],f=facts[id]
  const result=comparison($('[data-compare="0"]').value,$('[data-compare="1"]').value,d.notes)
  if(result&&$('#relation'))$('#relation').innerHTML='<b>'+result.title+'</b>　'+result.text
  const print=originalPrint(id)
  $('#side'+side).innerHTML=(print?'<img class="printSide" alt="'+f.title+'原件" src="'+print+'">':picture(r))+'<time>'+timecode(r.t,true)+'</time>'+para(f.text)+cta('visit-'+id,'定位','target','ghost')
}
export function proofSheet(d,index,slot){
  const c=chapters[index],shots=stamps(d)
  const body=smallHint('选择能独立证明这一点的照片。先后顺序按邮局时钟判断。')+
    (shots.length?shots.map(([id,r])=>pinrow('pick-'+slot+'-'+id,r,facts[id].title)).join(''):quote('手记里还没有照片，先回到现场取证。'))+
    wide(cta('board','返回推理簿','prev','ghost'),cta('hint','查看提示','help','ghost'))
  panel(c.slots[slot][0],'证据位  '+(slot+1)+'   /   '+c.title,body,{close:'board'})
}
export function positionCheck(d){
  const el=$('#positionCheck')
  if(!el)return
  const {person,when}=d.forms[0].fields
  if(person==null||when==null){el.hidden=true;return}
  const id=cast[person],delta=separation(actorAt(id,when))
  el.hidden=false
  el.innerHTML='<span>'+bio[id].name+'距背板 '+delta.toFixed(2)+' 米</span><button data-do="survey">查看站位 '+icon('target',16)+'</button>'
}
export function deduction(d,index,t,message=''){
  const c=chapters[index],form=d.forms[index],ready=d.sealed[index]
  const chapterTabs=bars(chapters.map((item,i)=>['chapter-'+i,(d.sealed[i]?'✓ ':['Ⅰ ','Ⅱ ','Ⅲ '][i])+['改道','邮路','私信'][i],i===index]))
  const row=([key,label,choices])=>{
    const value=form.fields[key]
    let options=[]
    if(key==='when'){
      const times=[...[['当前帧',t]],...stamps(d).map(([id,e])=>[facts[id].title,e.t]),...d.pins.map((p,i)=>['书签 '+(i+1),p.t])]
      if(value!=null&&!times.some(x=>x[1]===value))times.unshift(['已记录',value])
      const seen=new Set()
      for(const [tag,at] of times){
        if(seen.has(at))continue
        seen.add(at)
        options.push([at,timecode(at,true)+'  '+tag])
      }
    }else options=choices.map((s,k)=>[k,s])
    return `<label class="field"><span>${label}</span><select data-field="${key}" aria-label="${label}" ${ready?'disabled':''}>
      <option value="">${key==='when'?'取照片或书签的时刻':'选择…'}</option>
      ${options.map(([v,txt])=>`<option value="${v}" ${v===value?'selected':''}>${txt}</option>`).join('')}</select></label>`
  }
  const proof=c.slots.map(([name],j)=>{
    const id=form.proof[j],r=d.notes[id]
    return `<button class="proof ${id?'filled':''}" data-do="slot-${j}" ${ready?'disabled':''}>
    ${r?picture(r):'<span class="pocket">'+icon('plus',19)+'</span>'}
    <span><small>${name}</small><strong>${r?facts[id].title:'夹入照片'}</strong></span>
    ${r?'<time>'+timecode(r.t)+'</time>':''}</button>`
  }).join('')
  let body=chapterTabs+'<h3>'+c.title+'</h3>'+smallHint(c.question)+c.lines.map(row).join('')+
    (index===0?'<div id="positionCheck" hidden></div>':'')+line('现场依据','已收录 '+Object.keys(d.notes).length+' 张')+'<div class="proofs">'+proof+'</div>'
  if(index===1)body+=wide(cta('schematic','机务图纸 · 试验邮路','settings','ghost'))
  if(message)body+='<div id="feedback" role="alert" class="memo error">'+message+'</div>'
  if(ready){
    const next=d.sealed.findIndex(v=>!v)
    body+=quote('✓　这段推理与现场记录吻合。')+
      wide(cta('amend','修改','prev','ghost'),next<0?cta('reveal','还原真相','film'):cta('chapter-'+next,'下一段','arrow'))
  }else body+=wide(cta('hint','提示','help','ghost'),cta('verify','检验推理','check'))
  panel('推理簿','CASE   /   '+signed(d)+' OF 3',body,{cls:'deduction'})
  positionCheck(d)
  if(message||ready)$('#panel .inner').scrollTop=$('#panel .inner').scrollHeight
}
export function hints(d,index,tier=0){
  const extra=index===3
  const missing=(extra?Object.keys(facts).filter(id=>!required.includes(id)):chapters[index].slots.map(s=>s[1])).filter(k=>!d.notes[k])
  const id=missing[0],fact=facts[id]
  const labels=chapters.map((item,i)=>['hints-'+i,['Ⅰ 改道','Ⅱ 邮路','Ⅲ 私信'][i],i===index])
  if(d.ends.length||extra)labels.push(['hints-3','补遗',extra])
  let body=bars(labels)
  if(fact){
    body+=line(extra?'遗漏的细节':chapters[index].short,'第 '+(tier+1)+' 层提示')+quote(fact.hint)
    if(tier>=1)body+=para('建议镜头「'+viewName(fact.lens)+'」。参考区间 '+fact.span.map(a=>timecode(a,true)).join(' 至 ')+'。')
    if(tier>=2)body+=para('可以先对准参考帧，再用倒放看动作的前因后果。还需自己点实物或取景框，才会拍下证据。')
    body+=wide(tier<2?cta('more','再提示一步','next'):cta('align-'+id,'对准参考帧','target'))
  }else{
    body+=quote([
      '把工具的来源和转针瞬间分开。对照袖口与拨片形状，时刻取自正在转动的针。',
      '先确认翼纹，再按时间顺序排出发、途中、落点。注意交接窗的月牙纹章。',
      '把清册与小像并排。日期、昵称和寄件人都相同，谁是那封私信的收信人？',
      '所有现场细节都已经保存。打开手记，看看纪闻留下的信。'
    ][index])
    body+=extra?wide(cta('notes','打开手记','book')):wide(cta('pair','对照照片','book','ghost'),cta('board','去推理','board'))
  }
  body+=smallHint('手记跨循环保留。额外的照片能解释看似可疑的举动，破案无需集齐全部照片。')
  panel('验信员提示','FIELD GUIDE',body,{cls:'compact'})
}
export function truthChoice(){
  panel('最后一枚邮戳','21:00:01   /   循环已解除',
    quote('七号燕在退信匣里。许禾把本人印和旧照片放到你面前。')+
    para('你已还原过去五分钟。接下来这一秒，才是你可以改变的。')+
    wide(cta('ending-return','验印放行','check'))+wide(cta('ending-seal','依规封存，明日复核','book','ghost')),{cls:'finale',close:'board'})
}
export function epilogue(d,id){
  const deliver=id==='return'
  const extra=d.ends.length===2?'两种余韵都已读完。':'另一个选择只会改变钟声之后的事。'
  const bonus=Object.keys(d.notes).length===Object.keys(facts).length?wide(cta('coda','暗房来信 · 查看附页','book','ghost')):smallHint('集齐 13 张照片，会收到一封额外的信。')
  const paragraph=deliver?'十年前的信，今天投妥。许禾把自己的怀表拨慢了五分钟。':'旧匣封了一夜。次日晨，私信在正式补登后物归原主。'
  panel(deliver?'迟到的回音':'明日再投','END   /   '+d.ends.length+' OF 2',
    '<div class="finalStamp">'+seal+'<div>07 · '+(deliver?'妥投':'复核')+'</div></div>'+para(paragraph)+
    line('推理 3 / 3','留影 '+Object.keys(d.notes).length+' / '+Object.keys(facts).length)+smallHint(extra)+bonus+
    wide(cta('director','整卷回放 · 自动切镜头','film','ghost'))+
    wide(cta('choose','重选邮戳','restart','ghost'),cta('resume','返回现场','lens','ghost'))+
    wide(cta('home','回到片名','home')),{cls:'finale',close:'home'})
}
export function infoSheet(d,persist,menu){
  const val=(name,label)=>`<label class="switch"><span>${label}</span><input type="checkbox" data-opt="${name}" ${d.options[name]?'checked':''}></label>`
  panel('夜班验信指南','FOG HARBOUR   /   07',
    quote('十年前，一只载着蜡筒的机械燕卡在展台。今晚它终于修好。按规程，封馆前四十秒，气送机应将它送回北墙钟巢。整点开门，巢里却是空的。')+
    para('你是最后一班验信员。找到改变邮路的人、燕的去处，以及那人这样做的理由。')+
    '<h3>先看，再倒回去。</h3>'+
    para('点金色取景框拍照。它只在看得清、没有遮挡时出现。青色表示已经收录。也能关闭取景框，自己找位置点实物。片段和证据都在「手记」。')+
    para('拖时间轴定位，点双箭头改变方向。时钟按钮可按 0.1 秒微调，也能按声迹跳转。每次重来，所有人都会重复同一条路线。')+
    para('用「切镜头」看设备，或点人物直接跟拍。拖动画面绕看，双指、＋－或滚轮缩放。卡住时可按章查看三层提示。')+
    para('推理簿要选结论，也要把照片放进对应证据位。时间可以取自照片、片段或当前帧。三段都成立，才能看见钟声之后。')+
    smallHint('键盘　空格 播放　R 倒放　← → 五秒　Shift + ← → 0.1 秒　B 书签　N 手记　D 推理　Esc 返回')+
    line('现场选项',persist?'保存在本机':'仅保留本次进度')+
    val('audio','雨声与机械音效')+val('dialogue','人物与事件字幕')+val('fx','镁闪与片头动态')+val('assist','新手引导')+val('markers','取景框辅助 · 关闭后直接点实物')+
    `<label class="field"><span>画质</span><select data-opt="quality" aria-label="画质">${[['auto','自动适配'],['sharp','精细'],['eco','省电']].map(([v,s])=>'<option value="'+v+'" '+(v===d.options.quality?'selected':'')+'>'+s+'</option>').join('')}</select></label>`+
    line('手记备份','仅在本机读写')+
    smallHint('照片、书签和已通过的推理都能带到另一台设备。导入前会先核验照片的时间与视角。')+
    wide(cta('exportNotes','导出手记','book','ghost'),cta('loadNotes','导入手记','arrow','ghost'))+
    '<input type="file" accept=".json,application/json" id="loadFile" hidden>'+
    wide(menu?cta('begin','重看片头','film','ghost'):cta('home','回片名','home','ghost'),cta('close','知道了','check'))+
    '<button data-do="eraseCheck" class="erase">清除本机调查记录</button>',{cls:'information'})
}
export function extraLetter(){
  panel('暗房来信','POSTSCRIPT   /   13 OF 13',
    '<div class="letter">'+coda.map(para).join('')+'<div class="letterSignature">纪闻　·　雾港日报</div></div>'+
    wide(cta('notes','翻阅手记','book','ghost'),cta('home','回到片名','home')),{cls:'finale'})
}
export function confirmImport(d){
  panel('导入验信手记？','07   /   本地备份',
    quote('照片 '+Object.keys(d.notes).length+' 张　·　书签 '+d.pins.length+' 个　·　推理 '+signed(d)+' / 3')+
    para('确认后会替换这台设备上的调查记录，保留当前音效和画质选项。')+
    wide(cta('exportNotes','先导出当前手记','book','ghost'))+
    wide(cta('info','取消','','ghost'),cta('replaceNotes','确认导入','check')),{cls:'compact',close:'info'})
}
export function eraseConfirm(){
  panel('清除调查记录？','LOCAL SAVE',para('现场照片、书签、已通过的推理和结局记录将全部清除。画面和音效偏好保留。')+
    wide(cta('info','保留记录','','ghost'),cta('erase','确认清除','','danger')),{cls:'compact'})
}
