#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
import { compile, compileBook, parse, print, svg, pptx } from '../src/index.mjs'

const usage='Usage: node bin/fold.mjs input.fold|input.book [more.fold ...] -o output.{pptx,svg,json,fold,tags} [--data tables.json] [--strict]'
function main(args) {
  if (args.includes('--help') || !args.length) return console.log(usage)
  function take(flag) {
    const i=args.indexOf(flag)
    if (i===-1) return undefined
    if (!args[i+1]) throw new Error('Missing value for '+flag)
    return args.splice(i,2)[1]
  }
  const out=take('-o'), data=take('--data')
  const strict=args.includes('--strict')
  if (strict) args.splice(args.indexOf('--strict'),1)
  if (!out || !args.length || args.includes(out)) throw new Error(usage)
  const fmt=extname(out).slice(1).toLowerCase()
  if (fmt!=='pptx' && args.length!==1) throw new Error('Multiple inputs require a PPTX destination')
  const bindings=data?JSON.parse(readFileSync(data,'utf8')):undefined
  const sources=args.map(file=>readFileSync(file==='-'?0:file,'utf8'))
  const scenes=sources.flatMap((s,i)=>{
    const isBook=extname(args[i]).toLowerCase()==='.book'
    if (isBook && fmt!=='pptx') throw new Error('A .book input needs a .pptx destination')
    const pages=isBook?compileBook(s,bindings):[{scene:compile(s,bindings),locate:n=>n}]
    return pages.map(({scene,locate})=>{
      for (const issue of scene.issues)
        console.error(args[i]+' · '+issue.kind+' at line '+locate(issue.line)+' · '+issue.detail)
      if (strict && scene.issues.length) throw new Error('Strict export stopped on diagnostics')
      return scene
    })
  })
  let result
  if (fmt==='pptx') result=pptx(scenes)
  else if (fmt==='svg') result=svg(scenes[0])
  else if (fmt==='json') result=JSON.stringify(scenes[0],null,2)+'\n'
  else if (['fold','tags'].includes(fmt)) result=print(parse(sources[0],bindings),fmt)+'\n'
  else throw new Error(usage)
  writeFileSync(out,result)
  console.log(out+' · '+scenes.length+' slide(s) · '+scenes.reduce((s,c)=>s+c.marks.length,0)+' primitives')
}
try { main(process.argv.slice(2)) }
catch (e) { console.error(e.message); process.exitCode=1 }
