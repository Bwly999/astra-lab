/* RIFT | 反转尺. MIT. No dependencies. CommonJS and plain scripts. */
(function(root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.Rift = api
})(typeof globalThis==='object'?globalThis:this, function(){
  'use strict'
  const labels = {C:'必有', P:'可有', X:'误配', N:'未达', M:'无数据'}
  const check = (ok,why) => {if(!ok) throw new RangeError(why)}
  const number = x=> typeof x==='number' && Number.isFinite(x) && Math.abs(x)<=1e6
  const label = (x,n=60)=> typeof x==='string' && !!x.trim() && [...x].length<=n &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(x)
  const desc = (a,b)=>b-a
  const sum = a=>a.reduce((x,y)=>x+y,0)
  function checkAt(d,r){
    check(number(d)&&d>=0,'阈值须是 0 到 1000000 的数')
    check(Number.isSafeInteger(r)&&r>=0&&r<512,'剔除预算须为 0 到 511 的整数')
  }
  function checkCells(cells) {
    check(Array.isArray(cells)&&cells.length>0&&cells.length<=512,'每行需要 1–512 个工况')
    for(let i=0;i<cells.length;i++){
      const a=cells[i]
      if(a===null) continue
      check(Array.isArray(a) && (a.length===3||a.length===4) &&
        number(a[0])&&number(a[1])&&number(a[2])&&a[0]<=a[1]&&a[1]<=a[2]&&
        (a.length===3 || (Number.isSafeInteger(a[3])&&a[3]>0&&a[3]<=1e6)),
        '第 '+(i+1)+' 个工况应为 [下界, 估计, 上界, 正整数代价]，前三项须递增，或用 null 表示缺失')
    }
    return cells
  }
  // Optional packed v1 IR. One non-negative integer per non-missing cell.
  // A four-integer key stores scale, common low endpoint, width radix and fee radix.
  function unpacker(p){
    check(Array.isArray(p)&&p.length===4&&p.every(Number.isSafeInteger),'压缩键应为四个整数')
    const [f,o,b,k]=p
    check([1,10,100,1000,10000,100000,1000000].includes(f)&&Math.abs(o)<=1e6*f&&b>0&&b<=2e6*f+1&&k>0&&k<=1e6,'压缩键超出范围')
    return code=>{
      if(code===null)return null
      check(Number.isSafeInteger(code)&&code>=0,'压缩码必须为非负安全整数或 null')
      const fee=code%k+1,u=(code-fee+1)/k
      const right=u%b,t=(u-right)/b,left=t%b,l=(t-left)/b+o
      check(Number.isSafeInteger(l+left+right),'压缩码越界')
      return [l/f,(l+left)/f,(l+left+right)/f,fee]
    }
  }
  // Canonical short IR. Return a copy with only supported keys.
  function parse(input){
    const ir=typeof input==='string'?JSON.parse(input):input
    check(ir && ir.v===1, '需要版本 v=1 的 RIFT JSON')
    const {g,rows,at=[0,0],unit='u',title='自定义数据',measure='效应',view='fold',axis='auto',focus=0,source='导入 · 来源自述',note=''}=ir
    check(label(title,64)&&label(unit,12)&&label(measure,64)&&label(source,100)&&
      (note===''||label(note,240)),'标题、单位、指标、来源或说明长度不符')
    check(Array.isArray(g)&&g.length>=1&&g.length<=512&&g.every(s=>label(s,48))&&new Set(g).size===g.length,'需要 1–512 个不重名的工况')
    check(Array.isArray(rows)&&rows.length>=1&&rows.length<=500,'需要 1–500 行数据')
    check(Array.isArray(at)&&at.length===2,'at 应为 [阈值, 剔除预算]')
    checkAt(...at)
    check(at[1]<g.length,'剔除预算应小于工况总数')
    check(['fold','forest','heat','table','count','plan'].includes(view),'未知视图')
    check(['auto','linear','log','window','rank'].includes(axis),'未知横轴')
    check(Number.isInteger(focus)&&focus>=0&&focus<rows.length,'选中行超出范围')
    const decode=ir.p===undefined?x=>x&&Array.isArray(x)?x.slice():x:unpacker(ir.p)
    const copy=rows.map((row,i)=>{
      check(Array.isArray(row)&&row.length===g.length+1&&label(row[0],60),'第 '+(i+1)+' 行名称或工况数不对')
      try { return [row[0], ...checkCells(row.slice(1).map(decode))] }
      catch(e) {throw new RangeError(row[0]+' · '+e.message)}
    })
    check(new Set(copy.map(row=>row[0])).size===rows.length,'行名需要唯一')
    return {v:1,title,measure,unit,source,note,at:[...at],view,axis,focus,g:[...g],rows:copy}
  }
  function compact(input){
    const o=parse(input)
    for(const [key,defaultValue] of Object.entries({view:'fold',axis:'auto',focus:0,note:'',measure:'效应',title:'自定义数据',unit:'u',source:'导入 · 来源自述'}))
      if(o[key]===defaultValue) delete o[key]
    o.rows.forEach(row=>row.slice(1).forEach(a=>{if(a&&a[3]===1)a.pop()}))
    return JSON.stringify(o)
  }
  function pack(input){
    const plain=compact(input),ir=JSON.parse(plain)
    const cells=ir.rows.flatMap(row=>row.slice(1)).filter(Boolean)
    if(!cells.length)return plain
    const f=[1,10,100,1000,10000,100000,1000000].find(f=>cells.every(a=>
      a.slice(0,3).every(x=>Math.round(x*f)/f===x)))
    if(!f)return plain
    const scaled=a=>a.slice(0,3).map(x=>Math.round(x*f))
    let o=Infinity,b=1,k=1
    for(const a of cells){
      const [l,x,u]=scaled(a)
      o=Math.min(o,l);b=Math.max(b,x-l+1,u-x+1);k=Math.max(k,a[3]??1)
    }
    for(const row of ir.rows)for(let i=1;i<row.length;i++){
      if(!row[i])continue
      const [l,x,u]=scaled(row[i]),fee=row[i][3]??1
      const code=(((l-o)*b+(x-l))*b+(u-x))*k+(fee-1)
      if(!Number.isSafeInteger(code))return plain
      row[i]=code
    }
    ir.p=[f,o,b,k]
    const out=JSON.stringify(ir)
    if(out.length>=plain.length||compact(out)!==plain)return plain
    return out
  }
  // Per-condition alphabet. A/B are known +/−, a/b are possible one-way,
  // ? is available to either side but may be used only ONCE.
  function letter(a,d){
    if(!a) return '_'
    const [l,,u]=a
    if(l>d) return 'A'
    if(u< -d) return 'B'
    if(u>d) return l< -d?'?':'a'
    return l< -d?'b':'.'
  }
  // Descending projections form a reusable threshold index. No interpolation.
  function index(cells){
    checkCells(cells)
    const obs=cells.filter(Boolean)
    const rank=f=>obs.map(f).sort(desc)
    const cp=rank(a=>a[0]),cn=rank(a=>-a[2]),pp=rank(a=>a[2]),pn=rank(a=>-a[0]),u=rank(a=>Math.max(-a[0],a[2]))
    const kth=(s,i)=>Math.max(0,s[i]||0)
    function slice(r){
      checkAt(0,r)
      const G=Math.min(kth(cp,r),kth(cn,r))
      const S=Math.min(kth(pp,r),kth(pn,r))
      const U=kth(u,2*r+1),P=Math.min(S,U)
      return {r,G,P,S,U}
    }
    function depth(d){
      checkAt(d,0)
      const count=a=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]>d)lo=m+1;else hi=m}return lo}
      const a=count(cp),b=count(cn),p=count(pp),n=count(pn),v=count(u)
      const g=Math.min(a,b),s=Math.min(p,n)
      return {a,b,p,n,v,g,h:Math.min(s,Math.floor(v/2)),s}
    }
    const m=obs.length
    return {slice,depth,m,missing:cells.length-m,range:u[0]||0,
      all:(n=cells.length)=>Array.from({length:Math.min(cells.length,n)},(_,r)=>slice(r))}
  }
  function classify(q,d,m){
    return !m?'M':d<q.G?'C':d<q.P?'P':d<q.S?'X':'N'
  }
  function inspect(cells,d=0,r=0){
    checkAt(d,r)
    const ix=index(cells),q=ix.slice(r),c=ix.depth(d),k=r+1
    const marks=cells.map(a=>letter(a,d))
    const state=classify(q,d,ix.m)
    const critical=[]
    if(state==='C') marks.forEach((s,i)=>{if((s==='A'&&c.a===k)||(s==='B'&&c.b===k))critical.push(i)})
    const gap=Math.max(0,k-c.p,k-c.n,2*k-c.v)
    return {state,d,r,k,marks,critical,gap,...c,...q,m:ix.m,missing:ix.missing,range:ix.range}
  }
  // A min-cost quota matching for a *favourable* resolution, not an expected utility.
  function plan(cells,d=0,r=0){
    const t=inspect(cells,d,r),{marks,k}=t
    if(t.gap>0)return null
    const ids=s=>marks.map((c,i)=>s.includes(c)?i:-1).filter(i=>i>=0)
    const pos=ids('A').sort((i,j)=>cells[j][0]-cells[i][0]).slice(0,k)
    const neg=ids('B').sort((i,j)=>cells[i][2]-cells[j][2]).slice(0,k)
    const jp=k-pos.length,jn=k-neg.length,w=jn+1
    const dp=Array((jp+1)*w).fill(null)
    dp[0]={cost:0,prev:null}
    if(jp+jn>0) for(const i of ids('ab?')){
      const fee=cells[i][3]??1
      const add=(to,from,side)=>{
        const prev=dp[from]
        if(prev && (!dp[to] || dp[to].cost>prev.cost+fee))
          dp[to]={i,side,fee,cost:prev.cost+fee,prev}
      }
      // Descending traversal makes both transitions use the previous item set.
      for(let p=jp;p>=0;p--) for(let n=jn;n>=0;n--){
        const j=p*w+n
        if(p&&marks[i]!=='b') add(j,j-w,'+')
        if(n&&marks[i]!=='a') add(j,j-1,'-')
      }
    }
    let node=dp[dp.length-1]
    if(!node)throw new Error('不可达的配额')
    const cost=node.cost,checks=[]
    while(node.prev){
      const {i,fee,side}=node
      checks.push({i,fee,side})
      ;(side==='+'?pos:neg).push(i)
      node=node.prev
    }
    checks.sort((a,b)=>a.fee-b.fee||a.i-b.i)
    return {cost,pos,neg,checks}
  }
  // Permanently remove the specified groups from the current analysis only.
  function without(cells,removed=[]){
    const mask=new Set(removed)
    return cells.map((a,i)=>mask.has(i)?null:a)
  }
  const sym={A:'↑',B:'↓',a:'+',b:'−','?':'±','.':'·',_:'∅'}
  const meaning={A:'确定正向',B:'确定负向',a:'仅可正向',b:'仅可负向','?':'两侧皆可，限用一次','.':'两侧均未达',_:'缺失'}
  return {version:'1.0.0',labels,sym,meaning,parse,compact,pack,checkCells,index,letter,inspect,classify,plan,without}
})
