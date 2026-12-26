// One-file, offline artifact. No web dependencies, eval, runtime bundler or CDN.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { compile, parse, print, svg, pptx } from '../src/index.mjs'
import { compileBook } from '../src/book.mjs'
import { gallery } from '../corpus/all.mjs'
import { revisions } from '../corpus/revisions.mjs'

const read=f=>readFileSync(f,'utf8')
const json=f=>JSON.parse(read(f))
const modules=['syntax','widths','type','geometry','scene','plots','diagrams','compiler','book','svg','zip','pptx','codec','factor']
function bundle(name) {
  const source=read('src/'+name+'.mjs')
  const exports=[...source.matchAll(/^export (?:const|function) (\w+)/gm)].map(m=>m[1])
  if (name==='geometry') exports.push('H')
  const js=source.replace(/^import \{(.*)\} from '\.\/(\w+)\.mjs'/gm,'const {$1} = M.$2;')
    .replace(/^export /gm,'')
  return 'M.'+name+'=(()=>{\n'+js+'\nreturn {'+exports.join(',')+'}\n})();\n'
}
const js='"use strict";\n(()=>{\nconst M=Object.create(null);\n'+modules.map(bundle).join('\n')+
  read('web/app.js')+'\n'+read('web/book.js')+'\n'+read('web/study.js')+'\n})();'
new Script(js)
const {payloads,guides}=json('results/evidence.json')
const runs=json('results/runs.json'),audit=json('results/office.json')
const proofs={}
const examples=gallery.map(({id,source,description,contract})=>{
  const {input,outputs,different}=payloads[id]
  const proof={input}
  for (const k of ['template','templateBound','bound','literal']) if (outputs[k]) proof[k]=outputs[k]
  if (different) {
    proof.external=different.code
    proof.art=readFileSync('results/other/'+id+'.svg').toString('base64')
  }
  proofs[id]=proof
  return {id,source,title:contract?.title||description}
})
const patchLog=json('results/edits.json')
const antv=json('results/antv.json')
const edits=revisions.map(({id,en,zh,source,original})=>{
  const patch=patchLog.find(x=>x.id===id).programs
  const before=compile(original).marks.map(m=>JSON.stringify(m))
  const after=compile(source).marks.map(m=>JSON.stringify(m))
  let changes=0
  for (const current of after) {
    const i=before.indexOf(current)
    if (i<0) changes++
    else before.splice(i,1)
  }
  return {id,en,zh,source,fold:patch.fold.patch.tokens,repeat:patch.repeat.patch.tokens,changes:Math.max(changes,before.length)}
})
for (const e of antv.results) {
  const row=runs.cases.find(c=>c.id===e.id)
  const sum=input=>Object.fromEntries(Object.keys(input).map(k=>[k,input[k]+e.output[k]]))
  row.antv={output:e.output,coldInput:e.coldInput,coldTotal:sum(e.coldInput),warmTotal:sum(e.input),
    decodeSvgMs:e.decodeSvgMs,observer:e.observer,lossyProbe:e.lossyProbe}
  proofs[e.id].antv=e.code
}
guides.antv=antv.guide
runs.config.guideSizes.antv={chars:[...antv.guide].length,bytes:Buffer.byteLength(antv.guide),
  tokens:antv.results[0].coldInput.tokens-antv.results[0].input.tokens}

const book=read('examples/research.book')
const report=compileBook(book)
if (report.some(p=>p.scene.issues.length)) throw Error('Research book needs review')
writeFileSync('examples/research.pptx',pptx(report.map(p=>p.scene)))
const demo=json('results/subgroups.json').results.brief
if (demo.authored.source!==book.trimEnd()) throw Error('Refresh the component study after editing the brief')
const fixtures=JSON.stringify({examples,guides,runs,proofs,audit,edits,book,demo}).replaceAll('<','\\u003c')
const page=read('web/lab.html')
  .replace('<!--BOOK-->',()=>read('web/book.html'))
  .replace('/*STYLE*/',()=>read('web/style.css')+'\n'+read('web/book.css'))
  .replace('/*FIXTURES*/',()=>fixtures)
  .replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script'))
writeFileSync('lab.html',page)
for (const dir of ['examples/source','examples/svg','examples/revisions']) mkdirSync(dir,{recursive:true})
const scenes=gallery.map(({id,source})=>{
  const scene=compile(source)
  writeFileSync('examples/source/'+id+'.fold',source+'\n')
  writeFileSync('examples/svg/'+id+'.svg',svg(scene)+'\n')
  return scene
})
for (const e of edits) writeFileSync('examples/revisions/'+e.id+'.fold',e.source+'\n')
writeFileSync('examples/gallery.pptx',pptx(scenes))
writeFileSync('examples/revisions.pptx',pptx(edits.map(e=>compile(e.source))))
writeFileSync('examples/first.tags',print(parse(gallery[0].source),'tags')+'\n')
const d=parse(gallery[0].source)
writeFileSync('examples/tables.json',JSON.stringify(d.data,null,2)+'\n')
d.data={}
writeFileSync('examples/bound.fold',print(d)+'\n')
writeFileSync('examples/scene.json',JSON.stringify(scenes[0],null,2)+'\n')
console.log('Built',examples.length,'examples,',edits.length,'revisions, native decks and a',Buffer.byteLength(page),'byte offline lab')
