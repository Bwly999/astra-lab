// Fold has two losslessly interchangeable surface syntaxes. Neither evaluates JS.
const slots = Object.freeze({
  page: 'theme section title source', canvas: 'theme',
  row: 'weights?', col: 'weights?', grid: 'columns', auto: '', panel: 'tone',
  plot: 'marks data', table: 'data', matrix: 'data', flow: 'data',
  steps: 'data', time: 'data', stat: 'value label body?', note: 'label body',
  draw: 'width height', repeat: 'count dx dy', rect: 'x y width height color', oval: 'x y width height color',
  poly: 'color points*', wire: 'color stroke points*',
  text: 'x y width height size align color value',
  def: 'name params*', use: 'name args*',
})
const options = {
  page: 'style', row: 'gap', col: 'gap', auto: 'gap', grid: 'gap', panel: 'pad',
  plot: 'unit hot min max caption', table: 'hot caption', matrix: 'unit caption',
  steps: 'hot caption', time: 'hot caption', flow: 'hot caption route', stat:'ink',
  text: 'bold font', note: 'ink', wire: '', rect: '', oval: '',
}
const identifier = /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/
const own = (o,k) => Object.hasOwn(o,k)

export function xml(value) {
  return String(value).replace(/[&<>"']/g, c=>({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;',
  })[c]).replace(/\n/g,'&#10;')
}
function unxml(value) {
  return value.replace(/&(amp|lt|gt|quot|apos|#10);/g, (_,k)=>({
    amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#10':'\n',
  })[k])
}
export function check(test, message, line=0) {
  if (!test) throw new Error((line ? 'Line '+line+' · ' : '')+message)
}
function safeString(s,line) {
  check(typeof s==='string' && !/[\x00-\x09\x0b-\x1f\uFFFE\uFFFF\p{Cs}]/u.test(s),
    'Invalid text character',line)
  return s
}
const quote = s => /^[^"=|\s<>\\]+$/u.test(s) ? s : JSON.stringify(s)
function readAtom(s,line) {
  if (!s.startsWith('"')) return safeString(s,line)
  let atom
  try { atom = JSON.parse(s) } catch { throw new Error('Line '+line+' · Invalid quoted string') }
  return safeString(atom,line)
}
// The sticky flag prevents a broken token from disappearing into the next match.
function fields(s,line,asData=false) {
  const re = /\s*(?:([a-z][a-zA-Z0-9_-]*)=)?("(?:[^"\\]|\\.)*"|[^\s"|=]+|\|)(?=\s|\||$)/gy
  const args=[], attrs=Object.create(null), rows=[[]]
  s=s.trim()
  while (re.lastIndex<s.length) {
    const i=re.lastIndex
    const match=re.exec(s)
    check(match,'Invalid field near '+s.slice(i,i+28),line)
    const [,key,raw]=match
    if (raw==='|') {
      check(asData && !key,'Unexpected row separator',line)
      rows.push([])
      continue
    }
    const value=readAtom(raw,line)
    if (key) {
      check(!asData && !own(attrs,key),'Unexpected or repeated option '+key,line)
      attrs[key]=value
    } else (asData?rows.at(-1):args).push(value)
  }
  return {args,attrs,rows}
}
function addData(data,key,raw,line) {
  check(identifier.test(key) && !own(data,key),'Invalid or duplicate data name '+key,line)
  const rows=fields(raw,line,true).rows
  check(rows.length<=128 && rows.every(row=>row.length && row.length<=32),
    'Tables need 1–128 rows and 1–32 cells per row',line)
  data[key]=rows
}
function columns(tag,line) {
  check(own(slots,tag),'Unknown element '+tag,line)
  return slots[tag] ? slots[tag].split(' ') : []
}
function makeNode(tag,args,attrs,line) {
  const spec=columns(tag,line)
  const min=spec.filter(s=>!/[?*]$/.test(s)).length
  check(args.length>=min && (spec.at(-1)?.endsWith('*') || args.length<=spec.length),
    'Expected '+tag+' '+slots[tag],line)
  for (const key of Object.keys(attrs))
    check((options[tag]||'').split(' ').includes(key),'Unknown '+tag+' option '+key,line)
  return {tag,args,attrs,children:[],line}
}
function indentParse(s,doc) {
  const stack=[]
  for (const [i,original] of s.split('\n').entries()) {
    const line=i+1, raw=original.trim()
    if (!raw || raw.startsWith('//')) continue
    const width=original.length-original.trimStart().length
    check(!original.includes('\t') && width%2===0 && width/2<=stack.length && width<=40,
      'Use two spaces per nesting level',line)
    const head=raw.split(/\s/,1)[0], rest=raw.slice(head.length)
    if (head.startsWith('@')) {
      check(!width,'Data declarations are top-level',line)
      addData(doc.data,head.slice(1),rest,line)
      stack.length=0
      continue
    }
    const {args,attrs}=fields(rest,line)
    const node=makeNode(head,args,attrs,line)
    stack.length=width/2
    ;(stack.at(-1)?.children || doc.roots).push(node)
    stack.push(node)
  }
}
function tagParse(s,doc) {
  const stack=[]
  const re=/\s*<(\/?)([a-z]+)((?:\s+[a-zA-Z][\w-]*="[^"]*")*)\s*(\/?)>/gy
  s=s.trim()
  let line=1
  while (re.lastIndex<s.length) {
    const m=re.exec(s)
    check(m,'Expected a tag with double-quoted attributes',line)
    line+=m[0].split('\n').length-1
    const [,close,tag,content,empty]=m
    if (close) {
      check(!empty && !content && stack.pop()?.tag===tag,'Mismatched closing '+tag,line)
      continue
    }
    const attrs=Object.create(null)
    for (const [,key,val] of content.matchAll(/\s+([a-zA-Z][\w-]*)="([^"]*)"/g)) {
      check(!own(attrs,key),'Repeated attribute '+key,line)
      attrs[key]=safeString(unxml(val),line)
    }
    if (tag==='data') {
      check(empty && !stack.length && attrs.name && attrs.rows && Object.keys(attrs).length===2,
        'Use a top-level <data name="…" rows="…"/>',line)
      addData(doc.data,attrs.name,attrs.rows,line)
      continue
    }
    const args=[]
    for (const col of columns(tag,line)) {
      const k=col.replace(/[?*]$/,'')
      if (col.endsWith('*')) {
        const list=fields(attrs[k]||'',line)
        check(!Object.keys(list.attrs).length,'Unexpected options in '+k,line)
        args.push(...list.args)
      } else if (own(attrs,k)) args.push(attrs[k])
      else check(col.endsWith('?'),'Missing '+k,line)
      delete attrs[k]
    }
    const node=makeNode(tag,args,attrs,line)
    ;(stack.at(-1)?.children || doc.roots).push(node)
    if (!empty) stack.push(node)
    check(stack.length<=21,'Nesting too deep',line)
  }
  check(!stack.length,'Unclosed tag '+stack.at(-1)?.tag,line)
}
export function parse(source,external={}) {
  check(typeof source==='string' && source.length<=100000,'Expected up to 100,000 characters')
  const s=source.replace(/\r\n?/g,'\n')
  const doc={data:Object.create(null),roots:[]}
  for (const [key,rows] of Object.entries(external)) {
    check(Array.isArray(rows) && rows.every(Array.isArray),'Expected table arrays')
    addData(doc.data,key,dataString(rows.map(row=>row.map(String))),0)
  }
  ;(s.trimStart().startsWith('<') ? tagParse : indentParse)(s,doc)
  const active=doc.roots.filter(n=>n.tag!=='def')
  check(active.length===1 && ['canvas','page'].includes(active[0].tag),'Expected one page or canvas')
  return doc
}
export function dataString(rows) {
  return rows.map(row=>row.map(quote).join(' ')).join(' | ')
}
export function print(doc,format='fold') {
  check(['fold','tags'].includes(format),'Unknown print format')
  const tags=format==='tags'
  const lines=Object.entries(doc.data).map(([name,rows])=>tags
    ? '<data name="'+name+'" rows="'+xml(dataString(rows))+'"/>'
    : '@'+name+' '+dataString(rows))
  function walk(n,pad) {
    let head=n.tag
    if (tags) {
      const positional=Object.create(null)
      columns(n.tag).forEach((col,i)=>{
        if (i>=n.args.length) return
        positional[col.replace(/[?*]$/,'')]=col.endsWith('*')?n.args.slice(i).map(quote).join(' '):n.args[i]
      })
      for (const [k,v] of Object.entries({...positional,...n.attrs})) head+=' '+k+'="'+xml(v)+'"'
      lines.push(pad+'<'+head+(n.children.length?'>':'/>'))
    } else {
      for (const v of n.args) head+=' '+quote(v)
      for (const [k,v] of Object.entries(n.attrs)) head+=' '+k+'='+quote(v)
      lines.push(pad+head)
    }
    for (const child of n.children) walk(child,pad+'  ')
    if (tags && n.children.length) lines.push(pad+'</'+n.tag+'>')
  }
  for (const root of doc.roots) walk(root,'')
  return lines.join('\n')
}

