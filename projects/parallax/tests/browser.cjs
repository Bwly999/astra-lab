'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),chrome=path.join(root,'work/chrome/chromium');
const executablePath=process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined);
const entry=pathToFileURL(process.env.GAME_FILE||path.join(root,'index.html')).href;
const browser=()=>chromium.launch({executablePath,args:['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.CPU_ONLY?['--disable-webgl']:[])]});
async function open(b,width,height,mobile=false,reduced=false,scale=1){
 const ctx=await b.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:scale,locale:'zh-CN',offline:true,reducedMotion:reduced?'reduce':'no-preference'});
 const page=await ctx.newPage(),errors=[],outside=[];
 page.on('pageerror',e=>{console.log('pageerror',e);errors.push(String(e));});
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,300));errors.push(m.text().slice(0,300));}});
 page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))outside.push(r.url());});
 await page.goto(entry);
 return {ctx,page,errors,outside};
}
module.exports={open,browser,entry,root};
