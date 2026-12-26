// Existing-grammar controls. Rendered by the real engines. These are semantic
// comparisons, because their layout, fit and apparent hierarchy can differ.
import { execFileSync } from 'node:child_process'
import { compile as vlCompile } from 'vega-lite'
import { parse as vegaParse, View } from 'vega'
import { expectedText } from './contracts.mjs'

const quoted=s=>JSON.stringify(s)
function dot(c,v,rows) {
  let body='digraph{rankdir=LR;label='+quoted([c.section,c.title,c.source].join('\n'))+';labelloc=t;node[shape=box];'
  if (v.kind==='flow') {
    for (const [a,b] of rows) body+=quoted(a)+'->'+quoted(b)+';'
    if (v.hot) body+=quoted(v.hot)+'[style=filled fillcolor=gold]'
  } else {
    for (let i=0;i<rows.length;i++) {
      const lines=v.kind==='steps'?[String(i+1).padStart(2,'0'),...rows[i]]:rows[i]
      body+=i+'[label='+quoted(lines.join('\n'))+(i+1===v.hot?' style=filled fillcolor=gold':'')+'];'
    }
    body+=rows.map((_,i)=>i).join('->')
  }
  return body+'}'
}
function chart(c,v,rows) {
  const ordinal={field:'k',type:'ordinal',sort:null,axis:{title:null,labelLimit:500,labelAngle:0}}
  const q=field=>({field,type:'quantitative',axis:null,...(v.min!==undefined?{scale:{domain:[v.min,v.max]}}:{})})
  const fill=v.hot?{color:{condition:{test:'datum.k==='+quoted(rows[v.hot-1][0]),value:'#b44a22'},value:'#166e77'}}:{}
  const common={width:900,height:430,title:{text:c.title,subtitle:[c.section,...(v.caption?[v.caption]:[]),c.source]}}
  if (v.kind==='matrix') {
    const [header,...body]=rows
    const values=body.flatMap(([k,...nums])=>nums.map((val,i)=>({k,d:header[i+1],v:+val})))
    return {...common,data:{values},transform:[{calculate:'datum.v+'+quoted(v.unit||''),as:'s'}],
      encoding:{x:{...ordinal,field:'d'},y:{...ordinal,axis:{title:header[0]}}},
      layer:[
        {mark:'rect',encoding:{color:{...q('v'),legend:null,scale:{range:['#fff','#508dbe']}}}},
        {mark:'text',encoding:{text:{field:'s'}}},
      ]}
  }
  const values=rows.map(([k,...nums])=>({k,...Object.fromEntries(
    nums.map((s,i)=>['vab'[i],s==='?'?null:+s]))}))
  const line=v.kind.startsWith('line'),bar=v.kind.startsWith('bar')
  const layer=[]
  const value=(key,offset)=>({mark:{type:'text',dy:offset},encoding:{x:q(key),text:{field:key+'s'}}})
  const keys=[...'vab'.slice(0,rows[0].length-1)]
  const transform=keys.map(key=>({calculate:'datum.'+key+'==null?"n/a":datum.'+key+'+'+quoted(v.unit||''),as:key+'s'}))
  if (line) {
    layer.push({mark:{type:'line',point:false},encoding:{y:q('v')}})
    if (v.kind.endsWith('+dot')) layer.push({mark:'circle',encoding:{y:q('v'),...fill}})
    transform.push({calculate:'datum.v==null?'+((v.min+v.max)/2 || 0)+':datum.v',as:'p'})
    layer.push({mark:{type:'text',dy:-13},encoding:{y:q('p'),text:{field:'vs'}}})
  } else if (bar) {
    layer.push({mark:'bar',encoding:{x:q('v'),...fill}})
    if (v.kind.endsWith('+dot')) layer.push({mark:'circle',encoding:{x:q('v')}})
    layer.push({mark:{type:'text',dx:22},encoding:{x:q('v'),text:{field:'vs'}}})
  } else {
    layer.push({mark:'rule',encoding:{x:q('v'),x2:{field:keys.at(-1)},...fill}})
    if (v.kind==='pair') layer.push({mark:'point',encoding:{x:q('v')}},{mark:'circle',encoding:{x:q('a')}})
    else layer.push({mark:'tick',encoding:{x:q('v')}},{mark:'tick',encoding:{x:q('b')}},
      {mark:'circle',encoding:{x:q('a')}})
    layer.push(...keys.map((k,i)=>value(k,i===1?17:-17)))
  }
  return {...common,data:{values},transform,encoding:line?{x:ordinal}:{y:ordinal},layer}
}
export function existingSource(contract) {
  const c=contract
  // One stand-alone view without an extra narrative block or custom draw layer.
  if (c.views.length!==1 || c.copy.length) return null
  const [v]=c.views,rows=c.tables[v.data]
  if (['flow','time','steps'].includes(v.kind)) return {engine:'dot',code:dot(c,v,rows)}
  if (v.kind==='table') return null
  return {engine:'vega-lite',code:JSON.stringify(chart(c,v,rows))}
}
export async function renderExisting({engine,code}) {
  if (engine==='dot') return execFileSync('dot',['-Tsvg'],{input:code,encoding:'utf8',timeout:5000})
  const spec=vlCompile(JSON.parse(code)).spec
  const view=new View(vegaParse(spec),{renderer:'none'})
  try { return await view.toSVG() }
  finally { view.finalize() }
}

