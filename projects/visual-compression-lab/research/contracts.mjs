// An observer of visible marks. Provenance identifies which marks to inspect.
// It never supplies expected coordinates, values, labels, or edge endpoints.
import { contrast, textBounds, collisions } from '../src/scene.mjs'
const clean=s=>String(s).replace(/\s+/gu,' ').trim()
const near=(a,b,e=.09)=>Number.isFinite(a+b) && Math.abs(a-b)<=e
const cx=m=>m.x+m.w/2
const cy=m=>m.y+m.h/2
const contains=(m,x,y)=>x>=m.x-.1 && x<=m.x+m.w+.1 && y>=m.y-.1 && y<=m.y+m.h+.1
const norm=s=>String(s)==='?'?'n/a':String(s)

export function expectedText(c) {
  const expected=[c.section,c.title,c.source,...c.copy]
  for (const spec of c.views) {
    const {kind,data,caption,unit=''}=spec,rows=c.tables[data]
    if (caption) expected.push(caption)
    if (kind==='flow') expected.push(...new Set(rows.flat()))
    else if (kind==='steps') rows.forEach((r,i)=>expected.push(String(i+1).padStart(2,'0'),...r))
    else if (['table','time'].includes(kind)) expected.push(...rows.flat())
    else if (kind==='matrix') rows.forEach((r,i)=>r.forEach((v,j)=>expected.push(v+(i&&j?unit:''))))
    else rows.forEach(([name,...values])=>expected.push(name,...values.map(v=>v==='?'?'n/a':v+unit)))
  }
  return expected.map(clean)
}
function cover(wanted,observed) {
  const remains=[...observed],missing=[]
  for (const s of wanted) {
    const index=remains.indexOf(s)
    if (index===-1) missing.push(s)
    else remains.splice(index,1)
  }
  return {expected:wanted.length,matched:wanted.length-missing.length,missing,extra:remains}
}

