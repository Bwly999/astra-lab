// Deterministic checks for the published evidence without trusting its totals.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileBook, compile, visible, svg, pptx } from '../src/index.mjs'
import { decode } from '../src/codec.mjs'
import { gallery, tasks } from '../corpus/all.mjs'
import { revisions } from '../corpus/revisions.mjs'
import { summarize } from './summarize.mjs'
import { decodeTemplate, catalogue } from './templates.mjs'
import { assess } from './contracts.mjs'
import { size } from './tokens.mjs'
import { guides } from './guides.mjs'
import { trial } from './trial.mjs'
import { prompt } from '../corpus/brief.mjs'
import { inspectExisting } from './existing.mjs'

const arg=process.argv[2]||'results'
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const read=f=>readFileSync(f,'utf8')
const {cases,config}=json(arg+'/runs.json')
const saved=json(arg+'/evidence.json')
const audit=json('results/office.json')
assert.deepEqual(saved.guides,guides)
for (const [key,guide] of Object.entries(guides)) assert.deepEqual(config.guideSizes[key],size(guide))
assert.equal(config.templates,catalogue.length)
assert.deepEqual(summarize(cases,config),json(arg+'/summary.json'))
assert.equal(gallery.length,cases.length)
let verified=0
for (const d of gallery) {
  const item=cases.find(r=>r.id===d.id),s=compile(d.source)
  const {input,outputs,different}=saved.payloads[d.id]
  assert.deepEqual(item.input,size(input))
  assert.equal(read('examples/source/'+d.id+'.fold'),d.source+'\n')
  assert.equal(read('examples/svg/'+d.id+'.svg'),svg(s)+'\n')
  const record=audit[d.id]
  assert.equal(record.package.nativeText,s.marks.filter(m=>m.type==='text').length)
  assert.equal(record.package.nativeGeometry,s.marks.filter(m=>m.type!=='text').length)
  assert.equal(record.package.images,0)
  for (const list of [...Object.values(record.browser),record.office.outsideWords,record.office.missingRuns])
    assert.deepEqual(list,[])
  if (d.contract) {
    assert.equal(input,prompt(d.contract))
    assert.deepEqual(assess(s,d.contract),item.check)
    assert.ok(item.check.pass)
  }
  for (const [k,code] of Object.entries(outputs)) {
    const rec=item.exact[k]
    const guide=['synthesis','literal'].includes(k)?guides.fold:guides[k]
    assert.deepEqual(rec.output,size(code))
    assert.deepEqual(rec.coldInput,size(guide+'\n'+input))
    for (const f of ['tokens','chars','bytes']) {
      assert.equal(rec.warmTotal[f],rec.output[f]+item.input[f])
      assert.equal(rec.coldTotal[f],rec.output[f]+rec.coldInput[f])
    }
    const ext=['bound','templateBound'].includes(k)?d.contract.tables:undefined
    const decoded=['objects','tuples','repeat'].includes(k)?decode(code,k):
      k.startsWith('template')?decodeTemplate(code,ext):compile(code,ext)
    assert.deepEqual(visible(decoded),visible(s),d.id+' '+k)
    assert.equal(svg(decoded),svg(s))
    verified++
  }
  if (different) {
    const art=read(arg+'/other/'+d.id+'.svg')
    const result=inspectExisting(d.contract,different.engine,art)
    assert.deepEqual(result,item.different.observer)
    assert.equal(result.matched,result.expected)
    assert.equal(result.links.matched,result.links.expected)
    assert.deepEqual(size(different.code),item.different.output)
    if (d.id==='H03') assert.equal(result.links.gapSubpaths,2)
  }
}
assert.deepEqual(Buffer.from(pptx(gallery.map(d=>compile(d.source)))),readFileSync('examples/gallery.pptx'))
assert.deepEqual(Buffer.from(pptx(revisions.map(d=>compile(d.source)))),readFileSync('examples/revisions.pptx'))
const edits=json('results/edits.json')
for (const r of revisions) {
  const log=edits.find(e=>e.id===r.id)
  const a=compile(r.original),b=compile(r.source)
  const d=tasks.find(d=>d.id===r.id)
  if (['H06','H09'].includes(r.id)) assert.ok(assess(b,d.contract).pass)
  assert.deepEqual(b.issues,[])
  for (const [mode,record] of Object.entries(log.programs)) {
    const before=saved.payloads[r.id].outputs[mode]
    const chars=[...before]
    for (const [where,removed,newValue] of record.patch.ops.toReversed())
      chars.splice(where,removed,...newValue)
    const code=chars.join('')
    const after=['fold','tags'].includes(mode)?compile(code):decode(code,mode)
    assert.deepEqual(visible(after),visible(b))
    assert.equal(size(JSON.stringify(record.patch.ops)).tokens,record.patch.tokens)
    assert.deepEqual(size(code),record.full)
  }
}
for (const file of ['components','subgroups']) {
  for (const row of Object.values(json('results/'+file+'.json').results)) {
    const reference=compileBook(row.authored.source).map(p=>visible(p.scene))
    for (const kind of ['authored','inline','bytes','tokens']) {
      const {source,chars,bytes,tokens}=row[kind]
      assert.deepEqual(size(source),{chars,bytes,tokens})
      assert.deepEqual(compileBook(source).map(p=>visible(p.scene)),reference)
    }
    assert.ok(row.tokens.tokens<=row.inline.tokens && row.bytes.bytes<=row.inline.bytes)
  }
}
const supplement=json('results/antv.json')
for (const r of supplement.results) {
  const item=saved.payloads[r.id]
  assert.deepEqual(size(item.input),r.input)
  assert.deepEqual(size(supplement.guide+'\n'+item.input),r.coldInput)
  assert.deepEqual(size(r.code),r.output)
  assert.deepEqual(size(item.outputs.fold),r.fold)
  assert.ok(r.pass)
  assert.deepEqual(r.observer.missing,[])
  assert.equal(r.observer.matchedPairs,r.observer.sourcePairs)
}
for (const fmt of ['objects','tuples','repeat','tags','fold','bound']) {
  const {outputs,input}=saved.payloads.H03
  const text=trial('H03',fmt)
  assert.equal(text,guides[fmt]+'\n'+input)
  const r=trial('H03',fmt,['wrong',outputs[fmt]])
  assert.equal(r.firstExact,2)
  assert.equal(r.totalEstimatedTokens,2*size(text).tokens+size('wrong').tokens+size(outputs[fmt]).tokens)
}
console.log('Verified',verified,'exact programs,',gallery.length,'slides and',revisions.length*5,'revision payloads.')
