import test from 'node:test'
import assert from 'node:assert/strict'
import { development } from '../corpus/development.mjs'
import { compile } from '../src/index.mjs'
import { assess } from '../research/contracts.mjs'

function altered(id,mutate) {
  const d=development.find(x=>x.id===id),s=compile(d.source)
  function role(name,i=0) {
    return s.marks.filter((_,j)=>s.meta[j].role===name)[i]
  }
  mutate(role,s,d)
  return assess(s,d.contract)
}
const corruptions=[
  ['D01','swap category names',r=>{
    const a=r('category',0),b=r('category',1)
    ;[a.value,b.value]=[b.value,a.value]
  }],
  ['D02','mirror a negative bar',r=>{const m=r('bar');m.x+=m.w}],
  ['D03','move a dot without changing numbers',r=>{r('point',2).y+=42}],
  ['D04','distort one interval',r=>{r('span').xy[2]-=49}],
  ['D05','flip opening and closing markers',r=>{
    const a=r('start'),b=r('end')
    ;[a.x,b.x]=[b.x,a.x]
  }],
  ['D06','change a cell color',r=>{r('cell',0).fill='#000000'}],
  ['D07','reverse a process arrow',r=>{r('arrow').xy[0]-=65}],
  ['D08','delete an edge',(r,s)=>{
    const i=s.meta.findIndex(m=>m.role==='edge')
    s.meta.splice(i,1);s.marks.splice(i,1)
  }],
  ['D09','detach arrow endpoint',r=>{r('arrow',2).xy[0]-=25}],
  ['D10','relocate one milestone',r=>{r('event',2).x+=300}],
  ['D12','move an entire ledger cell',r=>{r('entry',2).y+=51}],
  ['D13','change a shared-scale guide',r=>{r('guide',0).xy[1]-=20}],
]
for (const [id,label,fn] of corruptions) test('rejects '+label+' even though visible strings match',()=>{
  const report=altered(id,fn)
  assert.equal(report.facts.missing.length,0)
  assert.equal(report.facts.extra.length,0)
  assert.ok(report.relations.failures.length,label)
})
test('catches a changed sign in visible text',()=>{
  const report=altered('D02',r=>{r('number',0).value='19'})
  assert.deepEqual(report.facts.missing,['-19'])
  assert.deepEqual(report.facts.extra,['19'])
})
