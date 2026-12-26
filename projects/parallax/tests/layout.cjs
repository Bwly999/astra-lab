// This suite stages a previously reached pose for every viewport. The full
// unseeded playthrough is in playthrough.cjs.
'use strict';
const {browser,open,root}=require('./browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.join(root,'work','layout');fs.mkdirSync(dir,{recursive:true});
const sizes=[[320,568],[360,640],[390,844],[450,800],[568,320],[667,375],[844,390],[740,896],[820,1180],[1024,768],[1280,720],[1440,900],[1920,1080]];
const fixture={won:7,language:0,active:7,stops:{7:{at:'R',k:0,t:1,r:1,bits:0}},sound:false,reduced:true,read:true};
const boxes=async(p,ids)=>{
  return p.evaluate(ids=>{
    const map={},issues=[];
    for(const id of ids){
      const b=document.getElementById(id),r=b.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      for(const [name,c] of Object.entries(map)){
        const x=Math.min(c.right,r.right)-Math.max(c.left,r.left),y=Math.min(c.bottom,r.bottom)-Math.max(c.top,r.top);
        if(x>2&&y>2)issues.push([name,id,Math.round(x),Math.round(y)]);
      }
      if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)issues.push([id,'out of bounds']);
      map[id]=r;
      if(b.tagName==='BUTTON'){
        const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!b.contains(top))issues.push([id,'covered by',top.id]);
      }
    }
    return issues;
  },ids);
};
(async()=>{
  const b=await browser(),issues=[];
  try{
    const {page:p,ctx,errors,outside}=await open(b,390,844,true,true);
    const shot=tag=>p.screenshot({path:path.join(dir,tag+'.png')});
    const check=async(kind,w,h,language,ids)=>{
      const report=await boxes(p,ids);
      if(report.length)issues.push({kind,w,h,language,report});
      if(report.length||[320,844,1280].includes(w))await shot([kind,w,h,language].join('-'));
    };
    for(const language of [0,1]){
      await p.evaluate(a=>localStorage.setItem('tide.parallax.1',JSON.stringify(a)),{...fixture,language});
      await p.reload();
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height});await p.waitForTimeout(115);
        await check('cover',width,height,language,['lang','guide','map','sound','title','subtitle','line','start','coverProgress']);
      }
      await p.locator('#start').click();
      await p.locator('#pivot').waitFor({state:'visible',timeout:7000});
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height});await p.waitForTimeout(115);
        await check('play',width,height,language,['station','tasks','lang','sound','map','guide','tilt','pivot','hint','reset','undo','turnLeft','turnRight','wheel','notice']);
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    console.log(JSON.stringify({layouts:sizes.length*4,issues},null,2));
    await ctx.close();
  }finally{await b.close();}
  if(issues.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
