// See research/COMPONENTS.md for the plan and limitations.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { gallery } from '../corpus/all.mjs'
import { compileBook } from '../src/book.mjs'
import { visible } from '../src/scene.mjs'
import { factorBook } from '../src/factor.mjs'
import { size,tokenizer } from './tokens.mjs'

const book=list=>'---\n'+list.join('\n---\n')
const sets={brief:readFileSync('examples/research.book','utf8').trimEnd()}
for (const split of ['D','H','R']) sets[split]=book(gallery.filter(d=>d.id.startsWith(split)).map(d=>d.source))
const origin=gallery.find(d=>d.id==='D01').source
for (const n of [1,2,4,8,16]) sets['scale'+n]=book(Array.from({length:n},(_,i)=>
  origin.replace('"Old Quay" 18','"Old Quay" '+(18+i))
    .replace('01   /',String(i+1).padStart(2,'0')+'   /')
    .replace('Simulated arrivals','Simulated arrivals, day '+(i+1))))
const info=source=>({source,...size(source)})
const measure=r=>({...info(r.source),tried:r.tried,rejected:r.rejected,rules:r.trace})
const refine=process.argv.includes('--refine')
const results={}
for (const [key,source] of Object.entries(sets)) {
  const bytes=factorBook(source,{refine})
  const tokens=factorBook(source,{refine,cost:s=>size(s).tokens})
  assert.equal(bytes.inline,tokens.inline)
  assert.ok(bytes.cost<=bytes.initial && tokens.cost<=tokens.initial)
  const before=compileBook(source)
  assert.ok(before.every(p=>p.scene.issues.length===0))
  for (const s of [bytes.source,tokens.source,bytes.inline]) {
    assert.deepEqual(compileBook(s).map(p=>visible(p.scene)),before.map(p=>visible(p.scene)))
  }
  results[key]={pages:before.length,authored:info(source),inline:info(bytes.inline),
    bytes:measure(bytes),tokens:measure(tokens)}
}
console.table(Object.entries(results).map(([key,r])=>({
  key,rawTokens:r.authored.tokens,inlineTokens:r.inline.tokens,byBytes:r.bytes.tokens,byTokens:r.tokens.tokens,
  rawBytes:r.authored.bytes,inlineBytes:r.inline.bytes,byBytesB:r.bytes.bytes,byTokensB:r.tokens.bytes,
  rulesB:r.bytes.rules.length,rulesT:r.tokens.rules.length,
})))
mkdirSync('artifacts',{recursive:true})
const base=refine?'subgroups':'components'
const out=process.argv.slice(2).find(v=>v!=='--refine')||'artifacts/'+base+'.json'
writeFileSync(out,JSON.stringify({tokenizer,results},null,2)+'\n')