// Small, strict binding language for repeated facts in narrative and highlights.
// Values are inserted as text after parsing, never reparsed as element syntax.
export function bindFacts(text,data,line=0) {
  return text.replace(/\{([A-Za-z][\w-]*)\.(\w+)\.(\d+)\}/g,(_,key,op,col)=>{
    check(own(data,key),'Missing table '+key,line)
    const index=Number(col)-1, rows=data[key]
    if (/^\d+$/.test(op)) {
      const s=rows[Number(op)-1]?.[index]
      check(s!==undefined,'Missing cell '+key+'.'+op+'.'+col,line)
      return s
    }
    const samples=rows.map((r,i)=>({row:i+1,label:r[0],raw:r[index]})).filter(o=>o.raw!=='?')
    check(samples.length && samples.every(d=>d.raw?.trim() && Number.isFinite(+d.raw)),
      'Binding needs a numeric column '+key+'.'+col,line)
    const min=samples.reduce((a,b)=>+a.raw<=+b.raw?a:b)
    const max=samples.reduce((a,b)=>+a.raw>=+b.raw?a:b)
    const number=v=>String(Number(v.toFixed(8)))
    const results={max:max.raw,min:min.raw,imax:max.row,imin:min.row,argmax:max.label,argmin:min.label,
      span:number(max.raw-min.raw),sum:number(samples.reduce((s,d)=>s+Number(d.raw),0)),
      diff:number(samples.at(-1).raw-samples[0].raw)}
    check(own(results,op),'Unknown binding '+op,line)
    return results[op]
  })
}
export function expand(doc) {
  const defs=new Map()
  for (const node of doc.roots.filter(n=>n.tag==='def')) {
    const [name,...args]=node.args
    check([name,...args].every(s=>identifier.test(s)) && !defs.has(name) &&
      new Set(args).size===args.length && node.children.length===1,'Invalid component '+name,node.line)
    defs.set(name,node)
  }
  let count=0
  function visit(n,bindings,depth,origin) {
    check(++count<=512 && depth<=24,'Component expansion limit exceeded',n.line)
    const bind=s=>{
      if (!s.startsWith('$')) return bindFacts(s,doc.data,n.line)
      if (s.startsWith('$$')) return s.slice(1)
      check(bindings.has(s.slice(1)),'Unbound variable '+s,n.line)
      return bindings.get(s.slice(1))
    }
    const args=n.args.map(bind)
    const attrs=Object.fromEntries(Object.entries(n.attrs).map(([k,v])=>[k,bind(v)]))
    if (n.tag==='use') {
      const [name,...values]=args, d=defs.get(name)
      check(d && !n.children.length && values.length===d.args.length-1,'Invalid call '+name,n.line)
      return visit(d.children[0],new Map(d.args.slice(1).map((k,i)=>[k,values[i]])),depth+1,origin||n.line)
    }
    check(n.tag!=='def','Nested definition',n.line)
    return {tag:n.tag,args,attrs,line:origin||n.line,children:n.children.map(c=>visit(c,bindings,depth+1,origin))}
  }
  return visit(doc.roots.find(n=>n.tag!=='def'),new Map(),0,0)
}
