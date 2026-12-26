// A separate multi-page editor for the research briefing. All source stays in
// memory. The full manuscript, including shared definitions, is directly editable.
const manuscript=$('manuscript')
let pages=[],numberInBook=0,bookPending,bookValid=false
manuscript.value=fixtures.book
function bookLine(n) {
  const lines=manuscript.value.split('\n')
  const start=lines.slice(0,n-1).reduce((s,v)=>s+v.length+1,0)
  manuscript.focus({preventScroll:true})
  manuscript.setSelectionRange(start,start+(lines[n-1]||'').length)
  // The textarea soft wraps. A mirror gives the y coordinate without relying
  // on the current font's average character width.
  const before=el('span',manuscript.value.slice(0,start)),pin=el('span','|')
  const mirror=$('ruler')
  mirror.style.width=manuscript.clientWidth+'px'
  mirror.replaceChildren(before,pin)
  manuscript.scrollTop=Math.max(0,pin.offsetTop-manuscript.clientHeight*.24)
  mirror.replaceChildren()
}
function showSheet(index,locate=false) {
  if (!bookValid || !pages.length) return
  numberInBook=(index+pages.length)%pages.length
  const page=pages[numberInBook]
  $('sheet').innerHTML=svg(page.scene,{interactive:true})
  $('pageNo').textContent=String(numberInBook+1).padStart(2,'0')+'  /  '+String(pages.length).padStart(2,'0')
  const count=page.scene.marks.length
  $('bookMarkCount').textContent=fmt(count)+tr(' 个图元',' marks')
  for (const [i,button] of [...$('sheets').children].entries()) {
    button.classList.toggle('current',i===numberInBook)
    button.setAttribute('aria-pressed',String(i===numberInBook))
  }
  if (locate) bookLine(page.first)
}
function refreshBook() {
  clearTimeout(bookPending); bookPending=null
  const source=manuscript.value
  $('bookLength').textContent=fmt(bytes(source))+' B'
  try {
    const parsed=M.book.compileBook(source)
    if (parsed.length>32 || parsed.reduce((s,p)=>s+p.scene.marks.length,0)>5000)
      throw Error(tr('网页预览最多 32 页和 5,000 个图元。请改用命令行。','Use the CLI for more than 32 pages or 5,000 marks.'))
    pages=parsed
    numberInBook=Math.min(numberInBook,pages.length-1)
    const warnings=pages.flatMap((p,i)=>p.scene.issues.map(w=>'P'+(i+1)+' · L'+p.locate(w.line)+' · '+w.detail))
    const ok=tr('已编译整份简报 · 点击图元跳转到源行','All slides compiled · Click a mark for its source')
    $('bookStatus').textContent=warnings[0]||ok
    $('bookStatus').classList.toggle('error',!!warnings.length)
    bookValid=true
    const buttons=pages.map((p,i)=>{
      const thumb=el('span',undefined,'thumbnail')
      thumb.innerHTML=svg(p.scene)
      thumb.setAttribute('aria-hidden','true')
      const b=action('',()=>showSheet(i,true),'thumb')
      const title=p.scene.marks[p.scene.meta.findIndex(m=>m.role==='title')]?.value
      b.append(thumb,el('span',String(i+1).padStart(2,'0')+'   '+(title||tr('自定义画布','Canvas')),'label'))
      return b
    })
    $('sheets').replaceChildren(...buttons)
    showSheet(numberInBook)
  } catch (error) {
    bookValid=false
    $('bookStatus').textContent=error.message
    $('bookStatus').classList.add('error')
    $('sheets').replaceChildren()
    $('pageNo').textContent=$('bookMarkCount').textContent='—'
  }
  $('sheet').classList.toggle('invalid',!bookValid)
  for (const id of ['extract','bookExport','bookPrev','bookNext','bookZoom','bookPage']) $(id).disabled=!bookValid
}
function moveIfNeeded() {
  if (!bookValid || bookPending) return
  const line=manuscript.value.slice(0,manuscript.selectionStart).split('\n').length
  const i=pages.findLastIndex(p=>p.first<=line)
  if (i>=0 && i!==numberInBook) showSheet(i)
}
manuscript.oninput=()=>{
  clearTimeout(bookPending)
  $('extract').disabled=$('bookExport').disabled=$('bookPage').disabled=true
  bookPending=setTimeout(()=>{refreshBook();moveIfNeeded()},200)
}
manuscript.onclick=moveIfNeeded
manuscript.onkeyup=moveIfNeeded
manuscript.onkeydown=e=>{
  if (e.key==='Tab' && !e.shiftKey) {
    e.preventDefault()
    manuscript.setRangeText('  ',manuscript.selectionStart,manuscript.selectionEnd,'end')
    manuscript.oninput()
  }
}
$('sheet').onclick=e=>{
  const hit=e.target.closest('[data-i]')
  if (!hit || !bookValid || bookPending) return
  const p=pages[numberInBook]
  bookLine(p.locate(p.scene.meta[+hit.dataset.i].line))
}
$('bookTab').onclick=()=>{
  $('studio').hidden=$('study').hidden=true
  $('book').hidden=false
  $('bookTab').classList.add('active')
  $('studioTab').classList.remove('active')
  $('studyTab').classList.remove('active')
  refreshBook()
  window.scrollTo(0,0)
}
$('bookExport').onclick=()=>download('Fold-brief.pptx',pptx(pages.map(p=>p.scene)),pptType)
$('bookSource').onclick=()=>download('Fold-brief.book',manuscript.value,'text/plain')
$('bookReset').onclick=()=>{
  manuscript.value=fixtures.book
  manuscript.scrollTop=0
  manuscript.setSelectionRange(0,0)
  numberInBook=0
  refreshBook()
}
$('bookPage').onclick=()=>download('page-'+(numberInBook+1)+'.fold',print(parse(pages[numberInBook].source)),'text/plain')
$('bookShared').onclick=()=>bookLine(1)
$('bookPrev').onclick=()=>showSheet(numberInBook-1,true)
$('bookNext').onclick=()=>showSheet(numberInBook+1,true)
$('extract').onclick=()=>{
  const panel=dialog(tr('自动提取跨页组件','Find reusable slide components'),true)
  const source=manuscript.value.trimEnd()
  try {
    const result=M.factor.factorBook(source)
    const demo=fixtures.demo
    const fixture=source===demo.authored.source
    if (fixture && demo.bytes.source!==result.source) throw Error('Bundled extraction replay failed')
    panel.append(el('p',tr(
      '先内联所有组件，再把结构相同的子树提取成带参数的定义。每一步都重编译并核对图元和 SVG。仅优化去除末尾空白后的 UTF-8 字节，结果可以比原稿长。',
      'Components are inlined before matching subtrees become parameterized definitions. Each change must preserve every mark and the SVG. Search minimizes UTF-8 bytes after trimming trailing whitespace. The original may still be shorter.')))
    const views=[
      [tr('当前稿','Authored'),source,'authored'],
      [tr('全部内联','Inlined'),result.inline,'inline'],
      [tr('按字节优化','Byte search'),result.source,'bytes'],
    ]
    if (fixture) views.push([tr('按 token 优化 · 预先计算','Token search · Precomputed'),demo.tokens.source,'tokens'])
    const controls=el('div',undefined,'actions'),body=el('div'),program=pre('')
    const summary=el('p'),caption=el('h3'),save=action('',()=>{})
    if (fixture) {
      panel.append(el('p',tr('原始简报附带离线计算的 o200k_base 估算。修改源码后，将只显示字节数。',
        'The original briefing includes recorded o200k_base estimates. Edited books show bytes only.')))
    }
    function inspect(i) {
      const [title,code,key]=views[i]
      for (const [j,b] of [...controls.children].entries()) {
        b.classList.toggle('active',i===j)
        b.setAttribute('aria-pressed',String(i===j))
      }
      program.textContent=code
      program.scrollTop=0
      caption.textContent=title+'   /   '+fmt(bytes(code))+' B'+(fixture?'   ·   '+fmt(demo[key].tokens)+' tok':'')
      save.textContent=word('bookFile')
      save.onclick=()=>download('Fold-'+key+'.book',code+'\n','text/plain')
    }
    for (const [i,[title,code]] of views.entries()) controls.append(action(title+'  '+fmt(bytes(code))+' B',()=>inspect(i)))
    const delta=result.sourceCost-result.cost
    summary.textContent=tr('字节搜索尝试了 '+result.tried+' 种替换，保留 '+result.trace.length+' 个组件。原稿减去结果为 '+fmt(delta)+' B。',
      'Byte search tested '+result.tried+' substitutions and kept '+result.trace.length+' components. Original minus result is '+fmt(delta)+' B.')
    const header=el('div',undefined,'actions')
    header.append(caption,save)
    body.append(header,program)
    panel.append(controls,summary,body)
    inspect(2)
  } catch (error) {panel.append(el('p',error.message))}
}
$('bookZoom').onclick=()=>{
  const panel=dialog($('pageNo').textContent,true),shell=el('div',undefined,'large-art')
  shell.innerHTML=svg(pages[numberInBook].scene)
  panel.append(shell)
}