function inspectPlot(spec,rows,by,test,region) {
  const kind=spec.kind,unit=spec.unit||''
  const labels=by('category'),values=by('number')
  const nums=rows.flatMap(r=>r.slice(1)).filter(s=>s!=='?').map(Number)
  const bars=kind.startsWith('bar'), trend=kind.startsWith('line')
  let lo=spec.min??Math.min(...nums,...(bars?[0]:[]))
  let hi=spec.max??Math.max(...nums,...(bars?[0]:[]))
  if (lo===hi) {if (!bars) lo-=1;hi+=1}
  const prop=v=>(+v-lo)/(hi-lo)
  for (const [i,[name,...samples]] of rows.entries()) {
    const label=labels[i]
    const cells=values.slice(i*samples.length,(i+1)*samples.length)
    test(label && clean(label.value)===clean(name) && cells.length===samples.length &&
      samples.every((s,j)=>clean(cells[j].value)===clean(s==='?'?'n/a':norm(s)+unit)),
      'pair row '+(i+1)+' labels with values')
    if (i) test(!!label && !!labels[i-1] && (trend?cx(label)>cx(labels[i-1]):cy(label)>cy(labels[i-1])),'row order')
    if (spec.hot) test(!!label && label.fill!==labels[spec.hot===1?1:0]?.fill === (i===spec.hot-1),
      'categorical highlight '+(i+1))
    if (!trend) {
      const rail=by('rail')[i]
      if (!test(!!label && !!rail && cells.length===samples.length,'row rail exists')) continue
      const left=bars?rail.x:rail.xy[0],right=bars?rail.x+rail.w:rail.xy[2]
      const y=bars?cy(rail):rail.xy[1]
      test(near(y,cy(label)) && cells.every((c,j)=>near(cy(c),y) && c.x>right &&
        (!j || c.x>cells[j-1].x)) && label.x+label.w<=left,'columns align with evidence')
      const x=v=>left+prop(v)*(right-left)
      const a=x(samples[0]),z=x(samples.at(-1))
      if (bars) {
        const base=by('baseline')[0]
        test(base && near(base.xy[0],x(0)) && near(base.xy[2],x(0)),'zero baseline')
        if (+samples[0]===0) test(by('zero').some(m=>near(m.xy[0],x(0)) && near((m.xy[1]+m.xy[3])/2,y)),'zero mark')
        else test(by('bar').some(m=>near(cy(m),y) && near(m.x,Math.min(x(0),a)) &&
          near(m.x+m.w,Math.max(x(0),a))),'signed length for '+name)
        if (kind.endsWith('+dot')) test(by('point').some(m=>near(cx(m),a) && near(cy(m),y)),'endpoint for '+name)
      } else {
        const span=by('span')[i]
        test(span && near(span.xy[0],a) && near(span.xy[2],z) && near(span.xy[1],y) && near(span.xy[3],y),'interval endpoints')
        if (kind==='pair') {
          const start=by('start')[i],end=by('end')[i],hole=by('hole')[i]
          test(start && end && hole && near(cx(start),a) && near(cx(hole),a) && near(cx(end),z) &&
            near(cy(start),y) && near(cy(end),y) && hole.w<start.w,'open-to-solid orientation')
        } else {
          const point=by('point')[i]||by('center')[i]
          test(point && near(point.xy?point.xy[0]:cx(point),x(samples[1])) &&
            (point.xy?near((point.xy[1]+point.xy[3])/2,y):near(cy(point),y)),
            'center location for '+name)
          test([a,z].every(q=>by('cap').some(c=>near(c.xy[0],q) && near((c.xy[1]+c.xy[3])/2,y))),'whiskers')
        }
      }
    }
  }
  if (trend) {
    const guides=by('guide'),points=by('point'),segments=by('segment')
    if (!test(guides.length>=2 && labels.length===rows.length,'trend axis and labels')) return
    const ys=guides.map(m=>m.xy[1]), bottom=Math.max(...ys), top=Math.min(...ys)
    const expected=rows.map((r,i)=>r[1]==='?'?null:[cx(labels[i]),bottom-prop(r[1])*(bottom-top)])
    let count=0
    for (const [i,q] of expected.entries()) {
      test(near(cx(labels[i]),region.x+(i+.5)*region.w/rows.length),'ordinal sample alignment')
      test(values[i] && Math.abs(cx(labels[i])-cx(values[i]))<region.w/rows.length/2,'sample and value share lane')
      if (!q) {
        test(!points.some(p=>near(cx(p),cx(labels[i]))),'no point for missing value')
        continue
      }
      if (kind.endsWith('+dot') || i===spec.hot-1)
        test(points.some(p=>near(cx(p),q[0]) && near(cy(p),q[1])),'numeric position '+i)
      if (i && expected[i-1]) {
        count++
        test(segments.some(s=>[...expected[i-1],...q].every((v,k)=>near(s.xy[k],v))),'adjacent segment '+i)
      }
    }
    test(segments.length===count,'no bridge over missing values')
  }
}
function inspectTable(spec,rows,by,test) {
  const cols=rows[0].length, entries=[...by('header'),...by('entry')], cell=by('cell')
  const shades=new Map()
  for (const [i,row] of rows.entries()) for (const [j,v] of row.entries()) {
    const a=entries[i*cols+j], unit=i && j && spec.kind==='matrix'?spec.unit||'':''
    test(a && clean(a.value)===clean(v+unit) && near(a.x,entries[j].x) &&
      near(cy(a),cy(entries[i*cols])) && (!i || cy(a)>cy(entries[(i-1)*cols+j])) &&
      (!j || a.x>entries[i*cols+j-1].x),'cell '+i+','+j)
    if (i && j && spec.kind==='matrix') {
      const b=cell[(i-1)*(cols-1)+j-1]
      test(b && a && contains(b,cx(a),cy(a)) && contrast(b.fill,a.fill)>=4.5,'legible cell '+i+','+j)
      if (b) {
        if (shades.has(+v)) test(shades.get(+v)===b.fill,'identical values share shade')
        shades.set(+v,b.fill)
      }
    }
  }
  if (shades.size>1) {
    const values=[...shades.keys()].sort((a,b)=>a-b)
    const rgb=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16))
    const origin=rgb(shades.get(values[0]))
    const distance=c=>Math.hypot(...rgb(c).map((v,i)=>v-origin[i]))
    test(values.slice(1).every((v,i)=>distance(shades.get(v))>distance(shades.get(values[i]))),
      'monotonic intensity')
  }
  if (spec.hot) {
    const highlight=by('selection')[0]
    test(highlight && entries[spec.hot*cols] && near(cy(highlight),cy(entries[spec.hot*cols])),'correct selected row')
  }
}
function inspectFlow(spec,edges,by,test) {
  const nodes=by('vertex'),labels=by('vertex-label'),arrows=by('arrow'),paths=by('edge')
  const mapping=new Map()
  for (const m of labels) {
    const candidates=nodes.filter(node=>contains(node,cx(m),cy(m)))
    test(candidates.length===1,'label belongs to exactly one node')
    if (candidates.length===1) mapping.set(clean(m.value),candidates[0])
  }
  test(paths.length===arrows.length && paths.length===edges.length,'directed edge count')
  for (const [from,to] of edges) {
    const a=mapping.get(clean(from)),b=mapping.get(clean(to))
    test(a && b && paths.some(({xy})=>near(xy[0],a.x+a.w) && contains(a,xy[0],xy[1]) &&
      arrows.some(({xy:q})=>{
        if (!contains(b,q[0],q[1]) || q[0]<=xy[0]) return false
        const left=near(q[0],b.x) && near(q[1],xy.at(-1)) &&
          q[0]>q[2] && xy.at(-2)<b.x && xy.at(-2)>=q[2]-.1
        const top=near(q[1],b.y) && near(q[0],xy.at(-2)) &&
          q[1]>q[3] && xy.at(-1)<b.y && xy.at(-1)>=q[3]-.1
        return left || top
      })),
    'edge '+from+' → '+to)
  }
  if (spec.hot) {
    const m=mapping.get(clean(spec.hot))
    test(m && nodes.filter(q=>q.fill===m.fill).length===1,'focus color isolates vertex')
  }
}
function inspectSequence(spec,rows,by,test) {
  const items=by('event'), headings=by('event-title'), bodies=by('event-copy')
  const timed=spec.kind==='time'
  test(items.length===rows.length,'sequence length')
  for (const [i,r] of rows.entries()) {
    const node=items[i],date=by(timed?'date':'ordinal')[i],title=headings[i],body=bodies[i]
    test(node && date && title && body && clean(title.value)===clean(r.at(-2)) &&
      clean(body.value)===clean(r.at(-1)) && clean(date.value)===(timed?clean(r[0]):String(i+1).padStart(2,'0')) &&
      title.x<=cx(node) && cx(node)<title.x+title.w && date.x<=cx(node) && cx(node)<date.x+date.w &&
      (!i || cx(node)>cx(items[i-1])),'ordered stage '+i)
    if (timed) test(node && by('stem')[i] && near(by('stem')[i].xy[0],cx(node)) &&
      (cy(date)<cy(node))===(i%2===0),'alternating date '+i)
    else if (i) {
      const edge=by('edge')[i-1],arrow=by('arrow')[i-1]
      test(node && edge && arrow && edge.xy[0]>cx(items[i-1]) && arrow.xy[0]<node.x &&
        arrow.xy[0]>arrow.xy[2] && near(edge.xy[1],cy(node)),'step arrow '+i)
    }
    if (spec.hot) test(node && (node.fill===items[spec.hot-1].fill)===(i===spec.hot-1),'focus stage')
  }
}
export function assess(scene,contract) {
  const {marks,meta,regions}=scene
  const texts=marks.filter(m=>m.type==='text')
  const facts=cover(expectedText(contract),texts.map(m=>clean(m.value)))
  const failures=[]
  let tests=0
  const test=(ok,why)=>{tests++;if (!ok) failures.push(why);return Boolean(ok)}
  const views=regions.filter(r=>['plot','flow','matrix','steps','time','table'].includes(r.tag))
  test(views.length===contract.views.length,'view count')
  for (const [i,spec] of contract.views.entries()) {
    const b=views[i]
    if (!test(b,'required region '+i)) continue
    const by=role=>marks.slice(b.start,b.end).filter((_,j)=>meta[b.start+j].role===role)
    const rows=contract.tables[spec.data]
    if (spec.caption) test(clean(by('caption')[0]?.value)===clean(spec.caption),'view caption')
    if (spec.kind==='flow') inspectFlow(spec,rows,by,test)
    else if (['time','steps'].includes(spec.kind)) inspectSequence(spec,rows,by,test)
    else if (['table','matrix'].includes(spec.kind)) inspectTable(spec,rows,by,test)
    else inspectPlot(spec,rows,by,test,b)
  }
  const by=role=>marks.filter((_,i)=>meta[i].role===role)
  const title=by('title')[0]
  test(title && clean(title.value)===clean(contract.title) && title.size>=35,'title hierarchy')
  test(by('masthead').length===(contract.style==='band'||contract.style==='side'?1:0),'header block')
  if (contract.style==='side') test(title && title.x<100 && title.w<460 && views.every(r=>r.x>445),'sidebar composition')
  if (views.length>1 && contract.composition.includes('one row'))
    test(views.every((v,i)=>near(v.y,views[0].y) && (!i || v.x>=views[i-1].x+views[i-1].w-.01)),'one row')
  if (views.length>1 && contract.composition.includes('equally wide'))
    test(views.every(v=>near(v.w,views[0].w)),'equal width')
  if (/statistic.*on the right/i.test(contract.composition)) test(by('stat')[0]?.x>720,'right statistic')
  if (contract.composition.includes('Left statistic')) test(by('stat')[0]?.x<200,'left statistic')
  if (regions.some(r=>r.tag==='draw')) {
    test(by('polygon').length>=2 && by('wire').length>=1,'custom silhouette and contours')
    test(by('annotation').length>=2,'drawn annotations')
    if (contract.composition.includes('geological')) {
      const labels=by('annotation').slice(0,3)
      test(labels.length===3 && labels.every((m,i)=>m.x>980 && (!i || m.y>labels[i-1].y)),'strata order')
    }
  }
  const quality=inspectQuality(scene)
  return {facts,relations:{tests,passed:tests-failures.length,failures},quality,
    pass:!facts.missing.length && !facts.extra.length && !failures.length && !quality.problems.length}
}
export function inspectQuality(scene) {
  const {marks}=scene
  const sizes=[],problems=scene.issues.filter(i=>i.kind!=='collision').map(i=>i.kind+': '+i.detail)
  const hits=collisions(scene)
  const contrastValues=[]
  marks.forEach((m,i)=>{
    if (m.type!=='text') return
    sizes.push(m.size)
    for (const b of textBounds(m)) if (b.x<-.1 || b.y<-.1 || b.x+b.w>1440.1 || b.y+b.h>810.1)
      problems.push('Estimated ink outside page at '+i)
    // Center sample of the most recent rectangle or ellipse. Polygon/line
    // occlusion and complex backgrounds require actual raster inspection.
    let bg=scene.paper
    for (let j=i-1;j>=0;j--) if (['rect','oval'].includes(marks[j].type) &&
      contains(marks[j],cx(m),cy(m))) {bg=marks[j].fill;break}
    const ratio=contrast(bg,m.fill)
    contrastValues.push(ratio)
    if (ratio<3) problems.push('Contrast below 3 at '+i)
  })
  if (hits.length) problems.push(hits.length+' estimated collisions')
  if (Math.min(...sizes)<17.9) problems.push('Text smaller than 12 pt')
  return {texts:sizes.length,shapes:marks.length-sizes.length,minPt:+(Math.min(...sizes)*2/3).toFixed(2),
    minContrast:+Math.min(...contrastValues).toFixed(2),collisions:hits.length,
    overflow:scene.issues.filter(i=>i.kind==='overflow').length,problems}
}
