const fieldRecord=i=>sites[i].spots.map((spot,n)=>{
  const found=state.seen[i]&(1<<n)
  return `<section class="record-line ${found?'':'unfound'}">
    <h3>${pad(n+1)}　${spot.label}</h3>
    ${found?`<div class="record-content">${figure(spot.art)}<p>${spot.text}</p></div>`:'<p>观察后收入档案。</p>'}
  </section>`
}).join('')
function evidenceRecord(n){
  const [title,desc,art,i]=exhibits[n]
  return `<div class="proof-detail">${idTag(i)}<h2>${title}</h2>${figure(art)}<p>${desc}</p>
    <div class="divide"></div>${button('folio-'+i,'翻阅'+sites[i].name+'拓片 '+icon('next',18),'plain')}</div>`
}
function folio(){
  if(bookPage===6)return `<div class="proof-detail"><h2>调查船「拾光」</h2>
    ${sealDrawing('ship')}<p>船匠保管的半片燕纹铜契。它原本钉在第七根肋木上，换船板时一代代传了下来。边缘的长短刻痕与船体的铆合方式无关。</p></div>`
  if(bookPage>=0){
    const i=bookPage,s=sites[i]
    return `<div class="record-page">${idTag(i)}<h2>${s.name}</h2>
      <p class="book-meta">${s.place}　·　${s.material}　·　${s.size}</p>
      ${state.solved.includes(i)?conclusion(i):''}${fieldRecord(i)}
      ${state.solved.includes(i)?`<div class="marginal">${button('memory-'+i,icon('lens',16)+' 边角小记','plain')}
        ${state.memory.includes(i)?'<p>'+s.memory+'</p>':''}</div>`:''}</div>`
  }
  return `<div class="shelf">
    <div class="book-index">${button('folio-6','<span>00</span><b>随船旧物</b><em>拾光号</em>'+icon('next',16),'folio-link')}
    ${sites.map((s,i)=>button('folio-'+i,`<span>${pad(i+1)}</span><b>${state.seen[i]?s.name:s.place}</b><em>${state.seen[i]?(state.solved.includes(i)?'已复原':bitCount(state.seen[i])+' / 3'):'未取证'}</em>${icon(state.seen[i]?'next':'lock',16)}`,
      'folio-link','',state.seen[i]?'':'disabled')).join('')}</div>
    <div class="row-annot"><span>边角小记　${state.memory.length} / 6</span><span>复原后可读</span></div>
    ${state.memory.length===6&&state.seal?button('postscript',icon('pencil',16)+' 附页 · 一封没有寄出的信','chip'):'<p class="placeholder">合契并读完六篇小记，可翻开附页。</p>'}</div>`
}
function linkBook(){
  const cards=R.earned(state)
  return `<p>依次选两份证物，可以在它们之间连线。回到现场时，联结仍保留在这里。</p>
    <div class="chips">${cards.map(i=>button('pick-'+i,`<small>${pad(i+1)}</small> ${exhibits[i][0]}`,
      'chip'+(selectedCard===i?' selected':''),'',`aria-pressed="${selectedCard===i}"`)).join('')||'<p class="placeholder">复原器物后可获得证据。</p>'}</div>
    ${selectedCard<0?'':`<p class="pair-preview">${exhibits[selectedCard][1]}</p>`}
    <div class="pairings">
    ${state.links.map(k=>{
      const [a,b]=k.split('-').map(Number)
      return `<div class="pairing"><div>${button('card-'+a,exhibits[a][0],'plain')}<span class="tie-line"></span>${button('card-'+b,exhibits[b][0],'plain')}
        ${ib('unlink-'+k,'cross','移除这条联结')}</div><p>${relations[k]||'尚无直接的对应关系。你可以在手记里写下猜想。'}</p>
      ${view==='work'&&site===5?button('cite-'+k,icon('link',14)+' 引用到当前判断','chip'):''}</div>`
    }).join('')}</div>`
}
function noteBook(){
  return `<label class="notes-label" for="notes">现场手记</label>
    <textarea maxlength="5000" id="notes" class="notes" placeholder="写下读数、推断或想再核实的地方……"></textarea>
    <div class="row-annot"><span>${persistence?'自动保存到本机':'请在设置中导出记录'}</span><span id="count">${state.note.length} / 5000</span></div>`
}
function showBook(tab='folio',n=-1,keep=false){
  bookPage=n
  if(tab!=='links')selectedCard=-1
  const tabs=[['folio','档案册'],['links','联结'],['note','手记']]
  const nav=tabs.map(([key,t])=>button(key==='folio'?'book':key,t,key===tab?'active':'','',`aria-pressed="${tab===key}"`)).join('')
  const page=tab==='folio'?folio():tab==='links'?linkBook():noteBook()
  present('journal','调查档案',`<div class="book-tabs">${nav}</div>
    ${n>=0?button('book',icon('back',15)+' 全部档案','plain back-link'):''}
    ${page}`,keep)
  if(tab==='note')$('#notes').value=state.note
}
function present(id,title,body,keep=false){
  const wasOpen=sheet.open
  const position=keep?$('.modal-scroll',sheet)?.scrollTop||0:0
  if(!wasOpen)lastFocus=document.activeElement
  currentDialog=id
  sheet.className='paper modal modal-'+id
  sheet.innerHTML=`<header><h2 id="dialog-heading">${title}</h2>${ib('close','cross','关闭')}</header>
    <div class="modal-scroll">${body}</div>`
  if(!wasOpen)sheet.showModal()
  document.body.classList.add('modal-open')
  $('.modal-scroll',sheet).scrollTop=position
  if(!keep)$('button',sheet)?.focus({preventScroll:true})
}
function dismiss(){
  if(sheet.open)sheet.close()
  document.body.classList.remove('modal-open')
  currentDialog=''
  selectedCard=-1
  lastFocus?.focus({preventScroll:true})
  lastFocus=null
}
function settingsPanel(){
  present('settings','设置与存档',`
    <div class="setting-pair"><span>环境与机关声</span>${button('audio-toggle',state.muted?'关':'开','switch','切换声音',`aria-pressed="${!state.muted}"`)}</div>
    <div class="setting-pair"><span>减少动态效果</span>${button('motion-toggle',state.calm?'开':'关','switch','减少动态效果',`aria-pressed="${state.calm}"`)}</div>
    <div class="setting-pair"><span>提高文字对比度</span>${button('contrast-toggle',state.highContrast?'开':'关','switch','提高文字对比度',`aria-pressed="${state.highContrast}"`)}</div>
    <h3>调查记录　·　${pad(state.solved.length)} / 06</h3>
    <p>${persistence?'进度和手记会保存在这个浏览器里。换设备、移动文件或清理浏览器前，请导出一份记录。':'浏览器未允许本地保存。关闭页面前请导出记录。'}</p>
    <div class="chips">${button('export',icon('save',16)+' 导出存档','chip')}${button('import',icon('load',16)+' 导入存档','chip')}</div>
    <div class="divide"></div>
    <div class="split-buttons">${button('guide','调查手册','plain')}${button('about','关于作品','plain')}
      ${state.started?button('reset-confirm','重新开始','plain danger'):''}</div>
    ${view==='home'?'':button('home',icon('home',17)+' 返回封面','plain back-link')}`)
}
function hintPanel(){
  const amount=state.hints[site]
  const s=sites[site]
  present('hints','提示 · '+s.name,`<p>${s.task}</p>
    ${amount?s.hints.slice(0,amount).map((t,i)=>`<div class="hint-piece"><b>${pad(i+1)}</b><p>${t}</p></div>`).join(''):
      '<p class="placeholder">提示会逐条展开。你可以随时关闭，回到原来的操作。</p>'}
    ${amount<3?goButton('more-hint',amount?'再看一条提示':'查看第一条提示','ink-btn full'):button('ref','再看一次原始拓片','chip')}`)
}
function guide(){
  present('guide','调查手册',`<div class="guide-list">
    <h3>你是「拾光」的考古员</h3>
    <p>沿地图进入亮起的地点。共六件器物，观月台和彩壁间的先后顺序由你决定。没有倒计时，也没有失败次数限制。</p>
    <h3>01　看器物</h3><p>拖动旋转，滚轮或双指缩放。点观察点或标签，自动转到对应一面。拓片收齐后标记会收起，仍可点标签回看。也可按“下一处观察点”依次收集三张拓片。键盘聚焦模型后，可用方向键、加减号、F 翻面和 0 复位。</p>
    <h3>02　复原证据</h3><p>按作品里的刻痕和记录操作。旧港文已有释读，露汀本地字要靠你解开。每件器物都有三条可选提示，查看拓片不会打乱当前操作。移动彩砖或转动闸芯后，点“三维对照”可以在器物上检查当前结果。</p>
    <h3>03　核对判断</h3><p>档案册收录原始观察和复原结果，可以联结证据、查看边角小记或记下猜想。结案时，每个判断都要有两份证据支持，可以直接引用你之前建立的联结。</p>
    <h3>保存与离线</h3><p>游戏无需联网。存档在本机，建议从设置中导出备份。按 Esc 关闭窗口或退回上一层。</p></div>
    ${goButton('close','知道了','ink-btn full')}`)
}

