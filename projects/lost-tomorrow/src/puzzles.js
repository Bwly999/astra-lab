/* Workbench. Keys and taps drive the same operations on the underlying record. */
function counterBoard(){
  return `<div class="counter-board">
    <div class="etched-plate">
      ${figure('code','plate-code')}
      <div class="plate-rivets">${[1,2,3,4].map(()=>'<i></i>').join('')}</div>
    </div>
    <div class="wheels">${state.dials.map((v,i)=>`
      <div class="wheel">
        ${ib('dial-'+i+'-up','up','第'+(i+1)+'窗增加')}
        <output aria-live="polite">${v}</output>
        ${ib('dial-'+i+'-down','down','第'+(i+1)+'窗减少')}
        <span>${['第一标','第二标','第三标'][i]}</span>
      </div>`).join('')}</div>
  </div>`
}
const stopNames=['潮口','西北标','东北标','西侧标','中标','东侧标','西南标','东南标','西坞','东池']
function mapBoard(){
  const {nodes,edges}=SITE.chart
  const route=state.route
  const lines=edges.map(([a,b])=>{
    const [x,y]=nodes[a],[u,v]=nodes[b]
    const has=route.includes(a)&&route.includes(b)&&Math.abs(route.indexOf(a)-route.indexOf(b))===1
    return path(`M${x} ${y}L${u} ${v}`,has?'class="connected"':'')
  }).join('')
  return `<div class="map-board board-limit" aria-label="导潮刻渠图">
    <svg class="channel-links" viewBox="0 0 100 100" aria-hidden="true">${lines}</svg>
    ${nodes.map(([x,y,val],i)=>{
      const display=typeof val==='number'?glyph(val):val==='west'?roots.boat:val==='east'?roots.pool:roots.water
      const caption=typeof val==='number'?'':stopNames[i]
      const next=R.adjacent(route.at(-1),i)&&!route.includes(i)&&route.length<5
      return button('water-'+i,drawing(display,'-26 -26 52 52')+(caption?'<span>'+caption+'</span>':''),
        'channel'+(route.includes(i)?' on':next?' near':'')+(route.at(-1)===i?' head':''),
        stopNames[i]+(caption?'':' '+numericAlt(val)),`style="left:${x}%;top:${y}%" aria-pressed="${route.includes(i)}"`)
    }).join('')}
    <div class="north">${icon('compass',19)} N</div>
  </div>
  <div class="board-controls">${button('undo',icon('back',15)+' 退回','outline')}
    <span>${state.route.length-1} / 4</span>${button('reset-board','重走','outline')}</div>`
}
function skyBoard(){
  const day=state.day
  const polar=(d,r)=>{
    const a=d*Math.PI/180
    return [150-r*Math.cos(a),150-r*Math.sin(a)]
  }
  const ticks=R.seq(96).map(n=>{
    const [x,y]=polar(n*3.75,101),[a,b]=polar(n*3.75,n%4?105:111)
    return path(`M${x} ${y}L${a} ${b}`)
  }).join('')
  const moons=['red','white'].map((key,i)=>{
    const r=i?58:87
    const [x,y]=polar(R.angle(day,key),r)
    return circle(150,150,r,'none','class="orbit"')+
      path(`M150 150L${x} ${y}`,'stroke-opacity=".31"')+
      circle(x,y,13,'none','stroke-opacity=".43"')+circle(x,y,i?7:9,i?'#efe5c9':'#cf623a')
  }).join('')
  const west=state.bearing==='west'
  const lens=path(`M150 150H${west?35:265}`,'stroke="var(--flame)" stroke-width="2.6"')
  return `<div class="sky-board board-limit" aria-label="港历星盘">
      ${drawing(ticks+lens+moons+at(150,150,1.15,roots.star),'0 0 300 300','sky-ink')}
      ${R.seq(24).map(n=>{
        const [x,y]=polar(90+n*15,132)
        return button('day-'+(n+1),String(n+1),'night'+(day===n+1?' set':''),'第'+(n+1)+'夜',`style="left:${x/3}%;top:${y/3}%" aria-pressed="${day===n+1}"`)
      }).join('')}
      <div class="sky-name west">西</div><div class="sky-name east">东</div>
    </div>
    <div class="board-controls sky-controls"><span class="zenith">
      ${['west','east'].map((key,i)=>button('bearing-'+key,i?'东标':'西标',state.bearing===key?'chosen':'','',`aria-pressed="${state.bearing===key}"`)).join('')}
    </span>
    <div class="day-dial">${ib('prev-day','minus','前一夜')}<strong>第 ${pad(day)} 夜</strong>${ib('next-day','plus','后一夜')}</div></div>`
}
function muralBoard(){
  const border=(y)=>drawing(path(`M0 ${y+33}H10M0 ${y+42}H10`,'stroke-width="3.4"'),'0 0 10 143','terminus')
  return `<div class="mural-board ${tracing?'trace':''}">
      <div class="ceramic" role="group" aria-label="框边水线，从上向下计。左标 ${SITE.mural.first}，右标 ${SITE.mural.last}">
        ${border(SITE.mural.first)}
        ${state.panels.map((part,i)=>button('tile-'+i,frieze(part),
          'tile p'+part+(chosenTile===i?' chosen':''),'第'+(i+1)+'块，'+['屋','屋舟','连桥','帆'][part]+
            '，左标 '+SITE.mural.seams[part][0]+'，右标 '+SITE.mural.seams[part][1],`aria-pressed="${chosenTile===i}"`)).join('')}
        ${border(SITE.mural.last)}
      </div>
      <div class="board-controls">${button('trace',icon('lamp',17)+(tracing?' 看彩釉':' 看拓片'),'outline')}
        <span>${chosenTile<0?'点两片互换':'已选第 '+(chosenTile+1)+' 片'}</span>${button('reset-board','重排','outline')}</div>
      <div class="signs">${[0,1,2].map(i=>button('sign-'+i,drawing(compound(i,30,28,1.11),'0 0 60 56'),
      'sign'+(state.reading===i?' chosen':''),['舟在屋上','屋在舟上','屋舟并列'][i],`aria-pressed="${state.reading===i}"`)).join('')}</div>
      <div class="board-caption">选出「浮街」的字形</div>
    </div>`
}
const armLabels=['上','右','下','左']
function valveBoard(){
  const flow=R.trace(state.pipes)
  const face=(m,i)=>{
    const live=flow.wet.includes(i)
    const dirs=R.seq(4).filter(d=>m&(1<<d))
    const pipes=dirs.map(d=>`<g transform="rotate(${d*90} 50 50)">
      <path d="M50 50V-1" class="pipe-base"/><path class="stream" d="M50 50V-1"/>
      ${flow.leaks.some(([k,j])=>k===i&&j===d)?'<path d="M40 4h20" stroke="var(--flame)" stroke-width="6"/>':''}</g>`).join('')
    return button('pipe-'+i,drawing(circle(50,50,46)+circle(50,50,40,'none','stroke-dasharray="2 9"')+pipes+
          circle(50,50,12,'#193139','stroke-width="3"')+circle(50,50,4,'currentColor'),'0 0 100 100'),
          'valve'+(live?' wet':''),'闸芯 '+(i+1)+' · '+dirs.map(d=>armLabels[d]).join('')+(live?' · 已过水':''),state.lifted?'disabled':'')
  }
  return `<div class="valve-board board-limit ${state.lifted?'raised':''}">
    <div class="sea-port">海潮</div>
    <div class="valves">${flow.pipe.map(face).join('')}</div>
    <span class="out-port n ${flow.exits.includes(0)?'wet':''}">北池</span>
    <span class="out-port s ${flow.exits.includes(6)?'wet':''}">南池</span>
    <span class="out-port e ${flow.salt?'flood':''}">东池</span>
  </div>
  <div class="board-controls"><span class="flow-state ${flow.ok?'good':''}">${state.lifted?'桥面已平 · 等待拔销':flow.salt?'东池进盐':!flow.inlet?'进水管未通':flow.ok?'两池接通，无泄漏':'受水 '+flow.exits.length+' / 2　漏口 '+flow.leaks.length}</span>
    ${button('reset-board','复位','outline')}</div>`
}

