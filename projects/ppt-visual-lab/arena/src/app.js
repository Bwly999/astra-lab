const $=q=>document.querySelector(q);
const main=$('#main'), modal=$('#panel'), n=designs.length;
const key='astra.personal.arena.v1';
let page='vote', checks=[], schedule=[], picked=[], filter='*', ranking='score', zoomed=false;
let active=null, viewCode='IR', feedback, local=true, votes=[], pair=[], seed=crypto.getRandomValues(new Uint32Array(1))[0];
const clock=()=>new Date().toISOString();
const disabled=v=>v?'disabled':'';
const htmlSafe=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const icon=(path,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const lens=icon('M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14M15 15l6 6M7 10h6m-3-3v6');
const id=i=>designs[i].id;
const name=i=>designs[i].name;
const count=()=>votes.reduce((k,e)=>k+(e.choice!=='skip'),0);
function toast(message){
  clearTimeout(feedback); $('#toast').textContent=message;
  feedback=setTimeout(()=>$('#toast').textContent='',2000);
}
function setStatus(){
  $('#local').className=local?'':'warn';
  $('#local').textContent=local?'本地保存':'仅本次';
  $('#local').title=local?'保存在当前浏览器的本地存储':'无法写入本地存储，关闭前请导出 JSON';
}
function persist(){
  try{localStorage.setItem(key,JSON.stringify({seed,votes}));local=true}
  catch{local=false}
  setStatus();
}
function restore(){
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(data && Number.isInteger(data.seed) && Array.isArray(data.votes) &&
      data.votes.every(e=>e && [e.a,e.b].every(i=>Number.isInteger(i)&&i>=0&&i<n) &&
      e.a!==e.b&&['a','b','tie','skip'].includes(e.choice)&&Number.isFinite(Date.parse(e.time)))){
      seed=data.seed;votes=data.votes;
    }
  }catch{local=false}
  persist();
}
// A circle tournament uses each eligible slide once in every full round (one bye for odd n).
function tournament(list,s){
  let x=s>>>0;
  const rand=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296};
  const mix=arr=>{for(let k=arr.length-1;k>0;k--){const j=Math.floor(rand()*(k+1));[arr[j],arr[k]]=[arr[k],arr[j]]}return arr};
  const wheel=mix([...list]), res=[];
  if(wheel.length<2)return [];
  if(wheel.length%2)wheel.push(-1);
  for(let k=1;k<wheel.length;k++){
    const group=[];
    for(let m=0;m<wheel.length/2;m++){
      const u=wheel[m], v=wheel[wheel.length-m-1];
      if(u!==-1&&v!==-1)group.push(rand()>.5?[u,v]:[v,u]);
    }
    res.push(...mix(group));
    wheel.splice(1,0,wheel.pop());
  }
  return res;
}
function nextPair(){
  const eligible=checks.flatMap((c,i)=>c.pass?[i]:[]);
  const size=eligible.length*(eligible.length-1)/2;
  schedule=tournament(eligible,seed+Math.floor(votes.length/size));
  pair=schedule.length?schedule[votes.length%schedule.length]:[];
}
function scores(){
  const stats=designs.map(({id,name,key})=>({id,name,key,elo:1500,wins:0,ties:0,losses:0,played:0}));
  for(const {a,b,choice} of votes){
    if(choice==='skip')continue;
    const u=stats[a],v=stats[b];
    const outcome=choice==='tie'?.5:choice==='a'?1:0;
    const change=32*(outcome-1/(1+10**((v.elo-u.elo)/400)));
    u.elo+=change;v.elo-=change;u.played++;v.played++;
    if(outcome===.5){u.ties++;v.ties++}
    else if(outcome===1){u.wins++;v.losses++}
    else{v.wins++;u.losses++}
  }
  return stats.sort((x,y)=>Number(!x.played)-Number(!y.played)||y.elo-x.elo||x.key-y.key);
}
function saveFile(name,content,type){
  const url=URL.createObjectURL(new Blob([content],{type})), el=document.createElement('a');
  el.href=url;el.download=name;document.body.append(el);el.click();el.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function exportData(){
  const data={schema:'astra.personal.arena/1',exported:clock(),case:caseData,
    scope:'本浏览器的个人偏好，不能推断模型能力。跳过不计分，手动比较不计分。',
    policy:{method:'Elo',initial:1500,K:32,divisor:400,draw:0.5,seed},
    rated:count(),history:votes.map(({a,b,choice,time})=>({a:id(a),b:id(b),choice,time})),
    ranking:scores().map(({key,...s})=>({...s,elo:s.played?+s.elo.toFixed(4):null})),
    objective:designs.map((d,i)=>({id:d.id,...checks[i]}))};
  saveFile('arena-'+clock().slice(0,10)+'.json',JSON.stringify(data,null,2),'application/json');
}
function cast(choice){
  if(!pair.length||page!=='vote')return;
  votes.push({a:pair[0],b:pair[1],choice,time:clock()});
  persist();render();
  toast(({a:'已选 A',b:'已选 B',tie:'已记平局',skip:'已跳过，不计分'})[choice]);
}
function undo(){
  if(!votes.length)return;
  votes.pop();persist();render();toast('已撤销上一组');
}
function preview(i,uid,blind=''){
  return `<button class="preview" data-open="${i}" data-blind="${blind}" aria-label="放大查看 ${blind||name(i)}">${slide(designs[i],uid)}<span class="lens">${lens}</span></button>`;
}
function bottom(){
  const passed=checks.filter(c=>c.pass).length;
  return `<div class="foot"><button class="${passed<n?'problem':''}" data-do="checks">${icon('M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5l8-3m-4 9 3 3 5-6')}客观检查 · ${passed} / ${n} 通过 ›</button>
  <span>${local?'仅记录你的偏好，不代表模型能力。':'当前仅存于内存，关闭前请导出 JSON。'}</span></div>`;
}
function duel(){
  nextPair();
  return `<div class="lead"><div><h1>哪页更适合性能评审？</h1>
  <p>模拟案例，凭第一印象选择。点图可放大。<span class="desk">方案名和分数将在盲选中隐藏。</span></p></div>
  <div class="counter"><strong>${count()}</strong> 次投票</div></div>`+
    (pair.length?`<div class="pair">${pair.map((idx,k)=>`<article class="sample">
      ${preview(idx,'v'+k,k?'B':'A')}
      <button class="pick" data-vote="${k?'b':'a'}">选择 ${k?'B':'A'}<kbd>${k+1}</kbd></button>
    </article>`).join('')}</div><div class="actions">
      <button data-do="undo" ${disabled(!votes.length)}>${icon('M3 10h11c8 0 8 10 0 10H8M9 4l-6 6 6 6')}撤销</button>
      <button data-vote="tie" class="light">平局</button>
      <button data-vote="skip">跳过${icon('M5 5l10 7-10 7V5zm14 0v14')}</button></div>`:
     '<div class="empty">通过检查的方案不足两张。请查看下方客观检查。</div>')+bottom();
}
function gallery(){
  const candidates=designs.filter(d=>filter==='*'||d.plot.id===filter);
  return `<div class="lead"><div><h1>方案库</h1><p>5 种构图 × 4 种风格。点击画面查看结构，勾选两张同屏比较。</p></div></div>
    <div class="subnav"><div class="chips">${[{id:'*',name:'全部 20'},...plots].map(p=>`<button data-filter="${p.id}" aria-pressed="${p.id===filter}">${p.name}</button>`).join('')}</div></div>
    <div class="shelf">${candidates.map(d=>`<article class="${picked.includes(d.key)?'chosen':''}">
     ${preview(d.key,'g')}<div class="galleryname"><span>${d.name}${checks[d.key].pass?'':' ⚠'}</span>
      <button data-select="${d.key}" aria-pressed="${picked.includes(d.key)}">${picked.includes(d.key)?'✓ 已选':'＋ 对比'}</button></div>
    </article>`).join('')}</div>
    ${picked.length?`<div class="tray"><div class="row"><b>${picked.length} / 2</b>
      ${picked.map(i=>`<button data-select="${i}" title="移出比较">${name(i)} ×</button>`).join('')}</div>
      <button class="primary" data-view="compare" ${disabled(picked.length!==2)}>同屏比较</button></div>`:''}${bottom()}`;
}
function compare(){
  return `<div class="lead"><div><h1>同屏比较</h1><p>自选对照不计入个人排序。</p></div>
   <button class="light" data-view="gallery">返回方案库</button></div><div class="pair">
   ${picked.map((i,k)=>`<article>${preview(i,'compare'+k)}<div class="compare-nav"><b>${name(i)}</b><button class="light" data-open="${i}">结构与导出</button></div><p class="note">${designs[i].plot.scale}</p></article>`).join('')}
   </div><div class="actions"><button data-do="swap" class="light">交换位置</button></div>${bottom()}`;
}
function ranks(){
  const all=scores(), played=all.filter(r=>r.played), views=[['score','偏好排序'],['history','投票历史']];
  return `<div class="lead"><div><h1>个人排序</h1><p>共 ${count()} 次投票，涉及 ${played.length} 张方案。样本仅来自本浏览器。</p></div></div>
  <div class="subnav"><div class="toggle">${views.map(([k,n])=>`<button data-rank="${k}" aria-pressed="${ranking===k}">${n}</button>`).join('')}</div>
    <button data-do="undo" class="light" ${disabled(!votes.length)}>撤销上一组</button></div>
  ${ranking==='score'?`<p class="note">个人 Elo 从 1500 起步，每次按双方当前分数更新，K = 32。平局各计半胜，跳过不计。未投票的方案单独列出。</p>
    <div class="results">${all.map((r,k)=>`<div class="row"><span class="number">${r.played?1+all.findIndex(q=>q.elo.toFixed(1)===r.elo.toFixed(1)):'–'}</span>
    ${preview(r.key,'ranking')}<button class="name" data-open="${r.key}">${r.name}</button>
    <span class="score">${r.played?r.elo.toFixed(1):'—'}</span>
    <small>${r.played?`${r.played} 次 · ${r.wins} 胜 ${r.ties} 平 ${r.losses} 负`:'尚未投票'}</small></div>`).join('')}</div>`:
  `<div class="timeline">${votes.length?[...votes].reverse().map(({time,a,b,choice})=>`<div class="row"><small>${new Date(time).toLocaleString('zh-CN')}</small>
    <span>A　${name(a)}</span><span>B　${name(b)}</span><b>${({a:'选择 A',b:'选择 B',tie:'平局',skip:'跳过'})[choice]}</b></div>`).join(''):'<p class="empty">暂无记录。请在「盲选」中选择画面。</p>'}</div>`}
    ${bottom()}`;
}

function render(){
  for(const button of document.querySelectorAll('nav button')){
    const current=button.dataset.view===(page==='compare'?'gallery':page);
    if(current)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
  main.innerHTML=({vote:duel,gallery,rank:ranks,compare})[page]();
}
function panel(title,body){
  modal.innerHTML=`<div class="paneltop"><h2>${title}</h2>
    <button data-do="close" class="light">关闭 ${icon('M5 5l14 14M19 5 5 19',14)}</button>
  </div><div class="panelcontent">${body}</div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function readout(i){
  const q=checks[i];
  return ['facts','bounds','size','contrast'].map((k,j)=>`<span class="${q.tests[k]?'':'bad'}">${q.tests[k]?'✓':'×'} ${['事实','边界与重叠',q.minFont+' px',q.minContrast+'∶1'][j]}</span>`).join('');
}
function showChecks(){
  panel('客观检查',`<p>以 1280 × 720 原始画布为准。核对两组耗时与变化率、模拟标记和复测决定，检查文本边界与重叠，字号至少 24 px，文字与设定底色的对比度至少 4.5∶1。</p>
    <p class="note">只让四项均通过的方案参与盲选。缩略图按比例缩小，点开后可查看原尺寸。检查无法判断所有图形遮挡与主观美感，不参与 Elo 计算。</p>
    <div class="tip">模拟数据 · 常规请求 5.30 → 1.18 ms（−77.7%），超大请求 1.00 → 1.40 ms（+40%）。超大请求待复测，暂不合并。</div>
    ${checks.map((q,i)=>`<div class="issue"><b>${name(i)}</b>${readout(i)}</div>`).join('')}`);
}
function codeText(){
  const d=designs[active];
  return viewCode==='IR'?JSON.stringify(scene(d),null,2):tag(d);
}
function codeBody(){
  return `<div class="tools"><div class="toggle">${['IR','JSX'].map(k=>`<button data-code="${k}" aria-pressed="${viewCode===k}">${k}</button>`).join('')}</div>
    <button class="light" data-do="copy">复制 ${viewCode}</button></div>
    <pre tabindex="0" id="snippet">${htmlSafe(codeText())}</pre>
    <p class="note">IR 为本方案的场景参数，JSX 仅展示组件结构。完整画面可导出为含内嵌字体的 SVG。</p>`;
}
function detail(i,blind){
  active=i;viewCode='IR';zoomed=false;
  const d=designs[i];
  panel(blind?'方案 '+blind:d.name,`<div class="stage">${slide(d,'detail')}</div>
    <div class="tools"><button class="light" data-do="zoom">${lens}原尺寸</button>
    ${blind?'<span class="small">关闭后即可投票</span>':'<button class="primary" data-do="svg">导出 SVG</button>'}</div>
    <div class="tip">模拟案例 · 请求耗时<br>常规请求　5.30 → 1.18 ms（−77.7%）<br>超大请求　1.00 → 1.40 ms（+40%）<br><b>超大请求待复测，暂不合并。</b></div>
    ${blind?'':`<p>${d.plot.scale}。</p><div class="issue">${readout(i)}</div><div id="codearea">${codeBody()}</div>`}`);
}
function saveSvg(){
  const svg=modal.querySelector('.slide').cloneNode(true);
  svg.setAttribute('width','1280');svg.setAttribute('height','720');
  const style=document.createElementNS(svg.namespaceURI,'style');
  const rights=document.createElementNS(svg.namespaceURI,'metadata');
  rights.textContent=$('#licenses').content.textContent;
  style.textContent=$('#fonts').textContent;svg.prepend(rights,style);
  saveFile(id(active)+'.svg',new XMLSerializer().serializeToString(svg),'image/svg+xml');
}
async function copyCode(button){
  let success=false;
  try{await navigator.clipboard.writeText(codeText());success=true}
  catch{
    const range=document.createRange(),sel=getSelection();
    range.selectNodeContents($('#snippet'));sel.removeAllRanges();sel.addRange(range);
    try{success=document.execCommand('copy')}catch{}
    if(success)sel.removeAllRanges();
  }
  button.textContent=success?'已复制':'已选中，请手动复制';
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled||!checks.length)return;
  const d=b.dataset;
  if(d.view){
    $('#toast').textContent='';page=d.view;render();window.scrollTo(0,0);
  }else if(d.vote)cast(d.vote);
  else if(d.open!=null)detail(+d.open,d.blind||'');
  else if(d.filter){filter=d.filter;render()}
  else if(d.select!=null){
    const i=+d.select;
    if(picked.includes(i))picked=picked.filter(k=>k!==i);
    else if(picked.length===2){toast('已选两张，请先移出一张');return}
    else picked.push(i);
    render();
  }else if(d.rank){ranking=d.rank;render()}
  else if(d.code){viewCode=d.code;$('#codearea').innerHTML=codeBody()}
  else switch(d.do){
    case 'swap':picked.reverse();render();break;
    case 'export':exportData();break;
    case 'close':modal.close();break;
    case 'checks':showChecks();break;
    case 'undo':undo();break;
    case 'copy':copyCode(b);break;
    case 'svg':saveSvg();break;
    case 'zoom':
      zoomed=!zoomed;modal.querySelector('.stage').classList.toggle('big',zoomed);
      b.innerHTML=lens+(zoomed?'适应窗口':'原尺寸');
      modal.scrollTop=0;break;
  }
});
document.addEventListener('keydown',e=>{
  if(modal.open||page!=='vote'||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  const choice=({'1':'a','2':'b','0':'tie','s':'skip'})[e.key];
  if(choice)cast(choice);
});
async function launch(){
  restore();
  checks=await audit();
  render();
}
launch().catch(e=>{main.textContent='检查无法运行，请用支持 SVG、JavaScript 和本地字体的现代浏览器打开。';console.error(e)});
