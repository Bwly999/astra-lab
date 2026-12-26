// First application of the frozen runtime to the committed seed. Never writes
// files unless redirected by the caller. Record failures without short-circuiting.
import { readFileSync } from 'node:fs'
import { compile, visible, svg, parse, print } from '../src/index.mjs'
import { encode,decode } from '../src/codec.mjs'
import { assess } from './contracts.mjs'
import { holdout } from '../corpus/holdout.mjs'
import { size } from './tokens.mjs'
import { isDeepStrictEqual } from 'node:util'

const {seed,freeze}=JSON.parse(readFileSync('corpus/seed.json','utf8'))
function check(d,full=false) {
  try {
    const s=compile(d.source), result=assess(s,d.contract)
    if (!full) return result.pass ? null : [...result.facts.missing,...result.facts.extra,
      ...result.relations.failures,...result.quality.problems]
    const modes=['objects','tuples','repeat']
    const alternatives=modes.map(k=>[k,encode(s,k)])
    const exact=alternatives.every(([k,str])=>isDeepStrictEqual(decode(str,k),visible(s)) &&
      svg(decode(str,k))===svg(s)) && svg(compile(print(parse(d.source),'tags')))===svg(s)
    return {id:d.id,exact,...result,tokens:Object.fromEntries([...alternatives,['fold',d.source]].map(([k,v])=>[k,size(v).tokens]))}
  } catch(e) {return full?{id:d.id,pass:false,error:e.message}:[e.message]}
}
const first=holdout(seed).map(d=>check(d,true))
const sensitivity={}
for (let k=1;k<=100;k++) {
  const seedK=(seed+Math.imul(k,2654435761))>>>0
  for (const d of holdout(seedK)) {
    const row=sensitivity[d.id]??={total:0,passed:0,errors:{}}
    row.total++
    const reasons=check(d)
    if (!reasons) row.passed++
    else for (const reason of new Set(reasons)) row.errors[reason]=(row.errors[reason]||0)+1
  }
}
console.log(JSON.stringify({seed,freeze,first,sensitivity},null,2))
