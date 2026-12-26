import { mkdirSync,writeFileSync } from 'node:fs'
import { compile, svg, pptx, parse, print } from '../src/index.mjs'
import { development } from '../corpus/development.mjs'

export function render(set,dir) {
  mkdirSync(dir,{recursive:true})
  const scenes=[]
  for (const d of set) {
    const s=compile(d.source)
    writeFileSync(dir+'/'+d.id+'.fold',d.source+'\n')
    writeFileSync(dir+'/'+d.id+'.tags',print(parse(d.source),'tags')+'\n')
    writeFileSync(dir+'/'+d.id+'.json',JSON.stringify(s))
    writeFileSync(dir+'/'+d.id+'.svg',svg(s,{interactive:true}))
    scenes.push(s)
    if (s.issues.length) console.log(d.id,s.issues)
  }
  writeFileSync(dir+'/gallery.pptx',pptx(scenes))
}
if (process.argv[1]?.endsWith('/render.mjs')) render(development,'artifacts/dev')
