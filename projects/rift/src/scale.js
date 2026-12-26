/* RIFT monotone coordinate maps plus a strict, non-metric inspection window. */
(function(root,factory){
  const api=factory()
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.RiftScale=api
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict'
  // Orthogonal projection onto ordered minimum-spaced anchors. The
  // pooled adjacent violators algorithm is standard isotonic regression.
  function align(anchors,span,max,px=2){
    const sorted=[...new Set([0,max,...anchors])].sort((a,b)=>a-b)
    const step=Math.min(px,span/(sorted.length-1))
    const limit=Math.max(0,span-step*(sorted.length-1)),stack=[]
    sorted.forEach((v,i)=>{
      stack.push({n:1,sum:v/max*span-i*step})
      while(stack.length>=2){
        const a=stack.at(-2),b=stack.at(-1)
        if(a.sum*b.n<=b.sum*a.n)break
        a.n+=b.n;a.sum+=b.sum;stack.pop()
      }
    })
    const x=[]
    for(const block of stack){
      const mean=Math.min(limit,Math.max(0,block.sum/block.n))
      for(let i=0;i<block.n;i++)x.push(mean+x.length*step)
    }
    function at(v){
      let i=0,j=sorted.length-1
      while(i<j){const m=(i+j)>>1;if(sorted[m]<v)i=m+1;else j=m}
      if(i===0||sorted[i]===v)return x[i]
      return x[i-1]+(x[i]-x[i-1])*(v-sorted[i-1])/(sorted[i]-sorted[i-1])
    }
    return {sorted,x,step,at}
  }
  function scale(width,d,max,mode='window',events=[],windowWidth=14,anchors=[]){
    if(!(width>=20&&max>=d&&d>=0&&max>0))throw Error('Invalid threshold scale')
    const gap=mode==='window'||mode==='elastic'||mode==='auto'?Math.max(4,Math.min(width/3,windowWidth)):0
    let fn=v=>v/max*(width-gap)
    let ticks,alignment
    if(mode==='auto'||mode==='elastic'||mode==='pin'){
      alignment=align([d,...anchors],width-gap,max)
      if(mode==='auto' && alignment.step<1.25){
        const top=[...new Set(anchors)].sort((a,b)=>b-a).slice(0,2)
        alignment=align([d,...top],width-gap,max)
        alignment.limited=true
      }
      fn=alignment.at
    }
    if(mode==='log')fn=v=>Math.log1p(v)/Math.log1p(max)*width
    if(mode==='rank'){
      ticks=[...new Set([0,d,max,...events])].sort((a,b)=>a-b)
      fn=v=>{
        let i=0,j=ticks.length-1
        while(i<j){const m=(i+j)>>1;if(ticks[m]<v)i=m+1;else j=m}
        const fraction=ticks[i]===v||i===0?0:(ticks[i]-v)/(ticks[i]-ticks[i-1])
        return (i-fraction)/(ticks.length-1)*width
      }
    }
    const left=fn(d),right=left+gap
    const x=v=>fn(v)+(v>d?gap:0)
    return {width,d,max,mode,gap,left,right,probe:left+gap/2,x,ticks,alignment}
  }
  function bands(scene,q,s,x0,y,h,key='',hatching=true){
    const {width,x}=s
    const p={C:'#007A69',P:'#A8BFEE',X:'#F6B08B'}
    const a=x(q.G),b=x(q.P),c=x(q.S)
    scene.box(x0,y,width,h,'#E9EEEC')
    // These adjacent rectangles have real visible widths. The right edges
    // are used by the independent rendered-geometry decoder.
    scene.box(x0,y,a,h,p.C,key+'G')
    scene.box(x0+a,y,b-a,h,p.P,key+'P')
    scene.box(x0+b,y,c-b,h,p.X,key+'S')
    if(hatching){scene.hatch(x0+a,y,b-a,h);scene.hatch(x0+b,y,c-b,h,true)}
  }
  function gate(scene,s,x0,y,h,key=''){
    const x=x0+s.probe
    if(s.gap){
      for(const off of [-s.gap/2,s.gap/2]){
        scene.line(x+off,y,x+off,y+h,'#FFFFFF',2.6)
        scene.line(x+off,y,x+off,y+h,'#18383A',.85)
      }
      scene.line(x-s.gap/2,y,x+s.gap/2,y,'#18383A',1)
      scene.line(x-s.gap/2,y+h,x+s.gap/2,y+h,'#18383A',1)
      scene.line(x-2.2,y-2.8,x+2.2,y-2.8,'#18383A',2,key+'cursor')
    }else scene.line(x,y-2,x,y+h+1,'#18383A',1.6,key+'cursor')
  }
  return {scale,bands,gate,align}
})
