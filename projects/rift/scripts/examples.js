'use strict'
const fs=require('node:fs'),G=require('../src/generate'),E=require('../src/export'),P=require('../src/pptx'),R=require('../src/rift')
const ir=G.builtins[0],base={focus:1}
const deck=[...E.pages(ir,base),...E.pages(ir,{focus:2,view:'plan'}),...E.pages(ir,{focus:2,view:'table',details:false})]
fs.mkdirSync('dist',{recursive:true})
deck.forEach((s,i)=>s.e.at(-1).s=(i+1)+' / '+deck.length)
fs.writeFileSync('examples/packed.json',R.pack(ir)+'\n')
fs.writeFileSync('dist/RIFT-editable.pptx',P.write(deck))
fs.writeFileSync('dist/RIFT-editable.svg',E.svg(ir,base))
fs.writeFileSync('examples/quickstart.svg',E.svg(JSON.parse(fs.readFileSync('examples/mini.json'))))
for(const [i,page] of deck.entries())fs.writeFileSync('examples/page-'+(i+1)+'.svg',page.svg())
const meter={unit:'UTF-8 bytes, not tokenizer counts',data:[]}
for(const d of [...G.builtins,G.stress()]){
  const object=d.rows.map(([project,...cells])=>cells.map((c,i)=>c?{project,condition:d.g[i],lower:c[0],estimate:c[1],upper:c[2],cost:c[3]??1}:{project,condition:d.g[i],missing:true})).flat()
  const {rows,g,...opts}=d
  const irBytes=Buffer.byteLength(R.compact(d))
  const verbose=Buffer.byteLength(JSON.stringify({...opts,observations:object}))
  meter.data.push({name:d.title,cells:d.g.length*d.rows.length,irBytes,verbose,savedPct:+(100*(1-irBytes/verbose)).toFixed(1)})
}
fs.writeFileSync('results/ir-size.json',JSON.stringify(meter,null,2)+'\n')
console.log('deck',deck.length,'IR',meter.data)
