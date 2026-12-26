import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile, parse, print, visible, svg, pptx } from '../src/index.mjs'
import { encode, decode } from '../src/codec.mjs'
import { literal } from '../src/literal.mjs'
import { synthesize } from '../src/synthesize.mjs'
import { prompt } from '../corpus/brief.mjs'
import { tasks } from '../corpus/all.mjs'
import { reverse } from '../corpus/reverse.mjs'
import { templateCode, decodeTemplate, catalogue } from './templates.mjs'
import { existingSource, renderExisting, inspectExisting } from './existing.mjs'
import { assess, inspectQuality } from './contracts.mjs'
import { guides } from './guides.mjs'
import { size, tokenizer } from './tokens.mjs'
import { summarize } from './summarize.mjs'

const out=process.argv[2]||'artifacts/benchmark'
mkdirSync(out,{recursive:true})
const payloads={},cases=[]
const save=(name,v)=>writeFileSync(join(out,name),JSON.stringify(v,null,2)+'\n')
const warmups=5,runs=21
async function timed(fn) {
  let result
  const times=[]
  for (let i=-warmups;i<runs;i++) {
    const start=performance.now()
    result=await fn()
    const elapsed=performance.now()-start
    if (i>=0) times.push(elapsed)
  }
  times.sort((a,b)=>a-b)
  return [result,+times[Math.floor(runs/2)].toFixed(4)]
}
function encodeOnce(fn) {
  const t=performance.now(),answer=fn()
  return [answer,+(performance.now()-t).toFixed(4)]
}
function plus(input,output) {
  return Object.fromEntries(Object.keys(input).map(k=>[k,input[k]+output[k]]))
}
function lengthRecord(fmt,code,brief) {
  const input=size(brief),coldInput=size(guides[fmt]+'\n'+brief),output=size(code)
  return {output,coldInput,warmTotal:plus(input,output),coldTotal:plus(coldInput,output)}
}
function saveCase(id,brief) {
  const record={id,input:size(brief),exact:{}}
  payloads[id]={input:brief,outputs:{}}
  cases.push(record)
  return record
}
async function exact(d,scene,record,fmt,encoder,decoder,guide=fmt) {
  const [code,encodeOnceMs]=encodeOnce(encoder)
  if (code===null) return
  const {input,outputs}=payloads[d.id]
  outputs[fmt]=code
  const s=decoder(code)
  assert.deepEqual(visible(s),visible(scene),d.id+' '+fmt)
  const [art,decodeSvgMs]=await timed(()=>svg(decoder(code)))
  assert.equal(art,svg(scene),d.id+' '+fmt+' SVG')
  record.exact[fmt]={...lengthRecord(guide,code,input),decodeSvgMs,encodeOnceMs}
}
async function lowLevel(d,scene,record) {
  for (const mode of ['objects','tuples','repeat']) {
    await exact(d,scene,record,mode,()=>encode(scene,mode),code=>decode(code,mode))
  }
}
for (const d of tasks) {
  const {id,source,contract}=d
  const scene=compile(source),record=saveCase(id,prompt(contract))
  record.check=assess(scene,contract)
  const [bytes,exportMs]=await timed(()=>pptx([scene]))
  record.pptx={bytes:bytes.length,exportMs}
  await lowLevel(d,scene,record)
  await exact(d,scene,record,'fold',()=>source,compile)
  await exact(d,scene,record,'tags',()=>print(parse(source),'tags'),compile)
  const bind=code=>compile(code,contract.tables)
  await exact(d,scene,record,'bound',()=>{
    const doc=parse(source)
    doc.data={}
    return print(doc)
  },bind)
  await exact(d,scene,record,'template',()=>templateCode(source),decodeTemplate)
  await exact(d,scene,record,'templateBound',()=>templateCode(source,true),s=>decodeTemplate(s,contract.tables))
  const existing=existingSource(contract)
  if (existing) {
    const {engine,code}=existing
    const [art,decodeSvgMs]=await timed(()=>renderExisting(existing))
    const observer=inspectExisting(contract,engine,art)
    record.different={engine,...lengthRecord(engine,code,payloads[id].input),decodeSvgMs,observer}
    payloads[id].different={engine,code}
    const dir=join(out,'other')
    mkdirSync(dir,{recursive:true})
    writeFileSync(join(dir,id+'.svg'),art)
  }
  console.log(id,record.check.pass?'pass':'inspect',record.exact.fold.output.tokens,
    record.exact.template?.output.tokens??'no preset',record.different?.engine??'no chart pair')
}
for (const d of reverse) {
  // Explicit artboard is the input for every reverse encoder. Unlike the main
  // experiment this is a transcode, not a natural-language specification.
  const record=saveCase(d.id,JSON.stringify(d.scene))
  await lowLevel(d,d.scene,record)
  await exact(d,d.scene,record,'literal',()=>literal(d.scene),compile,'fold')
  await exact(d,d.scene,record,'synthesis',()=>synthesize(d.scene),compile,'fold')
  record.quality=inspectQuality(compile(synthesize(d.scene)))
}
const packages=Object.fromEntries(['vega','vega-lite','js-tiktoken','mustache'].map(name=>[
  name,JSON.parse(readFileSync('node_modules/'+name+'/package.json')).version,
]))
// No machine names, paths or credentials in any published evidence.
const environment={node:process.version,platform:process.platform,arch:process.arch,
  graphviz:spawnSync('dot',['-V'],{encoding:'utf8'}).stderr.trim(),packages}
const config={tokenizer,warmups,runs,environment,templates:catalogue.length,
  guideSizes:Object.fromEntries(Object.entries(guides).map(([k,v])=>[k,size(v)]))}
save('evidence.json',{guides,payloads})
save('runs.json',{config,cases})
const summary=summarize(cases,config)
save('summary.json',summary)
console.log('Holdout',summary.H.pairs.repeat)
