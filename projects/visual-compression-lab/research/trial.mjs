// Local harness for future independent authors. No model or network calls.
// Pass only programs you intend to evaluate. Nothing is persisted by this tool.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { tasks } from '../corpus/all.mjs'
import { prompt } from '../corpus/brief.mjs'
import { guides } from './guides.mjs'
import { size,tokenizer } from './tokens.mjs'
import { compile,visible } from '../src/index.mjs'
import { decode } from '../src/codec.mjs'
import { assess } from './contracts.mjs'

const formats=['fold','tags','bound','objects','tuples','repeat']
export function trial(id,format,answers=[]) {
  const d=tasks.find(d=>d.id===id)
  if (!d || !formats.includes(format))
    throw Error('Use an ID from D01–D16 or H01–H12 and '+formats.join(', '))
  const text=guides[format]+'\n'+prompt(d.contract)
  if (!answers.length) return text
  const input=size(text)
  const target=visible(compile(d.source))
  const logs=[]
  for (const answer of answers) {
    const row={attempt:logs.length+1,input,output:size(answer),decoded:false,exact:false}
    logs.push(row)
    try {
      if (answer.length>100000) throw Error('Program exceeds trial limit')
      let scene
      if (['objects','tuples','repeat'].includes(format)) {
        scene=decode(answer,format)
      } else {
        if ((format==='tags')!==answer.trimStart().startsWith('<')) throw Error('Wrong syntax')
        scene=compile(answer,format==='bound'?d.contract.tables:undefined)
        const result=assess(scene,d.contract)
        row.contractPass=result.pass
        row.issues=result.quality.problems.length+result.relations.failures.length+
          result.facts.missing.length+result.facts.extra.length
      }
      row.exact=isDeepStrictEqual(visible(scene),target)
      row.decoded=true
    } catch (e) {row.error=e.message.slice(0,140)}
  }
  return {id,format,tokenizer,policy:'Fresh format guide and brief per attempt, no feedback context',
    firstExact:logs.find(r=>r.exact)?.attempt??null,
    totalEstimatedTokens:logs.reduce((s,r)=>s+r.input.tokens+r.output.tokens,0),logs}
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [id,format,...files]=process.argv.slice(2)
  const result=trial(id,format,files.map(f=>readFileSync(f,'utf8')))
  console.log(typeof result==='string'?result:JSON.stringify(result,null,2))
}