function saveFile(name,text,mime='text/plain'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}))
  a.download=name;document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),3500)
}
function reportText(){
  return [
    '未来考古局 · 蚀湾遗址　LT–041',
    state.title===1?'《第十八夜》':'《漂流的露汀》','',
    ...sites.map((s,i)=>[pad(i+1)+' '+s.place+' ／ '+s.name,s.record,s.fragment,
      ...(state.memory.includes(i)?['边角小记　'+s.memory]:[]),''].join('\n')),
    '结案判断',...questions.flatMap((q,i)=>[
      '',pad(i+1)+'　'+q.q,q.answers[state.claims[i]],
      ...state.proofs[i].map(j=>'　〔'+pad(j+1)+' '+exhibits[j][0]+'〕'+exhibits[j][1]),q.done
    ]),'',
    '第七泊的半契与调查船“拾光”所藏的残片吻合。至少一件旧城遗物随行至今。',
    '仍待核实　其余船只的去向、幸存人数和血缘关系。','',
    '证据联结',...state.links.map(p=>p.split('-').map(i=>exhibits[i][0]).join(' ⇄ ')),
    ...(state.memory.length===6?['','附页 · 一封没有寄出的信',...postscript]:[]),
    '','个人手记',state.note||'（无）'
  ].join('\n')
}
let proposed=null
function readSave(text){
  try{
    proposed=R.restore(text)
    present('confirm','导入前核对',`<p>这份记录已完成 ${proposed.solved.length} / 6 件器物，含 ${proposed.note.length} 字手记。导入后会替换当前进度和手记。</p>
      <div class="split-buttons">${button('close','取消','plain')}${goButton('accept-save','导入这份记录','ink-btn')}</div>`)
  }catch{
    proposed=null
    const feedback=$('#import-error')
    if(feedback)feedback.textContent='无法识别这份记录。原存档已保留。'
  }
}
function openImport(){
  present('import','导入调查记录',`<p>选择从本作导出的 JSON 文件，或粘贴完整的存档文字。</p>
    <input type="file" id="save-input" accept=".json,application/json" aria-label="选择本地存档文件">
    <textarea id="save-content" maxlength="60000" aria-label="粘贴存档文字" placeholder="粘贴存档"></textarea>
    <div class="feedback" id="import-error" role="status"></div>${goButton('parse-save','检查存档','ink-btn full')}`)
}
function openExport(){
  present('export','导出调查记录',`<p>选择下载文件，或拷贝下方的存档文字自行保留。导出的内容包含个人手记。</p>
    <textarea id="save-content" aria-label="存档文字" readonly></textarea>
    <div class="split-buttons">${button('select-save','全选文字','plain')}${goButton('download-save','下载存档','ink-btn')}</div>`)
  $('#save-content').value=JSON.stringify(state)
}
function processBook(action){
  const [cmd,value,second]=action.split('-')
  const n=Number(value)
  switch(cmd){
    case 'book':showBook();break
    case 'note':showBook('note');break
    case 'links':showBook('links');break
    case 'folio':showBook('folio',n);break
    case 'postscript':
      if(state.memory.length===6&&state.seal){
        present('letter','一封没有寄出的信',postscript.map(t=>'<p>'+t+'</p>').join('')+button('book','回到档案册','chip'))
      }
      break
    case 'memory':
      if(!state.memory.includes(n)){state.memory.push(n);save()}
      showBook('folio',n,true);$('.modal-scroll').scrollTop=$('.modal-scroll').scrollHeight;break
    case 'card':present('card','证据卡 / '+pad(n+1),evidenceRecord(n));break
    case 'pick':
      if(selectedCard===-1)selectedCard=n
      else if(selectedCard===n)selectedCard=-1
      else{
        const pair=R.pair(selectedCard,n)
        state.links=[pair,...state.links.filter(k=>k!==pair)]
        selectedCard=-1;sound('ratchet');save()
      }
      showBook('links',-1,true);break
    case 'cite':
      if(view==='work'&&site===5&&state.links.includes(value+'-'+second)){
        state.proofs[state.filed]=[n,Number(second)]
        dismiss();message='';workUpdate(true);alertLine('已引用这两份证据。')
      }
      break
    case 'unlink':
      state.links=state.links.filter(k=>k!==value+'-'+second)
      save();showBook('links',-1,true);break
    default:return false
  }
  return true
}
sheet.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
sheet.addEventListener('click',e=>{
  if(e.target!==sheet)return
  const box=sheet.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismiss()
})
sheet.addEventListener('input',e=>{
  if(e.target.id!=='notes')return
  state.note=e.target.value.slice(0,5000)
  $('#count').textContent=state.note.length+' / 5000';save()
})
sheet.addEventListener('change',async e=>{
  if(e.target.id!=='save-input')return
  const file=e.target.files[0]
  if(!file)return
  let text=''
  if(file.size<190000)try{text=await file.text()}catch{}
  if(currentDialog==='import'&&e.target.isConnected)readSave(text)
})
