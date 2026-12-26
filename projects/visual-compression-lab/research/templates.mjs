// A strong, deliberately favorable installed-template baseline. The catalog
// comes only from development ASTs, with all table cells and prose removed.
// The host supplies the same downstream graphics compiler as for Fold.
import Mustache from 'mustache'
import { parse, print, dataString } from '../src/syntax.mjs'
import { compile } from '../src/compiler.mjs'
import { development } from '../corpus/development.mjs'

function parameterize(source) {
  const doc=parse(source),params=[],tables=doc.data
  const hole=s=>{params.push(s); return '{{{p'+(params.length-1)+'}}}'}
  let supported=true
  function visit(n) {
    if (n.tag==='draw') supported=false
    if (['page','note','stat'].includes(n.tag)) n.args=n.args.map(hole)
    if (n.tag==='use') n.args=n.args.map((v,i)=>i && !v.startsWith('@')?hole(v):v)
    if (n.tag==='page') n.attrs.style??='top'
    n.attrs=Object.fromEntries(Object.keys(n.attrs).sort().map(k=>[k,n.attrs[k]]))
    for (const key of Object.keys(n.attrs)) {
      if (!['gap','pad'].includes(key) && !n.attrs[key].startsWith('$')) n.attrs[key]=hole(n.attrs[key])
    }
    n.children.forEach(visit)
  }
  doc.roots.forEach(visit)
  doc.data={}
  return supported ? {template:print(doc),params,tables} : null
}
export const catalogue=[...new Set(development.map(d=>parameterize(d.source)?.template).filter(Boolean))]
export function templateCode(source,bound=false) {
  const p=parameterize(source)
  if (!p) return null
  const id=catalogue.indexOf(p.template)
  if (id===-1) return null
  const data=Object.entries(p.tables)
  const values=data.map(([key,rows])=>'@'+key+' '+dataString(rows)).join('\n')
  return JSON.stringify([id,...(bound?[]:[values]),...p.params])
}
export function decodeTemplate(code,external) {
  const [id,...values]=JSON.parse(code)
  const tables=external?'':values.shift()+'\n'
  const params=Object.fromEntries(values.map((v,i)=>['p'+i,JSON.stringify(v)]))
  return compile(tables+Mustache.render(catalogue[id],params),external)
}
