// Genuine Chromium touch streams, including cancellation, two simultaneous
// fingers and a change of orientation in the middle of a gesture.
'use strict';
const {browser,open}=require('./browser.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const b=await browser();
  try{
    const {page:p,ctx,errors,outside}=await open(b,390,844,true,true);
    const events=await ctx.newCDPSession(p);
    const finger=(x,y,id=1)=>({x,y,id,radiusX:3,radiusY:3});
    const stream=(type,...touchPoints)=>events.send('Input.dispatchTouchEvent',{type,touchPoints});
    const tap=id=>p.locator('#'+id).tap();
    const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('tide.parallax.1')).stops[0]);
    const drag=async()=>{
      await stream('touchStart',finger(253,433));
      await stream('touchMove',finger(202,433));
      await stream('touchMove',finger(127,433));
    };
    await tap('start');
    const original=await state();
    const unchanged=async()=>{
      await p.waitForTimeout(230);assert.deepEqual(await state(),original);
      assert(await p.locator('#undo').isDisabled());
      assert.equal(await p.locator('#bearing').textContent(),'西南');
      assert.equal(await p.locator('[data-node=O]').count(),0);
    };
    await drag();await stream('touchCancel');await unchanged();
    await drag();await stream('touchStart',finger(127,433),finger(262,481,2));
    await stream('touchEnd');await unchanged();
    await drag();await p.setViewportSize({width:844,height:390});
    await p.waitForFunction(()=>innerWidth===844);
    await stream('touchEnd');await unchanged();
    await tap('hint');
    assert.match(await p.locator('#notice').textContent(),/转到|发光/);
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(()=>innerWidth===390);
    await stream('touchStart',finger(253,423));
    await stream('touchMove',finger(254,273));
    await stream('touchEnd');await unchanged();
    await drag();await stream('touchEnd');
    await p.waitForFunction(()=>!!document.querySelector('[data-node=O]'));
    assert.deepEqual(await state(),{...original,k:0});
    // Keep the undo tap separate from the completed swipe on touch emulators.
    await p.waitForTimeout(600);
    await tap('undo');await unchanged();
    await tap('guide');
    for(const i of [1,2,0]){
      await p.locator('#quality').selectOption(String(i));
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('tide.parallax.1')).quality),i);
    }
    await tap('close');await unchanged();
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    console.log('Cancelled drag, second touch, mid-drag resize, locked pitch, fresh swipe, undo, quality changes passed.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
