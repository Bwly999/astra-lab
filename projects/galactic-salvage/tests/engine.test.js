'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const C=E.C;
const step=(s,...args)=>E.perform(s,...args).state;
const start=()=>E.initial(20261226);
function reject(s,...args){
  const snapshot=JSON.stringify(s);
  assert.throws(()=>step(s,...args),Error);
  assert.equal(JSON.stringify(s),snapshot);
}
test('seeds reproduce guests, markets, serial numbers, auctions and scores',()=>{
  let s=start(), t=start();
  assert.notDeepEqual(t,E.initial(442));
  for(let i=0;i<40;i++){
    assert.deepEqual(s,t);
    s=step(s,'close');
    t=step(E.parse(JSON.stringify(t)),'close');
  }
  assert.equal(s.day,41);
  assert.equal(s.cash,0);
  assert.equal(s.history.length,14);
  assert.equal(s.ended.cash,72);
  assert.equal(s.ended.grade,'C');
});
test('physical inspection is not a paid reroll',()=>{
  let s=start();
  const x=s.stock[0],p=E.price(s,x);
  assert.equal(p,E.price(s,{...x,port:8,trait:8,mat:8}));
  reject(s,'proof',1,0);
  reject(s,'scan',1,91);
  reject(s,'scan',1,53);
  reject(s,'fix',1,1,[],true);
  s=step(s,'proof',1,4);
  assert.ok(E.price(s,s.stock[0])>p);
  reject(s,'proof',1,4);
  s=step(s,'scan',1,54);
  assert.equal(s.ap,8);
  assert.equal(s.stock[0].trait,1);
  reject(s,'scan',1,57);
  const low=E.price(s,{...s.stock[0],trait:4});
  assert.ok(low<E.price(s,s.stock[0]));
});
test('all 10,000 puzzles start unsolved and preserve tile geometry',()=>{
  for(let pattern=0;pattern<10000;pattern++){
    const x={pattern};
    const expected=E.board(x,true), b=E.board(x);
    assert.ok(!E.connected(b).win);
    assert.ok(E.connected(expected).win);
    const hinted=b.slice();
    for(const i of E.connected(expected).live){
      for(let t=0;t<3&&hinted[i]!==expected[i];t++)hinted[i]=E.rotate(hinted[i]);
      assert.equal(hinted[i],expected[i]);
    }
    assert.ok(E.connected(hinted).win,'hint path for '+pattern);
    for(const [i,n] of expected.entries()){
      let r=0;
      while(b[i]!==n && r++<3)b[i]=E.rotate(b[i]);
      assert.equal(b[i],n,'pattern '+pattern+', tile '+i);
    }
    assert.ok(E.connected(b).win);
  }
});
test('a solved board using only hinted path tiles is accepted and charged exactly once',()=>{
  for(let p=0;p<48;p++){
    let s=step(start(),'scan',1,57);
    s.stock[0].pattern=p;
    const x=s.stock[0],sol=E.board(x,true), b=E.board(x);
    reject(s,'fix',1,2,b);
    reject(s,'fix',1,2,Array(12).fill(10));
    E.connected(sol).live.forEach(i=>b[i]=sol[i]);
    s=step(s,'fix',1,2,b,false);
    assert.equal(s.ap,7);
    assert.equal(s.parts,1);
    assert.equal(s.stock[0].hp,100);
    assert.equal(s.cash,268-10+28);
    assert.equal(s.stock[0].cost,10);
    reject(s,'fix',1,2,b);
  }
});
test('patina can outweigh overhaul, and outsourcing adds a fixed fee',()=>{
  let s=start();
  s=step(s,'scan',2,s.stock[1].freq);
  const x=s.stock[1];
  const patch=E.repair(s,x,1), major=E.repair(s,x,2);
  assert.ok(E.price(s,patch.x)>E.price(s,major.x));
  s=step(s,'fix',2,1,null,true);
  assert.equal(s.stock[1].cost,22);
  assert.equal(s.ap,8);
  assert.equal(s.parts,2);
});
test('fusion consumes its donor, carries both department tags and protects the ledger',()=>{
  let s=start();
  reject(s,'fuse',1,2);
  s=step(s,'scan',1,57);
  reject(s,'fuse',1,1);
  const before=s.stock.length;
  s=step(s,'fuse',1,2);
  const x=E.item(s,1);
  assert.equal(x.k,12);
  assert.equal(x.cost,18);
  assert.equal(s.stock.length,before-1);
  assert.throws(()=>E.item(s,2));
  assert.ok(E.match(x,0)&&E.match(x,1)&&!E.match(x,3));
  assert.ok(E.qualifies(x,{cat:1,type:3}));
  assert.equal(s.stats.built,1);
  reject(s,'fuse',1,3);
  s=step(s,'display',1,130,4);
  reject(s,'scrap',1);
  reject(s,'fix',1,2,null,true);
  s=step(s,'pull',1);
  const r=E.salvage(s,x);
  const old=s.cash;
  s=step(s,'scrap',1);
  assert.equal(s.cash,old+r.cash);
  assert.equal(s.stats.scrap,1);
  reject(s,'scrap',1);
});
test('auction is sequential with one preflight, one rival ceiling and no loser charges',()=>{
  let s=start();
  const l=E.lot(s),funds=s.cash;
  reject(s,'bid',l.opening-1);
  reject(s,'bid',funds+1);
  s=step(s,'peek',2);
  assert.equal(s.ap,9);
  assert.equal(E.lot(s).x.scan,true);
  reject(s,'peek',1);
  let final=0;
  for(let i=0;i<30&&s.lot===0;i++){
    const min=E.minimum(E.lot(s));
    s=step(s,'bid',min);
    if(s.lot>0)final=min;
    else{
      assert.equal(s.cash,funds);
      assert.equal(E.lot(s).bid,min+5);
      assert.equal(E.lot(s).limit,l.limit);
      reject(s,'peek',1);
    }
  }
  assert.equal(s.lot,1);
  assert.equal(s.stock.length,4);
  assert.equal(s.stock[3].scan,true);
  assert.equal(s.cash,funds-final);
  assert.equal(E.item(s,l.x.id).cost,final);
  while(E.lot(s))s=step(s,'pass');
  reject(s,'pass');
  reject(s,'bid',22);
});
test('offers are bounded and an invalid counter cannot consume patience or money',()=>{
  let s=start();
  reject(s,'visit',0);
  reject(s,'display',1,115,1);
  reject(s,'display',1,200,0);
  s=step(s,'proof',1,4);
  s=step(s,'display',1,165,1);
  s=step(s,'visit',0);
  assert.equal(s.talk.guest,0);
  const max=s.talk.max;
  reject(s,'close');
  reject(s,'drift');
  reject(s,'counter',s.talk.ask+1);
  s=step(s,'show',1);
  assert.ok(s.talk.max>=max&&s.talk.max<=s.guests[0].budget);
  reject(s,'show',1);
  const budget=s.guests[0].budget, funds=s.cash;
  const ask=Math.min(s.talk.max,s.talk.ask);
  if(ask>s.talk.offer)s=step(s,'counter',ask);
  else s=step(s,'accept');
  assert.equal(s.talk,null);
  assert.equal(s.cash,funds+ask);
  assert.ok(ask<=budget);
  assert.equal(s.stats.sold,1);
  assert.equal(s.rep,1);
  assert.equal(s.parts,5);
  reject(s,'visit',0);
  reject(s,'accept');
});
test('failed haggling keeps the merchandise and consumes one visit',()=>{
  let s=step(start(),'display',1,165,0);
  s=step(s,'visit',1);
  while(s.talk) s=step(s,'counter',s.talk.ask);
  assert.equal(s.stock.length,3);
  assert.equal(s.stock[0].display,true);
  assert.equal(s.cash,268);
  assert.equal(s.guests[1].used,true);
  reject(s,'visit',1);
});
test('contracts accept matching proof only once and premiums survive a reload',()=>{
  let s=start();
  reject(s,'deliver',0,2);
  s=step(s,'proof',2,6);
  s=step(s,'deliver',0,2);
  assert.equal(s.cash,449);
  assert.equal(s.contracts.length,1);
  assert.equal(s.stats.contracts,1);
  assert.equal(s.ap,8);
  reject(s,'deliver',0,2);
  const forecast=s.tomorrow;
  s=step(s,'close');
  assert.deepEqual(s.market,forecast);
  assert.equal(s.cash,435);
  assert.equal(s.contracts.length,2);
  assert.deepEqual(E.parse(JSON.stringify(s)),s);
});
test('upgrades obey costs, caps and daily reset; free drift and short job prevent lockout',()=>{
  let s=start();
  reject(s,'upgrade','lamp');
  for(let d=0;d<26;d++)s=step(s,'close');
  assert.equal(s.cash,0);
  s=step(s,'work');
  assert.equal(s.cash,26);
  reject(s,'work');
  reject(s,'parts',0);
  reject(s,'parts',-1);
  s=step(s,'drift');
  reject(s,'drift');
  s=step(s,'display',1,100,0);
  s=step(s,'visit',0);
  s=step(s,'accept');
  s=step(s,'close');
  assert.equal(s.scavenged,false);
  assert.equal(s.worked,false);
  for(let i=0;i<16;i++){
    const x=s.stock[0];
    s=step(s,'display',x.id,110,0);
    s=step(s,'visit',0);
    s=step(s,'accept');
    s=step(s,'work');
    s=step(s,'drift');
    s=step(s,'close');
  }
  for(const u of C.upgrades){
    assert.ok(s.cash>=u.cost);
    s=step(s,'upgrade',u.id);
    reject(s,'upgrade',u.id);
  }
  assert.equal(E.capacity(s),10);
  assert.equal(E.spots(s),3);
  assert.equal(s.ap,13);
  assert.equal(E.rent(s),26);
  s=step(s,'close');
  assert.equal(s.guests.length,5);
  assert.equal(s.lots.length,6);
  const x=s.stock[0];
  s=step(s,'scan',x.id,x.freq-5);
  s=step(s,'peek',2);
  assert.equal(s.ap,13);
  assert.equal(E.scanCost(s),1);
});
test('corrupted or hostile imports leave the valid state unaffected',()=>{
  const s=start();
  const bad=[
    {cash:-1},{parts:1.5},{day:'<script>'},{v:42},{stock:s.stock.concat(s.stock[0])},
    {stock:[{...s.stock[0],k:15}]},{guests:[]},{event:47},
    {logs:[{day:1,note:123}]},{ended:{cash:0,rep:0,grade:'<img>',success:true}},
    {talk:{id:1,guest:0,shown:0,max:2,offer:7}}
  ];
  bad.forEach(mod=>assert.throws(()=>E.parse(JSON.stringify({...s,...mod}))));
  assert.throws(()=>E.parse('{"__proto__":{"cash":9}}'));
  assert.throws(()=>E.parse('not a save'));
  assert.equal(s.cash,268);
});

