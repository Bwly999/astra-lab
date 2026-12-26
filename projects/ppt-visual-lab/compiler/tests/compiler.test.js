'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { createCanvas } = require('@napi-rs/canvas')
const JSZip = require('jszip')
const { h, Deck, Asset, Compare, layout, delta } = require('..')
const { fit, Page, themes } = require('../lib/scene')
const original = require('../example')
const copy = () => structuredClone(original)
const meta = { title:'延迟测试', series:'性能', source:'示例数据' }
const one = (idx, props = {}) => h(Deck, meta,
  h(original.children[idx].type, {...copy().children[idx].props, ...props}))
const root = path.resolve(__dirname, '..')
const words = p => p.nodes.filter(n => n.kind === 'text').map(n=>n.value)
const allowed = ['signal','paper']

test('8 layouts are deterministic, coordinate-free and JSON-serializable', () => {
  assert.equal(new Set(original.children.map(s => s.type)).size, 8)
  assert.doesNotMatch(JSON.stringify(original), /"(?:x|y|w|h|fontSize|left|top)":/)
  const input = copy()
  for (const theme of allowed) {
    const a = layout(input, {theme})
    const b = layout(JSON.parse(JSON.stringify(input)), {theme})
    assert.deepEqual(a, b)
    assert.ok(a.slides.every(p=>p.nodes.length > 0))
    for (const page of a.slides) {
      for (const n of page.nodes) {
        assert.ok(n.x >= 0 && n.y >= 0 && n.w > 0 && n.h > 0, n.name)
        assert.ok(n.x+n.w <= 960.001 && n.y+n.h <= 540.001, n.name)
      }
    }
  }
  assert.deepEqual(input, original)
  const [first, second] = allowed.map(theme=>layout(original,{theme}).slides[0])
  assert.notEqual(first.background,second.background)
  assert.notEqual(first.nodes.find(n=>n.value==='请求延迟').x,second.nodes.find(n=>n.value==='请求延迟').x)
})

test('paired groups, units, exception and decision are present together', () => {
  const page = layout(original).slides[1]
  assert.deepEqual(page.facts.groups.map(r=>r.rate), ['−77.7%', '+40%'])
  for (const text of ['常规请求','5.30 → 1.18 ms','−77.7%','超大请求','1.00 → 1.40 ms','+40%',
      '超大请求待复测，暂不合并','示例数据 · 合成压测']) assert.ok(words(page).includes(text), text)
  const scene = layout(original)
  assert.equal(scene.slides[2].facts.rate,'−77.3%')
  assert.equal(scene.slides[3].facts.difference,0.4)
  const fine = one(1)
  fine.children[0].props.rows[0].after = 1.175
  assert.ok(words(layout(fine).slides[0]).includes('5.300 → 1.175 ms'))
  assert.equal(delta(0,5),'不可比')
  assert.equal(delta(1,1),'0%')
  assert.equal(delta(0.2,0),'−100%')
})

test('2 to 4 comparison rows, zero baseline, repeated deck sections and higher-is-better', () => {
  const rows = [{label:'甲',before:0,after:1},{label:'乙',before:1,after:0},
    {label:'丙',before:1,after:1},{label:'丁',before:3,after:2}]
  const props = {title:'变化率', rows, unit:'ms', better:'higher', verdict:'待复测'}
  const deck = h(Deck,meta, [2,3,4].map(n=>h(Compare,{...props,rows:rows.slice(0,n)})))
  for (const theme of allowed) {
    const pages = layout(deck,{theme}).slides
    assert.ok(pages.every(p=>words(p).includes('不可比')))
    assert.equal(pages[2].nodes.find(n=>n.value==='−33.3%').color,themes[theme].alert)
  }
})

test('reject invalid data, unknown components and accidental content loss', () => {
  for (const bad of [NaN,Infinity,-1,null,'1.00']) {
    const d = copy()
    d.children[1].props.rows[0].before = bad
    assert.throws(()=>layout(d), /finite and nonnegative/)
  }
  const sameGroups = [{label:'A',before:1,after:5},{label:'A',before:5,after:1}]
  assert.throws(()=>layout(one(1,{rows:sameGroups})),/duplicate group/)
  const d = copy()
  d.children[2].props.rows[0].weight = 91
  assert.throws(()=>layout(d), /weights/)
  assert.throws(()=>layout(original,{theme:'unknown'}), /unknown theme/)
  assert.throws(()=>layout(h(Deck, meta, h('Unknown',{}))), /unknown component/)
  assert.throws(()=>layout(one(3,{before:[1.00]})), /must match/)
  assert.throws(()=>layout(one(4,{branches:[['A']]})), /branches/)
  assert.throws(()=>layout(one(5,{steps:[]})), /steps/)
  assert.throws(()=>layout(one(6,{rows:[['missing cell']],emphasis:0})), /table row/)
  assert.throws(()=>layout(one(6,{emphasis:4})), /emphasis/)
  assert.throws(()=>layout(one(7,{title:'超出可读范围'.repeat(35)})), /slide 1 Decision.*overflow/)
  assert.throws(()=>layout(one(0,{required:true})), /missing required asset/)
  assert.throws(()=>layout(one(0), {assets:{hero:__filename}}), /expected a PNG/)
  assert.throws(()=>layout(one(1), {assets:{other:__filename}}), /unknown asset slot/)
})

