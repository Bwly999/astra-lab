// Local, script-free input language. No network or platform APIs are needed.
const {parse,print,expand,xml}=M.syntax
const {compile}=M.compiler, {svg}=M.svg,{pptx}=M.pptx
const {themeNames,palette,visible}=M.scene
const {encode,decode}=M.codec
const $=id=>document.getElementById(id)
const fixtures=JSON.parse($('fixtures').textContent)
const {examples,runs,guides,edits}=fixtures
const drafts=new Map()
const bytes=s=>new TextEncoder().encode(s).length
const fmt=n=>n.toLocaleString('en-US')
const tr=(zh,en)=>english?en:zh
let english=false,index=0,mode='fold',doc,scene,control='',dialect='',valid=false,timer,toastTimer
let selected=-1,showBoxes=false,dirty=false,currentFormat='fold'
const lexicon={
  app:['视觉压缩实验室','Visual Compression Lab'],studio:['工作台','Studio'],study:['实验数据','Benchmark'],
  book:['多页简报','Deck'],bookTitle:['用 Fold 写成的研究简报','Research briefing written in Fold · Chinese'],
  extract:['提取组件','Factor'],
  manuscript:['整份源码','Full manuscript'],bookShared:['跳到共享定义 ↑','Shared definitions ↑'],
  bookFile:['下载 .book','Save .book'],bookPage:['存为单页源码','Save this page'],
  bookInfo:['单独一行 --- 开启新页。第一条分隔线之前可以定义共享组件和数据。试把开头的 repeat 6 改为 repeat 4，封面和结尾会一起变。单页下载会附上所有共享定义。编辑不会修改实验数据。','Start a slide with --- on its own line. Put shared definitions and tables above the first separator. Change repeat 6 to repeat 4 to update both covers. Single-page files include the shared prelude. The benchmark stays fixed.'],
  guide:['语法','Guide'],gallery:['31 个样例','31 examples'],share:['更多导出','Export as'],
  data:['数据','Data'],copy:['复制','Copy'],format:['格式化','Format'],reset:['还原','Reset'],
  boxes:['布局边界','Layout'],zoom:['放大 ↗','Zoom ↗'],trace:['编译过程 ↗','Trace ↗'],
  try:['试改','Revision'],live:['同画面字节比','SAME SCENE · BYTE RATIO'],texts:['文本框','Text boxes'],
  shapes:['原生形状','Shapes'],latency:['编译 ms','Compile ms'],compare:['对照源码 ↗','Compare ↗'],
  more:['换一种画面','Other compositions'],all:['全部样例 →','All examples →'],
  offline:['本地运行 · 不上传内容 · 刷新页面将清除改动','Offline · No uploads · Reloading clears changes'],
  researchTitle:['一张图，几种写法？','How much code buys the same picture?'],
  researchIntro:['比较完整的程序长度、输入成本与视觉保真。数据来自固定样例，编辑器里的临时改动不会改变这张表。',
    'Compare representation length and input overhead at a fixed visual target. The recorded fixtures are independent of live edits.'],
  save:['下载原始数据','Download data'],split:['样本范围','Split'],base:['对照格式','Compare with'],
  cost:['计入成本','Cost model'],unit:['计量单位','Unit'],
}
function word(k) { return lexicon[k]?.[Number(english)]||k }
function setOptions(id,opts) {
  const el=$(id),prev=el.value
  el.replaceChildren()
  for (const [value,label] of opts) el.add(new Option(label,value))
  if (opts.some(o=>o[0]===prev)) el.value=prev
}
function el(tag,text,cls) {
  const item=document.createElement(tag)
  if (text!==undefined) item.textContent=text
  if (cls) item.className=cls
  return item
}
function action(label,fn,cls) {
  const b=el('button',label,cls); b.onclick=fn;return b
}
function notify(s) {
  $('toast').textContent=s
  $('toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').hidden=true,2600)
}
function dialog(title,wide=false) {
  $('modalTitle').textContent=title
  $('content').replaceChildren()
  $('modal').classList.toggle('wide',wide)
  if (!$('modal').open) $('modal').showModal()
  $('modal').scrollTop=0
  return $('content')
}
function pre(text,cls='') {return el('pre',text,cls)}
function name(k) {
  return ({
    objects:tr('坐标 JSON','Object JSON'),tuples:tr('紧凑图元','Packed tuples'),
    repeat:tr('重复模式','Inferred repeats'),tags:'<Tags>',fold:'Fold',bound:tr('绑定数据','Bound tables'),
    antv:'AntV Infographic *',template:'Mustache',templateBound:'Mustache + data',dot:'Graphviz DOT','vega-lite':'Vega-Lite',
    literal:tr('逐图元 Fold','Literal Fold'),synthesis:tr('合成 Fold','Synthesized Fold')
  })[k]||k
}
function translate() {
  document.documentElement.lang=english?'en':'zh-CN'
  document.querySelectorAll('[data-t]').forEach(node=>node.textContent=word(node.dataset.t))
  $('lang').textContent=tr('EN','中文')
  $('code').setAttribute('aria-label',tr('可编辑程序','Editable program'))
  setOptions('theme',themeNames.map(t=>[t,t[0].toUpperCase()+t.slice(1)]))
  setOptions('against',['tuples','repeat','objects','tags'].map(k=>[k,name(k)]))
  setOptions('split',[['H',tr('留出 · 12','Holdout · 12')],['D',tr('开发 · 16','Development · 16')],
    ['DH',tr('合计 · 28','All · 28')],['R',tr('反向 · 3','Reverse · 3')]])
  setOptions('cost',[['output',tr('仅输出','Output only')],['warmTotal',tr('任务输入 + 输出','Brief + output')],
    ['coldTotal',tr('每次附指南','Guide every time')],['shared',tr('指南仅一次','Guide once')]])
  setOptions('measure',[['tokens','o200k_base'],['bytes',tr('UTF-8 字节','UTF-8 bytes')],['chars',tr('字符','Code points')]])
  baselineOptions()
  featured()
}
function paintCode() {
  const s=$('code').value
  const re=/"(?:[^"\\]|\\.)*"|@[^\s<>"]+|(?:^|\n)[ ]*<?\/?[A-Za-z]+|\b\d+(?:\.\d+)?\b/g
  let html='',end=0
  for (const v of s.matchAll(re)) {
    const tok=v[0],tag=tok[0]==='"'?'i':/^(@|\d)/.test(tok)?'span':'b'
    html+=xml(s.slice(end,v.index))+'<'+tag+'>'+xml(tok)+'</'+tag+'>'
    end=v.index+tok.length
  }
  $('colorcode').innerHTML=html+xml(s.slice(end))+'\n'
  syncScroll()
}
function syncScroll() {
  $('colorcode').scrollTop=$('code').scrollTop
  $('colorcode').scrollLeft=$('code').scrollLeft
}
function dataEditor() {
  const body=el('div',undefined,'grid-data')
  const tables=Object.entries(doc.data)
  if (!tables.length) body.append(el('p',tr('本页没有外部表格，可以直接修改源代码。','No tables on this page. Edit its source directly.')))
  for (const [key,rows] of tables) {
    body.append(el('h3','@'+key+'   /   '+rows.length+' × '+rows[0].length))
    const table=el('table')
    for (const [i,row] of rows.entries()) {
      const trNode=el('tr')
      row.forEach((v,j)=>{
        const td=el('td'),input=el('input')
        input.value=v
        input.setAttribute('aria-label',key+' '+(i+1)+' '+(j+1))
        input.maxLength=240
        input.oninput=()=>{
          rows[i][j]=input.value
          doc.data[key]=rows
          $('code').value=print(doc,'fold')
          delayed()
        }
        td.append(input)
        trNode.append(td)
      })
      table.append(trNode)
    }
    body.append(table)
  }
  $('cells').replaceChildren(body)
}
function showMode(next,force=false) {
  if (!force && next===mode) return
  if (!force) {
    refresh()
    if (!valid && mode!=='data') {
      notify(tr('先修正源代码，或还原样例。','Fix the source or reset this example first.'))
      return
    }
    if (valid) $('code').value=print(doc,next==='tags'?'tags':'fold')
  }
  mode=next
  $('codearea').hidden=next==='data'
  $('cells').hidden=next!=='data'
  $('tidy').disabled=next==='data'
  for (const button of $('modes').children) {
    button.classList.toggle('active',button.dataset.mode===next)
    button.setAttribute('aria-pressed',String(button.dataset.mode===next))
  }
  $('code').scrollTop=0
  refresh()
  if (next==='data' && valid) dataEditor()
}
function selectExample(i,reset=false) {
  if (timer) refresh()
  index=(i+examples.length)%examples.length
  const item=examples[index]
  if (reset) drafts.delete(item.id)
  const state=drafts.get(item.id)
  $('art').replaceChildren()
  $('id').textContent=item.id
  $('name').textContent=item.title
  $('code').value=state?.value??item.source
  selected=-1
  if (!state) $('cells').replaceChildren()
  showMode(state?.mode??'fold',true)
  if (!valid && mode==='data') showMode('fold',true)
  if ($('modal').open) $('modal').close()
  document.querySelectorAll('.thumb').forEach(t=>t.classList.toggle('current',t.dataset.id===item.id))
}
function delayed() {
  paintCode()
  clearTimeout(timer)
  $('download').disabled=$('exportMore').disabled=$('compare').disabled=true
  timer=setTimeout(refresh,160)
}
function drawOverlay() {
  $('overlay').replaceChildren()
  if (!valid || !showBoxes) return
  const boxes=scene.regions.map((r,i)=>{
    const color=['#c84719','#2439dd','#008779'][i%3]
    return '<rect x="'+(r.x+1)+'" y="'+(r.y+1)+'" width="'+Math.max(0,r.w-2)+'" height="'+Math.max(0,r.h-2)+'" stroke="'+color+'" stroke-width="3" fill="none" stroke-dasharray="8 5"/>'+
      '<rect x="'+r.x+'" y="'+r.y+'" width="120" height="27" fill="'+color+'"/>'+
      '<text x="'+(r.x+5)+'" y="'+(r.y+20)+'" font-size="19" font-family="monospace" fill="white">'+r.tag+' · '+r.line+'</text>'
  }).join('')
  $('overlay').innerHTML='<svg viewBox="0 0 1440 810">'+boxes+'</svg>'
}
function updateLive() {
  const item=examples[index]
  let key=$('against').value
  if (key==='repeat' && scene.marks.length>200) {
    key=$('against').value='tuples'
    notify(tr('大画面改用图元元组，避免阻塞编辑器。','Using packed tuples for large scenes to keep editing responsive.'))
  }
  const ref=visible(scene)
  const wasExact=JSON.stringify(ref)
  let equal
  if (key==='tags') {
    control=print(doc,'tags')
    equal=JSON.stringify(visible(compile(control)))===wasExact
  } else {
    control=encode(scene,key)
    equal=JSON.stringify(decode(control,key))===wasExact
  }
  if (!equal) throw new Error('Round-trip mismatch')
  const a=bytes(control),b=bytes(dialect),den=Math.max(a,b)
  $('ratio').textContent=(a/b).toFixed(2)+'×'
  $('baseName').textContent=name(key)
  $('dialect').textContent=name(currentFormat)
  $('baseBytes').textContent=fmt(a)+' B'
  $('foldBytes').textContent=fmt(b)+' B'
  $('baseBar').style.width=a/den*100+'%'
  $('foldBar').style.width=b/den*100+'%'
  const textCount=scene.marks.filter(m=>m.type==='text').length
  $('texts').textContent=textCount
  $('shapes').textContent=scene.marks.length-textCount
  const rev=edits.find(e=>e.id===item.id)
  $('revision').hidden=!rev
  if (rev) {
    const edited=print(doc)===rev.source
    $('revText').textContent=edited?tr('改动 '+rev.changes+' 个图元 · 估算补丁长度  Fold '+rev.fold+' / 重复模式 '+rev.repeat+' token',
      rev.changes+' changed marks · Est. patch length  Fold '+rev.fold+' / Repeats '+rev.repeat+' tokens'):(english?rev.en:rev.zh)
    $('apply').textContent=edited?tr('查看原版 ↩','Original ↩'):tr('应用改动 →','Apply edit →')
    $('apply').disabled=dirty && !edited
    $('apply').onclick=()=>{
      $('code').value=edited?item.source:rev.source
      showMode('fold',true)
    }
  }
}
function refresh() {
  clearTimeout(timer);timer=null
  const source=$('code').value
  const item=examples[index]
  paintCode()
  $('length').textContent=fmt([...source].length)+tr(' 字符',' chars')+'   ·   '+fmt(bytes(source))+' B'
  drafts.set(item.id,{value:source,mode})
  selected=-1
  try {
    const start=performance.now()
    const next=compile(source)
    const ms=performance.now()-start
    scene=next
    doc=parse(source)
    const page=doc.roots.find(n=>n.tag!=='def')
    dirty=print(doc)!==item.source
    currentFormat=source.trimStart().startsWith('<')?'tags':'fold'
    dialect=source
    valid=true
    $('art').innerHTML=svg(scene,{interactive:true})
    $('theme').value=page.args[0]
    const t=palette(page.args[0])
    $('swatch').style.background='linear-gradient(120deg,'+t.ink+' 50%,'+t.accent+' 50%)'
    $('latency').textContent=ms.toFixed(2)
    $('health').textContent=scene.issues.length
      ?scene.issues.map(i=>'L'+i.line+' · '+i.detail).slice(0,3).join(' / ')
      :tr('编译通过 · 点选图元可定位源码','Compiled · Click a mark to locate its source')
    updateLive()
  } catch(e) {
    valid=false
    $('health').textContent=e.message
    $('revision').hidden=true
    for (const id of ['ratio','baseBytes','foldBytes','latency','texts','shapes']) $(id).textContent='—'
    $('baseBar').style.width=$('foldBar').style.width='0'
  }
  $('art').classList.toggle('invalid',!valid)
  $('health').classList.toggle('error',!valid || !!scene?.issues.length)
  for (const id of ['download','exportMore','compare','zoom','trace','theme','boxes','against']) $(id).disabled=!valid
  drawOverlay()
}
function locate(i) {
  if (!valid || !scene.meta[i]) return
  if (mode==='data') showMode('fold')
  selected=i
  const meta=scene.meta[i],input=$('code')
  const lines=input.value.split('\n')
  const start=lines.slice(0,meta.line-1).reduce((s,l)=>s+l.length+1,0)
  input.focus({preventScroll:true})
  input.setSelectionRange(start,start+(lines[meta.line-1]||'').length)
  const mirror=$('colorcode'),before=el('span',input.value.slice(0,start)),pin=el('span','|')
  const old=mirror.innerHTML
  mirror.replaceChildren(before,pin,el('span',input.value.slice(start)))
  const y=pin.offsetTop
  mirror.innerHTML=old
  input.scrollTop=Math.max(0,y-input.clientHeight*.34)
  syncScroll()
  $('health').textContent='L'+meta.line+'  /  '+meta.tag+'  ·  '+meta.role+'  /  #'+(i+1)
}
async function copyText(value) {
  try { await navigator.clipboard.writeText(value) }
  catch {
    const area=el('textarea')
    area.value=value
    document.body.append(area);area.select()
    const ok=document.execCommand('copy')
    area.remove()
    if (!ok) { notify(tr('请手动复制','Select and copy the text manually.'));return }
  }
  notify(tr('已复制','Copied'))
}
function download(filename,body,mime) {
  const a=el('a')
  const url=URL.createObjectURL(new Blob([body],{type:mime}))
  a.href=url;a.download=filename
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
const pptType='application/vnd.openxmlformats-officedocument.presentationml.presentation'
function exportMenu() {
  const panel=dialog(tr('导出与分享','Export and share'))
  const base=examples[index].id
  const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Fold '+base+'</title>'+
    '<style>body{background:#e8ede9;margin:4vw auto;width:92vw;max-width:1440px;font:16px system-ui}svg{width:100%;height:auto;box-shadow:0 6px 24px #1232}details{padding:24px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>'+
    svg(scene)+'<details><summary>Fold · Source</summary><pre>'+xml(print(doc))+'</pre></details>'
  panel.append(el('p',tr('当前页保留实时编辑。整套样例使用研究原稿。','Single-page downloads include your edits. The full deck uses the original fixtures.')))
  const buttons=el('div',undefined,'actions')
  function item(title,filename,data,mime) {
    buttons.append(action(title,()=>download(filename,typeof data==='function'?data():data,mime)))
  }
  item('SVG',base+'.svg',svg(scene),'image/svg+xml')
  item('HTML',base+'.html',html,'text/html')
  item('.fold',base+'.fold',print(doc),'text/plain')
  item('<Tags>',base+'.tags',print(doc,'tags'),'text/plain')
  item('Scene JSON',base+'.json',JSON.stringify(scene,null,2),'application/json')
  item(tr('31 页 PPTX','31-slide PPTX'),'Fold-gallery.pptx',()=>pptx(examples.map(d=>compile(d.source))),pptType)
  panel.append(buttons,el('p',tr('PPTX 使用原生文本框与分组矢量形状，能逐项编辑。它没有内嵌图表数据表，已安装字体会影响换行。',
    'PowerPoint files contain grouped, editable text and vectors. There is no chart workbook. Font substitution can affect fit.')))
}
function trace() {
  const p=dialog(word('trace'),true)
  p.append(el('p',tr('两种表面语法走同一条路径。展开组件后，布局器先分配区域，再构造可见图元。','Both syntaxes share one pipeline. Components expand, constraints allocate space, then marks are emitted.')))
  const i=selected>=0?selected:Math.min(1,scene.marks.length-1)
  const pair=el('div',undefined,'pair')
  const left=el('div'),right=el('div')
  left.append(el('h3',tr('01  展开后的结构','01  Expanded tree')),pre(JSON.stringify(expand(doc),null,2)))
  right.append(el('h3',tr('02  区域与分配余量','02  Regions and slack')),pre(JSON.stringify({
    decisions:scene.decisions,regions:scene.regions,issues:scene.issues},null,2),'light'))
  pair.append(left,right)
  p.append(pair,el('h3',tr('03  选中图元','03  Selected mark')+'  #'+(i+1)),pre(JSON.stringify({source:scene.meta[i],mark:scene.marks[i]},null,2)))
}
function comparison() {
  const p=dialog(tr('同一画面的两种程序','Two programs, one visible scene'),true)
  p.append(el('p',tr('已逐项核对图元、绘制顺序、坐标、文字与样式。这里按原始 UTF-8 计量，不含说明或编译器。',
    'The ordered marks, coordinates, text and styles match after decoding. Counts are raw UTF-8, excluding instructions and compiler code.')))
  const pair=el('div',undefined,'pair')
  for (const [label,s] of [[name(currentFormat),dialect],[name($('against').value),control]]) {
    const col=el('div'),buttons=el('div',undefined,'actions')
    buttons.append(el('strong',label+' · '+fmt(bytes(s))+' B'),action(word('copy'),()=>copyText(s)))
    col.append(buttons,pre(s));pair.append(col)
  }
  p.append(pair)
}
function thumb(i) {
  const item=examples[i],button=action('',()=>selectExample(i),'thumb')
  button.dataset.id=item.id
  button.classList.toggle('current',i===index)
  const shell=el('span',undefined,'thumbnail')
  shell.innerHTML=svg(compile(item.source))
  shell.setAttribute('aria-hidden','true')
  button.append(shell,el('span',item.id+'   '+item.title,'label'))
  button.title=item.title
  return button
}
function featured() {
  $('featured').replaceChildren(...['D03','D14','H06','H12','D16','R01'].map(id=>thumb(examples.findIndex(d=>d.id===id))))
}
function browse() {
  const p=dialog(word('gallery'),true),tools=el('div',undefined,'actions'),grid=el('div',undefined,'gallery')
  let group=''
  const query=el('input')
  query.placeholder=tr('搜索标题或编号','Search titles or IDs')
  query.setAttribute('aria-label',query.placeholder)
  const refreshGallery=()=>{
    grid.replaceChildren()
    examples.forEach((d,i)=>{
      if (d.id.startsWith(group) && (d.id+' '+d.title).toLowerCase().includes(query.value.toLowerCase())) grid.append(thumb(i))
    })
    if (!grid.childElementCount) grid.append(el('p',tr('没有匹配的样例','No matching examples')))
  }
  for (const [id,label] of [['',tr('全部','All')],['D',tr('开发','Development')],['H',tr('留出','Holdout')],['R',tr('反向','Reverse')]]) {
    const b=action(label,()=>{
      group=id
      tools.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b))
      refreshGallery()
    })
    if (!id) b.classList.add('active')
    tools.append(b)
  }
  query.oninput=refreshGallery
  tools.append(query);p.append(tools,grid)
  refreshGallery()
}
