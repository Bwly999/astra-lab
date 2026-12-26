import test from 'node:test'
import assert from 'node:assert/strict'
import { compile, svg, parse, print } from '../src/index.mjs'
import { held } from '../corpus/all.mjs'
import { assess } from '../research/contracts.mjs'
for (const d of held) test(d.id+' · held-out case, corrected observer',()=>{
  const s=compile(d.source),report=assess(s,d.contract)
  assert.ok(report.pass,JSON.stringify(report))
  assert.equal(svg(s),svg(compile(print(parse(d.source),'tags'))))
})
test('the right-hand evidence is a plot, not a statistic',()=>{
  const d=held[7],s=compile(d.source)
  const views=s.regions.filter(v=>v.tag==='plot')
  assert.ok(views[0].x+views[0].w<views[1].x)
  assert.ok(assess(s,d.contract).pass)
  views[1].x=views[0].x
  assert.ok(assess(s,d.contract).relations.failures.includes('one row'))
})
test('a required statistic still has a position constraint',()=>{
  const d=held[9],s=compile(d.source)
  s.marks.find((m,i)=>s.meta[i].role==='stat').x=75
  assert.ok(assess(s,d.contract).relations.failures.includes('right statistic'))
})
test('a fake line bridging the lost sample fails even with unchanged text',()=>{
  const d=held[2],s=compile(d.source)
  const i=s.meta.findIndex(m=>m.role==='segment')
  s.marks.splice(i,0,structuredClone(s.marks[i]))
  s.meta.splice(i,0,structuredClone(s.meta[i]))
  s.regions[0].end++
  const result=assess(s,d.contract)
  assert.equal(result.facts.missing.length,0)
  assert.ok(result.relations.failures.includes('no bridge over missing values'))
})
