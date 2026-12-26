// Fixed-time Playwright capture of the release HTML. It uses screen taps,
// observes the saved state, and never assigns the courier's position.
// Run from the project root. Requires Chromium, Playwright, FFmpeg & ffprobe.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {browser,entry,root}=require('../tests/browser.cjs');
const {levels,solve,state0}=require('../tests/scene.cjs');
const {sampleRate,installFoley,writeFoley,chapters,soundtrack}=require('./soundstage.cjs');
const fps=24,finish=126*fps;
const dest=path.join(root,'work','film');
fs.mkdirSync(dest,{recursive:true});
const dry=process.argv.includes('--check');
const sample=process.argv.includes('--sample');
const resume=process.argv.includes('--resume');
const outputFile=path.join(root,'work','PARALLAX-Walkthrough.mp4');
const name=i=>('0'+i).slice(-2);
const mux=()=>{
  const list=path.join(dest,'sequence.txt');
  // MP4 container durations round to milliseconds. Specify the exact frame
  // span to avoid accumulating that rounding at cuts between chapters.
  const markers=JSON.parse(fs.readFileSync(path.join(dest,'markers.json'),'utf8'));
  fs.writeFileSync(list,markers.map((m,i)=>{
    const frames=(markers[i+1]?.frame??finish)-m.frame;
    return "file '"+name(i)+".mp4'\nduration "+(frames/fps).toFixed(9);
  }).join('\n')+'\n');
  execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-f','concat','-safe','1','-i',list,
    ...soundtrack(root,dest,finish/fps),'-f','ffmetadata','-i',chapters(dest,fps,finish),
    '-map','0:v','-map','[mix]','-map_chapters','3','-c:v','copy','-c:a','aac','-b:a','160k','-t','126',
    '-metadata','title=PARALLAX / 失重回廊 · Eight stations','-movflags','+faststart',outputFile]);
  console.log('Completed 720 x 1280, 24 fps, 126 s.');
};
if(process.argv.includes('--mux')){mux();process.exit(0);}
(async()=>{
 const b=await browser();
 const ctx=await b.newContext({offline:true,isMobile:true,hasTouch:true,viewport:{width:450,height:800},deviceScaleFactor:1.6,locale:'zh-CN',reducedMotion:'no-preference'});
 await ctx.addInitScript(()=>{
   let now=1000,request=1;
   const timers=new Map(),frames=new Map(),starts=new WeakMap();
   Object.defineProperty(performance,'now',{value:()=>now});
   window.requestAnimationFrame=fn=>{frames.set(++request,fn);return request;};
   window.cancelAnimationFrame=id=>frames.delete(id);
   window.setTimeout=(fn,delay,...args)=>{timers.set(++request,{fn,at:now+delay,args});return request;};
   window.clearTimeout=id=>timers.delete(id);
   window.nextFilmFrame=ms=>{
     now+=ms;
     for(const [id,t] of timers)if(now>=t.at){timers.delete(id);t.fn(...t.args);}
     const pending=Array.from(frames.values());frames.clear();for(const f of pending)f(now);
     for(const a of document.getAnimations()){
       if(!starts.has(a)){a.pause();starts.set(a,now);}
       a.currentTime=now-starts.get(a);
     }
   };
 });
 await ctx.addInitScript(installFoley,{sampleRate,seconds:finish/fps});
 let proc=null,closed=null,globalFrame=0,chapter=-1,count=0;
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push('External request');});
 const markers=[];
 async function startChapter(i){
   chapter=i;count=0;
   markers.push({chapter:i,frame:globalFrame});
   if(dry||resume&&fs.existsSync(path.join(dest,name(i)+'.mp4')))return;
   const file=path.join(dest,name(i)+'.part.mp4');
   proc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-threads','1','-i','pipe:0',
     '-an','-vf','scale=720:1280:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
     '-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
     '-r','24','-g','48','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']});
   closed=once(proc,'close');
 }
 async function stopChapter(){
   if(proc){
     proc.stdin.end();assert.equal((await closed)[0],0);proc=null;
     const file=path.join(dest,name(chapter)+'.part.mp4');
     const actual=Number(JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','json',file])).streams[0].nb_frames);
     assert.equal(actual,count);
     fs.renameSync(file,path.join(dest,name(chapter)+'.mp4'));
   }
   if(!dry){
     const actual=Number(JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','json',path.join(dest,name(chapter)+'.mp4')])).streams[0].nb_frames);
     assert.equal(actual,count,'completed segment duration differs');
   }
   console.log('Captured',chapter,'frames',count,'total',globalFrame);
 }
 async function take(n){
   for(let i=0;i<n;i++){
     await p.evaluate(ms=>window.nextFilmFrame(ms),1000/fps);
     if(errors.length)throw Error(errors[0]);
     if(proc){
       const jpg=await p.screenshot({type:'jpeg',quality:96,timeout:60000});
       if(!proc.stdin.write(jpg))await once(proc.stdin,'drain');
     }
     count++;globalFrame++;
     if(globalFrame%120===0)console.log('Frame',globalFrame,'of',finish);
   }
 }
 async function tap(sel){
   const coords=await p.evaluate(sel=>{
     const q=document.querySelector(sel);
     if(!q?.getClientRects().length)return null;
     const box=q.getBoundingClientRect();return [box.x+box.width/2,box.y+box.height/2];
   },sel);
   assert(coords,'No active target '+sel);
   await p.touchscreen.tap(...coords);
 }
 async function check(i,expected){
   const result=await p.evaluate(()=>({profile:JSON.parse(localStorage.getItem('tide.parallax.1')),mode:document.body.dataset.mode}));
   if(expected.at==='O'){
     assert.equal(result.mode,'pass');assert.equal(result.profile.won,i+1);
   }else{
     const {at,k,t,r,bits}=expected;
     assert.deepEqual(result.profile.stops[i],{at,k,t,r,bits});
   }
 }
 try{
   await p.goto(entry);await p.evaluate(()=>document.fonts.ready);
   await startChapter(0);
   await take(82);await tap('#start');await take(92);
   await stopChapter();
   for(const [i,l] of levels.entries()){
     await startChapter(i+1);
     await take(28);
     const route=solve(l);let state=state0(l);
     await check(i,state);
     for(let j=0;j<route.length;){
       const from=j;let step=route[j++],selector='',duration=12;
       if(step.action==='go'){
         while(j<route.length&&route[j].action==='go'&&step.bits===state.bits&&step.at!==l.sundial?.[0])step=route[j++];
         selector='[data-node="'+step.at+'"]';duration=(j-from)*8;
       }else if(step.action==='arm'){selector='#pivot';duration=13;}
       else if(step.action==='tilt')selector='#tilt';
       else selector=(step.k-state.k+4)%4===1?'#turnRight':'#turnLeft';
       await tap(selector);await take(duration+9+(step.at==='O'?22:0));await check(i,step);
       state=step;
     }
     await take(69);await stopChapter();
     if(sample)return;
     await tap('#continue');
   }
   await startChapter(9);
   assert(finish-globalFrame>120);await take(finish-globalFrame);await stopChapter();
   assert.equal(await p.evaluate(()=>document.body.dataset.mode),'end');
   fs.writeFileSync(path.join(dest,'markers.json'),JSON.stringify(markers,null,2));
   await writeFoley(p,dest,finish/fps);
   if(!dry)mux();
 }finally{
   if(proc)proc.stdin.end();
   await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
