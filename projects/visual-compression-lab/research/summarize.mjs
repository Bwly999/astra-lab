const round=n=>+n.toFixed(4)
const sum=xs=>xs.reduce((a,b)=>a+b,0)
function median(xs) {
  const v=[...xs].sort((a,b)=>a-b)
  if (!v.length) return null
  return round((v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2)
}
function totals(rows) {
  return Object.fromEntries(['chars','bytes','tokens'].map(k=>[k,sum(rows.map(r=>r[k]))]))
}
function paired(rows,baseline,method='fold',different=false) {
  const get=d=>different?d.different?.engine===baseline?d.different:null:d.exact[baseline]
  const set=rows.filter(d=>get(d) && d.exact[method])
  if (!set.length) return null
  function compare(field) {
    const base=set.map(d=>get(d)[field]),proposed=set.map(d=>d.exact[method][field])
    const a=totals(base),b=totals(proposed)
    return {base:a,proposed:b,tokenRatio:round(a.tokens/b.tokens),
      medianPairedRatio:median(base.map((v,i)=>v.tokens/proposed[i].tokens)),
      shorter:set.filter(d=>d.exact[method][field].tokens<get(d)[field].tokens).length}
  }
  return {n:set.length,ids:set.map(d=>d.id),
    output:compare('output'),warm:compare('warmTotal'),cold:compare('coldTotal'),
    medianDecodeSvgMs:median(set.map(d=>get(d).decodeSvgMs)),
    medianMethodMs:median(set.map(d=>d.exact[method].decodeSvgMs))}
}
export function summarize(cases,config) {
  const report={}
  for (const split of ['D','H','R','DH']) {
    const rows=cases.filter(r=>split.includes(r.id[0]))
    const s=report[split]={n:rows.length,input:totals(rows.map(r=>r.input)),pairs:{}}
    if (split==='R') {
      for (const m of ['synthesis','literal']) for (const base of ['objects','tuples','repeat'])
        s.pairs[m+'Vs'+base]=paired(rows,base,m)
      continue
    }
    for (const k of ['objects','tuples','repeat','tags','template','bound']) s.pairs[k]=paired(rows,k)
    s.pairs.withBindings=paired(rows,'templateBound','bound')
    s.pairs.vega=paired(rows,'vega-lite','fold',true)
    s.pairs.dot=paired(rows,'dot','fold',true)
    s.passed=rows.filter(d=>d.check.pass).length
    s.facts=sum(rows.map(d=>d.check.facts.expected))
    s.factsMatched=sum(rows.map(d=>d.check.facts.matched))
    s.relations=sum(rows.map(d=>d.check.relations.tests))
    s.relationsPassed=sum(rows.map(d=>d.check.relations.passed))
    s.minPt=Math.min(...rows.map(d=>d.check.quality.minPt))
    s.minContrast=Math.min(...rows.map(d=>d.check.quality.minContrast))
    s.collisions=sum(rows.map(d=>d.check.quality.collisions))
    s.overflow=sum(rows.map(d=>d.check.quality.overflow))
    s.medianPptxMs=median(rows.map(d=>d.pptx.exportMs))
    s.medianFoldMs=median(rows.map(d=>d.exact.fold.decodeSvgMs))
    s.once={}
    for (const fmt of ['objects','tuples','repeat','tags','fold','bound']) {
      const batch=totals(rows.map(d=>d.exact[fmt].warmTotal))
      s.once[fmt]=batch.tokens+config.guideSizes[fmt].tokens
    }
  }
  return report
}
