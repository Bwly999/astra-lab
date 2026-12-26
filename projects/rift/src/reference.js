/* Independent alternatives. No calls into rift.js. Used by controls and tests. */
(function(root,factory){
  const api=factory()
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.RiftRef=api
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict'
  function tags(cells,d,inclusive=false){
    const ok=inclusive?x=>x>=d:x=>x>d
    return cells.map(a=>{
      if(!a)return '_'
      const [l,,u]=a
      if(ok(l))return 'A'
      if(ok(-u))return 'B'
      if(ok(-l)&&ok(u))return '?'
      if(ok(-l))return 'b'
      if(ok(u))return 'a'
      return '.'
    })
  }
  function capacity(seq){
    let p=0,n=0,left=0,right=0,either=0,m=0
    for(const z of seq){
      if(z==='_')continue
      m++
      if(z==='A')p++
      if(z==='B')n++
      if(z==='a')left++
      if(z==='b')right++
      if(z==='?')either++
    }
    const g=Math.min(p,n)
    let x=p+left,y=n+right
    const s=Math.min(x+either,y+either)
    // Exchange argument: put each flexible member on the smaller side.
    for(let i=0;i<either;i++) if(x<=y)x++;else y++
    return {g,h:Math.min(x,y),s,m}
  }
  function state(c,r){
    if(!c.m)return 'M'
    if(c.g>=r+1)return 'C'
    if(c.h>=r+1)return 'P'
    if(c.s>=r+1)return 'X'
    return 'N'
  }
  function prefix(a){
    const p=[0]
    for(const x of a.sort((a,b)=>a-b))p.push(p[p.length-1]+x)
    return p
  }
  // Independent of quota DP. Enumerate counts drawn from each exclusive pool.
  function price(z,costs,k){
    const pools={a:[],b:[],'?':[]}
    let p=k,n=k
    z.forEach((a,i)=>{
      if(a==='A')p--
      else if(a==='B')n--
      else if(pools[a])pools[a].push(costs[i]??1)
    })
    p=Math.max(p,0);n=Math.max(n,0)
    const plus=prefix(pools.a),minus=prefix(pools.b),flex=prefix(pools['?'])
    let best=Infinity
    for(let i=0;i<=p&&i<plus.length;i++) for(let j=0;j<=n&&j<minus.length;j++){
      const e=p+n-i-j
      if(e<flex.length)best=Math.min(best,plus[i]+minus[j]+flex[e])
    }
    return Number.isFinite(best)?best:null
  }
  // Sweep descending positive boundaries, admitting tied endpoints together.
  function frontier(cells,limit=cells.length){
    const cuts=Array.from(new Set(cells.flatMap(a=>a?[Math.abs(a[0]),Math.abs(a[2])]:[]))).filter(x=>x>0).sort((a,b)=>b-a)
    const band=Array.from({length:limit},(_,r)=>({r,G:0,P:0,S:0}))
    let i=0,j=0,k=0
    for(const t of cuts){
      const {g,h,s}=capacity(tags(cells,t,true))
      while(i<Math.min(limit,g))band[i++].G=t
      while(j<Math.min(limit,h))band[j++].P=t
      while(k<Math.min(limit,s))band[k++].S=t
      if(i===limit)break
    }
    return band
  }
  function table(cells,d,r){
    const z=tags(cells,d),c=capacity(z),bands=frontier(cells,Math.max(cells.length,r+1))
    return {...c,...bands[r],state:state(c,r),cost:price(z,cells.map(a=>a&&a[3]),r+1),bands,z}
  }
  return {tags,capacity,state,price,frontier,table}
})
