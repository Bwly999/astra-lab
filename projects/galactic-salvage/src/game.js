/* Browser presentation. Rules and save validation live in engine.js. */
'use strict';
(() => {
  const E=Salvage, C=Catalog;
  const $=q=>document.querySelector(q);
  const {icon:I,face:F,prop:P}=Art;
  const pad=(n,d=2)=>String(n).padStart(d,'0');
  const num=n=>Number(n).toLocaleString('en-US');
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const signed=n=>(n>0?'+':'')+n;
  const pct=n=>signed(n-100)+'%';
  const btn=(a,html,cls='',attrs='')=>`<button type="button" data-do="${a}" class="${cls}" ${attrs}>${html}</button>`;
  const ib=(a,icon,title,cls='',size=21)=>btn(a,I(icon,size),'icon-btn '+cls,`title="${title}" aria-label="${title}"`);
  const off=b=>b?'disabled':'';
  const cash=(n,size=17)=>`<span class="unit cash">${I('coin',size)}${num(n)}</span>`;
  const energy=n=>`<span class="unit energy">${I('bolt',15)}${n}</span>`;
  const part=n=>`<span class="unit parts">${I('part',16)}${n}</span>`;
  const rep=n=>`<span class="unit fame">${I('star',16)}${n}</span>`;
  const priceTag=(s,x)=>cash(E.askPrice(s,x));
  const resources=r=>[r.cash?cash(r.cash):'',r.ap?energy(r.ap):'',r.parts?part(r.parts):'',r.rep?rep(r.rep):'',r.extra?'顾客 +1':'',r.rent?'摊租 '+r.rent:''].filter(Boolean).join(' ');
  const catLabel=c=>`<span class="category c${c}">${I(C.categories[c].icon,16)}${C.categories[c].name}</span>`;
  const badge=(t,cls='')=>`<span class="badge ${cls}">${t}</span>`;
  const current=()=>s.stock.find(x=>x.id===ui.id)||s.stock[0]||null;
  const active=()=>s.stock.filter(x=>x.display);
  const free=()=>s.stock.filter(x=>!x.display);
  const remaining=()=>s.guests.filter(g=>!g.used);
  const heading=(small,title,desc='')=>`<div class="heading"><small>${small}</small><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div>`;
  const KEY='galactic-salvage.shop.1';
  const dialog=$('#modal');
  const app=$('#app');
  let saved=true, timers={}, audioCtx, importData=null, badSave=false;
  function read(k){try{return localStorage.getItem(KEY+k)} catch{saved=false;return null}}
  function write(k,v){try{localStorage.setItem(KEY+k,v);return true}catch{saved=false;return false}}
  function load(){
    const raw=read('');
    if(raw){
      try{return E.parse(raw)}catch{
        try{const backup=E.parse(read('.previous'));badSave='backup';return backup}
        catch{badSave='corrupt';write('.damaged',raw)}
      }
    }
    const seed=globalThis.crypto?.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0]:Date.now();
    return E.initial(seed);
  }
  let s=load();
  const ui={
    page:s.talk?'show':'bench',id:s.stock[0]?.id,angle:0,guide:read('.guide')!=='off',
    sound:read('.sound')==='on',low:read('.motion')==='low',panel:s.talk?'talk':'',
    focus:null,shop:'upgrades',market:'today',tune:30,repair:1,pipes:[],ask:115,pitch:0,donor:null,
    preview:0,counter:0,receipt:null,summary:null,newAwards:[],pending:false,expanded:false
  };
  function save(){
    const last=read('');
    if(last&&!badSave) write('.previous',last);
    saved=write('',JSON.stringify(s));
    badSave=false;
  }
  function toast(text,kind=''){
    const t=$('#toast');
    if(dialog.open) dialog.appendChild(t); else document.body.appendChild(t);
    t.innerHTML=text;
    t.className='visible '+kind;
    clearTimeout(timers.toast);
    timers.toast=setTimeout(()=>t.className='',3300);
  }
  // Short tactile effects only. No music files, microphone or external resources.
  function sfx(name='tap'){
    if(!ui.sound||!window.AudioContext) return;
    try{
      audioCtx??=new AudioContext();
      const ctx=audioCtx,t=ctx.currentTime;
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      const tone=ctx.createOscillator(),gain=ctx.createGain();
      const [start,end,length,volume]=({tap:[454,127,.042,.042],spin:[223,106,.027,.036],done:[535,1220,.105,.052],
        bid:[216,85,.102,.088],sold:[1830,846,.25,.066],error:[174,92,.18,.052],scan:[152,1020,.28,.036]})[name]||[354,120,.05,.034];
      tone.type=name==='sold'?'sine':'triangle';
      tone.frequency.setValueAtTime(start,t);
      tone.frequency.exponentialRampToValueAtTime(end,t+length);
      gain.gain.setValueAtTime(volume,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      tone.connect(gain);gain.connect(ctx.destination);
      tone.start(t);tone.stop(t+length+.01);
    }catch{/* Offline environments can disable Web Audio. */}
  }
  function header(){
    const met=(icon,label,value,cls)=>`<div class="meter ${cls}">${I(icon,25)}<div><small>${label}</small><b>${value}</b></div></div>`;
    return `<header>
      <div class="brand">${Art.logo}<div><h1>宇宙垃圾场拍卖会</h1><div>GALACTIC SALVAGE</div></div></div>
      <div class="meters">
        ${met('cal',s.day>E.DAYS?'自由经营':'营业日',pad(s.day)+(s.day<=E.DAYS?`<em> / ${E.DAYS}</em>`:''),'day')}
        ${met('coin','齿币',num(s.cash),'cash')}
        ${met('bolt','工时',s.ap+`<em> / ${E.hours(s)}</em>`,'energy')}
        ${met('part','零件',num(s.parts),'parts')}
        ${met('star','声望',num(s.rep),'fame')}
      </div>
      <div class="utility">
        ${ib('sound',ui.sound?'sound':'mute',ui.sound?'关闭音效':'打开音效','quiet')}
        ${ib('help','help','经营手册','quiet')}
        ${ib('options','gear','设置与存档','quiet')}
        ${btn('night',I('moon',18)+' 收摊','endday')}
      </div>
    </header>`;
  }
  const navItems=[
    ['bench','bench','工作台','BENCH'],['bid','hammer','拍卖场','AUCTION'],['show','shop','橱窗','DISPLAY'],
    ['orders','task','委托站','ORDERS'],['store','rocket','店铺','SHOP']
  ];
  function dock(){
    return `<nav aria-label="店铺区域">${navItems.map(([key,id,title,en])=>{
      let count=key==='bid'?s.lots.length-s.lot:key==='show'?active().length:key==='orders'?(s.event>=0||E.inbox(s).length)?'!':s.contracts.length:0;
      return btn('go:'+key,`${I(id,27)}<strong>${title}</strong><small>${en}</small>${count?`<sup>${count}</sup>`:''}`,'dock-btn '+(key===ui.page?'selected':''),key===ui.page?'aria-current="page"':'');
    }).join('')}<div class="dock-bottom">${btn('options',I(saved?'save':'out',21)+`<span>${saved?'已保存':'请导出'}</span>`,'save-state '+(saved?'':'warn'))}
    <div class="vents"></div></div></nav>`;
  }
  function render(){
    document.body.classList.toggle('low',ui.low);
    const screen=({bench,bid:auction,show:showroom,orders:orders,store:storePage})[ui.page]();
    app.innerHTML=`<div class="cabinet">${header()}<div class="layout">${dock()}<main>${screen}</main></div></div>`;
    const tray=app.querySelector('.slots');
    if(tray&&tray.scrollWidth>tray.clientWidth) {
      const slot=tray.querySelector('.chosen');
      if(slot) tray.scrollLeft=slot.offsetLeft-tray.offsetLeft-tray.clientWidth/2+slot.clientWidth/2;
    }
    renderDialog();
  }
  function go(page){
    if(s.talk){open('talk');return}
    ui.page=page;ui.panel='';ui.angle=0;
    render();
    window.scrollTo(0,0);
  }
  function scene(content='',className=''){
    return `<div class="stage ${className}">
      <svg class="space" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"><use href="#hangar"/></svg>
      ${['bench','window-stage','proof','zoom'].includes(className)?Art.fittings(s.kit):''}
      <div class="vignette"></div><div class="motes">${Array.from({length:10},(_,i)=>`<i style="--idx:${i};left:${27+(i*31)%48}%;top:${39+(i*11)%49}%"></i>`).join('')}</div>
      ${content}</div>`;
  }
  function turntable(x,mode='bench'){
    const tryProof=mode==='proof';
    const canFind=!x.proof&&!x.display&&(mode==='bench'||(mode==='zoom'&&ui.page==='bench'));
    const found=(tryProof||canFind)&&E.aligned(x,ui.angle);
    const compact=mode==='zoom'||tryProof;
    const title=tryProof?'铭牌定位':mode==='zoom'?'转台特写':mode==='bid'?'进货拍卖':'鉴定工作台';
    return scene(`<div class="hud stage-label"><i></i> ${title}<em> / ${mode==='bid'?'LOT '+pad(s.lot+1):'BAY 07'}</em></div>
      ${!compact?ib('zoom','zoom','放大查看','hud bigview',19):''}
      <div class="shade"></div>
      <div class="rotor ${found?'found':''}" data-rotate="1" role="group" tabindex="0" aria-label="拖动或按左右方向键旋转货品">
        ${P(x,ui.angle,'hero')}
        ${mode==='bench'&&x.hp<42?`<div class="arcs">${I('bolt',22)}${I('bolt',15)}${I('bolt',17)}</div>`:''}
        ${mode==='bench'&&x.fix?`<div class="polish">${I('spark',25)}${I('spark',17)}</div>`:''}
        ${tryProof?`<div class="scan-target"><i></i><i></i><i></i><i></i><span></span></div>`:''}
        ${tryProof||canFind?`<div class="sticker" ${found?'':'hidden'}>${I('scan',32)}<b>MX–${pad(x.id,3)}</b></div>`:''}
      </div>
      ${canFind?btn('read-label',I('scan',18)+' 发现铭牌 · 鉴定','stamp-key',found?'':'hidden'):''}
      ${ib('turn:-1','left','向左旋转','rotate-arrow prev',25)}${ib('turn:1','right','向右旋转','rotate-arrow next',25)}
      <div class="turn-hint">${I('turn',20)}<span>拖动旋转</span><div class="ticks">${Array.from({length:12},(_,i)=>`<b class="${ui.angle===i?'on':''}"></b>`).join('')}</div><em>${pad(ui.angle*30,3)}°</em></div>`,mode);
  }
  function inventory(){
    const max=E.capacity(s);
    return `<section class="inventory metal">
      <div class="row"><h3>${I('box',19)} 货架 <em>${s.stock.length} / ${max}</em></h3>
      ${!s.scavenged?btn('drift',I('spark',16)+' 领取漂流物','tiny-link aqua',off(s.stock.length>=max)):btn('go:bid',I('hammer',16)+' 去进货','tiny-link')}</div>
      <div class="slots ${max>6?'extended':''}">${Array.from({length:max},(_,i)=>{
        const x=s.stock[i];
        return x?btn('select:'+x.id,`<small>${pad(i+1)}</small>${P(x)}${x.display?`<i>${I('shop',15)}</i>`:''}<span class="slot-health" style="--level:${x.hp}%;--clr:${health(x.hp)}"></span>`,
          'slot '+(current().id===x.id?'chosen':''),`title="${E.kind(x).name} · ${x.hp}%" aria-label="选择${E.kind(x).name}，成色${x.hp}%" aria-pressed="${current().id===x.id}"`):
          btn('go:bid',`<small>${pad(i+1)}</small>${I('plus',23)}`,'slot empty','aria-label="空货架，前往拍卖场"');
      }).join('')}</div></section>`;
  }
  function health(h){return h>=75?'#37bb8e':h>=45?'#f3ab31':'#ee6b48'}
  function guide(x){
    if(!ui.guide||!x)return '';
    const steps=[
      ['先转动旧货，找找背面的出厂铭牌。','开始鉴定','proof'],
      ['把波形对准，看看它藏着什么。','启动检测','scan'],
      ['接通电路修好它，也可以直接挂牌。','动手维修','fix'],
      ['手艺不错！挑个卖点，给它挂上价签。','去挂牌','display'],
      ['第一位顾客在等你，试着谈个好价钱。','去橱窗','go:show']
    ];
    const index=x.display?4:!x.proof?0:!x.scan?1:!x.fix&&x.hp<100?2:3;
    const [msg,label,action]=steps[index];
    return `<div class="guide">${F('guide',56)}<div><small>阿钉的开店课　${index+1} / 5</small><p>${msg}</p></div>${btn(action,label+I('next',16),'guide-action')}${ib('skip','close','关闭引导','skip',15)}</div>`;
  }
  function rating(x){
    return `<div class="rating"><div><div class="sub">当前估价</div><div class="estimate">${cash(E.price(s,x),26)}</div></div>
      <div class="condition"><div class="row"><span class="sub">成色</span><strong>${x.hp}<small>%</small></strong></div><div class="health" style="--level:${x.hp}%;--clr:${health(x.hp)}"><i></i></div></div></div>`;
  }
  function inspector(x){
    const k=E.kind(x),rate=E.marketOf(s,x);
    const attr=(a,t)=>`<div class="spec"><span>${a}</span>${t}</div>`;
    const operation=(a,icon,title,tip,done=false)=>btn(a,`${I(icon,22)}<span><b>${title}</b><small>${tip}</small></span>${done?I('ok',16):''}`,'operation '+(done?'verified':''));
    return `<section class="paper inspection">
      <div class="row paper-head"><span>${I('ticket',19)} 回收单 <em>№ ${pad(x.id,4)}</em></span><i class="barcode"></i></div>
      <div class="item-name"><div class="row"><div class="badges">${catLabel(k.cat)}${x.aux>=0?badge('改装','gold'):''}${x.display?badge('展示中','mint'):''}</div>
        ${btn('go:orders',I('chart',16)+' 行情 '+pct(rate),'link '+(rate>=100?'rising':'falling'))}</div>
        <h2>${k.name}</h2><p>${k.use}</p></div>
      ${rating(x)}
      <div class="specs">
        ${attr('出处',x.proof?C.ports[x.port].name+' · '+C.materials[x.mat].name:`<span class="unknown">${I('scan',15)} 等待鉴定</span>`)}
        ${attr('属性',x.scan?`<b>${C.traits[x.trait].name}</b>　${x.fix?'已维修':C.traits[x.trait].grade}`:`<span class="unknown">${I('wave',15)} 等待检测</span>`)}
        ${attr('成本',cash(x.cost,16)+btn('detail','查阅档案 '+I('right',15),'link detail-link'))}
      </div>
      ${x.display?`<div class="display-info"><span>橱窗标价 ${priceTag(s,x)}</span>${badge(C.slogans[x.pitch])}</div>
        <div class="actions">${operation('display','tag','改价','调整卖点')}${operation('pull','box','撤下','返回工作台')}</div>
        ${btn('go:show',I('shop')+' 前往橱窗 '+I('next'),'primary jumbo')}`:`
        <div class="actions">
          ${operation(x.proof?'detail':'proof','loupe',x.proof?'已鉴定':'鉴定',x.proof?'查阅出身':'定位铭牌',x.proof)}
          ${operation(x.scan?'detail':'scan','wave',x.scan?'已检测':'检测',x.scan?'查阅波谱':'检测属性',x.scan)}
          ${operation(x.fix||x.hp===100?'detail':'fix','tool',x.fix?'已维修':x.hp===100?'完好':'维修',x.fix||x.hp===100?'整备完成':'恢复成色',!!x.fix||x.hp===100)}
          ${operation(x.aux!==-1?'detail':'fuse','fuse',x.aux!==-1?'已拼装':'拼装',x.aux!==-1?'查看材料':'改造新品',x.aux!==-1)}
        </div>
        <div class="sell-row">${btn('display',I('tag',21)+' 标价上架 '+I('next',19),'primary jumbo')}${btn('scrap',I('recycle',21)+' 拆解','scrap')}</div>`}
    </section>`;
  }
  function bench(){
    const x=current();
    const empty=`<div class="empty-hero">${I('box',48)}<h2>货架比太空还空</h2><p>到拍卖场收几件货，或等下一箱漂流物。</p>${s.scavenged?'':btn('drift','免费领取漂流物','primary')}</div>`;
    return `<div class="workspace"><div class="bench-left">${x?turntable(x):scene(empty)}${guide(x)}${inventory()}</div>
      ${x?inspector(x):`<div class="paper blank">${F('guide',100)}${heading('EMPTY SHELF','下一件宝贝在哪儿？','每天一件免费漂流物。资金紧张还可以去店铺接短工。')}${btn('go:bid','前往拍卖场','primary')}${btn('go:store','前往店铺','secondary')}</div>`}
    </div>`;
  }

  function auction(){
    const l=E.lot(s);
    const timeline=`<section class="metal inventory auction-progress">
      <div class="row"><h3>${I('hammer',20)} 今日拍品 <em>${s.lots.length-s.lot} / ${s.lots.length}</em></h3>
      ${s.scavenged?btn('go:bench','整理货架 '+I('next',15),'tiny-link'):btn('drift',I('spark',16)+' 免费漂流物','tiny-link aqua',off(s.stock.length>=E.capacity(s)))}</div>
      <div class="lot-row">${s.lots.map((a,i)=>`<div class="lot-chip ${i<s.lot?'passed':i===s.lot?'now':''}">${i<s.lot?I('ok',22):P(a.x)}<div><small>LOT ${pad(i+1)}</small><b>${i<s.lot?'已落槌':C.categories[E.cat(a.x)].name}</b></div></div>`).join('')}</div>
      <p>${I('box',16)} 仓位 ${s.stock.length} / ${E.capacity(s)}　·　按顺序竞拍，每日到港一船新货</p></section>`;
    if(!l) return `<div class="workspace"><div class="bench-left">${scene(`<div class="empty-hero">${I('hammer',58)}<h2>今日拍卖结束</h2><p>最后一个箱子也找到了归宿。</p></div>`)}${timeline}</div><div class="paper blank">${F('pilot',90)}${heading('SOLD OUT','明天再来','今天的漂流箱和委托也值得看看。')}${btn('go:bench','返回工作台','primary')}${btn('go:orders','查看行情与委托','secondary')}</div></div>`;
    const x=l.x, k=E.kind(x), low=Math.max(20,Math.floor(x.hp/15)*15), min=E.minimum(l), full=s.stock.length>=E.capacity(s);
    const cm=E.marketOf(s,x);
    const from=E.price(s,{...x,hp:low}),to=E.price(s,{...x,hp:Math.min(100,low+14)});
    const waiting=remaining().filter(g=>g.cat===k.cat).length;
    return `<div class="workspace"><div class="bench-left auction-left">${turntable(x,'bid')}${timeline}</div>
       <section class="paper auction-paper">
        <div class="row paper-head"><span>${I('hammer',18)} 码头拍卖 <em>LOT ${pad(s.lot+1)}</em></span>${badge('第 '+(l.round+1)+' 口价','gold')}</div>
        <div class="item-name"><div class="row">${catLabel(k.cat)}<span class="link ${cm>=100?'rising':'falling'}">${I('chart',16)} 行情 ${pct(cm)}</span></div><h2>${k.name}</h2><p>${k.use}</p></div>
        <div class="auction-price"><div><small>${l.round?'对手出价':'起拍价'}</small>${cash(l.round?l.bid:l.opening,25)}</div><div><small>${l.peek?'实测成色':'外观成色'}</small><b>${l.peek?x.hp:low+'–'+Math.min(100,low+14)}%</b></div></div>
        ${!l.peek?`<div class="rough">估价约 ${cash(from)}–${to}　·　${waiting?'有 '+waiting+' 位同类买家':'今日暂无同类买家'}</div>`:''}
        <div class="rival">${F(['snail','twin','bolt','sprout'][l.rival],56)}<div><b>${E.rivalNames[l.rival]}</b>　<small>偏爱${C.categories[l.rival].name}</small><p>${l.round===0?'等你先出价。':l.bid>=l.limit*.88?'开始数钱包里的硬币了。':l.bid>=l.limit*.67?'敲着计算器，眉头紧锁。':'加价很快，连眼都没眨。'}</p></div></div>
        <div class="precheck">
          ${l.peek?`<div><b>预检完成 · ${l.peek===1?C.ports[x.port].name+' / '+C.materials[x.mat].name:C.traits[x.trait].name}</b><p>买入后保留结果。当前估价 ${cash(E.price(s,x))}</p></div>`:
          l.round?`<p>竞价开始，预检已关闭。标准品基价 ${cash(k.base)}。</p>`:`<div class="row"><b>拍前预检 · 二选一</b><small>可跳过</small></div><div class="split">${btn('peek:1',I('loupe',17)+'鉴定'+energy(E.owned(s,'dock')?0:1),'small-key')}${btn('peek:2',I('wave',17)+'检测'+energy(E.owned(s,'dock')?0:1),'small-key')}</div>`}
        </div>
        <div class="bid-block"><p>${full?'仓位已满，先去整理货架。':s.cash<min?'余额不足，可接短工或直接放弃。':'每次至少加 5 齿币。跳价能让对手提前退场。'}</p>
        <div class="split">${btn('bid:'+min,'出价 '+cash(min),'primary',off(full||s.cash<min))}${btn('bid:'+(min+20),'跳价 '+cash(min+20),'secondary',off(full||s.cash<min+20))}</div>
        ${btn('pass',I('skip',16)+' 放弃本件','link')}</div>
       </section></div>`;
  }
  function showroom(){
    const stock=active(),n=E.spots(s);
    const stage=scene(`<div class="shop-sign"><span>✦</span> 轨道旧货铺 <span>✦</span><small>SECOND ORBIT　•　OPEN</small></div>
      <div class="shop-window">${Array.from({length:n},(_,i)=>{
        const x=stock[i];
        return x?btn('edit:'+x.id,`${P(x)}<b>${E.kind(x).name}</b><em>${priceTag(s,x)}　${I('tag',13)}</em>`,'on-shelf',`aria-label="调整${E.kind(x).name}价签"`):
        btn('pick',I('plus',30)+'<b>添加展品</b>','on-shelf vacant',off(!free().length));
      }).join('')}</div>
      <div class="counter-edge"></div>`,'window-stage');
    return `<div class="workspace storefront"><div class="bench-left">${stage}
      <div class="metal showcase-note"><div class="row"><h3>${I('shop',20)} 橱窗 ${stock.length} / ${n}</h3>${btn('go:bench',I('bench',17)+' 回工作台','tiny-link aqua')}</div>
      <p>${stock.length?'点展品可以改价或撤回。顾客会根据品类、卖点和标价挑选最合心意的货物。':'先把货架上的东西摆出来，再挑一位感兴趣的顾客。'}</p>
      <div class="show-tools">${btn('pick',I('tag',18)+' 选择货品','secondary',off(!free().length||stock.length>=n))}${btn('help:trade',I('help',18)+' 议价诀窍','tiny-link')}</div></div>
    </div><section class="paper queue">
      <div class="row paper-head"><span>${I('users')} 今日顾客</span>${badge(remaining().length+' 位等候','mint')}</div>
      <div class="queue-list">${s.guests.map((g,i)=>{
        const c=C.clients[g.who],choice=E.attraction(s,g);
        const cls=choice?.targeted?' interested':'';
        return btn('visit:'+i,`${F(c.face,63)}<div class="guest-copy"><div class="row"><b>${E.friend(s,g.who)?I('star',14)+' ':''}${c.name}</b>${g.used?badge('已离店'):catLabel(g.cat)}</div>
          <small>预算 ${cash(g.budget,14)} · 偏好「${C.slogans[c.like]}」</small>
          <div class="interest">${g.used?'明日再会':choice?(choice.targeted?'看中 ':'在看 ')+E.kind(choice.x).name:'等你上架'}</div></div>${I('right',17)}`,
          'guest'+cls,off(g.used||!choice)+' aria-label="接待'+c.name+'"');
      }).join('')}</div>
      <p class="footnote">每次接待消耗 ${energy(1)}，每位顾客每天只来一次。${remaining().length?'':'今天的顾客已经走光了。'}</p></section></div>`;
  }
  function news(){
    const m=s.market,hot=m.hot;
    return `<section class="metal news"><div class="news-title"><span>${I('radio',21)} 港口电台</span><b>${C.headlines[hot][m.line]}</b></div>
      <div class="markets">${C.categories.map((c,i)=>`<div class="rate ${i===hot?'hot':''}">
        <div>${I(c.icon,23)}　${c.name}</div>
        <strong class="${m.rates[i]>=100?'aqua':'coral'}">${pct(m.rates[i])}</strong>
        <div class="delta"><i style="width:${m.rates[i]-60}%"></i></div>
        <small>明日预计 ${pct(s.tomorrow.rates[i])}</small>
      </div>`).join('')}</div></section>`;
  }
  function messageEvent(){
    const e=C.events[s.event];
    if(!e) return '';
    return `<aside class="event metal">${F('guide',72)}<div><small>港口突发事件 · 仅限今日</small><h3>${e[0]}</h3><p>${e[1]}</p></div>${btn('event','做个决定 '+I('next',16),'primary')}</aside>`;
  }
  function mailRow(){
    const mail=s.mail.filter(m=>m.day<=s.day);
    if(!mail.length)return '';
    const ordered=mail.slice().sort((a,b)=>Number(b.choice<0)-Number(a.choice<0)||b.day-a.day);
    return `<div class="mail-row metal"><div><h3>${I('chat',19)} 顾客来信</h3><small>${E.inbox(s).length?'待回 '+E.inbox(s).length+' 封':'均已处理'}</small></div><div class="mail-list">
      ${ordered.map(m=>btn('mail:'+m.who,`${F(C.clients[m.who].face,39)}<div><b>${C.clients[m.who].name}</b><small>${m.choice===0?'常客伙伴':m.choice===1?'已收谢礼':'新来信'}</small></div>`,'envelope '+(m.choice===-1?'fresh':''))).join('')}</div></div>`;
  }
  function letterPanel(who){
    const m=s.mail.find(o=>o.who===who),c=C.clients[who];
    const [topic,text,help,cost,thanks,gift]=C.letters[who];
    return `<div class="postcard"><div class="row"><b>来自 ${c.name}</b><span>第 ${m.day} 日送达</span></div>
      <div class="stamp">${F(c.face,67)}</div><h3>${topic}</h3><p>关于昨天买的「${C.goods[m.k].name}」……</p><p>${text}</p><div class="signature">—— ${c.name}</div></div>
      ${m.choice<0?`<p class="instruction">帮忙可以结为常客伙伴。往后来店时，耐心 +1，心理价位提高估价的 8%，仍受预算限制。也可收下这次谢礼。只能选一次，来信不会过期。</p>
        <div class="split">${btn('reply:0',`<b>${help}</b><span>${resources(cost)}</span>`,'choice on',off(s.ap+(cost.ap||0)<0||s.cash+(cost.cash||0)<0||s.parts+(cost.parts||0)<0))}
        ${btn('reply:1',`<b>${thanks}</b><span>${resources(gift)}</span>`,'choice')}</div>`:
        status(m.choice===0?'star':'ok',m.choice===0?'已成为常客伙伴':'已收下谢礼',m.choice===0?'再来时耐心 +1，心理价位提高。':thanks+'。')}`;
  }
  function orders(){
    return `<div class="stack">${mailRow()}${news()}${messageEvent()}<section class="paper commissions">
      <div class="row paper-head"><span>${I('task')} 定向委托</span><small>符合要求即可交货，每单消耗 ${energy(1)}</small></div>
      <div class="contracts">${s.contracts.map((t,i)=>{
        const candidates=s.stock.filter(x=>E.qualifies(x,t));
        const c=C.clients[t.who];
        return `<article class="order"><div class="row"><span class="owner">${F(c.face,53)}<b>${c.name}</b></span>${badge(t.expires===s.day?'今日截止':'第 '+t.expires+' 日截止',t.expires===s.day?'gold':'')}</div>
          <h3>${catLabel(t.cat)}　${E.contractTypes[t.type]}</h3>
          <p>${candidates.length?'已有 '+candidates.length+' 件符合要求':'可用对应品类的原装货，或含该品类的拼装货。'}</p>
          <div class="row"><strong>${cash(t.pay,22)} ＋ ${rep(1)}</strong>${candidates.length?btn('contract:'+i,'选货交付','primary'):btn('go:bench','去准备','secondary')}</div>
        </article>`;
      }).join('')||`<div class="blank">${I('shield',40)}<h3>本日委托清空</h3><p>明早会有新的需求送到。</p></div>`}</div>
      <p class="footnote">委托按固定价格结算，跳过议价。到期后自动换新，未交货没有罚款。</p>
    </section>${campaign()}</div>`;
  }
  function bar(v,n){return `<div class="bar"><i style="width:${Math.min(100,v/n*100)}%"></i></div>`}
  function campaign(){
    return `<section class="campaign metal"><div class="heading"><small>${s.ended?'OPEN ORBIT':'FIRST SEASON'}</small><h3>${s.ended?'永久营业 · 首季评级 '+s.ended.grade:'第 14 日 · 争取永久摊位'}</h3><p>${s.ended?'现在可以自由经营，继续收集图鉴和徽章。':'收摊后现金与声望需同时达标，未达标仍可继续。'}</p></div>
      ${s.ended?btn('verdict',I('book',17)+' 首季特刊','secondary'):''}
      <div class="campaign-bar"><b>${cash(s.cash)} / ${num(E.GOAL)}</b>${bar(s.cash,E.GOAL)}</div><div class="campaign-bar"><b>${rep(s.rep)} / ${E.FAME}</b>${bar(s.rep,E.FAME)}</div></section>`;
  }
  function storePage(){
    const tabs=[['upgrades','tool','店铺升级'],['collection','book','旧货图鉴'],['awards','medal','徽章'],['ledger','list','账本']];
    const tabbar=`<div class="tabbar metal">${tabs.map(([a,ic,label])=>btn('tab:'+a,I(ic,18)+label,ui.shop===a?'tab on':'tab')).join('')}</div>`;
    let content='';
    if(ui.shop==='upgrades'){
      content=`<div class="shop-supplies metal"><div class="supply-text">${F('guide',65)}<div><h3>阿钉的补给车</h3><p>买零件，或替码头给陨石贴易碎标签。</p></div></div><div class="supply-actions">
        ${btn('buy:1',part(1)+' 补货 '+cash(12),'secondary',off(s.cash<12))}
        ${btn('buy:3',part(3)+' 补货 '+cash(36),'secondary',off(s.cash<36))}
        ${btn('work',s.worked?'短工已完成':'短工 '+energy(2)+' → '+cash(26),'secondary',off(s.worked||s.ap<2))}</div></div>
        <section class="paper shop-grid">${C.upgrades.map(u=>{
          const installed=E.owned(s,u.id);
          return `<div class="upgrade ${installed?'installed':''}"><div class="row"><span class="machine-icon">${I(u.icon,28)}</span>${installed?badge('已安装','mint'):badge('需要声望 '+u.rep)}</div>
          <h3>${u.title}</h3><p>${u.note}</p>${btn('upgrade:'+u.id,installed?I('ok',17)+' 运转中':'安装 '+cash(u.cost,16),installed?'subtle':'secondary',off(installed||s.rep<u.rep||s.cash<u.cost))}</div>`;
        }).join('')}<p class="footnote">每项升级增加 2 齿币日租。当前每日基本摊租 ${cash(14+s.kit.length*2)}。</p></section>`;
    } else if(ui.shop==='collection'){
      content=`<section class="paper"><div class="row paper-head"><span>${I('book')} 旧货图鉴</span>${badge(s.seen.length+' / 16','mint')}</div><div class="museum">
        ${C.goods.map((k,i)=>btn('museum:'+i,`<span class="exhibit">${P(i)}</span><small>№ ${pad(i+1)} · ${C.categories[k.cat].name}</small><b>${s.seen.includes(i)?k.name:i<12?'待发现':'拼装专属'}</b>`,'collect '+(s.seen.includes(i)?'':'locked'))).join('')}
        </div></section>`;
    } else if(ui.shop==='awards'){
      content=`<section class="paper"><div class="row paper-head"><span>${I('medal')} 港口徽章</span>${badge(s.awards.length+' / '+C.milestones.length,'mint')}</div>
        <div class="award-grid">${C.milestones.map(([title,note,criteria,r],i)=>{
          const [key,n]=Object.entries(criteria)[0], v=E.progress(s,key);
          return `<div class="award"><span class="medallion ${v>=n?'unlocked':''}">${I(v>=n?'medal':'lock',27)}</span><div><h3>${title}</h3><p>${note} · ${Math.min(v,n)} / ${n}</p>${bar(v,n)}</div><div>${v>=n?'已得':'奖励'}<br>${resources(r)}</div></div>`;
        }).join('')}</div></section>`;
    } else {
      content=`<div class="ledger"><section class="paper"><div class="row paper-head"><span>${I('chart')} 近 14 日流水</span>${badge('共售出 '+s.stats.sold+' 件')}</div>
        <div class="ledger-line"><b>日</b><b>收入</b><b>支出</b><b>结余</b><b>余额</b></div>
        ${[{...s.book,day:'今',end:s.cash},...s.history].map(r=>`<div class="ledger-line"><em>${r.day}</em><em>${r.in}</em><em>${r.out}</em><em class="${r.in>=r.out?'rising':'falling'}">${signed(r.in-r.out)}</em><b>${r.end}</b></div>`).join('')}
        <p class="footnote">收摊后扣租。今日待缴 ${cash(E.rent(s))}。</p></section>
        <section class="paper"><div class="row paper-head"><span>${I('book')} 掌柜日志</span><small>最新 28 条</small></div><div class="log-list">${s.logs.map(l=>`<div class="log"><em>D${pad(l.day)}</em><span>${esc(l.note)}</span></div>`).join('')}</div></section></div>`;
    }
    return `<div class="stack">${tabbar}${content}${campaign()}</div>`;
  }

  const dialogSizes={zoom:'wide',proof:'wide',talk:'wide',help:'wide',fuse:'mid',fix:'mid',display:'mid',detail:'mid',night:'mid',ledger:'mid'};
  function open(panel){
    if(s.talk&&panel!=='talk')panel='talk';
    ui.panel=panel;
    renderDialog();
  }
  function dismiss(){
    if(s.talk){toast('请先成交或送客。');return}
    ui.panel='';
    renderDialog();
  }
  function renderDialog(){
    const old=dialog.dataset.panel;
    const t=$('#toast');
    if(t)document.body.appendChild(t);
    if(!ui.panel){
      if(dialog.open)dialog.close();
      dialog.dataset.panel='';
      dialog.innerHTML='';
      return;
    }
    const same=dialog.open&&old===ui.panel;
    const top=same?dialog.scrollTop:0;
    const focusKey=same?document.activeElement?.dataset.do:null;
    const [title,label,content]=panelContent(ui.panel);
    dialog.dataset.panel=ui.panel;
    dialog.className=dialogSizes[ui.panel]||'';
    dialog.innerHTML=`<div class="dialog-head"><div><small>${label}</small><h2 id="dialog-title">${title}</h2></div>
       ${s.talk?badge('议价中','gold'):ib('dismiss','close','关闭','close-dialog')}</div>
       <div class="sheet sheet-${ui.panel}">${content}</div>`;
    if(!dialog.open) dialog.showModal();
    if(same&&focusKey){
      const el=Array.from(dialog.querySelectorAll('button')).find(b=>b.dataset.do===focusKey);
      el?.focus({preventScroll:true});
    }else if(!same){
      dialog.querySelector('h2').setAttribute('tabindex','-1');
      dialog.querySelector('h2').focus({preventScroll:true});
    }
    dialog.scrollTop=top;
    if(ui.panel==='scan')updateScanner();
    if(ui.panel==='display')updatePrice();
    if(ui.panel==='talk')updateCounter();
  }
  const modalKey=(a,text,attrs='',cls='primary')=>btn(a,text,cls+' modal-key',attrs);
  const status=(icon,title,desc)=>`<div class="info-block">${I(icon,23)}<div><b>${title}</b><p>${desc}</p></div></div>`;
  function mini(x,info=''){
    return `<div class="mini">${P(x)}<div><b>${E.kind(x).name}</b><p>${info||'成色 '+x.hp+'%　·　估价 '+cash(E.price(s,x))}</p></div></div>`;
  }
  function extraMode(x){
    const id=E.mode(x),[label,story]=C.modes[id];
    return status('bolt','副功能 · '+label,story+' 议价时演示给'+C.clients[id].name+'，可以多争取 1 点耐心。');
  }
  function details(x){
    return `<div class="file-top"><figure>${P(x)}</figure><div>${catLabel(E.cat(x))} <h3>${E.kind(x).name}</h3><p>${E.kind(x).use}</p><b>进价与整备 ${cash(x.cost)}</b></div></div>
      ${rating(x)}
      ${x.aux>=0?status('fuse','拼装记录',C.goods[x.from].name+' + '+C.goods[x.donor].name+'。可匹配'+C.categories[E.cat(x)].name+(x.aux!==E.cat(x)?'及'+C.categories[x.aux].name:'')+'需求。'):''}
      ${x.proof?status('scan',C.ports[x.port].name+' · '+C.materials[x.mat].name,C.ports[x.port].note+' '+E.kind(x).lore):status('scan','产地与材质未知','用鉴定仪读取铭牌，补全身世档案。')}
      ${x.scan?status('wave',C.traits[x.trait].name+' · '+C.traits[x.trait].grade,
        x.trait===5&&x.fix===2?'大修已洗去原厂包浆，收藏溢价消失。':C.traits[x.trait].description+(x.trait===3?' 每晚成色 +7。':'')):status('wave','波谱未检出','用检测仪查找隐藏属性与故障。')}
      ${x.scan?extraMode(x):''}
      ${x.scan?status('tool',x.fix?['','快速修补','全面大修'][x.fix]+' · 已完成':x.hp===100?'整备完成':'瑕疵报告',
        (x.fix?'修复前：':'')+C.defects[x.flaw]+'。'):''}
      ${x.display?modalKey('display','调整价签'):`<div class="split">${!x.proof?btn('proof','去鉴定','secondary'):''}${!x.scan?btn('scan','去检测','secondary'):''}${btn('display','标价上架','primary')}</div>`}`;
  }
  function stampHint(x){
    const diff=(x.mark-ui.angle+12)%12;
    const right=diff<=6;
    const dist=right?diff:12-diff;
    return !dist?`<div class="signal locked">${I('ok',21)} 读头已锁定 · 可以鉴定</div>`:
      `<div class="signal">${I(right?'right':'left',21)} 向${right?'右':'左'}转动　<span class="lights">${Array.from({length:6},(_,j)=>`<i class="${j<7-dist?'lit':''}"></i>`).join('')}</span>　${dist===1?'很近了':'寻找铭牌'}</div>`;
  }
  function proofPanel(x){
    return `${turntable(x,'proof')}<div id="proof-hint">${stampHint(x)}</div><p class="instruction">拖动货品或点左右箭头，转到旧铭牌露出。读头锁定后才消耗工时。</p>
      ${modalKey('prove',I('scan')+'读取铭牌 '+energy(1),off(!E.aligned(x,ui.angle)))}`;
  }
  function range(label,action,value,min,max,step=1){
    return `<div class="range"><div class="range-tools">
       ${ib('adjust:'+action+':-'+step,'minus','调低'+label,'small-key',18)}
       <input type="range" aria-label="${label}" data-range="${action}" min="${min}" max="${max}" step="${step}" value="${value}">
       ${ib('adjust:'+action+':'+step,'plus','调高'+label,'small-key',18)}</div>
       <div class="range-labels"><small>${min}</small><strong id="value-${action}">${value}</strong><small>${max}</small></div></div>`;
  }
  function scanPanel(x){
    return `${mini(x)}<div class="scope">
      <div class="scope-label"><span><i></i> RF-07　波谱仪</span><b id="hz"></b></div>
      <svg viewBox="0 0 400 145" role="img" aria-label="金色虚线为目标信号，青色实线为检测频率">
        <path stroke="#c3ebda1f" stroke-width="1" d="${Array.from({length:25},(_,i)=>'M'+i*16+' 0v145').join(' ')} ${Array.from({length:9},(_,i)=>'M0 '+i*16+'h400').join(' ')}"/>
        <path stroke="#91e0d18c" d="M0 72h400 M200 0v145" stroke-dasharray="4 4"/>
        <path id="target-wave" fill="none" stroke="#ffd475" stroke-dasharray="5 4" stroke-width="3.3"/>
        <path id="player-wave" fill="none" stroke="#6effde" stroke-width="2.8"/>
      </svg>
      <div id="rf-readout"></div><div class="rf-bar"><i id="rf-gauge"></i></div>
    </div>
    <p class="instruction">让青色实线与金色虚线重合。接近时信号条会变长，容差 ±${E.tolerance(s)} kHz。</p>
    ${range('检测频率','tune',ui.tune,10,90)}
    ${modalKey('analyze',I('wave')+' 确认检测 '+energy(E.scanCost(s)))}`;
  }
  function wave(n){
    const points=[];
    for(let i=0;i<=200;i++){
      const dx=i*2-(35+(n-10)*4.125);
      const y=72-51*Math.cos(dx*.169)*Math.exp(-dx*dx/2300)-4.6*Math.sin(.24*i+n*.07);
      points.push((i?'L':'M')+i*2+' '+y.toFixed(2));
    }
    return points.join(' ');
  }
  function updateScanner(){
    const x=current(),diff=x.freq-ui.tune,ok=E.tuning(s,x,ui.tune);
    $('#target-wave').setAttribute('d',wave(x.freq));
    $('#player-wave').setAttribute('d',wave(ui.tune));
    $('#hz').textContent=ui.tune+' kHz';
    $('#value-tune').textContent=ui.tune+' kHz';
    $('#rf-readout').textContent=ok?'锁定成功 · 可以检测':diff>0?'信号偏左 · 调高频率 →':'信号偏右 · 调低频率 ←';
    $('#rf-gauge').style.width=(ok?100:Math.max(7,100-Math.abs(diff)*1.65))+'%';
    $('#modal .scope').classList.toggle('locked',ok);
    $('#modal [data-do="analyze"]').disabled=!ok;
  }
  function circuit(){
    const {live,win}=E.connected(ui.pipes);
    const tiles=ui.pipes.map((m,i)=>{
      const lines=[[1,'M25 0V25'],[2,'M50 25H25'],[4,'M25 50V25'],[8,'M0 25H25']].filter(([b])=>m&b);
      const d=lines.map(a=>a[1]).join(' ');
      const svg=`<svg viewBox="0 0 50 50" width="100%" height="100%" aria-hidden="true"><path d="${d}" fill="none" stroke="#0a1927" stroke-width="14"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="25" cy="25" r="8" fill="currentColor" stroke="#0a1e2f" stroke-width="2"/><circle cx="25" cy="25" r="2.8" fill="#122a39"/></svg>`;
      const directions=['上','右','下','左'].filter((_,i)=>m&(1<<i)).join('、');
      return btn('rotate:'+i,svg,'pipe '+(live.includes(i)?'live ':'')+(ui.hint===i?'hint':''),`aria-label="线路 ${i+1}，接口${directions}，点击顺时针旋转"`);
    }).join('');
    return `<div class="circuit ${win?'connected':''}"><div class="socket">${I('bolt',19)}</div><div class="pipe-board">${tiles}</div><div class="socket output">${I(win?'ok':'wave',19)}</div></div>`;
  }
  function fixPanel(x){
    const p=E.repair(s,x,ui.repair);
    const done=E.connected(ui.pipes).win;
    return `<div class="fault-note">${I('tool',20)}<span>${C.defects[x.flaw]}</span></div>
      <div class="split">${[1,2].map(mode=>{
        const f=E.repair(s,x,mode);
        return btn('mode:'+mode,`<b>${mode===1?'快速修补':'全面大修'}</b><small>成色 ${x.hp}% → ${f.x.hp}%</small><span>${resources(f)}</span>`,'choice '+(ui.repair===mode?'on':''));
      }).join('')}</div>
      <div class="row value-line"><span>估价 ${cash(E.price(s,x))} → ${cash(E.price(s,p.x))}</span>${btn('hint',I('help',15)+' 提示','link')}</div>
      ${x.trait===5&&ui.repair===2?'<p class="warn-text">大修会洗掉原厂包浆，失去收藏溢价。</p>':''}
      <p class="instruction">点击方块顺时针旋转，将左侧电源接到右侧。每件货只能整备一次。</p>
      ${circuit()}
      <div class="split">${btn('hire','委托代修 +'+cash(18),'subtle')}${btn('repair',done?'通电维修':'等待接通','primary',off(!done))}</div>
      <p class="footnote">代修额外收 18 齿币，照常消耗所选方案的工时和零件。</p>`;
  }
  function fusionPanel(x){
    const donors=free().filter(y=>y.id!==x.id&&y.aux===-1);
    if(!donors.length) return `${mini(x)}${status('fuse','还差一件原装货','撤下橱窗里的原装货，或到拍卖场再收一件。拼装品不能重复使用。')}${modalKey('go:bid','前往拍卖场')}`;
    const d=donors.find(y=>y.id===ui.donor)||donors[0];
    const f=E.fuse(s,x,d);
    const k=E.kind(f.x),dual=E.cat(x)!==E.cat(d);
    return `<div class="recipe"><div>${P(x)}<small>主件 · ${E.kind(x).name}</small></div>${I('plus',22)}<div>${P(d)}<small>副件 · ${E.kind(d).name}</small></div>${I('next',22)}<div>${P(f.x)}<b>${k.name}</b></div></div>
      <div class="row"><b>选择副件</b><small>原装货 · 未上架</small></div>
      <div class="donors">${donors.map(y=>btn('donor:'+y.id,`${P(y)}<span>${E.kind(y).name}</span><small>${C.categories[E.cat(y)].name} · ${y.hp}%</small>`,'choice '+(d.id===y.id?'on':''))).join('')}</div>
      <div class="fusion-result"><div class="row"><b>${k.name}</b><span>${catLabel(E.cat(x))} ${dual?catLabel(E.cat(d)):badge('同类增强','gold')}</span></div>
        <p>${k.use}</p><p>成色 ${f.x.hp}%　估价 ${cash(E.price(s,f.x))}　原两件合计 ${cash(E.price(s,x)+E.price(s,d))}</p></div>
      <p class="instruction">主件决定造型、身世和属性。同类组合提升更多成色，异类组合能满足两类需求。<b>确认后两件原货都会消耗。</b></p>
      ${modalKey('build:'+d.id,'确认拼装 '+resources(f))}`;
  }
  function displayPanel(x){
    if(!x.display&&active().length>=E.spots(s))return `${status('shop','橱窗没有空位了','前往橱窗点一下展品，撤回一件再来。')}${modalKey('go:show','前往橱窗')}`;
    const options=E.pitchOptions(x);
    const tips=['基础卖点','需鉴定','成色 ≥75','检出特殊属性','仅拼装品'];
    return `${mini(x)}
      <div class="sticker-price"><span>挂牌价</span><strong id="price-preview"></strong><em id="ask-multiple"></em></div>
      ${range('标价比例','ask',ui.ask,65,165,5)}
      <div class="row"><b>挑一句招牌词</b><small>匹配偏好可提高心理价位</small></div>
      <div class="pitch-list">${C.slogans.map((slogan,i)=>btn('pitch:'+i,`${I(options[i]?['bolt','book','tool','spark','fuse'][i]:'lock',17)} ${slogan}${options[i]?'':`<small>${tips[i]}</small>`}`,'pill '+(ui.pitch===i?'on':''),off(!options[i]))).join('')}</div>
      <p id="reception" class="footnote"></p>
      <p class="instruction">开价太高可能让顾客失去耐心。标价是议价上限，跨日会按新行情自动调整。</p>
      <div class="split">${x.display?btn('pull',I('box',18)+' 撤回','subtle'):''}${btn('place',I('tag')+(x.display?' 更新价签':' 挂牌到橱窗'),'primary')}</div>`;
  }
  function updatePrice(){
    if(!$('#price-preview'))return;
    const x={...current(),display:true,pitch:ui.pitch,ask:ui.ask};
    $('#price-preview').innerHTML=priceTag(s,x);
    $('#ask-multiple').textContent='估价 × '+(ui.ask/100).toFixed(2);
    $('#value-ask').textContent=ui.ask+'%';
    const interested=remaining().filter(g=>E.match(x,g.cat)||C.clients[g.who].like===x.pitch);
    $('#reception').textContent=interested.length?'今日可能感兴趣：'+interested.map(g=>C.clients[g.who].name+'（预算 '+g.budget+'）').join('、'):'今天暂无偏好匹配的顾客，可尝试议价或留至明日。';
  }

  function talkPanel(){
    const t=s.talk,g=s.guests[t.guest],c=C.clients[g.who],x=E.item(s,t.id);
    const demo=x.scan&&E.mode(x)===g.who;
    const welcome=E.friend(s,g.who)?'上次多谢了。今天我可以多坐一会儿。':c.hello;
    const spoken=t.last?c.ask:t.shown<0?welcome:t.shown===5?'慢着，这个功能我想再看一遍！':t.shown===c.like?
      ['这个能马上装船？那我省了不少事。','有来历！我愿意为这个故事加钱。','这成色确实不错，值得多出一点。','这种本事我还是第一次见！','你真把两件变成了一件？太对胃口了。'][c.like]:
      '嗯，挺有趣的。我可以再加一点。';
    const canCounter=t.offer<t.ask;
    if(ui.counter<=t.offer||ui.counter>t.ask)ui.counter=Math.min(t.ask,Math.round(t.offer+(t.ask-t.offer)*.54));
    if(canCounter&&ui.counter<=t.offer)ui.counter=t.offer+1;
    return `<div class="talk-stage">
        <div class="portrait">${F(c.face,177,t.patience===1?'angry':'')}<div class="portrait-name">${c.name}<small>${c.job}</small></div></div>
        <div class="talk-info"><div class="speech">${spoken}</div>
          <div class="row"><span>想买 ${catLabel(g.cat)}</span><span>偏好 <b>${C.slogans[c.like]}</b></span></div>
          <div class="row"><span>预算 ${cash(g.budget)}</span><span class="patience" aria-label="还剩${t.patience}点耐心">耐心 ${Array.from({length:t.total},(_,i)=>`<i class="${i<t.patience?'filled':''}"></i>`).join('')}</span></div>
        </div>
      </div>
      <div class="talk-offer">${P(x)}<div><h3>${E.kind(x).name}</h3><p>标价 ${cash(t.ask)} · 成本 ${cash(x.cost)}</p></div>
        <div class="offer-num"><small>顾客出价</small>${cash(t.offer,24)}</div></div>
      ${t.shown===-1&&canCounter?`<div><div class="row"><b>出示证据</b><small>限一次 · 不扣耐心</small></div>
        <div class="pitch-list">${C.slogans.map((title,i)=>!E.pitchOptions(x)[i]?'':btn('show:'+i,I(['bolt','book','tool','spark','fuse'][i],16)+title,'pill '+(i===c.like?'match':''))).join('')}${demo?btn('show:5',I('spark',15)+' 演示'+C.modes[E.mode(x)][0]+' · 耐心 +1','pill match'):''}</div></div>`:
        t.shown>=0?`<div class="show-note">${I('ok',16)} 已展示「${t.shown===5?C.modes[E.mode(x)][0]:C.slogans[t.shown]}」 · ${t.shown===5?'耐心 +1':t.shown===c.like?'正中下怀':'对方点了点头'}</div>`:''}
      ${canCounter?`<div class="haggle">
        <div class="row"><b>你的还价</b><small>${t.last?'上次还价 '+t.last+' 被拒绝':'对方接受即成交'}</small></div>
        ${range('还价','counter',ui.counter,t.offer+1,t.ask)}
        <div id="counter-note"></div></div>`:'<div class="show-note">对方愿意照标价买下！</div>'}
      <div class="talk-buttons">${btn('leave','送客','subtle')}${canCounter?btn('counter','还价 '+cash(ui.counter),'secondary'):''}${btn('accept','成交 '+cash(t.offer),'primary')}</div>`;
  }
  function updateCounter(){
    if(!$('#counter-note'))return;
    const t=s.talk,g=s.guests[t.guest];
    $('#value-counter').innerHTML=cash(ui.counter);
    $('#modal [data-do="counter"]').innerHTML='还价 '+cash(ui.counter);
    $('#counter-note').textContent=ui.counter>g.budget?'超出买家预算，肯定会被拒绝。':t.patience===1?'只剩 1 点耐心，再被拒绝就会失去这位顾客。':'被拒绝扣 1 点耐心，要价过高扣 2 点。耗尽则顾客离开。';
  }
  const awardNotes=r=>r.awards?.length?`<div class="new-awards">${r.awards.map(i=>`<p>${I('medal',20)} 新徽章「${C.milestones[i][0]}」 ${resources(C.milestones[i][3])}</p>`).join('')}</div>`:'';
  function results(){
    const r=ui.receipt,x=r.x;
    const earn=r.kind==='sale',who=r.who===null?null:C.clients[r.who];
    if(earn){
      return ['成交！','TRANSACTION COMPLETE',`<div class="profit"><div>${who?F(who.face,87):I('task',56)}<span>${who?who.name+'：'+who.yes:'委托收货人已签收，报酬到账。'}</span></div>
        <div class="receipt-amount">+ ${cash(r.paid,33)}</div>
        <div class="row"><b>${E.kind(x).name}</b><span>货物成本 ${cash(x.cost)}</span></div>
        <div class="row"><span>单件毛利 ${cash(r.paid-x.cost)}</span><span>声望 +1</span></div>
        <div class="tear"></div><div class="row"><span>齿币余额</span><b>${cash(s.cash,19)}</b></div></div>
        ${awardNotes(r)}
        ${s.stats.sold===1?status('star','你已完成首单！','第 14 日收摊时攒到 '+num(E.GOAL)+' 齿币和 '+E.FAME+' 声望，就能保住摊位。委托站可查看市场和进度。'):''}
        <div class="split">${btn('go:bid','再去进货','secondary')}${btn('go:bench','回到工作台','primary')}</div>`];
    }
    const titles={proof:'鉴定完成',scan:'检测完成',fix:'整备完成',fuse:'拼装成功',won:'一锤定音',drift:'捞到新货'};
    const text={
      proof:()=>status('scan',C.ports[x.port].name+' · '+C.materials[x.mat].name,C.ports[x.port].note+' '+E.kind(x).lore),
      scan:()=>status('spark',C.traits[x.trait].grade+' · '+C.traits[x.trait].name,C.traits[x.trait].description+(x.trait===3?' 每晚恢复 7 点成色。':''))+status('tool','瑕疵报告',C.defects[x.flaw]+'。')+extraMode(x),
      fix:()=>status('tool',x.fix===1?'快速修补完成':'全面大修完成','电路重新接通，成色恢复至 '+x.hp+'%。'),
      fuse:()=>status('fuse',C.goods[x.from].name+' ＋ '+C.goods[x.donor].name,E.kind(x).use+' '+E.kind(x).lore),
      won:()=>status('hammer','落槌价 '+cash(r.paid),'货已入库。剩余仓位 '+(E.capacity(s)-s.stock.length)+' 格。'),
      drift:()=>status('spark','免费漂流箱',E.kind(x).use+' 今天的漂流箱已领，明天再来。')
    }[r.kind]();
    const next=!x.proof?'proof':!x.scan?'scan':!x.fix&&x.hp<95?'fix':'display';
    const nextTitle=({proof:'开始鉴定',scan:'启动检测',fix:'动手维修',display:'标价上架'})[next];
    return [titles[r.kind],'SALVAGE REPORT',`${mini(x)}
      ${text}${r.before!=null?`<div class="change"><span>估价变化</span><div>${cash(r.before)} ${I('next',17)} ${cash(E.price(s,x))}</div></div>`:''}${awardNotes(r)}
      <div class="split">${r.kind==='won'?btn('go:bid','继续竞拍','secondary'):btn('go:bench','回工作台','secondary')}${btn(next,nextTitle+I('next',16),'primary')}</div>`];
  }
  function endPanel(){
    return `<div class="closing-card">
      <div class="row"><span>当日收入</span><b>＋${cash(s.book.in)}</b></div>
      <div class="row"><span>当日支出</span><b>－${cash(s.book.out)}</b></div>
      <div class="row"><span>今晚摊租</span><b>－${cash(E.rent(s))}</b></div>
      <div class="tear"></div>
      <div class="row"><strong>预计余额</strong><strong>${cash(Math.max(0,s.cash-E.rent(s)),22)}</strong></div></div>
      ${s.cash<E.rent(s)?'<p class="warn-text">余额不足，收取剩余齿币，声望最多扣 1 点。明天仍能开店。</p>':''}
      ${status('moon','收摊后会发生什么','顾客、拍品、漂流箱和工时会刷新。货架与橱窗保留，标价随市场变化。')}
      ${s.event!==-1?btn('event',I('bell',18)+' 还有突发事件未处理，先去看看','link'):''}
      ${s.day===E.DAYS?`<p class="warn-text">今晚结算首季评级。目标：${cash(E.GOAL)} 和 ${rep(E.FAME)}。评级后可以继续经营。</p>`:''}
      <div class="split">${btn('dismiss','继续营业','subtle')}${btn('closeDay',I('moon')+' 确认收摊','primary')}</div>`;
  }
  function morningPanel(){
    const r=ui.summary,final=r.day===E.DAYS;
    const h=s.market.hot,e=C.events[s.event];
    return `${final?`<div class="grade">
      <em>${s.ended.grade}</em><div><b>${s.ended.success?'永久摊位到手！':'临时摊位续租成功'}</b>
      <p>首季结算　${cash(s.ended.cash)}　${rep(s.ended.rep)}</p><p>${s.ended.success?'这块小小的太空废铁，终于有了自己的门牌。':'港务局把你登记为“具有长期观察价值的商业现象”。'} 可以继续自由经营。</p></div></div>${btn('verdict','阅读首季特刊 '+I('book',17),'secondary')}`:''}
      <div class="closing-card"><div class="row"><b>第 ${r.day} 日 · 售出 ${r.sold} 件</b><strong>结余 ${signed(r.end-r.start)}</strong></div>
        <div class="row"><span>收入 ${cash(r.in)}</span><span>支出 ${cash(r.out)}</span><span>余额 ${cash(r.end)}</span></div></div>
      ${status('radio','今日热卖 · '+C.categories[h].name+' '+pct(s.market.rates[h]),C.headlines[h][s.market.line])}
      ${E.inbox(s).length?`<div class="letter-alert">${I('chat',18)} 委托站有 ${E.inbox(s).length} 封顾客来信等你回复。</div>`:''}
      ${e?eventOptions(e):modalKey('go:bench','开门迎客')}`;
  }
  function eventOptions(e){
    return `<section class="event-options"><h3>${I('bell',19)} ${e[0]}</h3><p>${e[1]}</p>
      <div class="split">${e.slice(2).map(([name,r],i)=>btn('choose:'+i,`<b>${name}</b><span>${resources(r)}</span>`,'choice',off(s.cash+(r.cash||0)<0||s.parts+(r.parts||0)<0||s.ap+(r.ap||0)<0))).join('')}</div></section>
      ${btn('go:bench','留到今天稍后决定','link')}`;
  }
  function verdict(){
    const v=s.ended,stats=v.stats,b=v.best;
    const title={S:'白手起家，买下半条轨道',A:'废铁铺拿下永久摊位',B:'差一点！港务局批准续租',C:'小店仍在，老板尚未跑路'}[v.grade];
    return `<article class="newspaper">
      <div class="mast"><b>第七轨道晨报</b><em>特刊 014<br>星港本地版</em></div>
      <div class="lead"><div><small>首季经营评级 · 第 14 日收摊后</small><h2>${title}</h2></div><em>${v.grade}</em></div>
      <div class="news-numbers"><span>现金 ${cash(v.cash)}</span><span>声望 ${rep(v.rep)}</span><span>成交 ${stats.sold} 件</span></div>
      <p>${v.success?'港务局今晨确认，回收舱的招牌可以永远挂在这里。附近居民表示，终于不必每次路过都担心自己被贴上价签。':'一份新的续租协议从门缝下滑了进来。港务局认为，能在真空中坚持开店，本身就是一项值得长期观察的奇迹。'}</p>
      ${b?`<div class="best-story">${P(b.k)}<div><small>本季最高毛利</small><h3>${C.goods[b.k].name}</h3><p>第 ${b.day} 天卖给${b.who===null?'委托人':C.clients[b.who].name}，成交 ${num(b.paid)} 齿币，毛利 ${signed(b.paid-b.cost)}。</p></div></div>`:'<p>记者在门口等到天黑，没有等到一位出门的顾客。</p>'}
      <div class="news-stats">${[['营业额',num(stats.turnover)],['竞得',stats.bids],['交付委托',stats.contracts],['维修',stats.repaired],['拼装',stats.built],['伙伴',v.friends]].map(([k,n])=>`<div><small>${k}</small><b>${n}</b></div>`).join('')}</div>
      <p class="byline">本报见习机器人　阿钉　·　局号 ${s.seed}</p></article>
      ${modalKey('dismiss','继续自由经营 '+I('next',17))}`;
  }
  function collection(k){
    const seen=s.seen.includes(k),g=C.goods[k];
    return `<div class="specimen ${seen?'':'unseen'}">${P(k,ui.preview)}${seen?ib('museum-turn:-1','left','向左旋转','rotate-arrow prev')+ib('museum-turn:1','right','向右旋转','rotate-arrow next'):''}</div>
      ${status(C.categories[g.cat].icon,seen?g.name:'尚未解锁',seen?g.use+' '+g.lore:k>=12?'用检测过的'+C.categories[g.cat].name+'货品做主件，和另一件原装货拼装。':'留意拍卖场或漂流箱中的'+C.categories[g.cat].name+'类货物。')}
      ${modalKey('dismiss','返回图鉴')}`;
  }
  function help(){
    return `<div class="help-intro">${F('guide',83)}<div><h3>我是店员阿钉。</h3><p>我们在第七轨道租了一块铁皮。第 14 日收摊后攒到 ${cash(E.GOAL)} 和 ${rep(E.FAME)}，它就是我们的。评为 S 需 ${cash(E.GOLD)} 和 ${rep(E.RENOWN)}。之后可无限经营。</p></div></div>
      <div class="help-sections">${[
        ['入门 · 第一笔交易','选退货时光机，点鉴定，按箭头转到铭牌。检测时拖动频率让两条曲线对齐。可再花零件维修。点标价上架，选“身世传奇”，与偏爱通讯旧货的螺教授交易。也可以直接卖，或完成委托。'],
        ['交易 · 成交与还价','定价上限为估价的 165%。顾客会从橱窗选一件，优先考虑品类、卖点和标价。出示证据能提高心理价位，每次接待仅限一次。还价被接受就立即成交，被拒绝会损失 1 至 2 点耐心，耗尽即离店。货仍在橱窗。预算是上限，并不代表对方愿意全付。'],
        ['顾客 · 演示和回信','检测后可发现副功能。遇到感兴趣的买家时，可以用掉展示机会演示功能，额外争取 1 点耐心。首次与每位顾客成交后，隔天委托站会收到一封信。帮忙能让他成为常客伙伴，或者收下谢礼。'],
        ['工时 · 每天从哪里拿货','每天有 10 工时，点击闪电数字旁的动作才消耗。鉴定、检测、接待、交委托各耗 1 工时。每天免费领取一箱漂流物，拍卖场另有 4 件货。竞价和拆解不耗工时。摊租从每日 14 齿币起，每项升级另加 2。'],
        ['鉴定 · 估价为何变化','品类行情、基价和成色决定初估。铭牌鉴定揭示产地和材质。波谱仪查出瑕疵和隐藏属性。稀有属性会提高价格，仿制品可能跌价。行情每天改变，跨日的橱窗按挂牌比例自动改价。'],
        ['维修 · 用转接器接通线路','点转线路块，连通左右两端。快速修补增加 24 成色，大修增加 48，最高 100。大修会损掉原厂包浆。每件只能整备一次。可额外支付 18 齿币代修，仍需工时和零件。'],
        ['拼装 · 两件做一件','先检测主件。两件未上架的原装货加 1 零件、18 齿币和 2 工时，能拼出新造型。主件的出处、材质、属性会保留。同类组合更耐用，跨类组合更值钱，还能接两类委托。拼装后可以再修一次。'],
        ['拍卖 · 与同行竞价','起拍前可选一次鉴定或检测，得标后保留结果。每口至少加 5 齿币，一次多出 20 齿币叫跳价，能压低对手上限。只有得标才扣钱。高价买来的货也可能亏本。'],
        ['缺钱 · 如何重新起步','拆解旧货会收回齿币与零件。可到店铺帮忙贴标签赚 26 齿币，或次日领取免费的漂流物。交不起租时只扣现有余额与最多 1 声望。只用游戏内虚构齿币，无法充值或兑换。'],
        ['存档 · 离线与换设备','操作后写入浏览器本地存储。更名、文件管理器预览、隐私模式或更换浏览器，可能使记录不可见。在设置中导出 JSON 备份，随后可从任何副本导入。']
      ].map(([title,copy],i)=>`<details ${i===(ui.focus==='trade'?1:0)?'open':''}><summary>${title}</summary><p>${copy}</p></details>`).join('')}</div>
      <div class="split">${btn('guide-on','恢复开店引导','secondary')}${btn('dismiss','明白了','primary')}</div>`;
  }

  function panelContent(panel){
    const x=current();
    const chooser=(list,action,extra='')=>`<div class="picker">${list.map(y=>btn(action+':'+y.id,`${mini(y)}${I('right',18)}`,'pick-item')).join('')}</div>${extra}`;
    switch(panel){
      case 'verdict':return ['首季特刊','SEASON REPORT',verdict()];
      case 'mail':return ['星际售后','INTERSTELLAR POST',letterPanel(ui.focus)];
      case 'detail':return ['旧货档案 № '+pad(x.id,4),'ITEM RECORD',details(x)];
      case 'zoom':{
        const y=ui.page==='bid'?E.lot(s).x:x;
        return [E.kind(y).name,'TURNTABLE · 360°',turntable(y,'zoom')+`<p class="instruction">按左右方向键、点箭头或在物品上拖动。每圈有 12 个观察角度。</p>`];
      }
      case 'proof':return ['读出旧铭牌','01  /  ORIGIN SCANNER',proofPanel(x)];
      case 'scan':return ['波谱检测','02  /  SPECTROMETER',scanPanel(x)];
      case 'fix':return ['修复电路','03  /  CIRCUIT REPAIR',fixPanel(x)];
      case 'fuse':return ['拼装工作台','04  /  FABRICATOR',fusionPanel(x)];
      case 'prereq':return ['需要先检测主件','DIAGNOSTICS',mini(x)+status('wave','先查出线路和故障','校准仪器后，才能对这件旧货进行维修或改装。')+modalKey('scan','去检测 '+energy(E.scanCost(s)))];
      case 'display':return ['给旧货挂上价签','SHOWCASE',displayPanel(x)];
      case 'pick':return ['选择要展出的旧货','YOUR INVENTORY',chooser(free(),'edit')||modalKey('go:bid','去进货')];
      case 'scrap':{
        const r=E.salvage(s,x);
        return ['拆成零件？','RECYCLING',mini(x)+status('recycle','可回收 '+resources(r),'拆解不消耗工时。这件旧货将永久移出库存，图鉴记录保留。')+
          `<div class="split">${btn('dismiss','先留着','subtle')}${btn('dismantle','确认拆解','danger')}</div>`];
      }
      case 'talk':return ['柜台议价','NEGOTIATION',talkPanel()];
      case 'result':return results();
      case 'left':{
        const c=C.clients[ui.receipt.who];
        return ['客人离开了','NO DEAL',`<div class="farewell">${F(c.face,120)}<b>${c.name}</b><p>“${c.no}”</p></div><p>货物仍在橱窗，试试另一位顾客吧。</p>${modalKey('dismiss','返回橱窗')}`];
      }
      case 'contract':{
        const t=s.contracts[ui.focus];
        return ['交付委托','EXPRESS DELIVERY',`<div class="row">${catLabel(t.cat)}<b>${E.contractTypes[t.type]}</b> ${cash(t.pay)}</div>
          <p>选中一件即可按委托价直接交付，消耗 ${energy(1)}。</p>${chooser(s.stock.filter(y=>E.qualifies(y,t)),'deliver')}`];
      }
      case 'event':{
        const e=C.events[s.event];
        return ['港口突发事件','STATION NEWS',eventOptions(e)];
      }
      case 'night':return ['第 '+s.day+' 日 · 准备收摊？','END OF DAY',endPanel()];
      case 'morning':return [ui.summary.day===E.DAYS?'首季结算':'第 '+s.day+' 日 · 新货到港','MORNING REPORT',morningPanel()];
      case 'upgrade':{
        const u=C.upgrades.find(u=>u.id===ui.focus);
        return ['安装'+u.title+'？','WORKSHOP UPGRADE',status(u.icon,u.title,u.note)+
          `<p>安装后每日摊租增加 2 齿币。</p><div class="split">${btn('dismiss','先不装','subtle')}${btn('install','确认安装 '+cash(u.cost),'primary')}</div>`];
      }
      case 'museum':return ['旧货图鉴 № '+pad(ui.focus+1),'COLLECTION',collection(ui.focus)];
      case 'help':return ['经营手册','FIELD GUIDE',help()];
      case 'options':return ['设置与存档','PREFERENCES',`
        ${status('save',saved?'本机自动存档':'当前浏览器不能自动保存',saved?'营业第 '+s.day+' 日 · 库存 '+s.stock.length+' 件 · 局号 '+s.seed:'离开前请先导出进度。')}
        <p class="instruction">保存仅限本机当前浏览器。更改文件名、移动位置或清理浏览器数据前请导出备份。</p>
        <div class="split">${btn('export',I('out',17)+' 导出存档','secondary')}${btn('import',I('in',17)+' 导入存档','secondary')}</div>
        <div class="setting-row"><b>操作音效</b>${btn('sound',I(ui.sound?'sound':'mute',18)+(ui.sound?' 已开启':' 已关闭'),'small-key')}</div>
        <div class="setting-row"><b>减少动态效果</b>${btn('motion',ui.low?'已开启':'已关闭','small-key')}</div>
        <div class="setting-row"><b>经营手册</b>${btn('help',I('book',16)+' 查看','link')}</div>
        ${btn('reset',I('refresh',15)+' 重新开店','link reset-link')}
        <small>Galactic Salvage · 1.0　离线单机　所有货币均为虚构</small>`];
      case 'replace':return ['导入这份存档？','LOAD SAVE',status('in','第 '+importData.day+' 日 · '+cash(importData.cash),'库存 '+importData.stock.length+' 件，声望 '+importData.rep+'。导入后会覆盖当前进度。')+
        `<div class="split">${btn('options','取消','subtle')}${btn('replace-save','确认导入','primary')}</div>`];
      case 'reset':return ['重新开店？','NEW SHOP',status('refresh','将覆盖目前的店铺进度','如需保留旧店，请先导出存档。可以填写 1 到 4294967295 的数字作为局号，留空则随机。')+
        `<input id="seed" inputmode="numeric" type="number" min="1" max="4294967295" placeholder="局号（选填）" aria-label="新店局号"><div class="split">${btn('options','返回设置','subtle')}${btn('new-game','确认重开','danger')}</div>`];
      default:throw new Error('面板失联，请返回工作台。');
    }
  }

  function select(id){
    if(s.stock.some(x=>x.id===id)){ui.id=id;ui.angle=0}
  }
  function spin(d){
    const y=ui.page==='bid'?E.lot(s)?.x:current();
    if(!y)return;
    ui.angle=(ui.angle+d+1200)%12;
    sfx('spin');
    const found=E.aligned(y,ui.angle);
    // The loupe and scanner share the physical turntable with the bench.
    for(const parent of dialog.open?[app,dialog]:[app]){
      const img=parent.querySelector('.hero');
      if(!img)continue;
      img.src=Art.sprite(y.k,ui.angle);
      parent.querySelectorAll('.ticks b').forEach((b,i)=>b.classList.toggle('on',i===ui.angle));
      parent.querySelector('.turn-hint em').textContent=pad(ui.angle*30,3)+'°';
      const stamp=parent.querySelector('.sticker'),key=parent.querySelector('.stamp-key');
      if(stamp){
        parent.querySelector('.rotor').classList.toggle('found',found);
        stamp.hidden=!found;
        if(key)key.hidden=!found;
      }
    }
    if(ui.panel==='proof'){
      $('#proof-hint').innerHTML=stampHint(y);
      $('#modal [data-do="prove"]').disabled=!found;
      if(found)sfx('done');
    }
  }
  function updateRange(input){
    const key=input.dataset.range;
    ui[key]=Number(input.value);
    if(key==='tune')updateScanner();
    if(key==='ask')updatePrice();
    if(key==='counter')updateCounter();
  }
  function commit(type,...args){
    const old=current();
    const before=old?E.price(s,old):null;
    const {state,result:r}=E.perform(s,type,...args);
    s=state;
    save();
    ui.panel='';
    let note='';
    switch(r.kind){
      case 'proof':case 'scan':case 'fix':case 'fuse':
        r.before=before;
        // Fall through: report new purchases and workshop jobs on the same receipt.
      case 'won':case 'drift':
        select(r.x.id); ui.page='bench';ui.receipt=r;ui.panel='result';
        sfx(r.kind==='scan'?'scan':'done');break;
      case 'scrap':
        ui.id=s.stock[0]?.id;ui.angle=0;
        note='已拆解　+'+r.cash+' 齿币　+'+r.parts+' 零件';sfx('bid');break;
      case 'display':
        ui.page='show';ui.angle=0;
        note='已挂牌「'+E.kind(r.x).name+'」 · 选择顾客开始议价';sfx('done');break;
      case 'pull':
        note='已撤回「'+E.kind(r.x).name+'」';break;
      case 'visit':case 'shown':case 'bargain':
        ui.panel='talk';ui.counter=0;
        sfx(r.kind==='bargain'?'bid':'done');break;
      case 'sale':
        ui.receipt=r;ui.panel='result';ui.guide=false;ui.id=s.stock[0]?.id;ui.angle=0;
        write('.guide','off');sfx('sold');break;
      case 'left':ui.receipt=r;ui.panel='left';sfx('error');break;
      case 'peek':note='预检完成 · 结果将跟随竞得的货品';sfx('scan');break;
      case 'pass':ui.angle=0;note='已放弃本件';break;
      case 'outbid':note='对手跟价至 '+r.price+' 齿币';sfx('bid');break;
      case 'work':note='短工完毕　+26 齿币';sfx('sold');break;
      case 'parts':note='零件已入库　+'+args[0];break;
      case 'reply':note=r.friend?'与'+C.clients[r.who].name+'成为常客伙伴':'谢礼已收下';sfx('done');break;
      case 'event':note='今日事件已处理';sfx('done');break;
      case 'upgrade':note='已安装「'+C.upgrades.find(u=>u.id===r.id).title+'」';sfx('done');break;
      case 'night':
        ui.summary=r.summary;ui.panel='morning';ui.page='bench';ui.angle=0;
        sfx('done');break;
    }
    if(!current())ui.id=null;
    render();
    if(['display','night','drift','won'].includes(r.kind))window.scrollTo(0,0);
    if(note)toast(note);
  }
  function setGame(data,isNew){
    s=E.check(data);
    ui.page=s.talk?'show':'bench';
    ui.id=s.stock[0]?.id;ui.angle=0;ui.shop='upgrades';ui.guide=isNew||s.stats.sold===0;
    ui.panel=s.talk?'talk':'';
    write('.guide',ui.guide?'on':'off');
    save();render();window.scrollTo(0,0);
    toast(isNew?'新店开张了！':'存档导入完成');
  }
  function exportSave(){
    const data=new Blob([JSON.stringify(s,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(data),a=document.createElement('a');
    a.download='Galactic-Salvage-Day-'+s.day+'-'+s.seed+'.json';
    a.href=url;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }

  function action(code){
    const [name,arg,extra]=code.split(':'),n=Number(arg),x=current();
    clearTimeout(timers.toast);
    $('#toast').className='';
    if(name!=='sound'&&name!=='turn')sfx();
    switch(name){
      case 'go':return go(arg);
      case 'dismiss':return dismiss();
      case 'select':select(n);return render();
      case 'turn':return spin(n);
      case 'skip':ui.guide=false;write('.guide','off');return render();
      case 'guide-on':ui.guide=true;write('.guide','on');return go('bench');
      case 'help':ui.focus=arg;return open('help');
      case 'verdict':case 'options':case 'detail':case 'zoom':case 'scrap':case 'night':case 'event':case 'reset':return open(name);
      case 'sound':
        ui.sound=!ui.sound;write('.sound',ui.sound?'on':'off');sfx('done');return render();
      case 'motion':
        ui.low=!ui.low;write('.motion',ui.low?'low':'normal');return render();
      case 'export':return exportSave();
      case 'import':$('#loadfile').click();return;
      case 'replace-save':return setGame(importData,false);
      case 'new-game':{
        const input=$('#seed'),value=input.value.trim();
        if(!input.checkValidity()||(value&&!Number.isInteger(+value)))return toast('请输入有效数字局号。','bad');
        return setGame(E.initial(value?+value:globalThis.crypto?.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0]:Date.now()),true);
      }
      case 'proof':case 'read-label':return open('proof');
      case 'prove':return commit('proof',x.id,ui.angle);
      case 'scan':ui.tune=x.freq<50?72:28;return open('scan');
      case 'analyze':return commit('scan',x.id,ui.tune);
      case 'fix':
        if(!x.scan)return open('prereq');
        ui.pipes=E.board(x);
        ui.hint=-1;
        ui.repair=x.hp<66&&x.trait!==5&&s.parts>=2&&s.ap>=2?2:1;
        return open('fix');
      case 'mode':ui.repair=n;return renderDialog();
      case 'rotate':
        ui.pipes[n]=E.rotate(ui.pipes[n]);ui.hint=-1;
        if(E.connected(ui.pipes).win)sfx('done');
        return renderDialog();
      case 'hint':{
        const solution=E.board(x,true);
        const linked=E.connected(ui.pipes);
        if(linked.win)return toast('已经连通，可以通电维修。');
        const path=E.connected(solution).live;
        const cell=path.find(index=>ui.pipes[index]!==solution[index]);
        if(cell!=null){
          ui.hint=cell;let steps=0,m=ui.pipes[cell];
          while(m!==solution[cell]&&steps<4){steps++;m=E.rotate(m)}
          renderDialog();toast('高亮方块再转 '+steps+' 次。');
        }
        return;
      }
      case 'repair':case 'hire':return commit('fix',x.id,ui.repair,ui.pipes,name==='hire');
      case 'dismantle':return commit('scrap',x.id);
      case 'fuse':
        if(!x.scan)return open('prereq');
        ui.donor=null;return open('fuse');
      case 'donor':ui.donor=n;return renderDialog();
      case 'build':return commit('fuse',x.id,n);
      case 'edit':select(n);return action('display');
      case 'display':
        ui.ask=x.display?x.ask:115;
        ui.pitch=x.display?x.pitch:x.aux>=0?4:x.proof?1:x.hp>=75?2:E.pitchOptions(x)[3]?3:0;
        return open('display');
      case 'adjust':{
        const input=dialog.querySelector('[data-range="'+arg+'"]');
        input.value=Number(input.value)+Number(extra);
        return updateRange(input);
      }
      case 'pitch':ui.pitch=n;return renderDialog();
      case 'place':return commit('display',x.id,ui.ask,ui.pitch);
      case 'pull':return commit('pull',x.id);
      case 'pick':
        if(!free().length)return go('bid');
        return open('pick');
      case 'visit':
        if(s.ap<1)throw new Error('今天已无工时。收摊后会换一批顾客。');
        return commit('visit',n);
      case 'counter':return commit('counter',ui.counter);
      case 'accept':case 'leave':case 'work':case 'drift':case 'pass':return commit(name);
      case 'show':case 'bid':case 'peek':return commit(name,n);
      case 'mail':ui.focus=n;return open('mail');
      case 'reply':return commit('reply',ui.focus,n);
      case 'tab':ui.shop=arg;return render();
      case 'contract':ui.focus=n;return open('contract');
      case 'deliver':return commit('deliver',ui.focus,n);
      case 'choose':return commit('event',n);
      case 'upgrade':ui.focus=arg;return open('upgrade');
      case 'install':return commit('upgrade',ui.focus);
      case 'buy':return commit('parts',n);
      case 'closeDay':return commit('close');
      case 'museum':ui.focus=n;ui.preview=0;return open('museum');
      case 'museum-turn':ui.preview=(ui.preview+n+12)%12;$('#modal .specimen img').src=Art.sprite(ui.focus,ui.preview);return;
      default:throw new Error('未识别的操作。');
    }
  }
  function handle(code){
    try{action(code)}
    catch(e){
      if(e instanceof TypeError||e instanceof ReferenceError||e instanceof RangeError)console.error(e);
      sfx('error');toast(esc(e.message),'bad');
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-do]');
    if(button&&!button.disabled)handle(button.dataset.do);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  dialog.addEventListener('click',e=>{
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
    }
  });
  document.addEventListener('input',e=>{if(e.target.matches('[data-range]'))updateRange(e.target)});
  $('#loadfile').addEventListener('change',async e=>{
    const file=e.target.files?.[0];
    if(!file)return;
    e.target.value='';
    try{
      if(file.size>150000)throw new Error();
      importData=E.parse(await file.text());open('replace');
    }catch{toast('无法读取这份存档。原来的进度没有改变。','bad')}
  });
  let drag=null;
  document.addEventListener('pointerdown',e=>{
    const r=e.target.closest('[data-rotate]');
    if(!r||e.button!==0||!e.isPrimary)return;
    drag={el:r,id:e.pointerId,x:e.clientX,step:E.cap(r.clientWidth/7,18,49)};
    r.setPointerCapture(e.pointerId);r.classList.add('dragging');
  });
  document.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dist=e.clientX-drag.x,steps=Math.trunc(dist/drag.step);
    if(steps){spin(steps);drag.x+=steps*drag.step}
  });
  const release=e=>{
    if(drag&&e.pointerId===drag.id){drag.el.classList.remove('dragging');drag=null}
  };
  document.addEventListener('pointerup',release);
  document.addEventListener('pointercancel',release);
  document.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const d=e.key==='ArrowRight'?1:-1;
      if(ui.panel==='museum'&&s.seen.includes(ui.focus)){e.preventDefault();handle('museum-turn:'+d)}
      else if((dialog.open?dialog:app).querySelector('[data-rotate]')){e.preventDefault();spin(d)}
    }
  });
  Art.install();
  const warning=badSave;
  if(!badSave&&!read(''))save();
  render();
  if(warning)toast(warning==='backup'?'上次存档异常，已恢复上一份进度。':'无法读取原存档，暂时打开一家新店。','bad');
  else if(!saved)toast('本机无法自动保存，请在设置里手动导出。','bad');
})();