const clean=s=>s.replace(/&(#x[\da-f]+|#\d+|quot|apos|amp|lt|gt);/gi,(_,e)=>
  e[0]==='#'?String.fromCodePoint(e[1]==='x'?parseInt(e.slice(2),16):+e.slice(1)):
    {quot:'"',apos:"'",amp:'&',lt:'<',gt:'>'}[e]).replace(/\s+/gu,' ').trim()

export function inspectExisting(c,engine,art) {
  const rawText=[...art.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
  const labels=rawText.flatMap(m=>{
    const spans=[...m[1].matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)]
    return spans.length?spans.map(s=>clean(s[1])):[clean(m[1])]
  })
  const expected=expectedText(c),missing=[]
  for (const item of expected) {
    const j=labels.indexOf(item)
    if (j>=0) labels.splice(j,1)
    else missing.push(item)
  }
  const v=c.views[0],rows=c.tables[v.data]
  let links=null
  if (engine==='dot') {
    const seen=[...art.matchAll(/<g[^>]+class="edge">\s*<title>([^<]+)<\/title>/g)].map(m=>clean(m[1]))
    const edges=v.kind==='flow'?rows:rows.slice(1).map((_,i)=>[i,i+1])
    links={expected:edges.length,matched:edges.filter(pair=>seen.includes(pair.join('->'))).length}
  } else {
    // Check the actual mark labels, pairing each literal with its category.
    // This is weaker than recovering geometric distances from a rendered scale.
    const marks=rawText.filter(m=>m[0].includes('aria-roledescription="text mark"')).map(m=>({
      key:clean(m[0].match(/aria-label="([^"]*)"/)?.[1]||'').split('; '),text:clean(m[1])
    }))
    const matrix=v.kind==='matrix'
    const pairs=(matrix?rows.slice(1):rows).flatMap(([k,...nums])=>nums.map((s,i)=>({
      key:'k: '+clean(k),column:matrix?'d: '+rows[0][i+1]:null,text:s==='?'?'n/a':clean(s+(v.unit||''))
    })))
    let matched=0
    for (const p of pairs) {
      const i=marks.findIndex(m=>m.key.includes(p.key) && (!p.column || m.key.includes(p.column)) && p.text===m.text)
      if (i>=0) { marks.splice(i,1);matched++ }
    }
    links={expected:pairs.length,matched}
    if (rows.some(r=>r[1]==='?') && v.kind.startsWith('line')) {
      const line=art.match(/<path [^>]*aria-roledescription="line mark"[^>]* d="([^"]*)"/)
      links.gapSubpaths=line?.[1].match(/M/g)?.length||0
    }
  }
  return {expected:expected.length,matched:expected.length-missing.length,missing,additionalLabels:labels.length,links}
}
