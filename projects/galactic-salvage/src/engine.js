/* Galactic Salvage • deterministic shop simulation.
 * All actions run on a copy. A rejected order cannot spend, reroll or mutate a save.
 */
'use strict';
const Salvage = (() => {
  const C = typeof Catalog === 'undefined' ? require('./content.js') : Catalog;
  const {categories,goods,ports,materials,traits,defects,clients,slogans,events,upgrades,milestones} = C;
  const VERSION=1, DAYS=14, GOAL=2800, FAME=18, GOLD=7200, RENOWN=44;
  const cap=(n,l,h)=>Math.min(h,Math.max(l,n));
  const clone=s=>JSON.parse(JSON.stringify(s));
  const demand=(ok,message='记录有误，已取消这次操作。')=>{if(!ok) throw new Error(message)};
  const int=(n,l=0,h=1e9)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
  const oneOf=(n,arr)=>int(n,0,arr.length-1);
  function next(s){
    let x=s.rng;
    x^=x<<13; x^=x>>>17; x^=x<<5;
    s.rng=x>>>0;
    return s.rng / 4294967296;
  }
  function roll(s,a,b){return Math.floor(next(s)*(b-a+1))+a}
  const pick=(s,arr)=>arr[roll(s,0,arr.length-1)];
  function shuffle(s,arr){
    const list=arr.slice();
    for(let i=list.length-1;i>0;i--){
      const j=roll(s,0,i);
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function item(s,id){
    const x=s.stock.find(o=>o.id===id);
    demand(x,'这件货物已经离店。');
    return x;
  }
  const kind=x=>goods[x.k];
  const cat=x=>kind(x).cat;
  const match=(x,c)=>cat(x)===c||x.aux===c;
  const mode=x=>Math.floor(x.pattern/8)%C.modes.length;
  const inbox=s=>s.mail.filter(m=>m.day<=s.day&&m.choice<0);
  const friend=(s,who)=>s.mail.some(m=>m.who===who&&m.choice===0);
  const owned=(s,id)=>s.kit.includes(id);
  const capacity=s=>owned(s,'shelf')?10:6;
  const spots=s=>owned(s,'shelf')?3:2;
  const hours=s=>owned(s,'lamp')?13:10;
  const scanCost=s=>owned(s,'scope')&&!s.usedScope?0:1;
  const tolerance=s=>owned(s,'scope')?5:3;
  const rent=s=>Math.max(0,14+s.kit.length*2+s.rentShift);
  function makeItem(s,k=roll(s,0,11),data={}){
    const weights=[0,0,0,0,0,1,1,1,2,3,3,4,4,5,6,6,7,7,8];
    return Object.assign({
      id:s.serial++,k,port:roll(s,0,ports.length-1),mat:roll(s,0,materials.length-1),
      flaw:roll(s,0,defects.length-1),trait:pick(s,weights),hp:roll(s,28,94),
      mark:roll(s,3,9),freq:roll(s,14,86),pattern:roll(s,0,9999),
      proof:false,scan:false,fix:0,aux:-1,from:-1,donor:-1,basis:0,
      cost:0,display:false,ask:100,pitch:0
    },data);
  }
  function storeItem(s,x){
    demand(s.stock.length<capacity(s),'货架满了。拆解或售出一件再来。');
    s.stock.push(x);
    if(!s.seen.includes(x.k)) s.seen.push(x.k);
  }
  function unlisted(s,id){
    const x=item(s,id);
    demand(!x.display,'先从橱窗撤下这件货。');
    return x;
  }
  const remove=(s,x)=>{s.stock.splice(s.stock.indexOf(x),1)};
  const base=x=>x.basis||kind(x).base;
  const traitFactor=x=>x.trait===5&&x.fix===2?1:traits[x.trait].factor;
  // Only verified attributes affect a public quote. No UI preview leaks the hidden rolls.
  function price(s,x){
    const proof=x.proof?ports[x.port].factor*materials[x.mat].factor*1.1:.91;
    const scan=x.scan?traitFactor(x)*1.05:.93;
    const quality=.345+.00815*x.hp;
    const demandIndex=s.market.rates[cat(x)]/100;
    return Math.max(1,Math.round(base(x)*quality*demandIndex*proof*scan));
  }
  const askPrice=(s,x)=>Math.round(price(s,x)*x.ask/100);
  const salvage=(s,x)=>({cash:Math.round(base(x)*.095),parts:1+(x.hp>=60?1:0)+(x.aux>=0?1:0)+Number(owned(s,'press'))});
  function spend(s,cash=0,ap=0,parts=0){
    demand([cash,ap,parts].every(n=>int(n)));
    demand(s.cash>=cash,'齿币不够，去接短工或拆件回收吧。');
    demand(s.ap>=ap,'工时不够了。可以先整理货架，再收摊。');
    demand(s.parts>=parts,'零件不够了。可在店铺采购或拆解闲置物。');
    s.cash-=cash; s.ap-=ap; s.parts-=parts;
    s.book.out+=cash;
  }
  function earn(s,cash=0,rep=0,parts=0){
    demand([cash,rep,parts].every(n=>int(n)));
    s.cash+=cash; s.rep+=rep; s.parts+=parts; s.book.in+=cash;
  }
  function log(s,note){
    s.logs.unshift({day:s.day,note});
    s.logs.length=Math.min(s.logs.length,28);
  }
  function repair(s,x,mode,hire=false){
    demand(x.scan,'先用波谱仪查出故障。');
    demand(x.fix===0&&x.hp<100,'这件货已整备完毕。');
    demand(mode===1||mode===2);
    const major=mode===2;
    const money=(major?10:4)+(hire?18:0);
    const fixed={...x,fix:mode,hp:Math.min(100,x.hp+(major?48:24)),cost:x.cost+money};
    return {ap:mode,parts:major&&!owned(s,'press')?2:1,cash:money,x:fixed};
  }
  function fuse(s,x,y){
    demand(x.id!==y.id&&x.aux<0&&y.aux<0,'请选两件不同的原装货。');
    demand(x.scan,'请先检测主件。');
    demand(!x.display&&!y.display,'请先将材料从橱窗撤下。');
    const aux=cat(y),cross=aux!==cat(x);
    const built={...x,from:x.k,donor:y.k,aux,k:12+cat(x),fix:0,
      hp:Math.min(100,Math.round(x.hp*.55+y.hp*.45)+(cross?18:29)),
      basis:Math.round((base(x)+base(y))*(cross?1.16:1.05)),cost:x.cost+y.cost+18};
    // An overhaul permanently removes patina, even when the chassis is later reused.
    if(x.trait===5&&x.fix===2) built.trait=0;
    return {cash:18,parts:1,ap:2,x:built};
  }
  function aligned(x,v){return int(v,0,11)&&x.mark===v}
  function tuning(s,x,n){return int(n,10,90)&&Math.abs(n-x.freq)<=tolerance(s)}
  // Pipe masks in clockwise order: N 1, E 2, S 4, W 8.
  const paths=[
    [4,0,1,2,6,10,11,7],[4,8,9,5,1,2,3,7],[4,0,1,5,9,10,6,7],
    [4,5,1,2,6,10,11,7],[4,5,9,10,6,2,3,7],[4,8,9,10,6,2,3,7],
    [4,8,9,5,6,2,3,7],[4,0,1,5,6,10,11,7]
  ];
  const rotate=mask=>((mask<<1)&15)|(mask>>3);
  function board(x,solved=false){
    const p=paths[x.pattern%paths.length];
    const rand={rng:x.pattern+731}, turns={rng:((x.pattern+101)*2371)>>>0};
    const dir=d=>({'-4':1,1:2,4:4,'-1':8})[d];
    const b=Array.from({length:12},(_,i)=>{
      const j=p.indexOf(i);
      let m=j<0?pick(rand,[3,5,6,9,10,12]):
        (j===0?8:dir(p[j-1]-i))|(j===p.length-1?2:dir(p[j+1]-i));
      if(!solved) for(let k=roll(turns,0,3);k>0;k--) m=rotate(m);
      return m;
    });
    if(!solved&&connected(b).win) b[4]=rotate(b[4]);
    return b;
  }
  function connected(b){
    const live=[];
    function visit(i){
      if(live.includes(i)) return;
      live.push(i);
      for(const [d,step,back] of [[1,-4,4],[2,1,8],[4,4,1],[8,-1,2]]){
        const j=i+step;
        if(j<0||j>11||(Math.abs(step)===1&&Math.floor(i/4)!==Math.floor(j/4))) continue;
        if((b[i]&d)&&(b[j]&back)) visit(j);
      }
    }
    if(b[4]&8) visit(4);
    return {live,win:live.includes(7)&&!!(b[7]&2)};
  }
  function validBoard(x,b){
    if(!Array.isArray(b)||b.length!==12) return false;
    const original=board(x,true);
    return b.every((m,i)=>[3,5,6,9,10,12].includes(m)&&([5,10].includes(m)===[5,10].includes(original[i])))&&connected(b).win;
  }

  function market(s,first=false){
    const order=first?[0,3,1,2]:shuffle(s,[0,1,2,3]);
    const rates=[100,100,100,100];
    rates[order[0]]=roll(s,119,138);
    rates[order[1]]=roll(s,101,113);
    rates[order[2]]=roll(s,91,103);
    rates[order[3]]=roll(s,73,86);
    return {rates,hot:order[0],line:roll(s,0,2)};
  }
  function makeGuest(s,who,cat){
    const c=clients[who];
    return {who,cat,budget:Math.round(c.wallet*roll(s,88,114)/100)+Math.min(60,s.rep*2),used:false};
  }
  function makeLot(s,k){
    const x=makeItem(s,k);
    const rival=roll(s,0,3);
    const opening=Math.round(base(x)*roll(s,23,38)/100);
    // The rival's ceiling is fixed when the ship docks. No draw is made on a bid.
    const limit=Math.max(opening,Math.round(base(x)*s.market.rates[cat(x)]/100*
      (.24+.0042*x.hp+roll(s,-12,12)/100+Number(rival===cat(x))*.115)));
    return {x,rival,opening,limit,bid:opening-5,round:0,peek:0};
  }
  const lot=s=>s.lots[s.lot]||null;
  const minimum=l=>l.bid+5;
  const rivalNames=['线圈经纪人','八锅大王','废船工会','孢子基金'];
  const jumpCut=(l,bid)=>bid-minimum(l)>=20?[9,5,13,7][l.rival]:0;
  const contractTypes=['附带产地证明','已完成检测','成色至少 80','拼装新品','做过维修'];
  function contract(s,c,type,expires,pay){
    return {cat:c,type,expires,pay:pay||[166,154,179,370,186][type]+roll(s,0,30),who:roll(s,0,7)};
  }
  function qualifies(x,t){
    return match(x,t.cat)&&[x.proof,x.scan,x.hp>=80,x.aux>=0,x.fix>0][t.type];
  }
  function morning(s){
    const first=s.day===1;
    s.market=s.tomorrow||market(s,true);
    s.tomorrow=market(s);
    s.ap=hours(s);
    s.usedScope=false;
    s.rentShift=0;
    s.scavenged=false;
    s.worked=false;
    s.event=first?-1:pick(s,events.map((_,i)=>i).filter(i=>i!==s.lastEvent));
    s.lastEvent=s.event;
    s.book={start:s.cash,in:0,out:0,sold:0};
    const who=first?[0,1,2,4]:shuffle(s,[0,1,2,3,4,5,6,7]);
    const wants=first?[0,2,1,3]:shuffle(s,[0,1,2,3]);
    s.guests=who.slice(0,4+Number(owned(s,'tea'))).map((n,i)=>makeGuest(s,n,wants[i]??s.market.hot));
    const pool=shuffle(s,Array.from({length:12},(_,i)=>i));
    const count=owned(s,'dock')?6:4;
    s.lots=pool.slice(0,count).map(k=>makeLot(s,k));
    s.lot=0;
    s.contracts=s.contracts.filter(t=>t.expires>=s.day);
    if(first){
      s.contracts=[contract(s,1,0,2,181),contract(s,2,4,3,199)];
    } else {
      while(s.contracts.length<2){
        const c=pick(s,[0,1,2,3].filter(k=>!s.contracts.some(t=>t.cat===k)));
        const type=pick(s,s.day<4?[0,1,2,4]:[0,1,2,3,4]);
        s.contracts.push(contract(s,c,type,s.day+roll(s,1,2)));
      }
    }
    // Passive regeneration belongs to the physical item, even if it is still untested.
    if(!first) for(const x of s.stock) if(x.trait===3) x.hp=Math.min(100,x.hp+7);
  }
  function initial(seed=20261226){
    const s={
      v:VERSION,seed:(seed>>>0)||1,rng:(seed>>>0)||1,serial:1,day:1,cash:268,rep:0,parts:3,
      stock:[],seen:[],met:[],mail:[],kit:[],logs:[],contracts:[],awards:[],talk:null,lastEvent:-1,
      stats:{sold:0,repaired:0,built:0,contracts:0,bids:0,scrap:0,turnover:0},history:[],best:null,ended:null
    };
    storeItem(s,makeItem(s,0,{port:5,mat:1,flaw:0,trait:1,hp:56,mark:4,freq:57,pattern:2405}));
    storeItem(s,makeItem(s,1,{port:0,mat:0,trait:5,hp:81}));
    storeItem(s,makeItem(s,4,{port:1,mat:3,trait:7,hp:43}));
    morning(s);
    log(s,'从一位尚未出生的亲戚那里继承了 3 件旧货。');
    return check(s);
  }
  function pitchOptions(x){
    return [true,x.proof,x.hp>=75,x.scan&&x.trait!==0,x.aux>=0];
  }
  function fit(s,x,g){
    const c=clients[g.who];
    const targeted=match(x,g.cat);
    const favorite=x.pitch===c.like;
    const readiness=pitchOptions(x)[c.like];
    const extra=Number(favorite)*.13+Number(readiness)*.07;
    const rate=c.rate+(targeted ? .27 : -.09)+extra+Math.min(.09,s.rep*.003)+(friend(s,g.who) ? .08 : 0);
    const value=price(s,x);
    const max=Math.min(g.budget,Math.round(value*rate));
    const ask=askPrice(s,x);
    const patience=Math.max(1,c.patience+Number(owned(s,'tea'))+
      Number(friend(s,g.who))-Number(ask>max*1.34));
    // Choice of shelf item responds to department, story, readiness and sticker shock.
    const score=Number(targeted)*43+Number(favorite)*24+Number(readiness)*13+
      cap(Math.round(55*(1-ask/Math.max(1,max))),-50,27)+Math.floor(x.hp/12);
    return {value,max,ask,patience,score,readiness,targeted,favorite};
  }
  function attraction(s,g){
    return s.stock.filter(x=>x.display).map(x=>({x,...fit(s,x,g)}))
      .sort((a,b)=>b.score-a.score||a.x.id-b.x.id)[0];
  }
  function engage(s,n){
    const g=s.guests[n];
    demand(g&&!g.used,'这位顾客今天已经来过了。');
    const choice=attraction(s,g);
    demand(choice,'先选一件货，挂上价签放进橱窗。');
    spend(s,0,1);
    const {x,max,ask,patience,value}=choice;
    const fraction=[.76,.74,.82,.76,.81,.73,.81,.77][g.who];
    const offer=Math.min(ask,Math.max(1,Math.round(max*fraction)));
    s.talk={guest:n,id:x.id,offer,ask,max,patience,total:patience,shown:-1,value,last:0};
    g.used=true;
  }
  function deal(s,x,money,guest=null){
    remove(s,x);
    earn(s,money,1);
    s.book.sold++;
    s.stats.sold++;
    s.stats.turnover+=money;
    if(!s.best||money-x.cost>s.best.paid-s.best.cost){
      s.best={k:x.k,day:s.day,paid:money,cost:x.cost,who:guest};
    }
    if(guest!==null&&!s.met.includes(guest)){
      s.met.push(guest);
      s.mail.push({who:guest,k:x.k,day:s.day+1,choice:-1});
    }
    s.talk=null;
    log(s,(guest===null?'委托交付':clients[guest].name+' 买走')+'「'+kind(x).name+'」 +'+money+' 齿币');
  }
  function talk(s,type,n){
    const t=s.talk;
    demand(t,'当前没有进行中的谈判。');
    const x=item(s,t.id), g=s.guests[t.guest], c=clients[g.who];
    const sold=paid=>{
      deal(s,x,paid,g.who);
      return {kind:'sale',x,paid,who:g.who};
    };
    if(type==='accept') return sold(t.offer);
    if(type==='leave'){
      s.talk=null;
      return {kind:'left',who:g.who};
    }
    if(type==='show'){
      const demo=n===5&&x.scan&&mode(x)===g.who;
      demand(t.shown===-1&&(demo||(oneOf(n,slogans)&&pitchOptions(x)[n])),'这个卖点目前不能展示。');
      t.shown=n;
      const hit=n===c.like;
      if(demo){t.patience++; t.total++}
      t.max=Math.min(g.budget,t.max+Math.ceil(t.value*(demo ? .105 : hit ? .145 : .038)));
      t.offer=Math.min(t.ask,t.max,t.offer+Math.ceil(t.value*(demo ? .07 : hit ? .095 : .027)));
      return {kind:'shown',hit,demo};
    }
    demand(type==='counter'&&int(n,t.offer+1,t.ask),'还价必须高于当前出价，且不能超过标价。');
    if(n<=t.max) return sold(n);
    t.last=n;
    t.patience-=n>t.max*1.24?2:1;
    if(t.patience<=0){
      s.talk=null;
      log(s,c.name+' 被要价吓跑，货物仍留在橱窗。');
      return {kind:'left',who:g.who};
    }
    t.offer=Math.min(t.max,t.ask,t.offer+Math.max(1,Math.ceil((t.max-t.offer)*.54)));
    return {kind:'bargain'};
  }
  function progress(s,key){
    if(key==='seen'||key==='met') return s[key].length;
    if(key==='inventions') return s.seen.filter(k=>k>=12).length;
    return s.stats[key];
  }
  function reward(s,r){
    spend(s,Math.max(0,-(r.cash||0)),Math.max(0,-(r.ap||0)),Math.max(0,-(r.parts||0)));
    earn(s,Math.max(0,r.cash||0),r.rep||0,Math.max(0,r.parts||0));
    s.ap+=Math.max(0,r.ap||0);
    s.rentShift+=r.rent||0;
    if(r.extra){
      const who=pick(s,clients.map((_,i)=>i).filter(w=>!s.guests.some(g=>g.who===w)));
      s.guests.push(makeGuest(s,who,s.market.hot));
    }
  }
  function prizes(s){
    const earned=[];
    milestones.forEach((m,i)=>{
      const [key,goal]=Object.entries(m[2])[0];
      if(!s.awards.includes(i)&&progress(s,key)>=goal){
        s.awards.push(i);
        earned.push(i);
        reward(s,m[3]);
        log(s,'获得徽章「'+m[0]+'」');
      }
    });
    return earned;
  }
  function close(s){
    const due=rent(s);
    const paid=Math.min(due,s.cash);
    spend(s,paid);
    if(paid<due) s.rep=Math.max(0,s.rep-1);
    const summary={day:s.day,...s.book,end:s.cash,due,paid,rep:s.rep};
    s.history.unshift(summary);
    s.history.length=Math.min(s.history.length,14);
    log(s,'收摊，结余 '+(s.cash-summary.start)+'，摊租 '+paid+(paid<due?'，减免欠款，声望 -1':''));
    if(s.day===DAYS){
      s.ended={cash:s.cash,rep:s.rep,stats:{...s.stats},best:s.best,seen:s.seen.length,
        friends:s.mail.filter(m=>m.choice===0).length,success:s.cash>=GOAL&&s.rep>=FAME,grade:s.cash>=GOLD&&s.rep>=RENOWN?'S':s.cash>=GOAL&&s.rep>=FAME?'A':s.cash>=GOAL*.6?'B':'C'};
    }
    s.day++;
    morning(s);
    return {kind:'night',summary};
  }

  function change(s,type,a,b,c,d){
    if(s.talk) return talk(s,type,a);
    switch(type){
      case 'proof': {
        const x=unlisted(s,a);
        demand(!x.proof&&aligned(x,b),'转动货品，把旧铭牌对准读头。');
        spend(s,0,1);
        x.proof=true;
        log(s,'核实「'+kind(x).name+'」来自'+ports[x.port].name+'。');
        return {kind:'proof',x};
      }
      case 'scan': {
        const x=unlisted(s,a);
        demand(!x.scan&&tuning(s,x,b),'频率还没对准。调整到绿区再试。');
        spend(s,0,scanCost(s));
        s.usedScope=true;
        x.scan=true;
        log(s,'检出「'+kind(x).name+'」的隐藏属性：'+traits[x.trait].name);
        return {kind:'scan',x};
      }
      case 'fix': {
        const x=unlisted(s,a);
        demand(d===true||validBoard(x,c),'还没接通左右两端的引线。');
        const plan=repair(s,x,b,d===true);
        spend(s,plan.cash,plan.ap,plan.parts);
        Object.assign(x,plan.x);
        s.stats.repaired++;
        log(s,'整备「'+kind(x).name+'」到 '+x.hp+'%');
        return {kind:'fix',x};
      }
      case 'fuse': {
        const x=unlisted(s,a),y=unlisted(s,b);
        const plan=fuse(s,x,y);
        spend(s,plan.cash,plan.ap,plan.parts);
        remove(s,y);
        Object.assign(x,plan.x);
        if(!s.seen.includes(x.k)) s.seen.push(x.k);
        s.stats.built++;
        log(s,'拼装出「'+kind(x).name+'」');
        return {kind:'fuse',x};
      }
      case 'scrap': {
        const x=unlisted(s,a), r=salvage(s,x);
        remove(s,x);
        earn(s,r.cash,0,r.parts);
        s.stats.scrap++;
        log(s,'拆解「'+kind(x).name+'」回收 '+r.parts+' 零件');
        return {kind:'scrap',x,...r};
      }
      case 'display': {
        const x=item(s,a);
        demand(x.display||s.stock.filter(y=>y.display).length<spots(s),'橱窗已满。先撤下一件货。');
        demand(int(b,65,165)&&oneOf(c,slogans)&&pitchOptions(x)[c],'请换成有证据支持的卖点。');
        x.display=true; x.ask=b; x.pitch=c;
        return {kind:'display',x};
      }
      case 'pull': {
        const x=item(s,a);
        demand(x.display);
        x.display=false;
        return {kind:'pull',x};
      }
      case 'visit':
        engage(s,a);
        return {kind:'visit'};
      case 'deliver': {
        const t=s.contracts[a],x=item(s,b);
        demand(t&&qualifies(x,t),'这件货还不符合委托要求。');
        spend(s,0,1);
        deal(s,x,t.pay);
        s.contracts.splice(a,1);
        s.stats.contracts++;
        return {kind:'sale',x,who:null,paid:t.pay};
      }
      case 'peek': {
        const l=lot(s);
        demand(l&&!l.peek&&l.round===0&&(a===1||a===2),'每件拍品仅限竞价前预检一次。');
        spend(s,0,owned(s,'dock')?0:1);
        l.peek=a;
        if(a===1) l.x.proof=true;
        if(a===2) l.x.scan=true;
        return {kind:'peek',x:l.x};
      }
      case 'pass': {
        demand(lot(s));
        s.lot++;
        return {kind:'pass'};
      }
      case 'bid': {
        const l=lot(s);
        demand(l&&int(a,minimum(l),s.cash),'出价不能低于起拍要求或超过资金。');
        demand(s.stock.length<capacity(s),'请先腾出一个仓位。');
        const limit=l.limit-jumpCut(l,a);
        // A rival has to meet the same five-gear increment as the player.
        if(a+5>limit){
          const x=l.x;
          spend(s,a);
          x.cost=a;
          storeItem(s,x);
          s.stats.bids++;
          s.lot++;
          log(s,'竞得「'+kind(x).name+'」 -'+a+' 齿币');
          return {kind:'won',x,paid:a};
        }
        l.bid=a+5;
        l.round++;
        return {kind:'outbid',price:l.bid};
      }
      case 'drift': {
        demand(!s.scavenged,'今天的漂流箱已经领过了。');
        const x=makeItem(s,roll(s,0,11),{hp:roll(s,22,65)});
        storeItem(s,x);
        s.scavenged=true;
        log(s,'捞到免费漂流物「'+kind(x).name+'」');
        return {kind:'drift',x};
      }
      case 'parts':
        demand(int(a,1,10));
        spend(s,12*a);
        earn(s,0,0,a);
        return {kind:'parts'};
      case 'work':
        demand(!s.worked,'本日短工已结清。');
        spend(s,0,2);
        earn(s,26);
        s.worked=true;
        log(s,'帮码头给陨石贴易碎标签 +26 齿币');
        return {kind:'work'};
      case 'event': {
        const e=events[s.event];
        demand(e&&(a===0||a===1));
        reward(s,e[a+2][1]);
        log(s,e[0]+' · '+e[a+2][0]);
        s.event=-1;
        return {kind:'event'};
      }
      case 'reply': {
        const letter=inbox(s).find(m=>m.who===a);
        demand(letter&&(b===0||b===1),'这封信已经处理过了。');
        const details=C.letters[letter.who];
        reward(s,details[b===0?3:5]);
        letter.choice=b;
        log(s,clients[a].name+' 的来信 · '+details[b===0?2:4]);
        return {kind:'reply',friend:b===0,who:a};
      }
      case 'upgrade': {
        const u=upgrades.find(u=>u.id===a);
        demand(u&&!owned(s,a)&&s.rep>=u.rep,'暂时不能购买这项升级。');
        spend(s,u.cost);
        s.kit.push(a);
        if(a==='lamp') s.ap+=3;
        log(s,'添置「'+u.title+'」 -'+u.cost+' 齿币');
        return {kind:'upgrade',id:a};
      }
      case 'close': return close(s);
      default: throw new Error(s.talk?'请先完成当前谈判。':'无效指令。');
    }
  }
  function perform(original,type,...args){
    const state=clone(original);
    const result=change(state,type,...args);
    result.awards=prizes(state);
    check(state);
    return {state,result};
  }

  // Whitelisted ranges are checked on every transition and before accepting an import.
  function check(s){
    const ok=(v,msg='存档数据不完整或超出范围。')=>demand(v,msg);
    const flags=(o,names)=>names.every(k=>typeof o[k]==='boolean');
    const nums=(o,names,l=0,h=1e9)=>o&&names.every(k=>int(o[k],l,h));
    const unique=(arr,n)=>Array.isArray(arr)&&arr.length<=n&&new Set(arr).size===arr.length;
    ok(s&&s.v===VERSION,'无法识别这个版本的存档。');
    ok(nums(s,['cash','rep','parts'])&&nums(s,['day','serial'],1,1e8)&&nums(s,['rng','seed'],1,4294967295));
    ok(int(s.ap,0,15)&&[-14,0].includes(s.rentShift)&&flags(s,['usedScope','worked','scavenged']));
    ok(unique(s.kit,6)&&s.kit.every(id=>upgrades.some(u=>u.id===id)));
    ok(unique(s.met,8)&&s.met.every(k=>oneOf(k,clients)));
    ok(Array.isArray(s.mail)&&s.mail.length===s.met.length&&unique(s.mail.map(m=>m.who),8));
    for(const m of s.mail) ok(s.met.includes(m.who)&&oneOf(m.k,goods)&&int(m.day,2,s.day+1)&&int(m.choice,-1,1));
    ok(unique(s.seen,16)&&s.seen.every(k=>oneOf(k,goods)));
    ok(unique(s.awards,8)&&s.awards.every(k=>oneOf(k,milestones)));
    ok(nums(s.stats,['sold','repaired','built','contracts','bids','scrap','turnover']));
    ok(nums(s.book,['start','in','out','sold'])&&s.book.start+s.book.in-s.book.out===s.cash,'当天账本不平。');
    for(const m of [s.market,s.tomorrow]) ok(m&&oneOf(m.hot,categories)&&int(m.line,0,2)&&
      Array.isArray(m.rates)&&m.rates.length===4&&m.rates.every(n=>int(n,70,140)));
    for(const e of [s.event,s.lastEvent]) ok(e===-1||oneOf(e,events));
    const ids=new Set();
    function inspect(x){
      ok(x&&int(x.id,1,s.serial-1)&&!ids.has(x.id));
      ids.add(x.id);
      ok(oneOf(x.k,goods)&&oneOf(x.port,ports)&&oneOf(x.mat,materials)&&oneOf(x.trait,traits)&&oneOf(x.flaw,defects));
      ok(flags(x,['proof','scan','display'])&&int(x.hp,1,100)&&int(x.fix,0,2)&&int(x.mark,3,9)&&int(x.freq,14,86));
      ok(int(x.aux,-1,3)&&int(x.pattern,0,9999)&&int(x.basis,0,500)&&int(x.cost,0,10000000));
      ok(int(x.ask,65,165)&&oneOf(x.pitch,slogans)&&(!x.display||pitchOptions(x)[x.pitch]));
      ok((x.k<12&&x.aux===-1&&x.from===-1&&x.donor===-1&&x.basis===0)||
        (x.k>=12&&int(x.from,0,11)&&int(x.donor,0,11)&&x.aux===goods[x.donor].cat&&x.k===12+goods[x.from].cat&&x.basis>0&&x.scan));
    }
    ok(Array.isArray(s.stock)&&s.stock.length<=capacity(s));
    s.stock.forEach(inspect);
    ok(s.stock.filter(x=>x.display).length<=spots(s)&&s.stock.every(x=>s.seen.includes(x.k)));
    ok(Array.isArray(s.guests)&&int(s.guests.length,4,6));
    for(const g of s.guests) ok(g&&oneOf(g.who,clients)&&oneOf(g.cat,categories)&&int(g.budget,1,1000)&&flags(g,['used']));
    ok(Array.isArray(s.lots)&&[4,6].includes(s.lots.length)&&int(s.lot,0,s.lots.length));
    for(let i=0;i<s.lots.length;i++){
      const l=s.lots[i];
      ok(l&&oneOf(l.rival,categories)&&int(l.peek,0,2)&&nums(l,['opening','limit','bid','round'],0,2000));
      if(i>=s.lot) inspect(l.x);
    }
    ok(Array.isArray(s.contracts)&&s.contracts.length<=2);
    for(const t of s.contracts) ok(t&&oneOf(t.cat,categories)&&oneOf(t.type,contractTypes)&&oneOf(t.who,clients)&&int(t.pay,1,500)&&int(t.expires,s.day,s.day+2));
    if(s.talk!==null){
      const t=s.talk;
      ok(t&&oneOf(t.guest,s.guests)&&s.guests[t.guest].used&&item(s,t.id).display&&int(t.shown,-1,5));
      ok(nums(t,['ask','value','offer','max','patience','total'],1,5000)&&int(t.last,0,t.ask)&&t.offer<=t.ask&&t.offer<=t.max&&t.patience<=t.total);
    }
    ok(Array.isArray(s.history)&&s.history.length<=14&&s.history.every(r=>nums(r,['day','start','in','out','sold','end','due','paid','rep'])));
    ok(Array.isArray(s.logs)&&s.logs.length<=28&&s.logs.every(r=>r&&int(r.day,1,s.day)&&typeof r.note==='string'&&r.note.length<=160));
    const validBest=b=>b===null||(b&&oneOf(b.k,goods)&&nums(b,['paid','cost'])&&int(b.day,1,s.day)&&(b.who===null||oneOf(b.who,clients)));
    ok(validBest(s.best));
    ok(s.day<=DAYS?s.ended===null:
      (nums(s.ended,['cash','rep'])&&flags(s.ended,['success'])&&['A','B','C','S'].includes(s.ended.grade)&&
       validBest(s.ended.best)&&int(s.ended.seen,0,16)&&int(s.ended.friends,0,8)&&
       nums(s.ended.stats,['sold','repaired','built','contracts','bids','scrap','turnover'])));
    return s;
  }
  function parse(text){
    demand(typeof text==='string'&&text.length<150000,'存档文件太大。');
    const data=JSON.parse(text,(key,value)=>{
      demand(!['__proto__','prototype','constructor'].includes(key),'无效的存档字段。');
      return value;
    });
    return check(data);
  }
  return {C,VERSION,DAYS,GOAL,FAME,GOLD,RENOWN,initial,perform,check,parse,price,askPrice,capacity,spots,hours,rent,
    kind,cat,match,mode,inbox,friend,base,item,aligned,tuning,scanCost,tolerance,board,connected,rotate,repair,fuse,salvage,
    marketOf:(s,x)=>s.market.rates[cat(x)],pitchOptions,fit,attraction,lot,minimum,jumpCut,rivalNames,
    qualifies,contractTypes,progress,owned,cap};
})();
if (typeof module!=='undefined'&&module.exports) module.exports=Salvage;
