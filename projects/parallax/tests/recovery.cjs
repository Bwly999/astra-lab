// Check GPU loss, shader failure and real audio decoding through the file:// entry.
'use strict';
const {browser,entry}=require('./browser.cjs');
const assert=require('node:assert/strict');
async function run(b,shaderFailure){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'});
  const page=await ctx.newPage(),issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))issues.push(r.url());});
  await ctx.addInitScript(fail=>{
    if(fail){
      const get=WebGLRenderingContext.prototype.getShaderParameter;
      WebGLRenderingContext.prototype.getShaderParameter=function(s,p){
        if(p===this.COMPILE_STATUS)return false;
        return get.call(this,s,p);
      };
    }
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop)window.music={channels:this.buffer.numberOfChannels,length:this.buffer.duration};
      return start.apply(this,args);
    };
  },shaderFailure);
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tide.parallax.1')).stops[0]);
  const wait=fn=>page.waitForFunction(fn,undefined,{timeout:30000});
  await page.goto(entry);
  await page.locator('#start').tap();
  await wait(()=>window.music);
  const music=await page.evaluate(()=>window.music);
  assert.equal(music.channels,2);assert(Math.abs(music.length-63)<.05);
  await page.locator('#turnRight').tap();
  await wait(()=>JSON.parse(localStorage.getItem('tide.parallax.1')).stops[0].k===0);
  const stop=await save();
  if(!shaderFailure){
    const supported=await page.evaluate(()=>{
      const world=document.getElementById('world'),gl=world.getContext('webgl');
      const lose=gl?.getExtension('WEBGL_lose_context');
      if(!lose)return false;
      world.addEventListener('webglcontextlost',()=>window.setTimeout(()=>lose.restoreContext(),75),{once:true});
      world.addEventListener('webglcontextrestored',()=>window.restored=true,{once:true});
      lose.loseContext();return true;
    });
    assert(supported,'Requires WEBGL_lose_context');
    await wait(()=>window.restored===true);
    assert.deepEqual(await save(),stop);
    await page.evaluate(()=>{
      const gl=document.getElementById('world').getContext('webgl');
      if(!gl||gl.isContextLost())throw Error('failed to restore GPU');
      gl.getExtension('WEBGL_lose_context').loseContext();
    });
  }
  await wait(()=>document.getElementById('world').getContext('2d')!==null);
  await wait(()=>{
    const c=document.getElementById('world');
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>200);
  });
  assert.deepEqual(await save(),stop);
  const q=await page.locator('[data-node="B"]').boundingBox();
  assert(q);await page.touchscreen.tap(q.x+q.width/2,q.y+q.height/2);
  await wait(()=>JSON.parse(localStorage.getItem('tide.parallax.1')).stops[0].at==='B');
  assert.deepEqual(issues,[]);
  console.log(JSON.stringify({shaderFailure,restored:!shaderFailure,softwareLanding:(await save()).at,music}));
  await ctx.close();
}
(async()=>{
  const b=await browser();
  try{await run(b,false);await run(b,true);}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
