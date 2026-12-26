import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,writeFileSync,existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { compile,compileBook,visible,pptx } from '../src/index.mjs'

const header='@a A 10 | B 7\ndef rank t\n  plot bar $t hot={a.imax.2}'
const story=header+'\n---\npage linen TEST A Simulation\n  use rank @a\n---\ncanvas dusk\n  stat {a.span.2} Range'

test('book shares facts without changing independent compilation',()=>{
  const pages=compileBook(story)
  assert.equal(pages.length,2)
  for (const p of pages) assert.deepEqual(visible(p.scene),visible(compile(p.source)))
  assert.equal(pages[0].first,5)
  assert.equal(pages[1].first,8)
  assert.equal(pages[1].locate(2),2)
  assert.equal(pages[1].locate(5),9)
  assert.equal(pages[1].scene.marks[0].value,'3')
  const changed=compileBook(story.replace('A 10','A 15').replaceAll('\n','\r\n'))
  assert.equal(changed[1].scene.marks[0].value,'8')
  assert.notDeepEqual(changed[0].scene.marks,pages[0].scene.marks)
})

test('book supports tags, empty prelude and local bindings',()=>{
  const page='<canvas theme="linen"><stat value="{a.max.2}" label="Max"/></canvas>'
  const tags='<data name="a" rows="First 5 | Last 9"/>\n---\n'+page+'\n---\n'+page
  assert.deepEqual(compileBook(tags).map(d=>d.scene.marks[0].value),['9','9'])
  assert.equal(compileBook('---\n'+page,{a:[['Y',88]]})[0].scene.marks[0].value,'88')
  assert.throws(()=>compileBook(story+'\n---\n@a A 9\ncanvas press\n  note H X'),/Page 3.*duplicate data/)
  assert.throws(()=>compileBook('---\n@x A 3\ncanvas iris\n  note One Two\n---\ncanvas press\n  plot bar @x'),/Page 2.*Missing table/)
})

test('book rejects invalid and excessive pages and attributes errors to source lines',()=>{
  assert.throws(()=>compileBook('canvas press'),/1–64/)
  assert.throws(()=>compileBook('---\ncanvas linen\n  note A B\n'.repeat(65)),/1–64/)
  assert.throws(()=>compileBook('canvas linen\n---\ncanvas linen\n  note A B'),/one page/)
  assert.throws(()=>compileBook(story+'\n---\ncanvas linen\n  bad'),/Page 3.*Line 12/)
  assert.throws(()=>compileBook(story+'\n---'),/Page 3/)
  assert.throws(()=>compileBook('a'.repeat(300001)),/300,000/)
})

test('real CLI writes a multi-page book and refuses ambiguous destinations',()=>{
  const temp=mkdtempSync(join(tmpdir(),'fold-book-'))
  const input=join(temp,'story.book'), output=join(temp,'story.pptx')
  writeFileSync(input,story)
  const run=out=>spawnSync(process.execPath,['bin/fold.mjs',input,'-o',out,'--strict'],{encoding:'utf8'})
  const r=run(output)
  assert.equal(r.status,0,r.stderr)
  assert.deepEqual(readFileSync(output),Buffer.from(pptx(compileBook(story).map(p=>p.scene))))
  const wrong=join(temp,'story.svg')
  assert.equal(run(wrong).status,1)
  assert.equal(existsSync(wrong),false)
})
