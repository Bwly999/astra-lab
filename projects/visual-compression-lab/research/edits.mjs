// Exploratory, post-freeze local revisions. Same character-difference algorithm
// and transport for every encoding. The editor is assumed to have the original.
import { diffChars } from 'diff'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { revisions } from '../corpus/revisions.mjs'
import { compile,parse,print,visible } from '../src/index.mjs'
import { encode,decode } from '../src/codec.mjs'
import { size } from './tokens.mjs'

function diff(a,b,bridge) {
  const ops=[]
  let cursor=0,active=null
  for (const part of diffChars(a,b)) {
    if (part.added || part.removed || (active && part.count<=bridge)) {
      active??=[cursor,0,'']
      if (!part.added) active[1]+=part.count
      if (!part.removed) active[2]+=part.value
    } else if (active) { ops.push(active);active=null }
    if (!part.added) cursor+=part.count
  }
  if (active) ops.push(active)
  return ops
}
function replay(a,ops) {
  const chars=[...a]
  for (const [index,remove,insert] of ops.toReversed()) chars.splice(index,remove,...insert)
  return chars.join('')
}
const report=[]
for (const r of revisions) {
  const before=compile(r.original),after=compile(r.source)
  const row={id:r.id,request:r.en,programs:{}}
  const changed=diffChars(JSON.stringify(before.marks),JSON.stringify(after.marks))
  row.visibleCharactersChanged=changed.filter(p=>p.added||p.removed).reduce((s,p)=>s+p.count,0)
  for (const mode of ['objects','tuples','repeat','tags','fold']) {
    const format=(src,scene)=>mode==='fold'?src:mode==='tags'?print(parse(src),'tags'):encode(scene,mode)
    const a=format(r.original,before),b=format(r.source,after)
    // Search a small range of merge distances to avoid penalizing fragmented
    // punctuation edits. The minimum is an offline coding bound, not generated cost.
    const options=[0,4,10,20,45].map(n=>diff(a,b,n))
    const best=options.map(ops=>({ops,...size(JSON.stringify(ops))})).sort((a,b)=>a.tokens-b.tokens)[0]
    const rebuilt=replay(a,best.ops)
    assert.equal(rebuilt,b)
    const restored=['fold','tags'].includes(mode)?compile(rebuilt):decode(rebuilt,mode)
    assert.deepEqual(visible(restored),visible(after))
    row.programs[mode]={patch:best,full:size(b),original:size(a),request:size(r.en)}
  }
  console.log(r.id,...Object.values(row.programs).map(p=>p.patch.tokens))
  report.push(row)
}
mkdirSync('artifacts',{recursive:true})
writeFileSync(process.argv[2]||'artifacts/edits.json',JSON.stringify(report,null,2)+'\n')
