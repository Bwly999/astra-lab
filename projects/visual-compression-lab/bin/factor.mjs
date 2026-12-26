#!/usr/bin/env node
// Byte search has no dependencies. Token search uses the study estimator.
import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { factorBook } from '../src/factor.mjs'
const [input,flag,output,objective='bytes']=process.argv.slice(2)
const usage='node bin/factor.mjs input.book -o result.book [bytes|tokens]'
try {
  if (!input || flag!=='-o' || !output || resolve(input)===resolve(output) ||
    !['tokens','bytes'].includes(objective)) throw Error(usage)
  let cost
  if (objective==='tokens') {
    const { size }=await import('../research/tokens.mjs')
    cost=s=>size(s).tokens
  }
  const manuscript=readFileSync(input,'utf8').trimEnd()
  const result=factorBook(manuscript,{cost})
  console.table(result.trace.map(({definition,...item})=>item))
  console.log(objective,'· original',result.sourceCost,'· inline',result.initial,'· inferred',result.cost)
  if (result.cost>result.sourceCost) console.log('The authored source is shorter. Keep it if length is your goal.')
  writeFileSync(output,result.source+'\n')
} catch (e) {
  console.error(e.message)
  process.exitCode=1
}
