// Post-freeze description-length sensitivity. No model calls or price claims.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { getEncoding } from 'js-tiktoken'
import { compileBook, compile, parse, print, visible, svg } from '../src/index.mjs'
import { size, tokenizer } from './tokens.mjs'

const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
const {guides,payloads}=JSON.parse(read('results/evidence.json'))
const runs=JSON.parse(read('results/runs.json')).cases
const holdout=Object.keys(payloads).filter(id=>id[0]==='H').map(id=>payloads[id])
const sum=xs=>xs.reduce((s,n)=>s+n,0)
const round=n=>+n.toFixed(5)
const compressed=s=>gzipSync(s,{level:9}).length
const alt=getEncoding('cl100k_base')
const lengths=s=>({...size(s),cl100k:alt.encode(s,[],[]).length})
const plus=(...xs)=>Object.fromEntries(Object.keys(xs[0]).map(k=>[k,sum(xs.map(x=>x[k]))]))
const cases={}
for (const method of ['objects','tuples','repeat','tags','fold','bound']) {
  const rows=holdout.map(({input,outputs})=>{
    const output=lengths(outputs[method]),prompt=lengths(guides[method]+'\n'+input)
    return {output,prompt,cold:plus(output,prompt)}
  })
  const totals=key=>plus(...rows.map(d=>d[key]))
  const output=totals('output'),prompt=totals('prompt'),cold=totals('cold')
  assert.equal(cold.tokens,sum(runs.filter(d=>d.id[0]==='H').map(d=>d.exact[method].coldTotal.tokens)))
  cases[method]={output,prompt,cold,gzipBatchBytes:compressed(holdout.map(p=>p.outputs[method]).join('\n'))}
}
const margins={}
for (const method of ['repeat','tags']) {
  const a=cases[method],b=cases.fold
  // At 1:1 weights compare equal-length attempts. No estimate of the actual
  // probability of success. For geometric retries, expected cost is C / p.
  const delta=a.cold.tokens-b.cold.tokens
  const charges=runs.filter(d=>d.id[0]==='H').map(d=>d.exact.fold.coldTotal.tokens)
  const weights=[0,.25,.5,1,2,4].map(inputWeight=>{
    const charge=c=>c.output.tokens+inputWeight*c.prompt.tokens
    return {inputWeight,base:charge(a),fold:charge(b),relativeSuccessNeeded:round(charge(b)/charge(a))}
  })
  margins[method]={delta,leastExtraAttempt:Math.min(...charges),greatestExtraAttempt:Math.max(...charges),
    neutralInputWeight:round((a.output.tokens-b.output.tokens)/(b.prompt.tokens-a.prompt.tokens)),weights}
}
// Source inventory. These are module sizes, not the independent costs of
// installing two systems. The codec imports geometry and scene functions.
const inventory={}
for (const [group,modules] of Object.entries({
  core:'syntax widths type geometry scene plots diagrams compiler',
  codec:'codec',svg:'svg',pptx:'zip pptx',reverse:'literal synthesize',book:'book',
})) {
  const source=modules.split(' ').map(m=>read('src/'+m+'.mjs')).join('')
  inventory[group]={modules,...size(source),gzip:compressed(source)}
}

// For this specific briefing all tables are local, and all calls have
// statically named direct parameters. Expand macros while preserving fact
// bindings. Recompile every resulting program as a hard equality check.
function inline(program) {
  const doc=parse(program)
  const defs=new Map(doc.roots.filter(n=>n.tag==='def').map(n=>[n.args[0],n]))
  function expand(n,env={}) {
    const bound=s=>s.startsWith('$')?env[s.slice(1)]:s
    const args=n.args.map(bound)
    if (n.tag==='use') {
      const d=defs.get(args[0])
      const subs=Object.fromEntries(d.args.slice(1).map((k,i)=>[k,args[i+1]]))
      return expand(d.children[0],subs)
    }
    const attrs=Object.fromEntries(Object.entries(n.attrs).map(([k,v])=>[k,bound(v)]))
    return {...n,args,attrs,children:n.children.map(c=>expand(c,env))}
  }
  doc.roots=[expand(doc.roots.find(n=>n.tag!=='def'))]
  return print(doc)
}
const shared=read('examples/research.book').trimEnd()
const pages=compileBook(shared)
const expanded=pages.map(p=>{
  const code=inline(p.source),s=compile(code)
  assert.deepEqual(visible(s),visible(p.scene))
  assert.equal(svg(s),svg(p.scene))
  return code
})
const flat='---\n'+expanded.join('\n---\n')
assert.deepEqual(compileBook(flat).map(p=>visible(p.scene)),pages.map(p=>visible(p.scene)))
const brief={pages:pages.length,shared:lengths(shared),inlined:lengths(flat),inlinedManuscript:flat}
const report={tokenizer,alternative:'cl100k_base',cases,margins,inventory,brief}
mkdirSync('artifacts',{recursive:true})
writeFileSync(process.argv[2]||'artifacts/sensitivity.json',JSON.stringify(report,null,2)+'\n')
console.table(Object.entries(cases).map(([method,x])=>({method,main:x.output.tokens,alternative:x.output.cl100k,
  cold:x.cold.tokens,coldAlt:x.cold.cl100k,gzip:x.gzipBatchBytes})))
console.log('Briefing with / without shared components',brief.shared,brief.inlined)
console.log('Core source',inventory.core)
console.log('Relative success required at 1:1 weights',margins.repeat.weights[3],margins.tags.weights[3])
