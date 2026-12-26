;(function(){
'use strict'
const {$,esc,ico,option,download,chip,swatches}=Lab
const R=Rift,V=RiftView,S=RiftScale,D=RiftDraw,A=RiftAtlas,G=RiftGen,C=D.palette,B=window.RIFT_DATA
const remember={id:'fold',sample:2,gate:4,r:1,width:112,set:'precision',side:'neg',extra:false}
const labels={fold:'保留总览，读数与精确表打平。加入读窗后继续检验几何。',count:'保留。门槛变化时可直接定位容量下降的位置。',rank:'仅四轨还无法识别重用，加入第五轨后窄屏常需横滚。',flow:'不保留。节点数与热图类似，连线仍要逐项追踪。',plan:'保留。能在最低费用之外给出可复核的名单。',matrix:'不保留。候选数量随工况数近似平方增长，还需排除共享端点。',world:'不保留。能显示所有联合可能性，却失去了工况身份。',knockout:'不保留整棵树。分枝过多，仅把单项移除带入成品。',path:'不保留。受录入次序影响，无法反查原门槛。',cost:'不保留。代价可直接读出，具体核验名单却消失了。',balance:'不保留。当前门槛下清晰，改动门槛需要重新分池。',mask:'不保留。保留方向轨迹的代价是列数随端点数扩张。',forest:'原始值对照。能读点与区间，最适合逐项核查。',heat:'离散方向对照。丢失了绝对端点，不能从静态图反推精确阈值。',table:'同样的预计算，独立实现。读数少、数值准，几何没有独占优势。'}
const methodNames={linear:'线性原轴',log:'对数轴',rank:'端点等距',window:'只加读窗',pin:'只做保序',elastic:'保序 + 读窗'}
const methodIds=Object.keys(methodNames)
const fieldNames=['','判断状态','破坏数','两条界值','最低代价','原始值']
const select=(id,choices,v)=>`<label class="select-wrap"><select aria-label="${id==='samples'?'样本类别':id==='plotWidth'?'虚拟绘图区宽度':id==='diagramSample'?'候选案例':'候选机制'}" id="${id}">${Object.entries(choices).map(([a,b])=>option(a,b,String(v)===a)).join('')}</select>${ico('down')}</label>`
function render(){
 const attempt=B.screen
 $('#research').innerHTML=`<div class="heading"><div><h1>一种工况，不能站在两边。</h1><p>从一个会误导工程判断的反例，走到一把能反查证据的尺。</p></div><button class="outlined" id="saveMetrics">${ico('download')}导出实验摘要</button></div>
 <section class="paper module labStory">
   <div class="story-text"><div class="kicker">01　关键约束</div><h2>三个工况，填不满四个位置</h2>
    <p>门槛是 4，剔除预算是 1。A 一定为正，B 一定为负。C 的范围是 [−10,12]，两边都可以选它。若各自数，正向有 A、C，负向有 B、C。</p>
    <p>把 C 实际放进其中一队，另一队就空出一个位置。接着加上一个确定为正的 D，再试一次。</p>
    <button class="link" data-page="lab">回到实验台 ${ico('go')}</button></div>
   <div class="puzzle"><div class="row-flex"><button id="toggleC" class="outlined">${ico('swap')}把 C 换边</button><button id="toggleD" class="light"></button></div><div id="slots"></div><div id="puzzleStatus"></div></div>
 </section>
 <section class="paper module"><div class="kicker">02　把约束编成图形</div><h2>每一层有三条边界</h2>
  <div class="theory-grid"><div><div class="fit-svg" id="lesson"></div>${swatches}<p>横向从 0 扫过效果门槛。向下每多删一组，两侧就各多需要一份证据。读窗把门槛两侧分开，附近数值不会被挤到同一条线上。读窗本身没有量值。</p></div>
  <div class="keylist"><div><b>实 · 保证界 G</b><span>把正向下界和翻折后的负向下界分别从高到低排。取两边第 k 个，再取较小值。</span></div>
    <div><b>松 · 放宽界 S</b><span>把下界换为各自能达到的最远端。这一步还允许两侧使用相同工况。</span></div>
    <div><b>可 · 可行界 P</b><span>每组只保留绝对值最大的端点，找第 2k 个，与 S 取较小值。P 到 S 之间就是重复占用形成的虚高区。</span></div>
  </div></div>
  <details><summary>为什么只检查这三个数就足够？</summary><p>设 k = 1 + 剔除预算。一次选定每个工况的真实值后，要经受任意剔除，正负必须各有至少 k 个。假如正向候选共 p 个、负向候选共 n 个、去重后共 u 个，那么分配可行当且仅当 p ≥ k、n ≥ k、u ≥ 2k。先用只能归一侧的工况，再把两边缺口交给共用项。三个条件正好保证缺口填得满。将条件改写成第 k 或第 2k 大端点，就得到上面的边界。</p><p>任一侧的排名不足或小于零时，界值记为 0。严格比较门槛 d 与界值。所有推理只覆盖有值工况，且需要区间允许的值能自由组合。若用边际置信区间作为输入，不能把结果当成同置信度的联合结论。</p></details>
 </section>
 <section class="paper module"><div class="moduleHeading"><div><div class="kicker">03　原型档案</div><h2>12 个候选，3 个对照</h2></div>
 <div class="actions">${select('diagramSample',{'1':'请求合并','2':'提前预取'},remember.sample)}${select('diagramID',Object.fromEntries(A.names.map((k,i)=>[k,(i<12?String(i+1).padStart(2,'0'):'对照')+' · '+A.titles[k][0]])),remember.id)}</div></div>
 <div class="atlasGrid"><nav id="choices" aria-label="候选方案">${A.names.map((k,i)=>`<button data-candidate="${k}"><span>${i<12?String(i+1).padStart(2,'0'):'B'+(i-11)}</span>${A.titles[k][0]}</button>`).join('')}</nav>
 <div class="atlasView"><div class="atlasControls"><label>门槛 <input id="protoD" type="range" min="0" max="14" value="${remember.gate}"> <b id="protoValue"></b></label><label>剔除 <select id="protoR">${[0,1,2,3].map(i=>option(i,i+' 组',i===remember.r)).join('')}</select></label></div>
 <div id="prototype"></div><div id="prototypeCaption"></div></div></div>
 <div class="fine">A–H 按工况顺序编号。实 / 可 / 重 / 空 / 缺 对应必有、可有、误配、未达、无数据。图中的 ↑ ↓ 为确定方向，+ − 为单向可达，± 表示两边都可但只能用一次，· 表示未达，∅ 表示缺失。小图过宽时可横向滑动。</div>
 </section>
 <section class="paper module"><div class="kicker">04　程序解码</div><h2>减少读数，精确表同样做得到</h2>
 <p>对 ${attempt.rows} 组查询，按已实现的路径从 SVG 的可见文字、符号或坐标反向解码，共 ${attempt.decodes.toLocaleString('en')} 题。每读一个字段计一次，已知行列的定位免费。横杠表示此读法不支持。未把程序步骤换算成人的秒数。</p>
 <div class="scroll-table table-gap"><table><thead><tr><th>首轮原型</th>${fieldNames.slice(1).map(n=>'<th>'+n+'</th>').join('')}<th>超出 320 px</th></tr></thead><tbody>${['fold','count','plan','forest','heat','table'].map(id=>{
  const a=attempt.summaries.find(b=>b.id===id)
  return `<tr><td>${a.name}</td>${[1,2,3,4,5].map(t=>'<td>'+ (a.metrics[t]?.reads??'—')+'</td>').join('')}<td>${a.over} / ${attempt.rows}</td></tr>`
 }).join('')}</tbody></table></div>
 <p>每种画法背后的计算量不同。折阶把结果预先写在图上，常规森林图需要读各组端点再计算。精确表得到相同的预计算，因此前三项和折阶打平。汇总图不能单独恢复每个原始点，成品用联动明细补回。</p></section>
 <section class="paper module"><div class="moduleHeading"><div><div class="kicker">05　拆开检验几何贡献</div><h2>拿掉文字，边界还读得清吗？</h2></div>
 <div class="actions">${select('samples',{generated:'常规整数',adversarial:'极端反例',precision:'连续小数'},remember.set)}${select('plotWidth',{112:'图宽 112 px',156:'图宽 156 px',320:'图宽 320 px',560:'图宽 560 px'},remember.width)}</div></div>
 <div id="geometrySummary"></div><div class="scroll-table" id="geometryTable"></div>
 <div id="zoomDemo"></div>
 <p>程序把 SVG 横坐标四舍五入到最近整数像素。第一个问题看判定是否变了，第二个问题要求保证界最高的所有行一个不漏。直接标注或同计算精确表可避免这些几何读数错误。此处没有录入人的结果。</p>
 <details><summary>密度极限、保留集与代价</summary>
 <p>保序读窗先让门槛和各个不同的保证界尽量留在原来的线性位置，近邻理想间距 2 px，再插入 14 px 的非量值带。连续小数样本 112 px 下，非零界值对线性原位的平均偏移为 7.763% 图宽。比较绝对差距应切到线性轴或看数字。</p>
 <p>独立保留集上，112 px 宽、180 行时，全量保序读错了 12 组中的 11 组最高项。成品在最小间距不足 1.25 px 时只保护门槛和最高两档。合成边界压力测试里 240 张面板的最高项集合均正确，但仍有 10,308 对未保护的相邻名次在取整后重合。</p>
 </details></section>
 <section class="paper module"><div class="kicker">06　证据边界</div><h2>计算核验了什么？</h2>
 <div class="summary-stats"><div><b>11,413</b><span>独立计算核对</span></div><div><b>603,343</b><span>小规模取值组合</span></div><div><b>2,003,872</b><span>逐组合检查删除子集</span></div></div>
 <p>整数样本中，若分开数两侧，2,374 项会被接受，其中 57 项无法同时满足。严格区分工况避免了这 57 项算法误报。这是对错误算法的消融，不能推断森林图的使用者会犯同样的错。</p>
 <p>基本部件都有前例，包括 Gail 与 Simon 的定性交互、森林图、UpSet 集合交叠、删组稳健性、Table Lens 焦点显示和单调回归。这里的尝试是把工况独占、三层边界、门槛读窗和具名复测组合成同一套可回溯的语法。未主张世界首创。</p>
 <p>原型和压力测试均为合成。另取 NASA GISTEMP v4 公开月值计算同月同比差，人为加 ±0.01℃ 容差。192 项判定、16 组最高项集合在 112 和 320 px 上，线性和保序读窗均无取整错误。这次没有观测到几何优势。完整来源、假设、失败记录、测试输入和脚本见源码包的 research、data、tests 和 results 目录。</p>
 <div class="actions"><button data-page="blind" class="dark">做一次个人盲测 ${ico('go')}</button><button class="outlined" data-page="lab">返回实验台</button></div></section>`
 $('#saveMetrics').onclick=()=>download('rift-benchmarks.json',JSON.stringify(B,null,2),'application/json')
 $('#toggleC').onclick=()=>{remember.side=remember.side==='pos'?'neg':'pos';puzzle()}
 $('#toggleD').onclick=()=>{remember.extra=!remember.extra;puzzle()}
 $('#samples').onchange=e=>{remember.set=e.target.value;geometry()}
 $('#plotWidth').onchange=e=>{remember.width=+e.target.value;geometry()}
 $('#diagramSample').onchange=e=>{remember.sample=+e.target.value;atlas()}
 $('#diagramID').onchange=e=>{remember.id=e.target.value;atlas()}
 $('#protoD').oninput=e=>{remember.gate=+e.target.value;atlas()}
 $('#protoR').onchange=e=>{remember.r=+e.target.value;atlas()}
 for(const b of document.querySelectorAll('[data-candidate]'))b.onclick=()=>{remember.id=b.dataset.candidate;atlas()}
 puzzle();lesson();atlas();geometry()
}
function puzzle(){
 const {extra,side}=remember
 const plus=['A',...(extra?['D']:[]),...(side==='pos'?['C']:[])],minus=['B',...(side==='neg'?['C']:[])]
 const row=(l,ids)=>`<div class="slotrow"><b>${l}</b>${Array.from({length:Math.max(ids.length,2)},(_,i)=>`<span class="${ids[i]?(ids[i]==='C'?'moving':'filled'):'empty'}">${ids[i]??'缺 1'}</span>`).join('')}</div>`
 $('#slots').innerHTML=row('正向',plus)+row('负向',minus)
 $('#toggleD').textContent=extra?'移除 D':'增加 D'
 $('#puzzleStatus').innerHTML=extra?(side==='neg'?chip('P')+' 四个位置填满了，还需证实 C 为负。':chip('P')+' 这次摆法缺负向。把 C 移到负向就可行。'):chip('X')+' 无论 C 在哪边，总有一边缺一组。'
}
function lesson(){
 const ir=G.builtins[0],a=V.compile(ir).rows[2],w=$('#lesson').clientWidth
 $('#lesson').innerHTML=Lab.depthDiagram(a,V.compile(ir),Math.max(260,w)).svg({fluid:true})
}
function atlas(){
 const {id,sample,gate,r}=remember
 $('#diagramID').value=id
 for(const b of document.querySelectorAll('[data-candidate]'))b.classList.toggle('active',b.dataset.candidate===id)
 const c=G.builtins[0].rows[sample].slice(1),el=$('#prototype')
 $('#protoValue').textContent=gate
 const v=A.render(id,c,gate,r,Math.max(320,Math.min(510,el.clientWidth-12)))
 el.innerHTML=v
 const a=B.screen.summaries.find(q=>q.id===id)
 $('#prototypeCaption').innerHTML=`<h3>${A.titles[id][0]}</h3><p>${A.titles[id][1]}</p><div class="callout">${labels[id]}</div><div class="small">已解码任务　${[...a.tasks].map(t=>fieldNames[t]).join(' · ')}　｜　超宽 ${a.over} / 156</div>`
}
function geometry(){
 const {width:w,set:k}=remember
 const group=k==='precision'?B.precision.scores.all[w]:B.study.totals[k][w]
 const base=group.linear,win=group.elastic
 $('#geometrySummary').innerHTML=`<div class="callout">在 ${w} px 图宽下，${base.n} 次阈值判断的取整错误由 <b>${base.errors}</b> 变为 <b>${win.errors}</b>。${base.panels} 个面板中，最高项集合的错误由 <b>${base.rankErrors}</b> 变为 <b>${win.rankErrors}</b>。${base.errors===0&&base.rankErrors===0?'这批数据未显示优势。':''}</div>`
 $('#geometryTable').innerHTML=`<table><thead><tr><th>同一组端点</th><th>判定读错</th><th>最高集合读错</th><th>距门槛 &lt; 2 px</th>${k==='precision'?'<th>位置偏移</th>':''}</tr></thead><tbody>${methodIds.map(m=>{
  const v=group[m]
  return `<tr ${m==='elastic'?'style="background:#e9f5ef"':''}><td>${methodNames[m]}</td><td>${v.errors} / ${v.n}</td><td>${v.rankErrors} / ${v.panels}</td><td>${v.crowded} / ${v.n}</td>${k==='precision'?'<td>'+v.meanDisplacementPct+'%</td>':''}</tr>`
 }).join('')}</tbody></table>`
 const s=new D.Scene(w+118,103,'临界示意')
 s.box(0,0,s.w,s.h,C.paper)
 const q={G:4.01,P:4.03,S:12}
 for(const [i,mode] of ['linear','window','elastic'].entries()){
   const map=S.scale(w,4,120,mode,[],14,[4,4.01,4.02])
   s.text(6,23+i*33,methodNames[mode],12,C.mid)
   S.bands(s,q,map,105,9+i*33,19)
   S.gate(s,map,105,9+i*33,19)
 }
 $('#zoomDemo').innerHTML='<div class="fine">单独的临界示意　门槛 4，保证界 4.01，横轴到 120。图宽随上面的控件改变。</div><div class="scroll-table">'+s.svg()+'</div>'
}
window.RiftResearch={render,resize:()=>{atlas();lesson()}}
})()
