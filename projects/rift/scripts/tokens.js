/* Reproducible tokenizer-only benchmark. No test artifacts travel to a model. */
'use strict'
const fs=require('node:fs'),G=require('../src/generate'),R=require('../src/rift')
const data=[]
for(const d of [...G.builtins,G.stress()]){
  const {rows,g,...opts}=d
  const objects=d.rows.map(([project,...cells])=>cells.map((c,i)=>c?{project,condition:d.g[i],lower:c[0],estimate:c[1],upper:c[2],cost:c[3]??1}:{project,condition:d.g[i],missing:true})).flat()
  const flat=JSON.stringify({...opts,observations:objects})
  const wide=JSON.stringify({...opts,g,rows:rows.map(([name,...cells])=>[name,...cells.flatMap(c=>c??[null,null,null,null])])})
  const ir=R.compact(d),packed=R.pack(d)
  const tiny=JSON.stringify({v:1,g:d.g,at:d.at,rows:d.rows})
  const row={name:d.title,cells:d.rows.length*d.g.length}
  for(const enc of ['o200k_base','cl100k_base']){
    let tok
    try{tok=require('gpt-tokenizer/encoding/'+enc)}
    catch(e){tok=require('../.test-runtime/tokens/node_modules/gpt-tokenizer/cjs/encoding/'+enc)}
    const cnt=a=>tok.encode(a).length
    row[enc]={ir:cnt(ir),packed:cnt(packed),savedVsFlatPct:+(100*(1-cnt(packed)/cnt(wide))).toFixed(1),longObjects:cnt(flat),flatTuples:cnt(wide),dataOnly:cnt(tiny),savedVsLongPct:+(100*(1-cnt(ir)/cnt(flat))).toFixed(1)}
  }
  data.push(row)
}
fs.writeFileSync('results/tokens.json',JSON.stringify({version:'gpt-tokenizer@4.1.2',kind:'reference BPEs; no model-specific claims',data},null,2)+'\n')
console.log(data.map(x=>[x.name,x.o200k_base]))
