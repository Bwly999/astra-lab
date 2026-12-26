function help() {
  const p=dialog(tr('Fold 语法速查','Fold quick reference'))
  const examples=[
    [tr('先写事实，再写结构','Start with facts and structure'),
      tr('每张幻灯片一个 page，只有一个直接子节点。每层缩进两个空格。数据按行用 | 分隔，带空格的内容用双引号。','One page with one body. Indent by two spaces per level. Separate table rows with | and quote fields containing spaces.'),
      '@a Quay 18 | Hill 14 | Market 8\npage linen "Morning" "Wait by stop" "Synthetic sample"\n  row 7:4\n    plot bar @a unit=" min" hot={a.imax.2}\n    panel deep\n      stat "{a.max.2} min" {a.argmax.2}'],
    [tr('图层和数据','Views and data'),
     tr('bar、line 可加 +dot。range+dot 使用低值、中值、高值。pair 接收前后两列。line 的缺测值用 ?。hot 从 1 开始。','Use bar or line with optional +dot. range+dot takes low, center, high. pair takes before and after. Mark missing line samples with ?. hot starts at 1.'),
     '@a A 10 14 23 | B 8 12 19\npage press LAB Ranges Source\n  plot range+dot @a min=0 max=30 hot=1'],
    [tr('图解和布局','Diagrams and layout'),
     tr('flow 使用有向边，跨层连线可以写 route=roof。steps 接收标题和描述，time 多一个前置日期。matrix 和 table 的第一行是表头。row、col、grid、auto 可以嵌套。','flow takes directed edges. Use route=roof to land shortcuts on top. steps takes title and body. time adds a date first. matrix and table start with a header. Nest row, col, grid and auto.'),
     '@a Read Edit | Read Check | Edit Print | Check Print\npage dusk STUDIO Workflow Example\n  flow @a hot=Print'],
    [tr('绑定和复用','Bindings and reuse'),
     tr('引用表格单元格 {a.1.2}，或用 max、min、sum、span、diff、argmax、argmin、imax、imin。聚合跳过问号。组件参数以 $ 开头。','Bind a cell with {a.1.2} or use max, min, sum, span, diff, argmax, argmin, imax, imin. Aggregates skip ?. Component parameters start with $.'),
     '@a A 1 | B 2\n@b A 5 | B 4\ndef chart series\n  plot bar $series max=6\npage iris TEST Pair Source\n  row\n    use chart @a\n    use chart @b'],
    [tr('自定义局部图形','Draw custom geometry'),
     tr('画布为 1440 × 810。draw 保持局部宽高比。矩形和椭圆用左、上、宽、高与颜色。poly 是闭合多边形，wire 是折线，repeat 是平移复制。','The 1440 × 810 canvas preserves local draw aspect ratios. rect and oval take x, y, width, height, color. poly closes, wire draws a path. repeat translates its children.'),
     'canvas linen\n  draw 1440 810\n    repeat 8 150 0\n      poly accent 108 164 235 230 235 595 108 525\n    text 108 630 1120 80 42 left ink Study bold=yes'],
  ]
  for (const [heading,body,s] of examples) {
    p.append(el('h3',heading),el('p',body),pre(s),action(word('copy'),()=>copyText(s)))
  }
}
function baselineOptions() {
  const opts=$('split').value==='R'?['repeat','tuples','objects','literal']:
    ['repeat','tuples','objects','tags','template','bound','templateBound','vega-lite','dot','antv']
  setOptions('baseline',opts.map(k=>[k,name(k)]))
}
function study() {
  const split=$('split').value,base=$('baseline').value,cost=$('cost').value,u=$('measure').value
  const method=split==='R'?'synthesis':base==='templateBound'?'bound':'fold'
  const diff=['dot','vega-lite','antv'].includes(base)
  const rows=runs.cases.filter(c=>split.includes(c.id[0]))
  const subset=rows.filter(c=>base==='antv'?c.antv:diff?c.different?.engine===base:c.exact[base])
  const get=(c,k)=>k==='antv'?c.antv:k===c.different?.engine?c.different:c.exact[k]
  const amount=(c,k)=>get(c,k)[cost==='shared'?'warmTotal':cost][u]
  const sum=k=>subset.reduce((s,c)=>s+amount(c,k),0)+(cost==='shared'?runs.config.guideSizes[['synthesis','literal'].includes(k)?'fold':k][u]:0)
  const a=sum(base),b=sum(method)
  $('equiv').textContent=diff?tr('相同内容 · 不同画面','Same brief · Different visuals'):tr('相同图元、顺序与样式','Identical marks, order and style')
  $('factor').textContent=(a/b).toFixed(2)+'×'
  $('support').textContent=tr('对照 / '+name(method)+'  ·  覆盖 '+subset.length+' / '+rows.length+' 页',
    'Baseline / '+name(method)+'  ·  Coverage '+subset.length+' / '+rows.length)
  const bars=$('totalBars')
  bars.replaceChildren()
  for (const [k,v] of [[base,a],[method,b]]) {
    const label=el('div',undefined,'barlabel'),track=el('div',undefined,'track'),bar=el('div',undefined,'bar'+(k===base?' muted':''))
    label.append(el('span',name(k)),el('b',fmt(v)))
    bar.style.width=v/Math.max(a,b)*100+'%'
    track.append(bar);bars.append(label,track)
  }
  const msg=[]
  if (split==='R') msg.push(tr('反向样本从独立坐标图开始。平移搜索是在看到 R03 后加入的。','Reverse cases start with independent coordinates. The translation search was added after inspecting R03.'))
  if (base==='antv') msg.push(tr('* 冻结后补测。只记录程序与内容检查，不附带外部字体。','* Post-freeze supplement. Program and content checks only, without external fonts.'))
  if (diff) msg.push(tr('真实引擎的输出只比较内容，画面、层级和编辑能力不同。','Real engines differ in layout, hierarchy and editability. Only content is paired.'))
  else if (base.includes('template')) msg.push(tr('只统计开发模板命中的样本，其余页面未计入。','Only matching development templates enter these totals.'))
  if (cost==='shared') msg.push(tr('上方总量另加一次指南，下表逐页只含输入和输出。','Totals include the guide once. Individual rows exclude that one-time cost.'))
  if (u==='tokens') msg.push(tr('o200k_base 为分词器估算，无法测量模型内部推理。','o200k_base estimates do not measure private reasoning.'))
  $('warning').textContent=msg.join(' ')
  const table=$('scores')
  table.replaceChildren()
  const header=el('tr')
  for (const k of [tr('样例','Example'),name(base),name(method),tr('长度比','Ratio'),tr('图元','Marks'),tr('查看','Inspect')]) header.append(el('th',k))
  table.append(header)
  for (const c of subset) {
    const i=examples.findIndex(e=>e.id===c.id),row=el('tr')
    const title=el('td')
    title.append(action(c.id+'   '+examples[i].title,()=>{setPage(false);selectExample(i)},'plain'))
    const x=amount(c,base),y=amount(c,method),quality=c.check?.quality||c.quality
    const open=el('td')
    open.append(action(tr('证据 ↗','Evidence ↗'),()=>proof(c,base,method),'plain'))
    row.append(title,el('td',fmt(x)),el('td',fmt(y)),el('td',(x/y).toFixed(2)+'×',x>=y?'gain':'loss'),el('td',String(quality.texts+quality.shapes)),open)
    table.append(row)
  }
  const notes=[
    [tr('比较的边界','Scope'),tr('16 个开发样本、12 个生成式留出样本、3 个手绘坐标对照。留出的具体值与组合在编译器冻结后抽取，设计者事先知道题型。',
      '16 development, 12 generated holdout and 3 coordinate-first controls. Values and combinations were sampled after the freeze. The designer knew the task families.')],
    [tr('第一次运行','First read'),tr('初测通过 11/12。检查器误把右侧折线图当成大数字模块，修正检查器后为 12/12。原始结果保存在 results/first.json。',
      'First read 11/12. The observer mistook a right-hand line chart for a statistic. Correcting the observer yielded 12/12, with first results preserved.')],
    [tr('可编辑性','Editability'),tr('28 页语义样例的 601 个文本框与 729 个矢量图元通过原生对象核对。独立渲染使用 LibreOffice，未在桌面版 PowerPoint 上测试。',
      'The 28 semantic slides contain 601 native text boxes and 729 native shapes. Independently rendered with LibreOffice. Desktop PowerPoint was not tested.')],
    [tr('有哪些成本没算','Costs outside the table'),tr('固定样例使用确定性编码器。未测人类偏好、模型试写、反复修正或训练开销。图元相等不能证明文字主张正确。',
      'Deterministic encoders. Human preference, model generation, retries and training were not measured. Mark equality cannot prove the narrative is true.')],
  ]
  $('notes').replaceChildren(...notes.map(([h,s])=>{const d=el('div');d.append(el('h3',h),el('p',s));return d}))
}
function proof(c,base,method) {
  const item=examples.find(d=>d.id===c.id)
  const s=compile(item.source)
  const panel=dialog(c.id+'  /  '+item.title,true)
  const pair=el('div',undefined,'pair')
  const ref=fixtures.proofs[c.id]
  function getCode(key) {
    if (['tuples','repeat','objects'].includes(key)) return encode(s,key)
    if (key==='tags') return print(parse(item.source),'tags')
    if (key==='fold' || key==='synthesis') return item.source
    if (key===c.different?.engine) return ref.external
    return ref[key]
  }
  for (const key of [base,method]) {
    const section=el('div')
    const output=key==='antv'?c.antv.output:c.exact[key]?.output||c.different.output
    section.append(el('h3',name(key)+'  ·  '+output.tokens+' tok  /  '+fmt(output.bytes)+' B'))
    const preview=el('div',undefined,'large-art')
    if (key==='antv') {
      preview.append(el('p',tr('AntV 在服务端生成的 SVG 带有外部字体引用。本文件只保留程序与内容检查结果。','AntV SVG references external fonts. This file contains the program and content checks only.')),pre(JSON.stringify(c.antv.observer,null,2),'light'))
    } else if (key===c.different?.engine) {
      const img=el('img')
      img.alt=name(key);img.src='data:image/svg+xml;base64,'+ref.art
      img.style.cssText='height:100%;width:100%;object-fit:contain'
      preview.append(img)
    } else if (key.startsWith('template')) {
      preview.innerHTML=svg(s)
      section.append(el('p',tr('这里显示已核对的目标图。Mustache 的独立解码可用 npm run verify 复现。',
        'Verified reference. Replay the separate Mustache decoder with npm run verify.')))
    } else {
      const code=getCode(key)
      const decoded=['tuples','repeat','objects'].includes(key)?decode(code,key):
        compile(code,key==='bound'?parse(item.source).data:undefined)
      const art=svg(decoded)
      if (art!==svg(s)) throw Error('Benchmark replay mismatch')
      preview.innerHTML=art
    }
    section.append(preview,pre(getCode(key)))
    pair.append(section)
  }
  panel.append(pair,el('h3',tr('原始输入','Common input')),pre(ref.input,'light'),
    el('h3',tr('视觉检查与计时','Visual checks and timing')),pre(JSON.stringify({check:c.check||c.quality,
      office:fixtures.audit[c.id],baseline:base==='antv'?c.antv:c.exact[base]||c.different,method:c.exact[method]},null,2)))
}
function setPage(showStudy) {
  $('book').hidden=true
  $('bookTab').classList.remove('active')
  $('study').hidden=!showStudy
  $('studio').hidden=showStudy
  $('studioTab').classList.toggle('active',!showStudy)
  $('studyTab').classList.toggle('active',showStudy)
  if (showStudy) study()
  window.scrollTo(0,0)
}
$('studioTab').onclick=()=>setPage(false)
$('studyTab').onclick=()=>setPage(true)
document.querySelector('.brand').onclick=e=>{e.preventDefault();setPage(false)}
$('lang').onclick=()=>{
  english=!english
  translate()
  refresh()
  if (!$('study').hidden) study()
  if (!$('book').hidden) refreshBook()
  if (mode==='data' && valid) dataEditor()
}
$('code').oninput=delayed
$('code').onscroll=syncScroll
$('code').onkeydown=e=>{
  if (e.key==='Tab' && !e.shiftKey) {
    e.preventDefault()
    const a=$('code')
    a.setRangeText('  ',a.selectionStart,a.selectionEnd,'end')
    delayed()
  }
}
$('modes').onclick=e=>{if (e.target.dataset.mode) showMode(e.target.dataset.mode)}
$('theme').onchange=()=>{
  doc.roots.find(n=>n.tag!=='def').args[0]=$('theme').value
  $('code').value=print(doc,currentFormat)
  refresh()
}
$('against').onchange=refresh
$('reset').onclick=()=>selectExample(index,true)
$('tidy').onclick=()=>{
  refresh()
  if (valid) { $('code').value=print(doc,currentFormat);refresh() }
}
$('copy').onclick=()=>copyText($('code').value)
$('art').onclick=e=>{
  const hit=e.target.closest('[data-i]')
  if (hit) locate(+hit.dataset.i)
}
$('boxes').onclick=()=>{
  showBoxes=!showBoxes
  $('boxes').setAttribute('aria-pressed',String(showBoxes))
  drawOverlay()
}
$('zoom').onclick=()=>{
  const panel=dialog($('name').textContent,true),shell=el('div',undefined,'large-art')
  shell.innerHTML=svg(scene);panel.append(shell)
}
$('download').onclick=()=>download(examples[index].id+'.pptx',pptx([scene]),pptType)
$('exportMore').onclick=exportMenu
$('trace').onclick=trace
$('compare').onclick=comparison
$('help').onclick=help
$('browse').onclick=$('all').onclick=browse
$('prev').onclick=()=>selectExample(index-1)
$('next').onclick=()=>selectExample(index+1)
$('close').onclick=()=>$('modal').close()
$('modal').onclick=e=>{
  if (e.target===$('modal')) {
    const r=$('modal').getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) $('modal').close()
  }
}
$('split').onchange=()=>{baselineOptions();study()}
for (const id of ['baseline','measure','cost']) $(id).onchange=study
$('results').onclick=()=>download('fold-measurements.json',JSON.stringify({runs,guides,audit:fixtures.audit},null,2),'application/json')
translate()
selectExample(0)
