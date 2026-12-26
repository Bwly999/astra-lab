import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compileBook } from '../src/book.mjs'
import { visible } from '../src/scene.mjs'
import { factorBook } from '../src/factor.mjs'

const manuscript=readFileSync('examples/research.book','utf8').trimEnd()
const marks=s=>compileBook(s).map(p=>visible(p.scene))
const page=n=>'---\n@a A '+n+' | B 5\npage linen LAB Test Simulation\n'+
  '  row 3:2 gap=58\n    plot bar @a hot={a.imax.2} min=0 max=100\n'+
  '    panel deep pad=46\n      stat {a.max.2} {a.argmax.2} "Always check the evidence."'

test('induced programs keep exact visible marks and live cell bindings',()=>{
  const book=[10,12,14,16].map(page).join('\n')
  const result=factorBook(book)
  assert.ok(result.cost<result.initial)
  assert.ok(result.source.includes('{a.max.2}'))
  assert.equal(result.trace[0].calls,4)
  assert.deepEqual(marks(book),marks(result.source))
  assert.deepEqual(marks(book.replace('A 10','A 4')),marks(result.source.replace('A 10','A 4')))
  assert.deepEqual(factorBook(book),result)
})
test('short programs keep their local syntax',()=>{
  const source='---\ncanvas linen\n  note A B'
  const result=factorBook(source)
  assert.equal(result.source,source)
  assert.deepEqual(result.trace,[])
})
test('search preserves repeated parameter equality and nested local definitions',()=>{
  const body=Array.from({length:8},(_,i)=>'---\ncanvas press\n  use box Sample'+i).join('\n')
  const defs='def text title\n  note $title $title\ndef box word\n  panel deep pad=55\n    use text $word'
  const input=defs+'\n'+body
  const res=factorBook(input)
  assert.equal(res.trace[0].params,1)
  assert.deepEqual(marks(res.source),marks(input))
})
test('source and evaluated scores are explicit',()=>{
  const r=factorBook(manuscript)
  assert.ok(r.cost<=r.initial)
  assert.equal(r.cost,Buffer.byteLength(r.source))
  assert.deepEqual(marks(r.source),marks(manuscript))
  const disabled=factorBook(manuscript,{maxRules:0})
  assert.equal(disabled.source,disabled.inline)
  assert.equal(factorBook(manuscript,{cost:s=>s.length}).sourceCost,manuscript.length)
})
test('subgroups can isolate a repeated illustration from a structural distractor',()=>{
  const crop='---\ncanvas grove\n  draw 1440 810\n    repeat 3 100 0\n'+
    '      poly accent 205 200 250 125 250 500 205 575\n'+
    '      poly deep 250 125 287 200 287 575 250 500'
  const other='---\ncanvas linen\n  draw 1440 810\n    repeat 4 100 0\n'+
    '      poly ink 12 24 48 72 48 29 12 22\n'+
    '      poly accent 62 72 35 40 51 59 60 75'
  const book=[crop,other,crop].join('\n')
  const whole=factorBook(book,{refine:false}),sub=factorBook(book)
  assert.ok(sub.cost<=whole.cost)
  assert.ok(sub.tried>whole.tried)
  assert.deepEqual(marks(sub.source),marks(book))
})

test('search limits are enforced without silently dropping shared tables',()=>{
  assert.throws(()=>factorBook('@a A 3\n---\ncanvas linen\n  plot bar @a'),/data/)
  assert.throws(()=>factorBook('---\n<canvas theme="linen"><note label="x" body="y"/></canvas>'),/Fold syntax/)
  assert.throws(()=>factorBook(manuscript,{maxRules:100}),/budget/)
  assert.throws(()=>factorBook('x'.repeat(80001)),/80,000/)
})
