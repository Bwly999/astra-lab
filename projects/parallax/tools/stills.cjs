// Build the README gallery entirely from the game and a Cycles proof.
// Run playthrough.cjs --touch and the Blender --render command first.
'use strict';
const {browser,open,root}=require('../tests/browser.cjs');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const work=path.join(root,'work'),docs=path.join(root,'docs');
const phone=path.join(work,process.env.SHOTS||'touch');
function jpeg(source,name){
  execFileSync('ffmpeg',['-v','error','-y','-threads','1','-i',source,
    '-map_metadata','-1','-pix_fmt','yuvj444p','-frames:v','1','-q:v','3','-threads','1',path.join(docs,name+'.jpg')]);
}
(async()=>{
  fs.mkdirSync(docs,{recursive:true});
  jpeg(path.join(phone,'01-angle.png'),'join');
  jpeg(path.join(phone,'05-device.png'),'shadow');
  jpeg(path.join(phone,'07-device.png'),'horizon');
  jpeg(path.join(work,'models.png'),'observatory');
  const b=await browser();
  try{
    const {page:p,ctx,errors,outside}=await open(b,1280,800,false,true,1.5);
    await p.evaluate(()=>document.fonts.ready);
    await p.locator('#start').waitFor({state:'visible'});
    await p.screenshot({path:path.join(work,'wide.png'),timeout:60000});
    await p.screenshot({path:path.join(docs,'harbour.jpg'),type:'jpeg',quality:93,timeout:60000});
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    await ctx.close();
  }finally{await b.close();}
  console.log('Desktop, crossing, shadow, dials and Cycles images written.');
})().catch(e=>{console.error(e);process.exitCode=1;});
