// Keyboard-only journey. Advance focus via Tab as a player would, never by
// calling element.focus(), element.click() or the game's handlers.
'use strict';
const {browser,open}=require('./browser.cjs');
const {levels,solve,state0}=require('./scene.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const b=await browser();
  try{
    const {page:p,ctx,errors,outside}=await open(b,1024,768,false,true);
    let tabs=0,landings=0;
    const key=s=>p.keyboard.press(s);
    const mode=name=>p.waitForFunction(s=>document.body.dataset.mode===s,name);
    const tabTo=async selector=>{
      for(let n=0;n<30;n++){
        await key('Tab');tabs++;
        const found=await p.evaluate(q=>document.activeElement.matches(q),selector);
        if(found){
          assert(await p.locator(selector).evaluate(b=>b.matches(':focus-visible')&&(!!b.getAttribute('aria-label')||!!b.textContent)));
          return;
        }
      }
      throw Error('Unreachable by Tab '+selector);
    };
    const reached=(index,s)=>p.waitForFunction(({index,s})=>{
      const profile=JSON.parse(localStorage.getItem('tide.parallax.1')),at=profile.stops[index];
      return profile.active===index&&at&&['at','bits','k','t','r'].every(k=>at[k]===s[k]);
    },{index,s});
    await mode('title');await key('Enter');await mode('play');
    await key('Escape');await p.locator('#close').waitFor({state:'visible'});
    assert(await p.locator('#close').evaluate(e=>e===document.activeElement));
    await key('Shift+Tab');assert(await p.locator('#returnTitle').evaluate(e=>e===document.activeElement));
    await key('Tab');assert(await p.locator('#close').evaluate(e=>e===document.activeElement));
    await key('Escape');
    for(const [i,l] of levels.entries()){
      let s=state0(l);
      await reached(i,s);
      const path=solve(l);
      for(let n=0;n<path.length;){
        let step=path[n++];
        if(step.action==='go'){
          while(n<path.length&&path[n].action==='go'&&step.bits===s.bits&&step.at!==l.sundial?.[0])step=path[n++];
          await tabTo('[data-node="'+step.at+'"]');await key('Enter');landings++;
        }else if(step.action==='turn'){
          await key((step.k-s.k+4)%4===1?'ArrowRight':'ArrowLeft');
        }else if(step.action==='tilt'){
          await key(step.t?'ArrowUp':'ArrowDown');
        }else await key('Space');
        if(step.at==='O')await mode('pass');else await reached(i,step);
        s=step;
      }
      console.log('Keyboard station',i+1);
      await key('Enter');await mode(i===7?'end':'play');
    }
    await tabTo('#homeEnd');await key('Enter');await mode('title');
    assert.equal(await p.locator('#coverProgress .on').count(),8);
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    console.log('Keyboard-only complete',JSON.stringify({tabs,landings}));
    await ctx.close();
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