function proofBoard(){
  const k=state.filed
  const selected=state.proofs[k]
  const places=[5,0,3,7,6,2,1,4]
  return `<div class="proof-board">
    <div class="card-counter"><span>直接证据</span>${button('links',icon('link',15)+' 引用联结','plain')}<span>${selected.length} / 2</span></div>
    <div class="proof-grid">${places.map(n=>{
      const [name,desc]=exhibits[n]
      return button('proof-'+n,`<b>${name}</b><span>${desc}</span><em>${selected.includes(n)?icon('tick',16):pad(n+1)}</em>`,
        'evidence-card'+(selected.includes(n)?' selected':''),'',`aria-pressed="${selected.includes(n)}"`)
    }).join('')}</div>
  </div>`
}
function choiceList(){
  const i=state.filed
  return `<div class="choices">${questions[i].answers.map((text,n)=>button('claim-'+n,`<span>${'ABC'[n]}</span>${text}`,
    state.claims[i]===n?'selected':'','',`aria-pressed="${state.claims[i]===n}"`)).join('')}</div>`
}
function references(){
  if(site===0)return `<div class="mini-ref">${figure('sample')}<p>双缺标出开头，箭尖指向末尾。</p></div>`
  if(site===1)return `<div class="mini-ref code-ref"><span>铜盘读数</span><strong>${state.dials.join('　→　')}</strong>
    <span>一横为四，一钉为一</span></div>`
  if(site===2)return `<div class="mini-ref sky-ref">
    <span><i></i>赤月　首夜 / 间隔</span>${figure('red')}
    <span><i></i>白月　首夜 / 间隔</span>${figure('white')}
    <p>导潮图的终点在西坞。每横为四，每钉为一。</p>
  </div>`
  if(site===3)return `<div class="mini-ref">${drawing(at(86,32,1.1,roots.roof)+at(214,32,1.1,roots.boat)+labelAt(86,68,'屋')+labelAt(214,68,'舟'),'0 0 300 80','etch')}
    <p>所载之物，写在承载之物的上方。</p></div>`
  if(site===4)return `<div class="mini-ref machinery">
    <span>港历　${state.day} 夜　／　西坞</span>
    ${figure('bridge')}
    <p>双池连桥。先让南北池同升，平桥后再拔销。</p>
    </div>`
  return choiceList()
}
const drawBoards=[counterBoard,mapBoard,skyBoard,muralBoard,valveBoard,proofBoard]
function workAside(){
  const s=sites[site], last=site===5
  const task=last?questions[state.filed].q:s.task
  return `<div class="paper-top">${flag(last?'判断 '+pad(state.filed+1)+' / 03':'复原 '+pad(site+1),s.name)}
      ${button('hints',icon('help',16)+' 提示','plain hint')}</div>
    <h1>${task}</h1><p class="lead">${last?'先选一项解释，再钉住两张能直接支持它的证据。':s.instruction}</p>
    <div id="refs">${references()}</div>
    <div class="action-area">
      <div class="row-annot">${button('inspect',icon('cube',17)+([3,4].includes(site)?' 三维对照':' 回看器物'),'plain')}
       ${button('ref',icon('book',17)+' 查看拓片','plain')}</div>
      <div class="feedback ${state.lifted&&site===4?'good':''}" role="status">${message}</div>
      ${goButton('submit',site===4&&state.lifted?'拔出系销':s.action,'ink-btn full')}
    </div>`
}
function work(){
  return `<main class="workspace exercise puzzle-${site} reveal">
    <section class="board-frame">
      <div class="scale-label">${idTag(site)} <span>${sites[site].kicker}</span></div>
      <div id="board">${drawBoards[site]()}</div>
    </section>
    <aside class="paper findings mission">${workAside()}</aside>
  </main>`
}
function workUpdate(refresh=false,control=''){
  const focused=document.activeElement?.dataset.action
  if(refresh)$('#board').innerHTML=drawBoards[site]()
  if(control==='claim')$('#refs').innerHTML=references()
  if(control==='all')$('.mission').innerHTML=workAside()
  else $('.feedback').textContent=message
  if(focused)document.querySelector('[data-action="'+focused+'"]')?.focus({preventScroll:true})
  save()
}
function puzzleAction(action){
  $('#toast').classList.remove('visible')
  const [type,id,dir]=action.split('-')
  const n=Number(id)
  let refresh=true, extra=''
  message=''
  switch(type) {
    case 'dial':state.dials[n]=R.mod(state.dials[n]+(dir==='up'?1:-1),9);break
    case 'water':{
      const a=state.route
      if(a.includes(n))state.route=a.slice(0,a.indexOf(n)+1)
      else if(a.length===5||[8,9].includes(a.at(-1)))message='已到达终点。可点走过的刻标折返。'
      else if(!R.adjacent(a.at(-1),n))message='这两个标没有刻渠相连。'
      else a.push(n)
      break
    }
    case 'undo':if(state.route.length>1)state.route.pop();break
    case 'reset':
      if(site===1)state.route=[0]
      if(site===3){state.panels=SITE.mural.loose.slice();chosenTile=-1;state.reading=-1}
      if(site===4){state.pipes=SITE.gate.initial.slice();state.lifted=false;extra='all'}
      break
    case 'bearing':state.bearing=id;break
    case 'day':state.day=n;break
    case 'prev':case 'next':state.day=R.mod(state.day-1+(type==='prev'?-1:1),SITE.sky.cycle)+1;break
    case 'tile':
      if(chosenTile===-1)chosenTile=n
      else{
        const a=state.panels
        ;[a[n],a[chosenTile]]=[a[chosenTile],a[n]]
        chosenTile=-1
        sound('ratchet')
      }
      break
    case 'trace':tracing=!tracing;break
    case 'sign':state.reading=n;break
    case 'pipe':
      if(!state.lifted)state.pipes[n]=(state.pipes[n]+1)%4
      break
    case 'proof':{
      const a=state.proofs[state.filed]
      if(a.includes(n))a.splice(a.indexOf(n),1)
      else if(a.length<2)a.push(n)
      else message='请先取下一张已选证据。'
      break
    }
    case 'claim':state.claims[state.filed]=n;refresh=false;extra='claim';break
    case 'submit':{
      if(site===4&&R.trace(state.pipes).ok&&!state.lifted) {
        state.lifted=true
        message='水位越槛，桥面平稳。现在可以拔销。'
        extra='all';sound('ratchet');break
      }
      const result=R.submit(state,site)
      if(result.error){
        message=result.error;refresh=false
      }else if(result.filed){
        sound('bolt')
        alertLine(questions[state.filed-1].done,3900)
        extra='all'
      }else{
        sound('bolt')
        goto('brief',site)
        return
      }
      break
    }
    default:return
  }
  workUpdate(refresh,extra)
  if(site===5&&extra==='all'&&$('.mission h1').getBoundingClientRect().top<0)window.scrollTo(0,0)
  if(message&&$('.feedback').getBoundingClientRect().bottom>innerHeight-65)alertLine(message,3300)
}
