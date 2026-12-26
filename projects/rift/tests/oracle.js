'use strict'
// Brute-force worlds AND deletion subsets, without any call to a renderer,
// formula, category mapper or planned verification assignment.
function brute(cells,d,r,explicit=false){
  const obs=cells.filter(Boolean)
  let worlds=0,possible=false,certain=true,cost=Infinity,low=Infinity,high=-1,maxP=0,maxN=0,deletions=0
  const sign=Array(obs.length)
  function visit(i,fee){
    if(i<obs.length){
      const [l,,u,c=1]=obs[i]
      if(l<=d&&u>=-d){sign[i]=0;visit(i+1,fee)}
      if(u>d){sign[i]=1;visit(i+1,fee+(l>d?0:c))}
      if(l< -d){sign[i]=-1;visit(i+1,fee+(u< -d?0:c))}
      return
    }
    worlds++
    const p=sign.filter(v=>v===1).length,n=sign.filter(v=>v===-1).length
    maxP=Math.max(maxP,p);maxN=Math.max(maxN,n)
    low=Math.min(low,p,n);high=Math.max(high,Math.min(p,n))
    let pass=p>r&&n>r
    if(explicit){
      let ok=true
      for(let mask=0;mask<2**obs.length;mask++){
        let left=false,right=false,removed=0
        for(let j=0;j<obs.length;j++){
          if(mask&(1<<j)){removed++;continue}
          left ||= sign[j]===1
          right ||= sign[j]===-1
        }
        if(removed<=r){deletions++;ok &&= left&&right}
      }
      if(ok!==pass)throw Error('deletion oracle contradiction')
      pass=ok
    }
    certain &&= pass;possible ||= pass
    if(pass)cost=Math.min(cost,fee)
  }
  visit(0,0)
  const state=!obs.length?'M':certain?'C':possible?'P':maxP>r&&maxN>r?'X':'N'
  return {state,cost:cost===Infinity?null:cost,g:low,h:high,s:Math.min(maxP,maxN),worlds,deletions}
}
// A separate augmenting-path matching. Does not compute any order statistics.
function matching(cells,d,k){
  const slots=Array.from({length:2*k},(_,i)=>i%2===0?1:-1)
  const owner=Array(cells.length).fill(-1)
  function search(s,seen){
    for(let j=0;j<cells.length;j++){
      const a=cells[j]
      if(seen[j]||!a||!(slots[s]===1?a[2]>d:a[0]< -d))continue
      seen[j]=true
      if(owner[j]===-1||search(owner[j],seen)){owner[j]=s;return true}
    }
    return false
  }
  return slots.every((_,s)=>search(s,Array(cells.length).fill(false)))
}
module.exports={brute,matching}
