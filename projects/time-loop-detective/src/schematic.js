import {panel,cta,$} from './chrome.js'
import {timecode,mechanism,frameAt} from './score.js'
import {facts} from './evidence.js'

// An isolated paper experiment. Calling it cannot change the negative or
// mint evidence. The test uses only information the player has recovered.
export function compareStudy(op,notes){
  const checks={
    wind:(a,b)=>Math.abs(a.wind-b.wind)<.0001,
    turn:(a,b)=>op.cam&&Math.abs(a.route-b.route)<.0001,
    after:(a,b)=>Math.abs(a.route-b.route)<.0001,
    lift:(a,b)=>Math.abs(a.bird.y-b.bird.y)<.01,
    transit:(a,b)=>Math.hypot(a.bird.x-b.bird.x,a.bird.z-b.bird.z)<.02,
    arrived:(a,b)=>Math.abs(a.west-b.west)<.01&&Math.abs(a.bird.x-b.bird.x)<.01,
    nest:(a,b)=>(a.outlet==='north')===(b.outlet==='north')
  }
  const pairs=Object.entries(checks).filter(([id])=>notes[id])
    .sort(([i],[j])=>notes[i].t-notes[j].t)
  const conflicts=[]
  for(const [id,verify] of pairs){
    const t=notes[id].t
    if(!verify(frameAt(t),mechanism(t,op)))conflicts.push(id)
  }
  return {count:pairs.length,conflicts}
}
const pipe='M180 159V98H71Q49 98 49 121V165 M180 98H289Q311 98 311 121V165 M180 98V33'
const labels={platform:'停在原台',west:'西退信匣',east:'东典藏匣',north:'北墙钟巢'}
const drawing=`
<svg viewBox="0 0 360 211" role="img" aria-label="气送机构的正视展开图">
  <defs><pattern id="meshGrid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" stroke="#345464" stroke-width=".5" fill="none"/></pattern></defs>
  <rect x="0" y="0" width="360" height="211" rx="8" fill="#081b24"/>
  <rect x="0" y="0" width="360" height="211" rx="8" fill="url(#meshGrid)"/>
  <g stroke-linejoin="round" fill="none" stroke="#547076">
    <path d="${pipe}" stroke-width="15"/><path d="${pipe}" stroke-width="13" stroke="#132e36"/>
    <path d="${pipe}" stroke-dasharray="3 5"/>
    <path d="M85 89V107M100 89V107M115 89V107M245 89V107M260 89V107M275 89V107M171 63H189M171 77H189M171 120H189M171 133H189"/>
    <g fill="#392529" stroke="#f29c87"><rect x="25" y="149" width="48" height="32" rx="5"/><circle cx="49" cy="165" r="10" fill="none"/></g>
    <g fill="#102c31" stroke="#6fc1c0"><rect x="287" y="149" width="48" height="32" rx="5"/><path d="M311 154L322 165 311 176 300 165Z"/></g>
    <g fill="#2e2c22" stroke="#e5b86f"><rect x="153" y="22" width="54" height="40" rx="6"/><path d="M180 22V62M156 27H204M156 57H204"/></g>
    <circle cx="180" cy="98" r="16" fill="#091722" stroke="#ceae77"/>
    <path id="scenarioPointer" d="M180 87L185 96H181V106H179V96H175Z" fill="#e6c17d" stroke="#e6c17d"/>
    <path d="M149 166H211L204 175H156Z" stroke="#e5b86f" fill="#393124"/>
    <circle cx="180" cy="98" r="2.5" fill="#f5dda2" stroke="none"/>
  </g>
  <g style="font:13px var(--sans)" text-anchor="middle" fill="#d4dcd8">
    <text x="49" y="200" fill="#ffaca2">西退信匣</text>
    <text x="311" y="200" fill="#8adfd5">东典藏匣</text>
    <text x="180" y="16" fill="#ffda99">北墙钟巢</text>
    <text x="180" y="198">中央燕台</text>
    <text x="59" y="43" fill="#84a2a9" style="letter-spacing:.22em;font-size:10px">图 07</text>
    <text x="299" y="43" fill="#84a2a9" style="font-size:10px">气送分流器</text>
  </g>
  <path id="trialFlash" d="M210 136L213 145 222 148 213 151 210 160 207 151 198 148 207 145Z" fill="white"/>
  <g id="pilot"><circle r="11" fill="#e89e5c" opacity=".23"/><path d="M0 -8L6 0L0 8 -6 0Z" fill="#ff8563" stroke="#ffe597" stroke-width="2"/></g>
</svg>`
export function study(notes){
  const toggle=(k,label,on)=>'<label><input type="checkbox" data-trial="'+k+'" '+(on?'checked':'')+'>'+label+'</label>'
  const settings=[['1','红 · 月牙'],['0','金 · 钟巢'],['-1','蓝 · 菱形']]
  panel('机务图纸','07   /   压力与分流',`
    <p class="muted">试着只改一个条件，再拖动最后四十秒。图上的菱形光点代表铜燕。试验不会改变现场，也不能用来取证。</p>
    <div class="machinery">
      ${drawing}
      <div class="trialRead"><time id="trialStamp"></time><span id="readout"></span></div>
      <input type="range" min="260" max="300" step=".1" value="278.1" id="trialClock" aria-label="试验时间">
      <div class="switchrow">${toggle('wound','已上弦',true)+toggle('cam','装入拨片',false)+toggle('light','镁闪',true)}</div>
      <div class="tabs">${settings.map(([n,label])=>'<button type="button" data-dial="'+n+'">'+label+'</button>').join('')}</div>
      <div class="trialState" id="trialState"></div>
    </div>
    <div id="trialResult" role="status" hidden class="memo"></div>
    <div class="actions"><button type="button" id="compareTrial" class="cta ghost">与照片核对</button>${cta('board','返回推理簿','board')}</div>
  `,{close:'board',cls:'trialPanel'})
  const root=$('#panel'),time=$('#trialClock'),result=$('#trialResult')
  const choice=k=>root.querySelector('[data-trial="'+k+'"]').checked
  const buttons=[...root.querySelectorAll('[data-dial]')]
  let setting=0,op
  function draw(){
    op={wound:choice('wound'),cam:choice('cam'),light:choice('light'),setting}
    const t=Number(time.value),f=mechanism(t,op),p=f.bird
    $('#trialStamp').textContent=timecode(t,true)
    $('#pilot').setAttribute('transform','translate('+(180+26.6*p.x)+','+(98+(3.854-p.y)*29+p.z*17.3)+')')
    $('#trialFlash').style.opacity=f.shutter*.67
    $('#scenarioPointer').setAttribute('transform','rotate('+(-90*f.route)+' 180 98)')
    for(const btn of buttons){
      const active=Number(btn.dataset.dial)===setting
      btn.classList.toggle('on',active)
      btn.setAttribute('aria-pressed',String(active))
    }
    const current={platform:'双翼收拢',rising:'进入分流箱',pipe:'正在过管',drop:'向下交接',return:'已经交接'}
    $('#readout').textContent=op.wound?current[p.stage]:'发条未启动'
    $('#trialState').textContent=!op.cam&&setting!==0?'没有拨片，指针仍在金位。':!op.wound?'上弦孔没有带动发条。':'分流针已就位。'
    $('#trialState').textContent+='预计结果为「'+labels[f.outlet]+'」。'
  }
  function change(){result.hidden=true;draw()}
  time.addEventListener('input',draw)
  for(const btn of buttons)btn.addEventListener('click',()=>{setting=Number(btn.dataset.dial);change()})
  for(const input of root.querySelectorAll('[data-trial]'))input.addEventListener('change',change)
  $('#compareTrial').addEventListener('click',()=>{
    const {count,conflicts}=compareStudy(op,notes)
    result.hidden=false
    result.classList.toggle('error',!!conflicts.length)
    const k=conflicts[0]
    result.textContent=!count?'还没有能验证机构的现场照片。可从背板、起飞或邮管入手。':k?
      '与 '+conflicts.length+' 张照片冲突。先检查 '+timecode(notes[k].t,true)+' 的「'+facts[k].title+'」。':
      '与现有 '+count+' 张机械与邮路照片相符。它们能否排除别的解释？'
    result.scrollIntoView({block:'nearest'})
  })
  draw()
}