test('repeat clients send one letter and replies have lasting, mutually exclusive effects',()=>{
  let s=step(start(),'display',1,120,0);
  s=step(s,'visit',0);
  s=step(s,'accept');
  assert.equal(s.mail.length,1);
  assert.equal(E.inbox(s).length,0);
  reject(s,'reply',0,0);
  s=step(s,'close');
  assert.equal(E.inbox(s)[0].k,0);
  const g={who:0,cat:1,budget:700};
  const before=E.fit(s,s.stock[0],g);
  const help=step(s,'reply',0,0);
  const gift=step(s,'reply',0,1);
  assert.equal(gift.cash,s.cash+34);
  assert.equal(help.ap,s.ap-1);
  assert.equal(E.friend(help,0),true);
  assert.equal(E.friend(gift,0),false);
  assert.equal(E.inbox(help).length,0);
  const after=E.fit(help,help.stock[0],g);
  assert.equal(after.patience,before.patience+1);
  assert.ok(after.max>before.max);
  reject(help,'reply',0,1);
  reject(gift,'reply',0,0);
  s=help;
  while(!s.guests.some(g=>g.who===0))s=step(s,'close');
  const idx=s.guests.findIndex(g=>g.who===0);
  s=step(s,'display',2,105,0);
  s=step(s,'visit',idx);
  s=step(s,'accept');
  assert.equal(s.mail.length,1);
  assert.equal(s.mail[0].k,0);
});
test('secondary functions require a verified scan and a matching customer',()=>{
  const s=step(start(),'display',1,155,0);
  const x=s.stock[0];
  assert.equal(E.mode(x),4);
  reject(step(s,'visit',3),'show',5);
  let t=step(step(s,'pull',1),'scan',1,x.freq);
  t=step(t,'display',1,155,0);
  reject(step(t,'visit',0),'show',5);
  t=step(t,'visit',3);
  const old=t.talk.patience;
  t=step(t,'show',5);
  assert.equal(t.talk.patience,old+1);
  assert.equal(t.talk.shown,5);
  reject(t,'show',0);
});
test('the whole season settles once, after paying rent; all scores support free play',()=>{
  for(const [cash,rep,grade] of [[0,0,'C'],[E.GOAL-1,24,'B'],[E.GOAL,18,'A'],[E.GOLD,E.RENOWN,'S']]){
    let s=start();
    for(let i=1;i<14;i++)s=step(s,'close');
    s.cash=cash+E.rent(s);
    s.book.start=s.cash;
    s.rep=rep;
    s=step(s,'close');
    assert.equal(s.day,15);
    assert.equal(s.ended.grade,grade);
    assert.equal(s.ended.cash,cash);
    assert.equal(s.ended.rep,rep);
    const verdict=s.ended;
    s=step(step(s,'work'),'close');
    assert.deepEqual(s.ended,verdict);
  }
});
test('every port event is single-use, tallying costs and rewards on the same day',()=>{
  for(let i=0;i<C.events.length;i++){
    for(const choice of [0,1]){
      const s=start();
      s.event=i;s.lastEvent=i;
      const consequence=C.events[i][2+choice][1];
      const t=step(s,'event',choice);
      for(const k of ['cash','rep','parts','ap']){
        assert.equal(t[k],s[k]+(consequence[k]||0));
      }
      assert.equal(t.guests.length,s.guests.length+(consequence.extra||0));
      assert.equal(E.rent(t),14+(consequence.rent||0));
      assert.equal(t.event,-1);
      reject(t,'event',1-choice);
    }
  }
});
test('shelf and cabinet limits persist across days without consuming free supply',()=>{
  let s=start();
  [1,2].forEach(id=>{s=step(s,'display',id,110,0)});
  reject(s,'display',3,110,0);
  for(let i=0;i<3;i++)s=step(step(s,'drift'),'close');
  assert.equal(s.stock.length,6);
  reject(s,'drift');
  reject(s,'bid',E.minimum(E.lot(s)));
  assert.equal(s.scavenged,false);
  s=step(s,'scrap',3);
  s=step(s,'drift');
  assert.equal(s.stock.length,6);
  assert.ok(s.stock.filter(x=>x.display).every(x=>E.askPrice(s,x)===Math.round(E.price(s,x)*1.1)));
});


