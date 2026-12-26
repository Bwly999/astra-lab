;(function(){
'use strict'
const {modal,esc,chip,$,download}=Lab
function open(){
 const a=Lab.model.rows[Lab.state.focus],{d,r,ir}=Lab.state,history=[]
 const label=i=>esc(ir.g[i])
 const sign=s=>s==='+'?'正':s==='-'?'负':'中'
 const fee=n=>n===null?'无解':n
 function render(){
   const result=RiftBranch.walk(a.cells,d,r,history),{spent,rows,state,best}=result
   const path=result.history.map(c=>`<span>${RiftView.id(c.i)} · ${label(c.i)} → ${sign(c.side)} / 费 ${c.fee}</span>`).join('')
   const detail=state==='C'?'已证实足够的正负工况。':state!=='P'?'这条路径上，继续确认旧工况也无法补足。可回退查看其他结果。':
      '一条最省的有利路径是 '+best.checks.map(c=>label(c.i)+' 为'+sign(c.side)).join('、')+'。表中小圆点标出这组结果。'
   const choices=rows.map(row=>{
     const {i,outcomes,selected}=row
     return `<div class="br-row ${selected?'suggested':''}"><div class="br-name"><b>${RiftView.id(i)}　${label(i)}</b><span>费 ${row.fee}${row.inert?' · 不改下界':''}</span></div>${['+','0','-'].map(side=>{
        const o=outcomes.find(v=>v.side===side)
        if(!o)return '<span class="br-void" aria-label="不可能">—</span>'
        return `<button class="br-choice br-${o.state} ${side===row.selected?'marked':''}" data-probe="${i}" data-side="${side}" aria-label="${label(i)}为${sign(side)}，${Rift.labels[o.state]}，后续${fee(o.cost)}"><b>${Rift.labels[o.state]}</b><span>${o.cost===null?'无解':'余 '+o.cost}</span></button>`
     }).join('')}</div>`
   }).join('')
   modal(a.name+' · 逐次复测',`<div class="br-summary"><div>${chip(state)} <b>已花 ${spent}</b></div><div>后续最低费 <b>${fee(best?.cost??null)}</b></div></div>
    <div class="br-path">${path}</div><p>${detail}</p>
    ${rows.length?`<p>选一个假设结果，继续推演。正向 &gt; ${d}，负向 &lt; −${d}，中间包含等号。格内“余”指本次付费后，若后续都顺利，最少还需多少。横线表示原区间不允许。</p><div class="br-head"><b>工况 / 本次费</b><b>正向</b><b>中间</b><b>负向</b></div>${choices}`:''}
    <div class="actions"><button id="brUndo" class="outlined" ${path?'':'disabled'}>回退一步</button><button class="quiet" id="brRestart" ${path?'':'disabled'}>从头开始</button><button id="brSave" class="link">保存推演</button></div>
    <div class="fine">固定门槛 ±${d} ${esc(ir.unit)}，任意剔除 ${r} 组。每项只能复测一次，代价相加。模拟仅限本窗口，不改原表，不假定结果的概率。</div>`)
   for(const button of document.querySelectorAll('[data-probe]'))button.onclick=()=>{
      history.push([+button.dataset.probe,button.dataset.side]);render()
   }
   $('#brUndo').onclick=()=>{history.pop();render()}
   $('#brRestart').onclick=()=>{history.length=0;render()}
   $('#brSave').onclick=()=>download('rift-branch.json',JSON.stringify({format:'RIFT/branch/1',source:ir.source,note:'假设路径。各工况只能确认一次。未估计概率。',unit:ir.unit,groups:ir.g,row:a.name,cells:a.cells,d,r,path:history,result},null,2),'application/json')
 }
 render()
}
window.RiftBranchUI={open}
})()
