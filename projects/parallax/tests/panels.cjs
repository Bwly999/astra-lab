// Exercise guide, atlas, scrolling, last letter and ending at compact widths.
// A valid prior landing is used only to review layouts quickly in each language.
'use strict';
const {browser,open,entry,root}=require('./browser.cjs');
const {levels,solve}=require('./scene.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(root,'work','panels');fs.mkdirSync(dir,{recursive:true});
const sizes=[[320,568],[568,320],[390,844],[800,450],[1024,768]];
(async()=>{
  const b=await browser(),issues=[];
  try{
    const {page:p,ctx,errors,outside}=await open(b,390,844,true,true);
    const cdp=await ctx.newCDPSession(p);
    const press=id=>p.locator('#'+id).tap();
    const {at,k,t,r,bits}=solve(levels.at(-1)).at(-2);
    const fixture={active:7,won:7,stops:{7:{at,k,t,r,bits}},sound:false,reduced:true,read:true};
    const review=async(mode,language,selectors)=>{
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height});await p.waitForTimeout(130);
        const report=await p.evaluate(({selectors,mode})=>{
          const issues=[],rects=[];
          for(const id of selectors){
            const el=document.querySelector(id);
            const r=el.getBoundingClientRect();
            if(!r.width||r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)issues.push([id,'clipped']);
            if(el.scrollWidth>el.clientWidth+2)issues.push([id,'horizontal scrolling',el.scrollWidth-el.clientWidth]);
            for(const [n,q] of rects){
              if(Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>2&&Math.min(r.right,q.right)-Math.max(r.left,q.left)>2)issues.push([n,id,'overlap']);
            }
            rects.push([id,r]);
          }
          if(mode==='atlas'||mode==='guide'){
            const sheet=document.getElementById('sheet');
            if(sheet.scrollWidth>sheet.clientWidth+2)issues.push(['sheet','horizontal scrolling']);
            if(sheet.getBoundingClientRect().height>innerHeight)issues.push(['sheet','clipped']);
          }
          return issues;
        },{mode,selectors});
        if(report.length)issues.push({mode,language,width,height,report});
        if(report.length||width===320||width===568)await p.screenshot({path:path.join(dir,[mode,language,width].join('-')+'.png')});
      }
    };
    for(const language of [0,1]){
      await p.evaluate(s=>localStorage.setItem('tide.parallax.1',JSON.stringify(s)),{...fixture,language});
      await p.reload();
      await press('guide');await review('guide',language,['#close','#sheetTitle']);await press('close');
      await press('map');await review('atlas',language,['#close','#sheetTitle']);
      await p.setViewportSize({width:320,height:568});
      await p.locator('#mail summary').tap();await p.waitForTimeout(100);
      const scroll=()=>p.locator('#sheet').evaluate(q=>q.scrollTop);
      const initial=await scroll();
      const send=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:150,y,id:1}]});
      await send('touchStart',473);
      for(let i=0;i<8;i++)await send('touchMove',436-i*36);
      await send('touchEnd');await p.waitForTimeout(230);
      assert(await scroll()>initial+42,'letter archive must scroll by touch');
      await press('close');await press('start');
      const target=await p.locator('[data-node=O]').boundingBox();
      assert(target);await p.touchscreen.tap(target.x+target.width/2,target.y+target.height/2);
      await p.locator('#continue').waitFor({state:'visible'});
      await review('letter',language,['#letterInner']);await press('continue');
      await review('ending',language,['#endPoem','#endButtons','#topbar']);await press('homeEnd');
    }
    await ctx.close();assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    const plain=await b.newContext({offline:true,javaScriptEnabled:false,viewport:{width:320,height:568}});
    const q=await plain.newPage();await q.goto(entry);
    assert(await q.locator('noscript').isVisible());await q.screenshot({path:path.join(dir,'disabled.png')});
    await plain.close();
    console.log(JSON.stringify({layouts:sizes.length*8,issues},null,2));
    assert.equal(issues.length,0);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
