;(function(){
'use strict'
const {$,esc,ico,download,notice,swatches}=Lab,T=RiftTrialCore
const intro='正式题不会显示方法名或答案，图形外观仍可辨认。练习不计分。'
const hint={T1:'任意少 1 组后，是否仍有正负都超过 4 的反转？',T2:'门槛为 4，最少移除几组能破坏原有保证？',T6:'一组也不删，谁的保证界最高？'}
const defs={T1:'每侧至少两组。分开够数但同一组必须用两次，是误配。',T2:'数一数保证界严格大于 4 的层数。原本就没有保证时选 0。',T6:'每项取最强确定正向与最强确定负向幅度中较小的一个。最高值相同选并列。'}
let trial=null,practiceMode=false,screen='intro',nextFrame=0
const container=$('#blind')
function resetScroll(){window.scrollTo(0,0)}
const med=values=>{
  const a=[...values].sort((x,y)=>x-y)
  return a.length?((a[(a.length-1)>>1]+a[a.length>>1])/2000).toFixed(2):'—'
}
function introPage(){
  screen='intro';practiceMode=false
  container.innerHTML=`<div class="heading"><div><h1>你能更快读出反转吗？</h1><p>用自己的表现检验读法。${intro}</p></div>${trial?.records.length?'<button class="outlined" id="resumeResults">上一轮记录</button>':''}</div>
  <div class="test-intro"><section class="paper module setup"><div class="kicker">01　选择对照</div><h2>同一个判断，三种表示</h2>
   <label class="choice"><input name="arm" type="radio" checked value="applied"><span><b>实际使用</b><small>比较反转尺、森林图、精确表。三者都不直接给出判定。前两种汇总读法与原始区间的信息量有差异。</small></span></label>
   <label class="choice"><input name="arm" type="radio" value="geometry"><span><b>只换横轴</b><small>比较保序读窗、线性和等序轴。保留相同的区间分段，隐藏界值数字，提高相近值的辨别要求。</small></span></label>
   <div class="kicker">02　选择长度</div><div class="test-length"><label><input type="radio" name="length" value="1" checked> 9 题</label><label><input type="radio" name="length" value="2"> 18 题</label></div>
   <div class="actions"><button class="dark" id="train">开始练习 ${ico('go')}</button><button class="outlined" id="begin">直接开始</button></div>
   <div class="fine">每题从题图呈现到选择答案计时。换页、切到后台或改变窗口大小会标记该题。仅本次会话保存，关闭前可导出 JSON 或 CSV。</div>
  </section><section class="paper module primer"><div class="kicker">读图备忘</div><h2>先确定两边够不够</h2>
  <p>如果拿掉任意一组后仍要有反转，开始就需要两个正向和两个负向工况。一个工况只能用一次。端点等于门槛不算越过。</p>
  <div class="callout">绿色或保证界表示所有允许的取值都够。蓝色到可行界，表示有一种取值能同时满足。橙色到放宽界，表示分开计数够、去重后不够。灰色未达。</div>${swatches}
  <p>原始区间图的横线是给定范围，点是估计。左端大于 +4 才确定为正，右端小于 −4 才确定为负。仅有一端越过门槛表示可能。不要按点的正负判定。</p>
  <p>每个模式按任务配平三种表示的出现次数。不同题目来自合成数据，每种方法的具体难度不一定相等。不会上传个人记录。</p>
  </section></div>`
  if($('#resumeResults'))$('#resumeResults').onclick=results
  const config=()=>({mode:$('input[name="arm"]:checked').value,blocks:+$('input[name="length"]:checked').value})
  $('#begin').onclick=()=>start(config())
  $('#train').onclick=()=>training(config())
}
function training(config){
  practiceMode=true;screen='practice'
  container.innerHTML=`<div class="heading"><div><h1>先用同一个例子练习</h1><p>固定门槛 4，任意剔除 1 组。每侧至少两组。</p></div></div>
  <section class="paper module"><div class="practice-stack">${T.setups[config.mode].map((method,i)=>`<div><h3>读法 ${i+1}</h3><div id="practice${i}" class="fit-svg"></div></div>`).join('')}</div>
    <div class="callout"><b>这里是误配。</b> 前两组一正一负。第三组的区间 [−9,10] 能向任一边补位，却不能同时补两边。看“删 1”这行，4 没有小于可行界，却小于放宽界。图中读粗框或细线所在的分段。</div>
    <p>正式题还有两类。找“最少破坏数”时，看门槛下有几层保证，或数原始图中确定正负两侧较少的人数。找“最高保证界”时，看哪一行的绿色段最远，或比较保证界数值。</p>
    <div class="actions"><button id="begin" class="dark">进入正式盲测 ${ico('go')}</button><button class="quiet" id="back">返回设置</button></div></section>`
  T.setups[config.mode].forEach((method,i)=>{
    const el=$('#practice'+i)
    el.innerHTML=T.draw({...T.practice(),mode:config.mode,method},el.clientWidth).svg({fluid:true})
  })
  $('#back').onclick=introPage;$('#begin').onclick=()=>start(config)
  resetScroll()
}
function start({mode,blocks}){
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  trial={version:'1.0',seed,mode,blocks,deck:T.make(seed,mode,blocks),records:[],complete:false}
  practiceMode=false;prepare()
}
function prepare(){
  screen='ready'
  const n=trial.records.length
  if(n===trial.deck.length){trial.complete=true;results();return}
  const item=trial.deck[n]
  container.innerHTML=`<div class="trial-wrap"><section class="paper module stage"><div class="kicker">第 ${n+1} / ${trial.deck.length} 题　·　未计时</div><div class="progress"><i style="width:${100*n/trial.deck.length}%"></i></div><h2>${hint[item.task]}</h2><p>${defs[item.task]}</p><button class="dark" id="reveal">显示题图并计时 ${ico('go')}</button><button class="quiet" id="stopTrial">结束本轮</button></section></div>`
  $('#reveal').onclick=showItem;$('#stopTrial').onclick=stop
  resetScroll()
}
let active=null
function showItem(){
  const i=trial.records.length,item=trial.deck[i]
  screen='show'
  active={interrupted:false,resized:false,started:0,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio}
  container.innerHTML=`<div class="trial-wrap"><section class="paper module trial"><div class="question-line"><span>第 ${i+1} / ${trial.deck.length} 题</span><button id="stopTrial" class="link">结束本轮</button></div><h2>${hint[item.task]}</h2>
    <div class="description">${item.method==='forest'?'线段为范围，点为估计。灰带为 [−4, 4]。':item.method==='table'?'严格小于界值才通过。':swatches}</div>
    <div class="fit-svg" id="trialFig" style="visibility:hidden"></div>
    <div class="answers">${item.options.map((s,j)=>`<button class="outlined" disabled data-choice="${j}">${s}</button>`).join('')}</div><button id="skip" disabled class="quiet">无法判断，跳过</button></section></div>`
  const fig=$('#trialFig')
  const chart=T.draw(item,fig.clientWidth)
  fig.innerHTML=chart.svg({fluid:true})
  active.figure=[chart.w,chart.h]
  resetScroll()
  $('#stopTrial').onclick=stop
  nextFrame=requestAnimationFrame(()=>{nextFrame=requestAnimationFrame(()=>{
    if(screen!=='show')return
    fig.style.visibility='visible'
    active.started=performance.now()
    for(const b of document.querySelectorAll('[data-choice]')){
      b.disabled=false;b.onclick=()=>answer(item.options[+b.dataset.choice])
    }
    $('#skip').disabled=false;$('#skip').onclick=()=>answer(null)
  })})
}
function answer(given){
  if(screen!=='show'||!active?.started)return
  const ms=+(performance.now()-active.started).toFixed(2)
  const item=trial.deck[trial.records.length],{started,...context}=active
  const rec={index:trial.records.length+1,...item,given,correct:given===item.expected,ms,...context}
  trial.records.push(rec);active=null
  prepare()
}
function stop(){
  cancelAnimationFrame(nextFrame);active=null
  if(trial?.records.length)results()
  else introPage()
}
function results(){
  screen='done'
  const a=trial.records
  const data=T.setups[trial.mode].map(m=>{
    const rows=a.filter(v=>v.method===m)
    const ok=rows.filter(v=>v.correct)
    const usable=ok.filter(v=>!v.interrupted&&!v.resized)
    return `<tr><td>${T.methods[m]}</td><td>${ok.length} / ${rows.length}</td><td>${med(usable.map(v=>v.ms))}</td><td>${usable.length}</td></tr>`
  }).join('')
  container.innerHTML=`<div class="heading"><div><h1>${trial.complete?'本轮完成':'已结束本轮'} · ${a.filter(v=>v.correct).length} / ${a.length} 答对</h1><p>本机个人记录，题量很小，不推断哪种方法对其他人更快。</p></div></div>
    <section class="paper module"><div class="scroll-table"><table><thead><tr><th>揭晓方法</th><th>正确 / 已答</th><th>正确题中位秒</th><th>计时题数</th></tr></thead><tbody>${data}</tbody></table></div>
    <div class="fine">不确定跳过计入已答，按未答对处理。时间只统计答对且未切出或调整窗口的题。秒数包含阅读与操作，不含题前等待。</div>
    <div class="actions"><button class="dark" id="trialJSON">${ico('download')}导出 JSON</button><button class="outlined" id="trialCSV">导出 CSV</button><button class="quiet" id="again">返回设置</button></div>
    <h3 style="margin:24px 0 10px">逐题核查</h3><div class="scroll-table"><table><thead><tr><th>题号</th><th>任务</th><th>方法</th><th>作答</th><th>正确值</th><th>秒</th><th>备注</th></tr></thead><tbody>${a.map((v,i)=>`<tr><td><button class="link" data-review="${i}">${v.index} ↗</button></td><td>${T.tasks[v.task]}</td><td>${T.methods[v.method]}</td><td class="${v.correct?'good':'error'}">${v.given??'跳过'}</td><td>${v.expected}</td><td>${(v.ms/1000).toFixed(2)}</td><td>${v.interrupted?'切出 ':''}${v.resized?'缩放':''}</td></tr>`).join('')}</tbody></table></div>
    <div class="fine">种子 ${trial.seed}。开始下一轮会覆盖本轮记录。可导出题目、答案、窗口尺寸与计时标记。</div></section>`
  for(const b of document.querySelectorAll('[data-review]'))b.onclick=()=>{
    const item=a[+b.dataset.review]
    Lab.modal('第 '+item.index+' 题 · '+T.methods[item.method],`<p>${hint[item.task]}</p><div class="fit-svg">${T.draw(item,item.figure[0]).svg({fluid:true})}</div><p>正确值为 ${item.expected}。${defs[item.task]}</p>`)
  }
  $('#trialJSON').onclick=()=>{
    const {deck,...data}=trial
    download('rift-trial-'+trial.seed+'.json',JSON.stringify({...data,planned:deck.length},null,2),'application/json')
  }
  $('#trialCSV').onclick=()=>{
    const keys=Object.keys(a[0])
    const quoted=v=>'"'+String(typeof v==='object'?JSON.stringify(v):v).replaceAll('"','""')+'"'
    download('rift-trial-'+trial.seed+'.csv','\uFEFF'+['seed,'+keys.join(','),...a.map(row=>trial.seed+','+keys.map(k=>quoted(row[k])).join(','))].join('\r\n'),'text/csv;charset=utf-8')
  }
  $('#again').onclick=()=>{introPage();resetScroll()}
  resetScroll()
}
function interrupt(){if(active)active.interrupted=true}
window.addEventListener('blur',interrupt)
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
window.addEventListener('resize',()=>{if(active)active.resized=true})
window.RiftTrial={render:introPage,busy:()=>screen==='show'||screen==='ready',stop,resize:()=>{if(active)active.resized=true}}
})()
