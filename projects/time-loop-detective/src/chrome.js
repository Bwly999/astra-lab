import {icon,seal} from './icons.js'
import {cues,factIds} from './evidence.js'
import {timecode,cast,bio} from './score.js'
export const $=s=>document.querySelector(s)
export const $$=s=>[...document.querySelectorAll(s)]
export const tap=(key,label,symbol,cls='',attr='')=>`<button type="button" class="${cls}" data-do="${key}" aria-label="${label}" title="${label}" ${attr}>${icon(symbol)}</button>`
export const cta=(key,label,sym='arrow',cls='gold')=>`<button type="button" class="cta ${cls}" data-do="${key}">${label}${sym?icon(sym,18):''}</button>`
export const sc=(txt,cls='')=>'<span class="smallcaps '+cls+'">'+txt+'</span>'
export const para=s=>'<p class="prose">'+s+'</p>'
export function decorate(){
  $('#app').innerHTML=`
  <div id="matte" class="shade"></div>
  <section id="menu" class="surface" aria-label="片名">
    <header class="mast"><div>${seal}<span>雾港邮政局</span><em>第七邮厅</em></div>
      <div class="cluster">${tap('sound','环境音效','volume','sound circle')}${tap('info','玩法与设置','info','circle')}</div>
    </header>
    <div class="cover">
      <div class="subline"><i></i>1936 &nbsp; · &nbsp; 11 &nbsp; · &nbsp; 17<i></i></div>
      <h1>回到<br><strong>五分钟</strong>前</h1>
      <div class="foreign">BEFORE THE BELL</div>
      <p class="pitch">封馆钟响，七号燕没有归巢。<br>你有五分钟。可以重来无数次。</p>
      <div class="menubtns">${cta('begin','倒回五分钟','restart')}<button id="resume" data-do="resume" class="textbutton" hidden>继续调查 ${icon('arrow',17)}</button></div>
    </div>
    <div class="credits"><span>一部可以倒放的侦探短片</span><span>NO. 07 &nbsp; / &nbsp; FOG HARBOUR</span></div>
  </section>
  <main id="hud" class="surface" aria-label="调查现场" hidden>
    <div id="top">
      <button class="lensname chip" data-do="views"><div class="lensindex">01</div><span id="camName">邮厅全景</span>${icon('down',14)}</button>
      <button id="now" data-do="seek" aria-label="输入时间"><span id="clock">20:55:00<small>.0</small></span><span id="remaining">距封馆 05:00</span></button>
      <div class="cluster">${tap('sound','环境音效','volume','circle sound')}${tap('info','案情与设置','settings','circle')}</div>
    </div>
    <div id="planOverlay" hidden><svg></svg><span class="rulerKey"></span>${cast.map(id=>'<button data-actor="'+id+'" data-do="view-'+id+'" style="--actor:'+bio[id].color+'">'+bio[id].name+'</button>').join('')}</div>
    <div id="markers">${factIds.map(id=>`<button hidden data-do="snap-${id}" data-id="${id}" class="expose" aria-label="取证"><span></span></button>`).join('')}</div>
    <div id="zoom">${tap('zoomIn','拉近','plus')}${tap('resetView','复位镜头','target')}${tap('zoomOut','拉远','minus')}</div>
    <div id="sceneBottom">
      <div id="guide" hidden></div>
      <div id="speech" hidden></div>
      <div id="clipStatus" hidden></div>
    </div>
    <footer id="dock">
      <div class="rail">
        <div id="track"><i id="played"></i></div>
        <div class="ruler">${Array.from({length:61},(_,i)=>'<i class="'+(i%12===0?'tall':i%3===0?'med':'')+'"></i>').join('')}</div>
        <div id="pinFlags"></div>
        <input id="time" type="range" min="0" max="300" step="0.1" value="0" aria-label="拖动五分钟时间线">
        <div class="labels">${['20:55','56','57','58','59','21:00'].map((v,i)=>'<span style="left:'+i*20+'%">'+v+'</span>').join('')}</div>
      </div>
      <div class="controls">
        <div class="transport">
          <button data-do="speed" class="rate" title="播放速度" aria-label="播放速度"><span id="rate">1×</span>${icon('down',13)}</button>
          ${tap('dir','倒放','backward','dir')}
          ${tap('earlier','后退五秒','back5')}
          ${tap('play','播放','play','play')}
          ${tap('later','前进五秒','plus5')}
          ${tap('pin','标记片段','pin','mark')}
          ${tap('seek','逐帧与声迹','clock','micros')}
        </div>
        <nav class="tools" aria-label="调查工具">
          ${[['views','lens','切镜头'],['people','person','跟拍'],['notes','book','手记'],['board','board','推理'],['hint','help','提示']].map(([id,i,t])=>`<button data-do="${id}">${icon(i,20)}<span>${t}</span>${id==='notes'?'<b id="total">0</b>':id==='board'?'<b id="solved">0/3</b>':''}</button>`).join('')}
        </nav>
      </div>
    </footer>
  </main>
  <section id="cinema" class="surface" hidden>
    <div class="filmbar"><div id="shotName"></div><div class="cluster">${tap('sound','环境音效','volume','sound circle')}<button class="skip" data-do="skip">跳过 ${icon('next',13)}</button></div></div>
    <div class="intertitle"><div id="shotDate"></div><div id="shotText"></div></div>
    <div id="filmtrack"></div>
  </section>
  <div id="iris"></div>
  <div id="overlay" hidden><div id="veil" data-do="close"></div><section id="panel" role="dialog" aria-modal="true" aria-labelledby="panelTitle" tabindex="-1"></section></div>
  <div id="toast" role="status" aria-live="polite" hidden></div>
  `
}
export function screen(mode){
  const id=mode==='menu'?'menu':mode==='field'?'hud':'cinema'
  for(let k of ['menu','hud','cinema'])$('#'+k).hidden=k!==id
  document.body.dataset.mode=id
}
export function panel(title,eyebrow,html,options={}){
  $('#overlay').hidden=false
  $('#panel').className=options.cls||''
  $('#panel').innerHTML=`<header class="panelhead"><div>${sc(eyebrow)}<h2 id="panelTitle">${title}</h2></div>
    ${tap(options.close||'close','关闭','close','circle')}</header>
    <div class="inner">${html}</div>`
  $('#veil').dataset.do=options.close||'close'
  $('#panel').focus({preventScroll:true})
}
export function toast(message,duration=2250){
  clearTimeout(toast.timer)
  $('#toast').textContent=message;$('#toast').hidden=false
  toast.timer=setTimeout(()=>{$('#toast').hidden=true},duration)
}
