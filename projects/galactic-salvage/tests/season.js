'use strict';
// Each strategy only acts on public information. Puzzle inputs stand for successful play.
const E = require('../src/engine.js');
const assert = require('node:assert/strict');
function simulate(seed,style='restore',days=E.DAYS,afterClose=null) {
  let s=E.initial(seed);
  let efforts=0;
  const act=(...args)=>{
    const v=E.perform(s,...args);
    s=v.state;
    assert.ok(s.cash>=0&&s.ap>=0&&s.parts>=0);
    assert.equal(s.cash,s.book.start+s.book.in-s.book.out);
    efforts++;
    return v.result;
  };
  const buy=()=>{
    while(E.lot(s)&&s.stock.length<E.capacity(s)){
      const l=E.lot(s),bid=E.minimum(l);
      const reserve=style==='flip'?28:40;
      if(bid>s.cash-reserve||bid>E.base(l.x)*(style==='flip'?.53:.73)){
        act('pass');continue;
      }
      const r=act('bid',bid);
      if(r.kind==='won') return true;
    }
    return false;
  };
  for(let d=0;d<days;d++){
    if(s.event!==-1){
      const e=E.C.events[s.event];
      const viable=[0,1].filter(i=>{
        const r=e[2+i][1];
        return s.parts+(r.parts||0)>=0&&s.cash+(r.cash||0)>=0&&s.ap+(r.ap||0)>=0;
      });
      if(viable.length) act('event',viable.sort((i,j)=>(e[2+j][1].cash||0)-(e[2+i][1].cash||0))[0]);
    }
    if(s.stock.length<E.capacity(s)) act('drift');
    if(style!=='flip'){
      for(const id of ['lamp','scope','press']){
        const u=E.C.upgrades.find(u=>u.id===id);
        if(!s.kit.includes(id)&&s.rep>=u.rep&&s.cash>u.cost+150) act('upgrade',id);
      }
    }
    let cycles=0;
    while(s.ap>0 && ++cycles<=10){
      const visitors=s.guests.map((g,i)=>({...g,i})).filter(g=>!g.used);
      if(!s.stock.length&&!buy()) break;
      if(style==='contracts'){
        let idx=s.contracts.findIndex(t=>s.stock.some(x=>E.match(x,t.cat)&&t.type!==3));
        if(idx===-1&&buy()) continue;
        if(idx>=0){
          const t=s.contracts[idx];
          const x=s.stock.find(y=>E.match(y,t.cat));
          if(!E.qualifies(x,t)){
            if(t.type===0) act('proof',x.id,x.mark);
            else if(!x.scan) act('scan',x.id,x.freq);
            else if(!x.fix&&x.hp<100&&s.ap>2&&s.cash>=34){
              if(s.parts<2) act('parts',2-s.parts);
              act('fix',x.id,2,E.board(x,true));
            }
          }
          if(s.ap&&E.qualifies(E.item(s,x.id),t)){act('deliver',idx,x.id);continue}
          if(!s.ap) break;
        }
      }
      if(!visitors.length)break;
      let x=s.stock.find(y=>visitors.some(g=>E.match(y,g.cat)))||s.stock[0];
      const id=x.id, current=()=>E.item(s,id);
      if(style!=='flip'){
        if(s.ap>1&&!x.proof) act('proof',id,x.mark);
        if(s.ap>1&&!x.scan) act('scan',id,x.freq);
        if(style==='invent'&&current().scan&&current().k<12&&s.ap>=3&&s.cash>70){
          const donor=()=>s.stock.find(y=>y.id!==id&&y.k<12);
          if(!donor()) buy();
          if(donor()&&s.cash>30){
            if(!s.parts) act('parts',1);
            act('fuse',id,donor().id);
          }
        }
        if(style!=='contracts'&&current().scan&&current().hp<79&&!current().fix&&s.ap>=3&&s.cash>40){
          const major=current().hp<=65&&current().trait!==5;
          if(s.parts<2) act('parts',2-s.parts);
          act('fix',id,major?2:1,E.board(current(),true));
        }
      }
      x=current();
      const score=g=>Number(E.match(x,g.cat))*4+Number(E.pitchOptions(x)[E.C.clients[g.who].like])*1.5+g.budget/550;
      const g=visitors.sort((a,b)=>score(b)-score(a))[0];
      const pref=E.C.clients[g.who].like;
      const pitch=E.pitchOptions(x)[pref]?pref:0;
      act('display',id,style==='flip'?100:125,pitch);
      act('visit',g.i);
      if(style!=='flip'){
        act('show',pitch);
        while(s.talk&&s.talk.offer<s.talk.ask&&s.talk.patience>1){
          const t=s.talk;
          act('counter',Math.min(t.ask,Math.ceil(t.offer*1.16)));
        }
      }
      if(s.talk)act('accept');
      if(s.stock.some(o=>o.id===id&&o.display)) act('pull',id);
    }
    if(s.ap>=2&&!s.worked)act('work');
    act('close');
    if(afterClose) s=afterClose(s);
  }
  return {...s.stats,rep:s.rep,cash:s.cash,kit:s.kit.length,actions:efforts,success:s.ended?.success};
}
if(require.main===module){
  const n=+(process.argv[2]||24);
  for(const style of ['flip','contracts','restore','invent']){
    const batch=Array.from({length:n},(_,i)=>simulate(2713+i,style));
    const avg=key=>Math.round(batch.reduce((a,r)=>a+r[key],0)/n);
    const balances=batch.map(v=>v.cash).sort((a,b)=>a-b);
    const counts=['sold','contracts','bids','built','repaired','rep','kit','actions','cash'];
    console.log(style,JSON.stringify({...Object.fromEntries(counts.map(k=>[k,avg(k)])),
      min:balances[0],p10:balances[Math.floor(n*.1)],p90:balances[Math.floor(n*.9)],max:balances[n-1],
      success:batch.filter(x=>x.success).length+'/'+n}));
  }
}
module.exports={simulate};
