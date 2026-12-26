/* RIFT | Follow one measurement at a time, always at the original threshold.
   Exact conditioning on a sign class for this fixed query. No posterior probabilities. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./rift'))
 else root.RiftBranch=factory(root.Rift)
})(typeof globalThis==='object'?globalThis:this,function(R){
  'use strict'
  const directions={a:['+','0'],b:['0','-'],'?':['+','0','-']}
  function reveal(cells,d,i,side){
    const a=cells[i],mark=R.letter(a,d)
    if(!directions[mark]?.includes(side))throw Error('该工况没有这个未决方向')
    const point=side==='+'?a[2]:side==='-'?a[0]:Math.max(a[0],Math.min(0,a[2]))
    const next=cells.slice()
    next[i]=[point,point,point,a[3]??1]
    return next
  }
  function walk(cells,d,r,path=[]){
    R.inspect(cells,d,r)
    if(!Array.isArray(path))throw Error('推演路径需要数组')
    let current=cells,spent=0
    const history=[]
    for(const decision of path){
      if(!Array.isArray(decision)||decision.length!==2||!Number.isInteger(decision[0]))throw Error('需要 [工况编号, 方向]')
      const [i,side]=decision
      if(R.inspect(current,d,r).state!=='P')throw Error('当前结论已确定')
      current=reveal(current,d,i,side)
      const fee=cells[i][3]??1
      spent+=fee
      history.push({i,side,fee})
    }
    const {state}=R.inspect(current,d,r)
    const best=R.plan(current,d,r),rows=[]
    if(state==='P'){
      const marks=current.map(a=>R.letter(a,d))
      marks.forEach((mark,i)=>{
        if(!directions[mark])return
        const fee=current[i][3]??1
        const outcomes=directions[mark].map(side=>{
          const next=reveal(current,d,i,side)
          const result=R.inspect(next,d,r)
          const cost=R.plan(next,d,r)?.cost??null
          return {side,state:result.state,cost,total:cost===null?null:spent+fee+cost}
        })
        const selected=best.checks.find(c=>c.i===i)?.side??null
        const inert=outcomes.every(o=>o.state===state&&o.cost===best.cost)
        rows.push({i,fee,selected,inert,outcomes})
      })
      rows.sort((a,b)=>Number(!!b.selected)-Number(!!a.selected)||Number(a.inert)-Number(b.inert)||a.fee-b.fee||a.i-b.i)
    }
    return {d,r,state,history,spent,best,rows}
  }
  return {walk}
})
