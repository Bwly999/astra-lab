'use strict';
const assert=require('node:assert/strict');
const {levels,locations,project,basis,seam,crossing,norm,sub}=require('./scene.cjs');
let tested=0,passes=0,rejected=0,jumps=0,largest=0;
for(const l of levels)for(const e of l.edges.filter(e=>e.u)){
  for(let r=0;r<=(l.arms.length?1:0);r++)for(const t of [0,1]){
    const P=locations(l,r);
    for(let j=0;j<3600;j++){
      const k=j/900; // 0.1 degree increments across the entire orbit
      const q=seam(l,P,e,k,t,r),view=basis(k,t);
      const agreement=q.a.ends.every((a,i)=>{
        const A=project(a,view),B=project(q.b.ends[1-i],view);
        return Math.hypot(A[0]-B[0],A[1]-B[1])<=.036;
      });
      assert.equal(q.aligned,agreement&&norm(sub(q.a.dir,q.b.dir))>1.9999);
      tested++;
      if(!q.aligned){rejected++;continue;}
      passes++;
      const error=Math.abs(k-Math.round(k))*90;
      largest=Math.max(largest,error);
      assert(error<1,'false join beyond a degree');
      if(j%900===0){
        for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){
          const before=crossing(l,P,a,b,.5-1e-7,r),after=crossing(l,P,a,b,.5+1e-7,r);
          const [x,y]=project(sub(before.p,after.p),view);
          assert(Math.hypot(x,y)<1e-5,'visible jump');
          assert(norm(sub(before.p,after.p))>2,'physically contiguous bridge');
          jumps++;
        }
      }
    }
  }
}
console.log({tested,passes,rejected,jumps,maximumYawErrorDegrees:+largest.toFixed(2)});
