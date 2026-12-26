function raw(){
  const a=model.rows[state.focus],t=a.t
  modal(a.name+' · 工况明细',`<p>${esc(state.ir.measure)}，单位 ${esc(state.ir.unit)}。正负判断均为严格越过 ±${t.d}。</p><div class="scroll-table"><table><thead><tr><th>工况</th><th>下界</th><th>估计</th><th>上界</th><th>代价</th><th>条件</th></tr></thead><tbody>${a.raw.map((c,j)=>`<tr><td>${V.id(j)}　${nameAt(j)}</td>${c?[...c.slice(0,3),c[3]??1].map(n=>'<td class="mono">'+n+'</td>').join(''):'<td colspan="4">缺失</td>'}<td>${state.omit.includes(j)?'暂时移除':R.meaning[t.marks[j]]}</td></tr>`).join('')}</tbody></table></div><div class="fine">${state.sim?'模拟生效中。复测成功项暂用有利端点作确定值。':''} 区间内的实际值未知，不能把覆盖正负两端的一个工况重复计算。</div>`)
}
function levels(){
  const a=model.rows[state.focus]
  const rows=F.frontier(a.cells),c=F.capacity(F.tags(a.cells,state.d))
  modal(a.name+' · 完整预算表',`<p>若门槛等于表中界值，该项不通过。点预算可直接切换到对应层。</p><div class="scroll-table"><table><thead><tr><th>任意剔除</th><th>保证界</th><th>可行界</th><th>放宽界</th><th>判定</th></tr></thead><tbody>${rows.map((q,i)=>`<tr ${i===state.r?'style="background:#edf6f1"':''}><td><button class="link" data-r="${i}">${i} 组</button></td><td>${q.G}</td><td>${q.P}</td><td>${q.S}</td><td>${chip(F.state(c,i))}</td></tr>`).join('')}</tbody></table></div>`)
}
function explain(){
  modal('一分钟读懂反转尺',`<h3>先看一项改动，再看不同工况。</h3><p>每个工况有一个估计和一段可能范围。只有在<b>不同工况</b>中既出现大于门槛的正值，又出现小于负门槛的负值，才叫反转。相等不算。</p>
  <div class="callout"><b>试读默认的“提前预取”</b><br>门槛为 ±4 ms。若要拿掉任意一组后仍有反转，最初至少要有两组变慢、两组变快。A 与 B 各能站一边。C 的范围为 [−10, 12]，它能加入任一边，却不能同时加入两边。只有三组，不能算成四组。</div>
  <h3>横向看门槛，向下多删一组</h3><p>每行有最多四层。粗层对应当前剔除预算，门槛框内的颜色给出判断。右端点越远，能承受的门槛越高。保序读窗把相邻保证界错开，框内宽度不计数。需要比较真实距离时请切换到“线性原轴”。</p>
  ${swatches}
  <p style="margin-top:12px"><b>必有</b>　区间内无论如何取值都满足。<br><b>可有</b>　存在一种同时成立的取值，当前仍不确定。<br><b>误配</b>　分开数够了，合在一起会重复使用同一工况。<br><b>未达</b>　至少一侧工况不足。没有可用区间另记为无数据。</p>
  <h3>从判定回到验证</h3><p>点一行追查正负方向和未决项。眼睛图标会从全表临时移除该工况。逐次复测可推演不利结果和备用方案。模拟证实只改本行，按最有利端点演示，需要复测的项目用星号标出。代价假设可相加，不表示成功概率。复位或切换情境即可还原。</p>
  <p>只分析可用工况，缺失不填零。固定其他区间，允许每个工况在自己的范围内取值。如果区间有关联，某些“可有”可能无法同时发生。这里不检验统计显著性，也不推断因果。</p>
  <div class="actions"><button class="dark" id="tryExample">打开误配反例</button><button class="outlined" data-page="research">看实验记录</button></div>`)
  $('#tryExample').onclick=()=>{$('#modal').close();setPage('lab');setup(0);selectRow(2);if(innerWidth<990)go($('#evidence'))}
}
function editData(){
  modal('检查或导入数据',`<p>使用 RIFT v1 JSON。每个工况写成 <code>[下界,估计,上界,代价]</code>，代价是正整数，省略时为 1。缺失写 <code>null</code>。所有行使用同一个单位。也可打开带 p 键的无损短码。导入只在当前页内存中生效。</p>
    <div class="actions"><label class="outlined" style="display:inline-flex;align-items:center;border-radius:8px;cursor:pointer">打开 JSON<input id="fileIn" type="file" accept=".json,application/json" hidden></label><button id="minimal" class="quiet">最小示例</button><button id="resetInput" class="quiet">当前原始数据</button></div>
    <textarea spellcheck="false" id="rawInput" class="data-input" aria-label="RIFT 数据"></textarea>
    <div class="small">实验台支持 1–240 行、1–64 个工况、至多 2 MB。完整库支持更大输入。长值可到明细查看。</div><div class="error" role="alert" id="parseError"></div>
    <div class="actions"><button id="loadInput" class="dark">加载到实验台</button><button class="outlined" id="saveInput">下载原始 JSON</button></div>`)
  const box=$('#rawInput'),original=R.compact(state.ir)
  box.value=original
  $('#minimal').onclick=()=>box.value=R.compact({v:1,g:['A','B','C'],at:[4,0],rows:[['独占',[-8,1,8],null,[0,2,3]],['成对',[7,9,11],[-8,-6,-5],null]],source:'合成 · 最小示例'})
  $('#resetInput').onclick=()=>box.value=original
  $('#saveInput').onclick=()=>download('rift-source.json',original,'application/json')
  $('#fileIn').onchange=async e=>{
    const f=e.target.files[0];if(!f)return
    try{if(f.size>2e6)throw Error('文件需要小于 2 MB');box.value=await f.text();$('#parseError').textContent=''}catch(err){$('#parseError').textContent='未能读取文件。可打开 JSON 文本，复制并粘贴到上方。'+err.message}
  }
  $('#loadInput').onclick=()=>{
    try{
      if(new Blob([box.value]).size>2e6)throw Error('文件需要小于 2 MB')
      const ir=R.parse(box.value)
      if(ir.g.length>64||ir.rows.length>240)throw Error('超过本页容量，请分批加载，或使用源码中的库。')
      scenarios[6]=ir;$('#modal').close();setup(6)
    }catch(err){$('#parseError').textContent='请检查输入。'+err.message}
  }
}
function selectRow(i,scroll=false){
  if(!Number.isInteger(i)||i<0||i>=model.rows.length)return
  state.focus=i;drawChart(scroll);evidence();detail()
}
function update(param,value){
  if(!Number.isFinite(value))return
  state[param]=param==='r'?Math.max(0,Math.min(state.ir.g.length-1,Math.floor(value))):Math.max(0,Math.min(1e6,value))
  state.sim=null;refresh()
}
function setPage(p){
  if($('#modal').open)$('#modal').close()
  if(state.page==='blind'&&p!=='blind'&&window.RiftTrial?.busy()){
    if(!confirm('离开会结束这轮盲测，已答记录只保留到本页关闭。继续离开？'))return
    window.RiftTrial.stop()
  }
  state.page=p
  for(const id of ['lab','research','blind'])$('#'+id).hidden=id!==p
  for(const btn of all('nav [data-page]')){btn.classList.toggle('active',btn.dataset.page===p);if(btn.dataset.page===p)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')}
  $('#export').hidden=p!=='lab'
  $('#help').hidden=p==='blind'
  if(p==='lab')refresh(true)
  if(p==='research')window.RiftResearch?.render()
  if(p==='blind')window.RiftTrial?.render()
  window.scrollTo(0,0)
}
$('#dismiss').onclick=()=>$('#modal').close()
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')&&e.clientX<$('#modal').getBoundingClientRect().left)$('#modal').close()})
$('#scene').onchange=e=>setup(+e.target.value)
$('#threshold').oninput=e=>update('d',+e.target.value)
for(const key of ['d','r'])$('#'+key).onchange=e=>update(key,e.target.value===''?state[key]:+e.target.value)
$('#plus').onclick=()=>update('r',state.r+1)
$('#minus').onclick=()=>update('r',state.r-1)
$('#reset').onclick=()=>setup(state.scene)
$('#help').onclick=explain
$('#import').onclick=editData
$('#export').onclick=()=>window.RiftExport?.menu()
document.addEventListener('change',e=>{
  if(e.target.id==='axisMode'){state.mode=e.target.value;drawChart()}
})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const data=b.dataset
  if(data.page){setPage(data.page);return}
  if(data.view){state.view=data.view;refresh(true);return}
  if(data.r!==undefined){$('#modal').close();update('r',+data.r);return}
  if(data.row!==undefined){
    const top=$('#chartScroll').scrollTop
    selectRow(+data.row);$('#chartScroll').scrollTop=top
    if(e.detail===0)$('#chart [data-row="'+data.row+'"]')?.focus({preventScroll:true})
    return
  }
  if(data.step){selectRow((state.focus+model.rows.length+ +data.step)%model.rows.length,true);return}
  if(data.to!==undefined){selectRow(+data.to,true);go($('.board'));return}
  if(data.omit!==undefined){
    const j=+data.omit
    state.omit=state.omit.includes(j)?state.omit.filter(i=>i!==j):[...state.omit,j]
    state.sim=null;refresh();return
  }
  if(b.id==='revert'){state.omit=[];state.sim=null;refresh();return}
  if(data.action==='jump'){go($('#evidence'));return}
  if(data.action==='raw'){raw();return}
  if(data.action==='allLevels'){levels();return}
  if(data.action==='easier'){update('r',state.r-1);return}
  if(data.action==='branch'){window.RiftBranchUI.open();return}
  if(data.action==='confirm'){
    const a=model.rows[state.focus],plan=R.plan(a.cells,state.d,state.r)
    if(!plan?.checks.length)return
    state.sim={row:a.i,checks:plan.checks}
    refresh();notice('模拟已生效。原始数据保持不变。')
  }
})
let resizing=0
window.addEventListener('resize',()=>{
  clearTimeout(resizing)
  resizing=setTimeout(()=>{
    if(state.page==='lab'){drawChart();detail()}
    if(state.page==='research')window.RiftResearch?.resize()
    if(state.page==='blind')window.RiftTrial?.resize()
  },90)
})
window.Lab={$,all,esc,ico,option,chip,swatches,modal,download,notice,state,setup,setPage,
  get model(){return model},get scene(){return current},activeInput,depthDiagram}
setup(0)
})()
