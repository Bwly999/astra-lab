// Post-hoc component induction for Fold books. Structural anti-unification
// preserves fact bindings. Source names are generic and have no target lookup.
import { compileBook } from './book.mjs'
import { check, parse, print } from './syntax.mjs'
import { visible } from './scene.mjs'
import { svg } from './svg.mjs'

const bytes=s=>new TextEncoder().encode(s).length
const keys=n=>Object.keys(n.attrs).sort()
const root=doc=>doc.roots.find(n=>n.tag!=='def')
const program=(defs,pages)=>{
  const prelude=print({data:{},roots:defs})
  return [prelude,...pages.map(p=>print(p))].join('\n---\n').trimStart()
}

// Symbolic inlining keeps {table.op.column} unchanged. Resolving expressions
// early would preserve a still picture but destroy the data editing behavior.
function inlined(doc) {
  const defs=new Map(doc.roots.filter(n=>n.tag==='def').map(n=>[n.args[0],n]))
  function visit(n,env) {
    const bind=v=>{
      if (!v.startsWith('$') || v.startsWith('$$')) return v
      check(env.has(v.slice(1)),'Free parameter '+v)
      return env.get(v.slice(1))
    }
    const args=n.args.map(bind)
    if (n.tag==='use') {
      const def=defs.get(args[0])
      check(def,'Only statically named components can be factored')
      const values=new Map(def.args.slice(1).map((k,i)=>[k,args[i+1]]))
      return visit(def.children[0],values)
    }
    const attrs=Object.fromEntries(Object.entries(n.attrs).map(([k,v])=>[k,bind(v)]))
    return {...n,args,attrs,children:n.children.map(c=>visit(c,env))}
  }
  return {data:doc.data,roots:[visit(root(doc),new Map())]}
}

// Equal keys imply the same element types, argument counts, named options,
// and ordered descendants. Equal, finite subtrees cannot contain one another.
function groups(pages) {
  const sets=new Map()
  let total=0
  function add(n) {
    check(++total<=1500,'Component search supports up to 1,500 expanded nodes')
    const shape=[n.tag,n.args.length,keys(n),n.tag==='use'?n.args[0]:null,n.children.map(add)]
    if (!['use','page','canvas'].includes(n.tag)) {
      const key=JSON.stringify(shape)
      if (!sets.has(key)) sets.set(key,[])
      sets.get(key).push(n)
    }
    return shape
  }
  for (const page of pages) add(root(page))
  return [...sets.values()].filter(g=>g.length>1)
}

// Follow-up heuristic. A single structural group can contain two identical
// motifs and one unrelated drawing with the same arity. Retain the original
// candidate, then try subsets that agree on at least one additional literal.
function subsets(group) {
  if (group.length<3) return [group]
  function collect(n,out=[]) {
    out.push(...n.args,...keys(n).map(k=>n.attrs[k]))
    for (const c of n.children) collect(c,out)
    return out
  }
  const fields=group.map(n=>collect(n))
  const seen=new Set(),choices=[group]
  for (let j=0;j<fields[0].length;j++) {
    const by=new Map()
    for (const [i,row] of fields.entries()) {
      if (!by.has(row[j])) by.set(row[j],[])
      by.get(row[j]).push(i)
    }
    for (const ids of by.values()) {
      if (ids.length<2 || ids.length===group.length) continue
      const key=ids.join(',')
      if (seen.has(key)) continue
      seen.add(key)
      choices.push(ids.map(i=>group[i]))
      if (choices.length>=32) return choices
    }
  }
  return choices
}

