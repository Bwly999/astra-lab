import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compile,compileBook,pptx,visible } from '../src/index.mjs'

const read=f=>readFileSync(f,'utf8')
const json=f=>JSON.parse(read(f))

test('examples from the documentation compile without warnings',()=>{
  let count=0
  for (const path of ['README.md','REPORT.md','docs/english.md','docs/language.md']) {
    const examples=[...read(path).matchAll(/\x60{3}(?:text|xml)\n([\s\S]+?)\n\x60{3}/g)]
    assert.ok(examples.length,path)
    for (const [,source] of examples) {
      const scene=compile(source)
      assert.deepEqual(scene.issues,[],source)
      count++
    }
    if (path==='REPORT.md' || path.endsWith('language.md')) {
      const [a,b]=examples
      assert.deepEqual(visible(compile(a[1])),visible(compile(b[1])))
    }
  }
  const book=read('docs/language.md').match(/\x60{3}foldbook\n([\s\S]+?)\n\x60{3}/)[1]
  assert.equal(compileBook(book).length,2)
  assert.ok(count>=8)
})

test('briefing is native, matches the distributed deck and uses the measured data',()=>{
  const pages=compileBook(read('examples/research.book'))
  assert.equal(pages.length,10)
  const scenes=pages.map(p=>p.scene)
  for (const s of scenes) assert.deepEqual(s.issues,[])
  assert.deepEqual(Buffer.from(pptx(scenes)),readFileSync('examples/research.pptx'))
  const rows=json('results/runs.json').cases.filter(r=>r.id[0]==='H')
  const edits=json('results/edits.json')
  for (const [index,metric] of [[3,'output'],[4,'coldTotal'],[7,'patch']]) {
    const values=['objects','tuples','repeat','tags','fold'].map(k=>metric==='patch'
      ? edits.reduce((s,r)=>s+r.programs[k].patch.tokens,0)
      : rows.reduce((s,r)=>s+r.exact[k][metric].tokens,0))
    const page=scenes[index]
    const rendered=page.marks.filter((m,i)=>page.meta[i].role==='number').map(m=>+m.value)
    assert.deepEqual(rendered,values)
  }
  const audit=json('results/brief-office.json')
  for (const [i,s] of scenes.entries()) {
    const a=audit['B'+String(i+1).padStart(2,'0')]
    assert.equal(a.package.nativeText+a.package.nativeGeometry,s.marks.length)
    assert.equal(a.package.images,0)
    for (const list of [...Object.values(a.browser),a.office.missingRuns,a.office.outsideWords])
      assert.deepEqual(list,[])
  }
})
