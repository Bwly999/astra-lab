'use strict'
const fs=require('node:fs'), R=require('../src/rift'),G=require('../src/generate')
;[...G.builtins,G.stress()].forEach((ir,i)=>{
  const data=R.parse(ir)
  fs.writeFileSync('data/'+['systems','climate','learning','edges','stress'][i]+'.json',JSON.stringify(data,null,1)+'\n')
  console.log(data.title,data.rows.map(row=>R.inspect(row.slice(1),...data.at).state).join(''))
})
const tiny={v:1,at:[4,0],g:['A','B','C'],rows:[['X',[6,7,9],[-8,-6,-5],null],['Y',[-9,0,9],[1,2,3],null]]}
fs.writeFileSync('examples/mini.json', R.compact(tiny)+'\n')
