/* UI glue. Everything is local and ephemeral. No persistence or fetch. */
(function(){
'use strict'
const R=Rift,V=RiftView,S=RiftScale,D=RiftDraw,C=D.palette,G=RiftGen,F=RiftRef,A=RiftAtlas
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const esc=D.esc,ico=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`,option=(v,s,checked)=>`<option value="${esc(v)}"${checked?' selected':''}>${esc(s)}</option>`
const chip=state=>`<span class="pill ${state}">${R.labels[state]}</span>`
const scenarios=[...G.builtins,G.stress(),window.RIFT_PUBLIC]
const sceneNames=['服务延迟','街区降温','课程练习','边界反例','40 × 32 压力样本','月度温差']
const headings=['哪些改动在不同工况下效果相反？','哪些改造让街区有升温也有降温？','同一种练习，哪些班级表现相反？','一条宽区间，能算作两份证据吗？','40 个项目，哪些经得住剔除？','同一年中，哪些月份同比升温或降温？']
const sublines=['改动后的延迟减去改动前的延迟。正值表示变慢，负值表示变快。','比较各街区改造前后的地表温度。正值表示升温，负值表示降温。','比较新旧练习下的得分。正值表示提高，负值表示降低。','试着切换到“一组也不删”，再看单一宽窗、精细边界与恰好相等。','八种合成分布依次出现。可调整阈值、剔除预算，或换成精确表检查并列。','NASA 全球月度距平的同比差，正值为升温。额外的 ±0.01℃ 容差仅作演示。']
const state={scene:0,ir:null,d:4,r:1,focus:1,omit:[],sim:null,view:'fold',mode:'auto',page:'lab',offset:0}
let model,current,toastTimer
const go=(el)=>el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
const notice=s=>{clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3200)}
function modal(title,body){
  $('#modalTitle').textContent=title;$('#modalBody').innerHTML=body
  if(!$('#modal').open)$('#modal').showModal()
  $('#modal').scrollTop=0
}
function download(name,bytes,mime='application/octet-stream'){
  const blob=bytes instanceof Blob?bytes:new Blob([bytes],{type:mime})
  const a=document.createElement('a'),url=URL.createObjectURL(blob)
  a.download=name;a.href=url;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
const fmtCell=a=>a?`${V.signed(a[1])} [${a[0]}, ${a[2]}]`:'缺失'
const nameAt=i=>esc(state.ir.g[i])
function activeInput(){
  const ir=R.parse(state.ir)
  if(state.sim)for(const e of state.sim.checks){
    const a=ir.rows[state.sim.row][e.i+1],v=e.side==='+'?a[2]:a[0]
    ir.rows[state.sim.row][e.i+1]=[v,v,v,a[3]??1]
  }
  if(state.sim)ir.source='模拟复测 · '+ir.source.slice(0,84)
  ir.view=state.view;ir.at=[state.d,state.r];ir.axis=state.mode;ir.focus=state.focus
  return ir
}
function setup(i){
  state.scene=i;state.ir=R.parse(scenarios[i])
  state.focus=i===0?1:state.ir.focus;state.offset=0;state.omit=[];state.sim=null;state.mode=state.ir.axis
  ;[state.d,state.r]=state.ir.at
  state.view=state.ir.view
  $('#scene').innerHTML=scenarios.map((s,j)=>option(j,j<5?'合成 · '+sceneNames[j]:j===5?'公开 · '+sceneNames[j]:'导入 · '+s.title,j===i)).join('')
  $('#headline').textContent=headings[i]??state.ir.title
  $('#subline').innerHTML=esc(sublines[i]??state.ir.measure)+' <span style="white-space:nowrap">'+state.ir.rows.length+' 项 × '+state.ir.g.length+' 组</span>'
  $('#unit').textContent=state.ir.unit
  $('#r').max=state.ir.g.length-1
  const M=Math.max(state.d,...state.ir.rows.map(row=>R.index(row.slice(1)).range),.001)
  const step=M>=50?1:M>=10?.5:M>=1?.1:Math.max(1e-8,M/100)
  $('#threshold').max=Math.min(1e6,Math.ceil(M/step)*step);$('#threshold').step=step
  $('#source-note').innerHTML=`<b>${esc(state.ir.source)}</b>　${esc(state.ir.note||state.ir.measure)} 区间支持的结论仅限可用工况，不推断概率或因果。`
  refresh(true)
}
function refresh(resetScroll=false){
  const {d,r,ir}=state
  model=V.compile(activeInput(),{omit:state.omit})
  const data=$('#d')
  data.value=d;data.style.width=Math.min(8,Math.max(1.5,String(d).length+.4))+'ch'
  $('#r').value=r;$('#minus').disabled=r===0;$('#plus').disabled=r>=ir.g.length-1
  const slide=$('#threshold')
  if(d>+slide.max)slide.max=d
  slide.value=d;slide.style.setProperty('--pos',100*d/(+slide.max||1)+'%')
  const longValue=String(d).length>6||[...ir.unit].length>5
  data.title='±'+d+' '+ir.unit
  $('.instrument').classList.toggle('long-value',longValue)
  $('#rule').innerHTML=(longValue?'<span class="threshold-full">门槛 ±'+d+' '+esc(ir.unit)+'</span>':'')+`<b>正负各需 ${r+1} 个不同工况</b><br> 同一工况只计一次，等于门槛不算。`
  const changed=!!state.omit.length||state.sim
  $('#changes').hidden=!changed
  if(changed){
    const list=state.omit.length?'全表暂时移除 '+state.omit.map(nameAt).join('、')+'。':''
    const sim=state.sim?'模拟复测成功，'+esc(ir.rows[state.sim.row][0])+'的 '+state.sim.checks.map(c=>nameAt(c.i)).join('、')+' 暂取有利端点。':''
    $('#changes').innerHTML=`<span>${list}${sim}</span><button id="revert" class="link">撤销模拟</button>`
  }
  $('#view-tabs').innerHTML=Object.entries(V.names).map(([id,n],i)=>`${i===3?'<span class="separator"></span>':''}<button data-view="${id}" ${i>=3?'data-baseline="true"':''} aria-pressed="${state.view===id}" class="${state.view===id?'active':''}">${n}</button>`).join('')
  legend()
  drawChart(resetScroll)
  evidence()
  detail()
}
const swatches=`<span class="swatches"><span class="sw C"><i></i>必有</span><span class="sw P"><i></i>可有</span><span class="sw X"><i></i>误配</span><span class="sw N"><i></i>未达</span></span>`
function selector(){
  return `<label class="select-wrap"><select aria-label="横轴类型" id="axisMode">${['auto','window','linear','rank','log'].map(k=>option(k,V.axes[k],k===state.mode)).join('')}</select>${ico('down')}</label>`
}
function legend(){
  const v=state.view
  $('#legend').innerHTML=({
    fold:swatches+selector(),
    count:`<span><b class="good">绿色保证</b>　<span style="color:var(--blue)">蓝色可行</span>　<span class="error">橙色放宽</span>　虚线为每侧所需组数</span>`+selector(),
    forest:`<span>横线是区间，点是估计，色带在 ±${state.d} ${esc(state.ir.unit)} 之间。</span><button class="link" data-action="raw">工况编号</button>`,
    heat:`<span>↑ ↓ 确定方向　+ − 可达方向　± 两侧均可　· 未达　∅ 缺失或移除　小字为代价</span><button class="link" data-action="raw">工况编号</button>`,
    plan:`<span>每侧需 ${state.r+1} 组。绿色已有，蓝色待复测。字母为工况编号。</span><button class="link" data-action="raw">工况编号</button>`,
    table:'<span>实、可、松依次是保证界、可行界和放宽界。破是破坏数，费为最低核验代价。— 表示无解。</span>'
  })[v]
}
function drawChart(resetScroll=false){
  const host=$('#chart')
  const {ir,view,levels}=model,n=ir.rows.length
  const per=view==='forest'?Math.max(2,Math.min(12,Math.floor(120/ir.g.length))):view==='plan'||view==='heat'?16:24
  state.offset=Math.floor(state.focus/per)*per
  const indices=Array.from({length:Math.min(n-state.offset,per)},(_,j)=>state.offset+j)
  current=V.chart(model,{width:Math.floor(host.clientWidth)||750,mode:state.mode,focus:state.focus,indices})
  host.innerHTML=current.svg({fluid:true})+current.areas.map(a=>`<button class="hit" data-row="${a.i}" aria-label="${esc(a.label)}" aria-pressed="${state.focus===a.i}" style="top:${100*a.y/current.h}%;height:${100*a.h/current.h}%"></button>`).join('')
  const a=model.rows[state.focus]
  const axisNote=state.mode==='auto'?(current.map?.alignment?.limited?'仅优先分开前两档，其余请查表。':'邻近保证界会错开，长度不代表精确比例。'):state.mode==='window'?'窗内不计长度，两侧同尺度。':state.mode==='rank'?'不同端点等距，长度不表示差值。':state.mode==='log'?'按 log(1 + 幅度) 压缩。':'横轴与数值成正比。'
  const note={
    fold:`各行从上到下容许剔除 ${levels.join('、')} 组，粗层为当前预算。${current.map?.gap?'框内读当前门槛。':''}${axisNote}`,
    count:'横轴是门槛，纵轴是每侧能同时满足的工况数。重合时绿色盖住蓝色，蓝色盖住橙色。'+axisNote,
    plan:'在所有待查工况都得到所需结果时，这是一组最低代价分配。它不保证成功，也未估计各方向的概率。',
    forest:'所有行共用同一线性刻度。区间越过门槛只代表可能，整段越过才算确定。省略的长值可在明细查看。',
    heat:'颜色和符号共同编码。± 不能在正负两边同时使用。每个工况至多贡献一个方向。',
    table:'界值是开边界。例如门槛等于保证界时，不再保证成立。表格由独立端点扫描得到。'
  }[view]
  $('#boardBottom').innerHTML=`<div class="bar"><span>${esc(note)}</span><button class="link jump" data-action="jump">追查 · ${esc(a.name)}　${R.labels[a.t.state]} ${ico('go')}</button></div>${n>per?`<div class="bar pages"><span>第 ${state.offset+1}–${state.offset+indices.length} 项，共 ${n} 项</span><div class="row-flex"><button class="icon" data-to="${state.offset-per}" ${state.offset===0?'disabled':''}>${ico('left')}</button><button class="icon" data-to="${state.offset+per}" ${state.offset+per>=n?'disabled':''}>${ico('right')}</button></div></div>`:''}`
  if(resetScroll){
    const area=current.areas.find(a=>a.i===state.focus)
    $('#chartScroll').scrollTop=area&&area.y+area.h>$('#chartScroll').clientHeight?Math.max(0,area.y-18):0
  }
}
function miniature(cell,max,d,removed,hot){
  const s=new D.Scene(128,25,'区间位置'),x=v=>64+60*v/max
  s.box(x(-d),3,Math.max(.5,x(d)-x(-d)),19,'#E8ECEB')
  s.line(64,2,64,23,'#9CAFAD',1)
  s.line(2,12.5,126,12.5,'#D2DBD9',1)
  if(!cell)return '<span class="missing-note">缺失</span>'
  else{
    const col=removed?C.dim:hot?(state.sim?C.C:model.rows[state.focus].t.state==='X'?C.X:C.P):C.ink
    s.line(x(cell[0]),12.5,x(cell[2]),12.5,col,2.2)
    for(const v of [cell[0],cell[2]])s.line(x(v),8,x(v),17,col,1.5)
    s.dot(x(cell[1]),12.5,4,col)
  }
  return s.svg({fluid:true})
}
function diagnosis(a,plan){
  const t=a.t,s=t.state,k=t.k,uu=esc(state.ir.unit)
  let title='',desc='',actions=''
  if(s==='C'){
    title=t.r?`移除任意 ${t.r} 组后，仍有相反方向`:'确定存在相反方向'
    desc=t.critical.length?`若先单独移除${t.critical.map(nameAt).join('、')}中的任一组，再按当前预算检验，就不能保证。`:`需至少拿掉 ${t.g} 组才会失去原有保证。当前预算之外还可再少 ${t.g-1-t.r} 组。`
    if(t.critical.length)actions=`<button class="outlined" data-omit="${t.critical[0]}">试移除 ${nameAt(t.critical[0])}</button>`
  }else if(s==='P'){
    const e=plan.checks[0]
    const descs=plan.checks.map(c=>`${nameAt(c.i)} ${c.side==='+'?'&gt; +':'&lt; −'}${t.d} ${uu}`)
    title=`低成本复测 · <b>${nameAt(e.i)}${plan.checks.length>1?' 等 '+plan.checks.length+' 组':''}</b>`
    desc=`若${descs.join('，且')}，即可补足。代价下界 ${plan.cost}${state.scene===0?' 机时':''}，不代表最可能成功。`
    actions=`<button class="light" data-action="branch">逐次复测</button><button class="outlined" data-action="confirm">模拟全部证实</button><button class="outlined" data-omit="${e.i}">试移除 ${V.id(e.i)}</button>`
  }else if(s==='X'){
    const repeat=t.marks.flatMap((z,i)=>z==='?'?[nameAt(i)]:[])
    title=`同一组被算了两次`
    desc=`正负分别可用 ${t.p} 和 ${t.n} 组，实际只有 ${t.v} 个不同工况，需 ${2*k} 个。${repeat.join('、')}只能选一边。应补充至少 ${t.gap} 个合适的新工况。`
    if(t.r)actions='<button class="light" data-action="easier">少剔除一组再看</button>'
  }else if(s==='N'){
    title='现有工况不足以配对'
    desc=`每侧要 ${k} 组，正向最多 ${t.p} 组，负向最多 ${t.n} 组。至少还缺 ${t.gap} 个方向合适的独立工况。${a.miss?'先核查缺失项。':''}`
    if(t.r)actions='<button class="outlined" data-action="easier">少剔除一组再看</button>'
  }else{title='暂无可判断的工况';desc='先补齐有效区间或恢复已移除的工况。缺失项不作零值处理。'}
  return `<h3>${title}</h3><p>${desc}</p>${actions?'<div class="actions">'+actions+'</div>':''}`
}
function evidence(){
  const a=model.rows[state.focus],t=a.t,pr=R.plan(a.cells,t.d,t.r),k=t.k,sel=state.focus
  const trace=a.raw.map((cell,j)=>{
    const off=state.omit.includes(j),hot=pr?.checks.some(c=>c.i===j)||t.state==='X'&&t.marks[j]==='?'
    return `<div class="trace-row ${off?'off':''} ${hot?'hot':''}"><button data-action="raw" class="t-label" title="${nameAt(j)}"><b>${V.id(j)}</b>${nameAt(j)}</button><div class="tiny" title="${esc(fmtCell(cell))}">${miniature(cell,Math.max(1e-7,model.rawMax,...a.raw.filter(Boolean).map(c=>Math.max(-c[0],c[2]))),t.d,off,hot)}</div><span class="val" title="${esc(fmtCell(cell))}">${cell?esc(V.signed(cell[1])):'—'}${hot&&cell?'<sup>＊</sup>':''}</span><button class="icon" data-omit="${j}" aria-label="${off?'恢复':'移除'}${nameAt(j)}" title="${off?'恢复':'从全部项目移除'}${nameAt(j)}" ${!cell&&!off?'disabled':''}>${ico(off?'hidden':'eye')}</button></div>`
  }).join('')
  $('#evidence').innerHTML=`<div class="evidence-top"><div class="caption"><span>${ico('focus').replace('<svg','<svg class="inline-ico"')}证据追溯</span><span><button aria-label="上一项" class="icon" data-step="-1">${ico('left')}</button><b class="mono">${String(sel+1).padStart(2,'0')} / ${String(model.rows.length).padStart(2,'0')}</b><button aria-label="下一项" class="icon" data-step="1">${ico('right')}</button></span></div>
    <div class="selected-title"><h2>${esc(a.name)}</h2>${chip(t.state)}</div>
    <div class="metrics"><div><span>确定正向 / 需</span><b>${t.a} / ${k}</b></div><div><span>确定负向 / 需</span><b>${t.b} / ${k}</b></div><div><span>双向可选</span><b>${t.p+t.n-t.v} 组</b></div></div></div>
    <div class="diagnosis">${diagnosis(a,pr)}</div>
    <div class="trace"><div class="trace-head"><span>工况</span><span>← 负　区间　正 →</span><span>估计 / 移除</span></div><div class="trace-list">${trace}</div><button class="link" data-action="raw">查看区间和代价 ${ico('right')}</button></div>`
}
function detail(){
  const a=model.rows[state.focus],t=a.t,k=t.k,pr=R.plan(a.cells,t.d,t.r)
  const band=depthDiagram(a,model,Math.max(260,Math.round(($('#detail').clientWidth-40)*(innerWidth>989?.53:1))))
  const support=pr?['pos','neg'].map((side,j)=>`<div class="step"><strong>${j?'负':'正'}向需要 ${k} 组</strong>${pr[side].map(i=>nameAt(i)+(pr.checks.some(v=>v.i===i)?'（待测）':'')).join('、')}</div>`).join(''):`<div class="step"><strong>无法同时满足</strong>正负分别可达 ${t.p} / ${t.n} 组。合并去重只有 ${t.v} 组，需要至少 ${2*k} 组。</div>`
  $('#detail').innerHTML=`<div class="detail-summary"><div><h2>${esc(a.name)}的判定依据</h2><p>给定门槛 ±${t.d} ${esc(model.ir.unit)}，可保证 ${t.g} 对，最多能配成 ${t.h} 对。</p></div><button class="outlined" data-action="allLevels">完整预算表 ${ico('right')}</button></div><div class="detail-body"><div><h4>删除预算与开边界</h4><div class="fit-svg">${band.svg({fluid:true})}</div><p>实为保证界，可为可行界，松为允许复用的放宽界。门槛须严格小于相应界值。${t.m?'':'该行没有可用区间。'}</p></div><div><h4>${pr?'一组不重复的分配':'容量检查'}</h4>${support}<div class="step"><strong>失去保证至少需移除 ${t.g} 组</strong>${t.g?'由确定正向和确定负向中较少的一侧决定。':'当前门槛下尚无保证。'} 点估计供追查参考，判定仅用区间端点。</div></div></div>`
}
function depthDiagram(a,m,w){
  const W=w,small=W<390,n=Math.min(6,m.ir.g.length),first=Math.max(0,Math.min(m.r-2,m.ir.g.length-n)),H=n*25+36
  const scene=new D.Scene(W,H,'按预算查看三个端点'),left=34,cols=small?100:150,plot=W-left-cols-6
  const x=v=>left+plot*v/m.max,px=i=>W-cols+(i+.5)*cols/3
  scene.text(12,17,'r',12,C.mid)
  ;['实','可','松'].forEach((v,j)=>scene.text(px(j),17,v,11,C.mid,'middle'))
  scene.text(left,17,'0',11,C.mid)
  scene.text(left+plot,17,D.fmt(m.max),11,C.mid,'end')
  const map=S.scale(plot,m.d,m.max,'linear')
  for(let i=0;i<n;i++){
    const r=first+i,t=a.ix.slice(r),y=27+i*25
    if(r===m.r)scene.box(0,y-4,W,24,C.selected,'',4)
    scene.text(13,y+12,r,12,C.ink,'middle',r===m.r?750:500)
    S.bands(scene,t,map,left,y,15,'depth'+r)
    ;[t.G,t.P,t.S].forEach((v,j)=>scene.text(px(j),y+12,D.fmt(v,5),12,[C.C,C.P,C.X][j],'middle',650,'',cols/3-1))
  }
  scene.line(x(m.d),24,x(m.d),H-10,C.ink,1.5)
  return scene
}
