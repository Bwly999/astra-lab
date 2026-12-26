import { dataString, parse, print } from '../src/syntax.mjs'

// The public task is independent of surface notation. Programs live beside it
// to make the direction of generation and all hand-written choices inspectable.
export function task(id,title,section,source,theme,tables,views,copy,composition,body,style='top',defs='') {
  const data=Object.fromEntries(Object.entries(tables).map(([key,rows])=>[key,rows.map(r=>r.map(String))]))
  const contract={section,title,source,theme,style,tables:data,views,copy,composition}
  const lines=Object.entries(data).map(([k,rows])=>'@'+k+' '+dataString(rows))
  if (defs) lines.push(defs)
  lines.push('page '+theme+' '+[section,title,source].map(v=>JSON.stringify(v)).join(' ')+(style==='top'?'':' style='+style))
  for (const line of body.split('\n')) lines.push('  '+line)
  return {id,contract,source:print(parse(lines.join('\n')))}
}
export function view(kind,data='a',props={}) { return {kind,data,...props} }
export function prompt(contract) {
  return 'Draw a 16:9 slide. Keep each string, observation, unit, edge and design constraint. Number rows from 1. '+
    'Use the indicated colors and composition. Return only the program.\n'+JSON.stringify(contract)
}
