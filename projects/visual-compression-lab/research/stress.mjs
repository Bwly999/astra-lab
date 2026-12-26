// Post-hoc challenges. Deliberately test conditions beyond the designed split.
import { compile } from '../src/index.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { inspectQuality } from './contracts.mjs'
const rows=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(' | ')
const plot=(data,body)=>'@a '+data+'\npage press TEST "Stress test" Simulation\n  '+body
const cases=[
  ['long word',plot('A 1 | B 2','stat 2 '+('W'.repeat(220))),'diagnostic'],
  ['compressed rows',plot(rows(30,i=>'K'+i+' '+(i+1)),'plot bar @a'),'diagnostic'],
  ['illegal scale',plot('A -3 | B 7','plot bar @a min=1'),'rejection'],
  ['lost series',plot('A ? | B ? | C ?','plot line+dot @a'),'rejection'],
  ['overlapping pair',plot('A 35 35 | B 2 98','plot pair @a min=0 max=100'),'manual: duplicate endpoints coincide'],
  ['directed cycle',plot('A B | B A','flow @a'),'rejection'],
  ['deep graph',plot(rows(20,i=>'V'+i+' V'+(i+1)),'flow @a'),'rejection'],
  ['flat series',plot('A 9 | B 9 | C 9','plot line+dot @a'),'accepted'],
  ['inconsistent claim','@a A 9 | B 10\npage linen TEST "A ranks first" Simulation\n  plot bar @a','manual: headline contradicts values'],
  ['hidden text','canvas press\n  draw 1440 810\n    text 230 195 830 95 40 left ink Hidden\n    rect 100 100 1220 580 paper','manual: later rectangle occludes text'],
  ['decorative crossing','canvas press\n  draw 1440 810\n    wire ink 4 70 80 1200 690\n    wire warn 5 70 690 1200 80','manual: crossing geometry'],
]
const result=cases.map(([caseName,source,intent])=>{
  try {
    const scene=compile(source)
    const q=inspectQuality(scene)
    return {caseName,intent,source,outcome:q.problems.length?'diagnostic':'accepted',
      problems:q.problems.slice(0,3),problemCount:q.problems.length}
  } catch (e) {return {caseName,intent,source,outcome:'rejection',reason:e.message}}
})
console.table(result.map(({caseName,intent,outcome})=>({caseName,intent,outcome})))
mkdirSync('artifacts',{recursive:true})
writeFileSync(process.argv[2]||'artifacts/stress.json',JSON.stringify(result,null,2)+'\n')
