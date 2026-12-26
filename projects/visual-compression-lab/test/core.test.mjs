import test from 'node:test'
import assert from 'node:assert/strict'
import { compile, parse, print, visible, svg, pptx } from '../src/index.mjs'
import { allocate, autoTile, box } from '../src/geometry.mjs'
import { encode, decode } from '../src/codec.mjs'
import { rankGraph } from '../src/diagrams.mjs'
import { bindFacts } from '../src/syntax.mjs'
import { literal } from '../src/literal.mjs'
import { synthesize } from '../src/synthesize.mjs'
import { development } from '../corpus/development.mjs'
import { reverse } from '../corpus/reverse.mjs'
import { assess } from '../research/contracts.mjs'

for (const {id,source,contract} of development) test(id+' · round trips and visible contract',()=>{
  const scene=compile(source),ref=visible(scene)
  const result=assess(scene,contract)
  assert.ok(result.pass,JSON.stringify(result))
  for (const surface of ['tags','fold']) {
    const code=print(parse(source),surface)
    assert.deepEqual(visible(compile(code)),ref)
    assert.equal(print(parse(code),'fold'),source)
  }
  for (const name of ['objects','tuples','repeat']) {
    const decoded=decode(encode(scene,name),name)
    assert.deepEqual(decoded,ref)
    assert.equal(svg(decoded),svg(ref))
  }
})
for (const {id,scene} of reverse) test(id+' · both inverse paths',()=>{
  assert.deepEqual(visible(compile(literal(scene))),scene)
  assert.deepEqual(visible(compile(synthesize(scene))),scene)
  assert.deepEqual(decode(encode(scene,'repeat'),'repeat'),scene)
})
test('structural synthesis actually discovers the motif',()=>{
  assert.match(synthesize(reverse.at(-1).scene),/repeat 16 80 0/)
})
test('active set projection satisfies hard minima or reports exact infeasibility',()=>{
  assert.deepEqual(allocate(110,[5,1],[20,40]),{lengths:[70,40],deficit:0})
  assert.deepEqual(allocate(80,[1,1],[60,40]),{lengths:[48,32],deficit:20})
  for (let n=1;n<14;n++) {
    const weights=Array.from({length:n},(_,i)=>1+i*4)
    const mins=Array.from({length:n},(_,i)=>20+i*3)
    const {lengths}=allocate(910,weights,mins)
    assert.ok(Math.abs(lengths.reduce((a,b)=>a+b)-910)<1e-6)
    assert.ok(lengths.every((v,i)=>v>=mins[i]-1e-8))
    const ratios=lengths.map((v,i)=>v>mins[i]+1e-5?v/weights[i]:null).filter(v=>v!==null)
    assert.ok(Math.max(...ratios)-Math.min(...ratios)<1e-6)
  }
})
test('auto turns a row into a column when the frame changes',()=>{
  const needs=[{w:190,h:100},{w:190,h:100},{w:190,h:100}]
  assert.equal(autoTile(box(0,0,800,170),needs,24).cols,3)
  assert.equal(autoTile(box(0,0,220,760),needs,24).cols,1)
})
test('DAG ranks and errors',()=>{
  const {layers}=rankGraph([['A','C'],['A','B'],['B','C'],['C','D']])
  assert.deepEqual(layers.map(xs=>xs.map(v=>v.label)),[['A'],['B'],['C'],['D']])
  assert.throws(()=>rankGraph([['A','B'],['B','A']]),/cycle/)
  assert.throws(()=>rankGraph([['A','B'],['A','B']]),/Repeated/)
})
test('data-bound values survive changing content and ties',()=>{
  const data={q:[['A','2'],['B','?'],['C','-3'],['D','2']]}
  assert.equal(bindFacts('{q.argmax.2} {q.imax.2} {q.argmin.2} {q.min.2} {q.span.2} {q.sum.2} {q.diff.2}',data),
    'A 1 C -3 5 1 0')
  const s='page press TEST Day Source\n  row\n    plot bar @a hot={a.imax.2}\n    stat {a.max.2} {a.argmax.2}'
  const scene=compile(s,{a:[['First',-5],['New name',37]]})
  assert.deepEqual(scene.marks.slice(-2).map(m=>m.value),['37','New name'])
  assert.throws(()=>bindFacts('{q.6.1}',data),/Missing/)
  assert.throws(()=>bindFacts('{q.avg.2}',data),/Unknown/)
})
test('quoted atoms and XML are data, including markup-like input',()=>{
  const source='page press "A & B" "A <script> \\" + \\" </script>" "Q | R"\n  note "x=y" "two\\nlines"'
  const tags=print(parse(source),'tags')
  assert.deepEqual(visible(compile(tags)),visible(compile(source)))
  assert.doesNotMatch(svg(compile(source)),/<script>/)
  assert.match(svg(compile(source)),/&lt;script&gt;/)
  const variants=['"bad','@a A 1 |\ncanvas linen\n  note A B','canvas linen\n   note X Y',
    'canvas linen\n  constructor bad','canvas linen\n  unknown','canvas linen\n  note A B x=y',
    'canvas linen\n  note a b ink=ink ink=warn','<canvas theme="press"><note label="a" body="b"/></wrong>',
    'canvas linen\n  draw 1 1\n    rect 0 0 2 1 ink','canvas linen\n  note a "\\u0000"',
    'def f\n  use f\ncanvas press\n  use f','canvas press\n  row 2\n    note A B\n    note C D',
    'canvas linen\n  plot bar @missing','canvas linen\n  draw 10 10\n    repeat 513 3 1\n      rect 1 1 1 1 ink']
  for (const v of variants) assert.throws(()=>compile(v),v)
})
test('unsupported or dishonest scales fail closed, infeasible text remains visible',()=>{
  for (const [data,code] of [['A 7','bar @a min=1'],['A 2 8 4','range @a'],['A 10','bar @a max=9'],
    ['A 1 | B 2','bar @a hot=4'],['A ? | B 1','bar @a'],['A 3 | A 4','line @a']])
    assert.throws(()=>compile('@a '+data+'\ncanvas dusk\n  plot '+code))
  const value='X'.repeat(300)
  const scene=compile('page press Test '+value+' Source\n  note A B')
  assert.ok(scene.issues.some(i=>i.kind==='overflow'))
  assert.ok(svg(scene).includes(value))
})
test('deterministic stored package with native shape, text and path parts',()=>{
  const deck=development.slice(0,4).map(d=>compile(d.source))
  const first=pptx(deck)
  assert.deepEqual(first,pptx(deck))
  const body=Buffer.from(first).toString('utf8')
  assert.equal(body.slice(0,2),'PK')
  assert.match(body,/<p:sp>/)
  assert.match(body,/<a:custGeom>/)
  assert.match(body,/<p:txBody>/)
  assert.doesNotMatch(body,/<p:pic>|<a:blip |TargetMode="External"/)
  assert.throws(()=>pptx([]))
})