test('line fitting preserves punctuation and Latin tokens, rejects physical collisions', () => {
  const text = '常规请求 5.30 ms，候选请求 1.18 ms。'
  const spec = {face:themes.signal.body, size:18, min:12, maxLines:3}
  const result = fit(text,173,100,spec)
  assert.equal(result.lines.join('').replace(/\s/g,''),text.replace(/\s/g,''))
  assert.ok(result.lines.every(line=>!line.match(/^[，。]/)))
  assert.ok(result.lines.some(line=>line.includes('5.30')))
  const shrink = fit('一二三四五',78,35,{...spec,maxLines:1})
  assert.ok(shrink.pt < spec.size && shrink.pt >= spec.min)
  const s = new Page(Compare, {title:'test'}, 1, meta, themes.signal,{})
  s.text('x','相同位置',15,25,110,20,14)
  s.text('y','相同位置',15,25,110,20,14)
  assert.throws(()=>s.check(), /overlap/)
  assert.throws(()=>s.rect('outside',958,10,20,20,'FFFFFF'), /off slide/)
})

test('CLI runs real Office preview, native object audit and a PNG round trip', {timeout:120000}, async t => {
  const tmp = fs.mkdtempSync(path.join(root,'.work-test-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const run = (...args) => spawnSync(process.execPath,[path.join(root,'cli.js'),...args],
    {cwd:tmp,encoding:'utf8',timeout:110000})
  const read = file => fs.readFileSync(path.join(tmp,file))
  const json = file => JSON.parse(read(file).toString('utf8'))
  const hash = data=>createHash('sha256').update(data).digest('hex')
  const result = run()
  assert.equal(result.status,0,result.stderr)
  const m = json('dist/manifest.json')
  const a = json('dist/audit.json')
  assert.equal(m.pageCount,8)
  assert.equal(m.native.charts,2)
  assert.equal(m.native.tables,1)
  assert.equal(m.native.pictures,0)
  assert.ok(m.native.textBoxes>85 && m.native.shapes>75)
  assert.equal(m.powerPointTested,false)
  assert.deepEqual(a.issues,[])
  const measured = a.pages[1].renderedBars
  assert.equal(measured.length,4)
  assert.ok(measured.every(r=>Math.abs(r.widthPt-r.expectedPt)<1.5))
  assert.deepEqual(a.pages[1].charts[0].rows.slice(1),[['常规请求',5.3,1.18],['超大请求',1,1.4]])
  for(const f of m.files) assert.equal(hash(read('dist/'+f.path)),f.sha256)
  const archive = await JSZip.loadAsync(read('dist/deck.pptx'),{checkCRC32:true})
  const page = await archive.file('ppt/slides/slide2.xml').async('string')
  assert.match(page, /<c:chart /)
  for(const term of ['常规请求','5.30 → 1.18 ms','−77.7%','超大请求','1.00 → 1.40 ms','+40%',
    '超大请求待复测，暂不合并']) assert.ok(page.includes(term),term)
  assert.match(await archive.file('ppt/slides/slide7.xml').async('string'), /<a:tbl>/)
  const png = read('dist/preview/02.png')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1600,900])

  const canvas = createCanvas(240,100), ctx = canvas.getContext('2d')
  ctx.fillStyle='#35e6a0'; ctx.fillRect(30,25,180,50)
  const image=canvas.toBuffer('image/png')
  fs.writeFileSync(path.join(tmp,'sample.png'),image)
  const next = json('dist/intent.json')
  next.children = [h(Asset,{...next.children[0].props, required:true}),next.children[1]]
  next.children.push(h(Compare,{title:'零基线与特殊字符',unit:'ms',verdict:'待复测',rows:[
    {label:'R & D',before:0,after:1},{label:'M > 2',before:1,after:0},{label:'常规',before:2,after:2}
  ]}))
  fs.writeFileSync(path.join(tmp,'next.json'), JSON.stringify(next))
  const injected = run('--input','next.json','--asset','hero=sample.png','--theme','paper','--out','asset')
  assert.equal(injected.status,0,injected.stderr)
  assert.equal(json('asset/manifest.json').native.pictures,1)
  assert.deepEqual(json('asset/audit.json').pages[2].charts[0].rows.slice(1),[['R & D',0,1],['M > 2',1,0],['常规',2,2]])
  assert.equal(json('asset/manifest.json').assets[0].sha256,hash(image))
  const asset = json('asset/scene.json').slides[0].nodes.find(n=>n.kind==='image')
  assert.ok(Math.abs(asset.w/asset.h - 2.4)<0.001)
  const before = hash(read('asset/deck.pptx'))
  const fail = run('--input','next.json','--out','asset')
  assert.notEqual(fail.status,0)
  assert.match(fail.stderr,/missing required asset/)
  assert.equal(hash(read('asset/deck.pptx')),before)
})
