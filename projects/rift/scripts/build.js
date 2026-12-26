'use strict'
const fs=require('node:fs')
const read=path=>fs.readFileSync(path,'utf8')
const optional=read
const style=['style','modules','responsive','archive','branch'].map(name=>optional('web/'+name+'.css')).join('\n')
const src=['rift','branch','reference','generate','draw','scale','view','atlas','pptx','export','trial'].map(name=>optional('src/'+name+'.js')).join('\n;\n')
const results={}
for(const file of ['core','screen','study','precision','holdout','adaptive','round2','transfer','ir','tokens','branch','raster']){
 if(!fs.existsSync('results/'+file+'.json'))continue
 const report=JSON.parse(read('results/'+file+'.json'))
 if(file==='study')delete report.splits
 results[file]=report
}
const app=['lab','actions','branch','export','research','blind'].map(name=>optional('web/'+name+'.js')).join('\n')
const publicIR=JSON.parse(read('data/months.json'))
const js=src+';window.RIFT_PUBLIC='+JSON.stringify(publicIR)+';'+'\n;window.RIFT_DATA='+JSON.stringify(results)+';\n'+app
if(/<\/script/i.test(js))throw Error('Unsafe inline script')
new Function(js)
const html=read('web/app.html').replace('/*__STYLE__*/',()=>style).replace('/*__CODE__*/',()=>js)
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/RIFT.html',html)
console.log('Offline HTML:',Buffer.byteLength(html),'bytes')