test('the documented first appraisal and offer reproduce the example in the manual',()=>{
  let s=start();
  const estimate=()=>E.price(s,s.stock[0]);
  assert.equal(estimate(),107);
  s=step(s,'proof',1,4);
  assert.equal(estimate(),151);
  s=step(s,'scan',1,57);
  assert.equal(estimate(),209);
  s=step(s,'fix',1,2,E.board(s.stock[0],true));
  assert.equal(estimate(),302);
  s=step(s,'display',1,125,1);
  s=step(s,'visit',0);
  assert.equal(s.talk.ask,378);
  assert.equal(s.talk.offer,274);
  s=step(s,'show',1);
  s=step(s,'counter',s.talk.offer+1);
  assert.equal(s.best.paid,304);
  assert.equal(s.best.cost,10);
  assert.equal(s.cash,268+28-10+304);
});
test('two items compete for a single buyer, who responds to evidence and sticker price',()=>{
  let s=start();
  s=step(s,'proof',2,s.stock[1].mark);
  s=step(s,'display',1,100,0);
  s=step(s,'display',2,100,0);
  assert.equal(E.attraction(s,s.guests[0]).x.id,1);
  assert.equal(E.attraction(s,s.guests[2]).x.id,2);
  s=step(s,'display',1,165,0);
  s=step(s,'display',2,65,1);
  assert.equal(E.attraction(s,s.guests[0]).x.id,2);
  const t=step(s,'visit',0);
  assert.equal(t.talk.id,2);
  assert.equal(t.talk.offer,t.talk.ask);
  const after=step(t,'accept');
  assert.equal(after.stock.length,2);
  assert.equal(E.attraction(after,after.guests[2]).x.id,1);
});
test('all 144 ordered pairs preserve the chassis and map to the expected four hybrids',()=>{
  const s=start(), hybrids=new Set();
  for(let a=0;a<12;a++)for(let b=0;b<12;b++){
    const x={...s.stock[0],k:a,scan:true}, y={...s.stock[1],k:b};
    const built=E.fuse(s,x,y).x;
    const cross=E.cat(x)!==E.cat(y);
    assert.equal(built.id,x.id);
    assert.equal(built.from,a);
    assert.equal(built.donor,b);
    assert.equal(built.k,12+E.cat(x));
    assert.equal(built.aux,E.cat(y));
    assert.equal(built.basis,Math.round((E.base(x)+E.base(y))*(cross?1.16:1.05)));
    assert.equal(built.hp,Math.min(100,Math.round(.55*x.hp+.45*y.hp)+(cross?18:29)));
    for(let cat=0;cat<4;cat++)assert.equal(E.match(built,cat),cat===E.cat(x)||cat===E.cat(y));
    hybrids.add(built.k);
  }
  assert.equal(hybrids.size,4);
});
