// Drive the same single-file entry point people receive. State is only *read*
// after input. There is no debug API, test flag, level warp or injected save.
'use strict';
const {open,browser,root}=require('./browser.cjs');
const {levels,solve,state0,locations,buildWorld,cameraFor,dy}=require('./scene.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const english=process.env.GAME_LANG==='en';
const mobile=process.argv.includes('--touch'),live=process.argv.includes('--motion');
const width=+(process.env.WIDTH||(mobile?390:1200)),height=+(process.env.HEIGHT||(mobile?844:760));
const screenshots=path.join(root,'work',process.env.SHOTS||(mobile?'touch':'mouse'));
fs.mkdirSync(screenshots,{recursive:true});
const two=i=>String(i).padStart(2,'0');
(async()=>{
 const b=await browser();
 const {page:p,ctx,errors,outside}=await open(b,width,height,mobile,!live,+(process.env.SCALE||1));
 const cdp=mobile?await ctx.newCDPSession(p):null;
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('tide.parallax.1')));
 const capture=async tag=>{
   if(process.env.NO_SHOTS)return;
   if(!mobile)await p.mouse.move(width-3,height*.49);
   await p.waitForTimeout(live?(tag==='09-homecoming'?3300:900):120);
   await p.screenshot({path:path.join(screenshots,tag+'.png'),timeout:45000});
 };
 const press=async sel=>p.locator(sel)[mobile?'tap':'click']({timeout:15000});
 const tap=(x,y)=>mobile?p.touchscreen.tap(x,y):p.mouse.click(x,y);
 const waitMode=mode=>p.waitForFunction(m=>document.body.dataset.mode===m,mode,{timeout:30000});
 const waitState=async(i,s)=>{
   try{
     if(s.at==='O'){await waitMode('pass');return;}
     await p.waitForFunction(({i,expected})=>{
       const a=JSON.parse(localStorage.getItem('tide.parallax.1'));
       return a.active===i&&a.stops[i]&&['at','k','t','r','bits'].every(k=>a.stops[i][k]===expected[k]);
     },{i,expected:s},{timeout:24000});
   }catch(err){
     console.log('expected',i,s,'observed',await read(),'notice',await p.locator('#notice').textContent());
     throw err;
   }
 };
 const gesture=async(dx,dy=0)=>{
   const x=width*.5-dx/2,y=height*.53-dy/2;
   if(mobile){
     const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,radiusX:3,radiusY:3}]});
     await send('touchStart',x,y);
     for(let j=1;j<=4;j++)await send('touchMove',x+dx*j/4,y+dy*j/4);
     await send('touchEnd',x+dx,y+dy);
     // Leave time between a swipe and the next tap on slow touch emulators.
     await p.waitForTimeout(600);
   }else{
     await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up();
   }
 };
 const land=async id=>{
   const spot=await p.locator('[data-node="'+id+'"]').boundingBox({timeout:4300});
   assert(spot,'missing landing '+id);
   const x=spot.x+spot.width/2,y=spot.y+spot.height/2;
   assert(x>0&&x<width&&y>0&&y<height,'off-screen target '+id);
   assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y).id,[x,y]),'world','obstructed target '+id);
   await tap(x,y);
 };
 let attempts=0,gestures=0;
 try{
   await waitMode('title');await capture('00-title');
   await press('#map');assert.equal(await p.locator('.station:disabled').count(),7);await press('#close');
   await press('#lang');assert.equal(await p.locator('#title').textContent(),'PARALLAX');if(!english)await press('#lang');
   await press('#sound');assert.equal((await read()).sound,false);await press('#sound');
   await press('#start');await waitMode('play');
   await p.locator('#opener').waitFor({state:'hidden',timeout:17000});
   await waitState(0,state0(levels[0]));await capture('01-departure');
   const l=levels[0],s0=state0(l),P=locations(l),cam=cameraFor(l,buildWorld(l,0),P,s0.k,0,width,height,'play',0);
   const [px,py]=cam.xy(dy(P.O,.93));await tap(px,py);
   assert.match(await p.locator('#notice').textContent(),english?/No crossing/:/还没接上/);
   assert.deepEqual((await read()).stops[0],s0);
   await press('#hint');assert.match(await p.locator('#notice').textContent(),english?/marked landing|Turn to/:/发光|转到/);
   await land('A');await waitState(0,{...s0,at:'A'});await press('#undo');await waitState(0,s0);
   await gesture(-85);await waitState(0,{...s0,k:0});
   await press('#reset');await waitState(0,s0);
   await gesture(-13);await p.waitForTimeout(live?1200:450);
   assert.deepEqual((await read()).stops[0],s0,'short swipe must not turn');
   for(const [i,l] of levels.entries()){
     if(i>=+(process.env.COUNT||8))break;
     const path=solve(l);let state=state0(l);
     await waitState(i,state);if(i)await capture(two(i+1)+'-start');
     let firstJoin=false,special=false;
     for(let n=0;n<path.length;){
       let step=path[n++];attempts++;
       if(step.action==='go'){
         // Combine uninterrupted runs as a person would. Always stop to
         // collect or trigger a device before re-evaluating reachability.
         while(n<path.length&&path[n].action==='go'&&step.bits===state.bits&&step.at!==l.sundial?.[0])step=path[n++];
         await land(step.at);
       }else if(step.action==='turn'){
         const right=(step.k-state.k+4)%4===1;
         if(i===0||attempts%3===0){await gesture(right?-86:86);gestures++;}
         else await press(right?'#turnRight':'#turnLeft');
       }else if(step.action==='tilt'){
         if(i===5||attempts%2===0){await gesture(0,step.t?-105:105);gestures++;}
         else await press('#tilt');
       }else if(step.action==='arm'){
         if(i===3)await land(state.at);
         else await press('#pivot');
       }
       await waitState(i,step);
       if(step.at!=='O'){
         if(!firstJoin&&step.action==='turn'&&i<5){await capture(two(i+1)+'-angle');firstJoin=true;}
         if(!special&&(step.action==='arm'||step.action==='tilt'||(step.bits!==state.bits&&i===4))){
           await capture(two(i+1)+'-device');special=true;
         }
         if(i===3&&step.action==='arm'){
           const before=await read();await p.reload();await waitMode('title');await press('#start');
           await p.locator('#opener').waitFor({state:'hidden',timeout:15000});await waitState(i,step);
           assert.deepEqual((await read()).stops,before.stops,'resume preserves exact landing and arm angle');
         }
       }
       state=step;
     }
     assert.equal((await read()).won,i+1);assert.equal(await p.locator('#collected .on').count(),i+1);
     if(i===0||i===7)await capture(two(i+1)+'-letter');
     console.log('station',i+1,'solved',JSON.stringify({shortest:path.length,at:state.at,bits:state.bits}));
     await press('#continue');await waitMode(i===7?'end':'play');
   }
   if(!process.env.COUNT){
     await capture('09-homecoming');
     await press('#endMap');assert.equal(await p.locator('.station:disabled').count(),0);
     await capture('10-atlas');await press('#close');await press('#homeEnd');await waitMode('title');
     assert.equal(await p.locator('#coverProgress .on').count(),8);
     await p.reload();await waitMode('title');assert.equal((await read()).won,8);
     await press('#start');await waitState(0,state0(levels[0]));
   }
   assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
   console.log(JSON.stringify({width,height,mobile,english,live,actions:attempts,drags:gestures,externalRequests:outside.length,pageErrors:errors.length}));
 }catch(err){
   console.error('FAILED',err);
   try{await capture('failed');}catch{}
   process.exitCode=1;
 }finally{await b.close();}
})();