// Least general structural pattern for this occurrence set. Two positions
// share a parameter only if their full columns across occurrences agree.
function abstract(nodes,name) {
  const params=new Map()
  function unify(values) {
    if (values.every(v=>v===values[0])) return values[0]
    const key=JSON.stringify(values)
    if (!params.has(key)) params.set(key,{name:'p'+params.size,values})
    return '$'+params.get(key).name
  }
  function descend(group) {
    const first=group[0]
    const args=first.args.map((_,i)=>unify(group.map(n=>n.args[i])))
    const attrs=Object.fromEntries(keys(first).map(k=>[k,unify(group.map(n=>n.attrs[k]))]))
    const children=first.children.map((_,i)=>descend(group.map(n=>n.children[i])))
    return {tag:first.tag,args,attrs,children}
  }
  const body=descend(nodes),cols=[...params.values()]
  const def={tag:'def',args:[name,...cols.map(c=>c.name)],attrs:{},children:[body]}
  const calls=new Map(nodes.map((n,i)=>[n,{
    tag:'use',args:[name,...cols.map(c=>c.values[i])],attrs:{},children:[],
  }]))
  function replace(n) {
    return calls.get(n)||{...n,children:n.children.map(replace)}
  }
  return {def,replace}
}

function identical(reference,code) {
  const out=compileBook(code)
  check(reference.length===out.length,'Page count changed')
  for (const [i,{scene}] of out.entries()) {
    const before=reference[i].scene
    check(JSON.stringify(visible(scene))===JSON.stringify(visible(before)) &&
      svg(scene)===svg(before),'Visible output changed on page '+(i+1))
  }
}

export function factorBook(source,{cost=bytes,maxRules=8,maxCandidates=32,refine=true}={}) {
  check(typeof source==='string' && source.length<=80000,'Search accepts up to 80,000 characters')
  check(Number.isInteger(maxRules) && maxRules>=0 && maxRules<=16 &&
    Number.isInteger(maxCandidates) && maxCandidates>=1 && maxCandidates<=128,'Invalid search budget')
  const header=source.replace(/\r\n?/g,'\n').split(/^---[ \t]*$/m,1)[0]
  check(!header.trimStart().startsWith('<') && !/^@/m.test(header),
    'For search, use Fold syntax and put data in the corresponding page')
  const reference=compileBook(source)
  check(reference.every(p=>!p.source.trimStart().startsWith('<')),'Search expects Fold syntax')
  let pages=reference.map(p=>inlined(parse(p.source))),defs=[]
  const inline=program(defs,pages)
  check(inline.length<=100000,'Expanded manuscript too long for search')
  identical(reference,inline)
  const initial=cost(inline)
  let sourceText=inline,score=initial,tried=0,rejected=0
  const trace=[]
  for (let i=0;i<maxRules;i++) {
    const name='c'+i
    const seeds=groups(pages)
    const pool=refine?seeds.flatMap(subsets):seeds
    // Bound the shortlist before building whole-book candidates in memory.
    const options=pool.slice(0,128).map(group=>{
      const {def,replace}=abstract(group,name)
      const nextPages=pages.map(p=>({data:p.data,roots:[replace(root(p))]}))
      const nextDefs=[...defs,def],code=program(nextDefs,nextPages)
      return {group,def,nextPages,nextDefs,code}
    }).sort((a,b)=>a.code.length-b.code.length).slice(0,maxCandidates)
    for (const op of options) {op.score=cost(op.code); tried++}
    let found=false
    for (const op of options.sort((a,b)=>a.score-b.score)) {
      if (op.score>=score) break
      // A new call can exceed the parser's depth or expansion limit. Retain
      // the last good version and try the next profitable candidate.
      try { identical(reference,op.code) } catch {rejected++;continue}
      trace.push({name,element:op.group[0].tag,calls:op.group.length,params:op.def.args.length-1,
        before:score,after:op.score,definition:print({data:{},roots:[op.def]})})
      pages=op.nextPages
      defs=op.nextDefs
      sourceText=op.code
      score=op.score
      found=true
      break
    }
    if (!found) break
  }
  return {source:sourceText,inline,sourceCost:cost(source),initial,cost:score,tried,rejected,trace}
}
