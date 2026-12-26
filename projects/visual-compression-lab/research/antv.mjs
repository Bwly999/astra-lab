// Post-freeze comparison against a dedicated infographic grammar, separate from
// the main benchmark. Only synthetic data, no icons or remote resources.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tasks } from '../corpus/all.mjs'
import { prompt } from '../corpus/brief.mjs'
import { expectedText } from './contracts.mjs'
import { size } from './tokens.mjs'

globalThis.fetch=async()=>{throw new Error('Network disabled for local renderer')}
const require=createRequire(import.meta.url)
const {parseSyntax}=require('@antv/infographic')
const {renderToString}=require('@antv/infographic/ssr')
const clean=s=>String(s).replace(/\s+/gu,' ').trim()
const guide='Write an AntV Infographic program for one chart, ordered sequence or directed graph. Include all labels, observations, title and source. Accept default styling.'
function program(c) {
  if (c.views.length!==1 || c.copy.length) return
  const [v]=c.views,rows=c.tables[v.data],kind=v.kind
  const heading='data\n  title '+c.title+'\n  desc '+[c.section,v.caption,c.source].filter(Boolean).join('   /   ')
  if (kind==='flow') return 'infographic relation-dagre-flow-lr-simple-circle-node\n'+heading+'\n  relations\n'+
    rows.map(r=>'    '+r.join(' -> ')).join('\n')
  if (kind==='time' || kind==='steps') {
    const type=kind==='time'?'sequence-timeline-simple':'sequence-steps-simple'
    return 'infographic '+type+'\n'+heading+'\n  sequences\n'+rows.map((r,i)=>{
      const label=kind==='time'?r[0]+'  '+r[1]:String(i+1).padStart(2,'0')+'  '+r[0]
      return '    - label '+label+'\n      desc '+r.at(-1)
    }).join('\n')
  }
  if (kind.startsWith('bar') && !v.unit) return 'infographic chart-bar-plain-text\n'+heading+
    '\n  values\n'+rows.map(r=>'    - label '+r[0]+'\n      value '+r[1]).join('\n')
}
function inspect(c,parsed,markup) {
  // Consume each expected substring once, longest first. This checks content
  // presence but cannot certify line wrapping, position or size.
  const wanted=expectedText(c).sort((a,b)=>b.length-a.length)
  let text=clean(markup.replace(/<defs[\s\S]*?<\/defs>/gi,' ').replace(/<[^>]+>/g,' '))
  const missing=[]
  for (const s of wanted) {
    if (text.includes(s)) text=text.replace(s,' ')
    else missing.push(s)
  }
  const [v]=c.views,rows=c.tables[v.data],items=parsed.options.data.items??parsed.options.data.values??parsed.options.data.sequences
  const matches=rows.filter(([a,b,...more],i)=>{
    if (v.kind==='flow') return parsed.options.data.relations.some(r=>r.from===a && r.to===b)
    if (v.kind.startsWith('bar')) return items[i]?.label===a && Number(items[i]?.value)===Number(b)
    const label=v.kind==='time'?a+' '+b:String(i+1).padStart(2,'0')+' '+a
    return clean(items[i]?.label)===label && clean(items[i]?.desc)===clean(more.at(-1)??b)
  }).length
  return {expected:wanted.length,missing,sourcePairs:rows.length,matchedPairs:matches}
}
const results=[]
for (const {id,contract,source} of tasks) {
  const code=program(contract)
  if (!code) continue
  const p=parseSyntax(code),input=prompt(contract)
  const entry={id,code,output:size(code),fold:size(source),input:size(input),coldInput:size(guide+'\n'+input)}
  try {
    if (p.errors.length) throw new Error('Parser rejected syntax')
    const times=[]
    let markup
    for (let i=-5;i<21;i++) {
      const start=performance.now()
      markup=await renderToString(code)
      if (i>=0) times.push(performance.now()-start)
    }
    entry.decodeSvgMs=+times.sort((a,b)=>a-b)[10].toFixed(4)
    entry.observer=inspect(contract,p,markup)
    if (contract.views[0].kind==='time') {
      const original=code.replace('sequence-timeline-simple','sequence-timeline-plain-text')
      entry.lossyProbe={code:original,output:size(original),
        observer:inspect(contract,parseSyntax(original),await renderToString(original))}
    }
    // The engine may emit remote font stylesheet instructions. The SVG is
    // inspected as a string only. Do not load it or redistribute its resources.
    entry.pass=!entry.observer.missing.length && entry.observer.sourcePairs===entry.observer.matchedPairs
  } catch (error) {
    entry.error=error.message.split('\n')[0].slice(0,150)
    entry.pass=false
  }
  results.push(entry)
  console.log(id,entry.pass,entry.output.tokens,entry.fold.tokens,entry.observer||entry.error)
}
mkdirSync('artifacts',{recursive:true})
writeFileSync(process.argv[2]||'artifacts/antv.json',JSON.stringify({guide,results},null,2)+'\n')
