'use strict'
// Read rendered marks, never inspect source rows, SVG metadata values, ARIA, or data arrays.
// data-slot acts as the address "row i, column j", which is free by protocol.
const A=require('../src/atlas')
function reader(svg){
  const map={}
  for(const hit of svg.matchAll(/<text ([^>]*?)data-slot="([^"]+)"[^>]*>([^<]*)<\/text>/g)){
    map[hit[2]]={val:hit[3],x:+hit[1].match(/\bx="([^"]+)"/)[1],y:+hit[1].match(/\by="([^"]+)"/)[1]}
  }
  return map
}
function decode(id,fields,task,m,d,r,target=0){
  if(!A.taskMap[id].includes(String(task)))return null
  const k=r+1
  let reads=0,tests=0,trials=0
  const take=key=>{reads++;if(!fields[key])throw Error('Missing visible '+id+': '+key);return fields[key].val}
  const num=key=>+take(key)
  const test=x=>{tests++;return x}
  const pick=(n,f)=>Array.from({length:n},(_,i)=>f(i))
  const lim=(g,h,s)=>test(g>=k)?'C':test(h>=k)?'P':test(s>=k)?'X':'N'
  function compress(z){
    let g1=0,g2=0,p=0,n=0,b=0
    for(const s of z){
      tests++ // a seven-way category lookup
      if(s==='A')g1++
      if(s==='B')g2++
      if('Aa?'.includes(s))p++
      if('Bb?'.includes(s))n++
      if(s==='?')b++
    }
    return [Math.min(g1,g2),Math.min(p,n,Math.floor((p+n-b)/2)),Math.min(p,n)]
  }
  function best(z,fees){
    const cost={a:[],b:[],'?':[]}
    let xp=k,xn=k
    z.forEach((s,i)=>{
      tests++
      if(s==='A')xp--
      if(s==='B')xn--
      if(cost[s])cost[s].push(fees(i))
    })
    xp=Math.max(0,xp);xn=Math.max(0,xn)
    for(const v of Object.values(cost))v.sort((a,b)=>{tests++;return a-b})
    const prefix=(arr,n)=>arr.slice(0,n).reduce((a,b)=>a+b,0)
    let min=Infinity
    for(let i=0;i<=Math.min(cost.a.length,xp);i++)for(let j=0;j<=Math.min(cost.b.length,xn);j++){
      trials++
      const both=xp+xn-i-j
      if(test(both<=cost['?'].length))min=Math.min(min,prefix(cost.a,i)+prefix(cost.b,j)+prefix(cost['?'],both))
    }
    return min===Infinity?null:min
  }
  function tag(lo,hi){
    if(lo==='∅')return '_'
    if(test(lo>d))return 'A'
    if(test(hi< -d))return 'B'
    if(test(hi>d))return test(lo< -d)?'?':'a'
    return test(lo< -d)?'b':'.'
  }
  function read(){
    if(['fold','plan','table','knockout'].includes(id)&&task===1)return A.unst[take('state')]
    if(['fold','plan','table'].includes(id)){
      if(task===2)return num('g')
      if(task===3)return [num('G'+r),num('P'+r)]
      const c=take('cost');return c==='—'?null:+c
    }
    if(task===1&&test(num('m')===0))return 'M'
    if(id==='forest'){
      if(task===5){
        const l=take('v'+target+'_0')
        return l==='∅'?null:[+l,num('v'+target+'_1'),num('v'+target+'_2')]
      }
      const bounds=pick(m,i=>{
        const l=take('v'+i+'_0')
        return l==='∅'?[l]:[+l,num('v'+i+'_2')]
      })
      if(task===3){
        const arr=bounds.filter(a=>a.length===2)
        const at=(fn,i=r)=>Math.max(0,arr.map(fn).sort((a,b)=>{tests++;return b-a})[i]||0)
        return [Math.min(at(a=>a[0]),at(a=>-a[1])),Math.min(at(a=>a[1]),at(a=>-a[0]),at(a=>Math.max(-a[0],a[1]),2*k-1))]
      }
      const z=bounds.map(a=>tag(...a))
      if(task===4)return best(z,i=>num('v'+i+'_3'))
      const v=compress(z)
      return task===2?v[0]:lim(...v)
    }
    if(id==='heat'||id==='flow'){
      const z=pick(m,i=>A.unsym[take('z'+i)])
      if(task===4)return best(z,i=>num('c'+i))
      const v=compress(z)
      return task===2?v[0]:lim(...v)
    }
    if(id==='rank'){
      const at=(i,j=r)=>j<m?num('q'+i+'_'+j):0
      if(task===2){
        let i=0
        while(i<m&&test(at(0,i)>d)&&test(at(1,i)>d))i++
        return i
      }
      const G=Math.min(at(0),at(1)),S=Math.min(at(2),at(3)),P=Math.min(S,at(4,2*k-1))
      return task===3?[G,P]:test(G>d)?'C':test(P>d)?'P':test(S>d)?'X':'N'
    }
    if(id==='count'||id==='path'||id==='mask'){
      const key=id==='mask'?'cut':'e'
      const z=j=>compress(pick(m,i=>A.unsym[take('mask'+j+'_'+i)]))
      if(task===3){
        let G=null,P=null
        for(let i=0;fields[key+i];i++){
          const v=id==='mask'?z(i):[G===null?num('g'+i):0,num('h'+i)]
          if(G===null&&test(v[0]<k))G=num(key+i)
          if(test(v[1]<k)){P=num(key+i);break}
        }
        return [G,P]
      }
      let i=m-1
      if(id!=='path'){
        i=0
        while(fields[key+(i+1)]&&test(num(key+(i+1))<=d))i++
      }
      if(id==='mask'){const v=z(i);return task===2?v[0]:lim(...v)}
      if(task===2)return num('g'+i)
      return test(num('g'+i)>=k)?'C':test(num('h'+i)>=k)?'P':test(num('s'+i)>=k)?'X':'N'
    }
    if(id==='balance'){
      const a=num('pool0'),b=num('pool1')
      if(task===2)return Math.min(a,b)
      const u=num('pool4'),p=a+num('pool2')+u,n=b+num('pool3')+u
      return lim(Math.min(a,b),Math.min(p,n,Math.floor((p+n-u)/2)),Math.min(p,n))
    }
    if(id==='knockout'){
      if(test(A.unst[take('base')]!=='C'))return 0
      return 1+Math.min(...pick(m,i=>num('drop'+i)))
    }
    if(id==='cost'){
      if(task===2){let i=0;while(i<m&&test(take('fee'+i)==='0'))i++;return i}
      const v=take('fee'+r)
      if(task===1)return test(v==='×')?'X':test(v==='—')?'N':test(+v===0)?'C':'P'
      return Number.isFinite(+v)?+v:null
    }
    if(id==='matrix'){
      const a=pick(m,i=>pick(m,j=>take('e'+i+'_'+j)))
      let g=0,h=0,rows=new Set(),cols=new Set()
      const match=(certain)=>{
        const dp=new Map()
        const walk=mask=>{
          if(dp.has(mask))return dp.get(mask)
          let n=0
          for(let i=0;i<m;i++)if(!(mask&(1<<i)))for(let j=0;j<m;j++)if(i!==j&&!(mask&(1<<j))){
            trials++
            if(a[i][j]==='●'||(!certain&&a[i][j]==='○'))n=Math.max(n,1+walk(mask|(1<<i)|(1<<j)))
          }
          dp.set(mask,n);return n
        }
        return walk(0)
      }
      g=match(true);if(task===2)return g
      h=match(false)
      a.forEach((row,i)=>row.forEach((s,j)=>{if(test(s!=='·')){rows.add(i);cols.add(j)}}))
      return lim(g,h,Math.min(rows.size,cols.size))
    }
    if(id==='world'){
      let g=Infinity,h=0,p=0,n=0
      for(let i=0;fields['pt'+i];i++){
        const mark=fields['pt'+i];reads+=2
        const x=(mark.x-46)/26,y=(112+m*26-39+4-mark.y)/26
        g=Math.min(g,x,y);h=Math.max(h,Math.min(x,y));p=Math.max(p,x);n=Math.max(n,y)
        trials++
      }
      return task===2?g:lim(g,h,Math.min(p,n))
    }
    throw Error('Unknown task')
  }
  const value=read()
  return {value,reads,tests,trials}
}
module.exports={reader,decode}
