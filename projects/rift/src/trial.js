/* Reproducible, within-person, method-name-masked trials. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./generate'),require('./reference'),require('./rift'),require('./scale'),require('./draw'),require('./view'))
  else root.RiftTrialCore=factory(root.RiftGen,root.RiftRef,root.Rift,root.RiftScale,root.RiftDraw,root.RiftView)
})(typeof globalThis==='object'?globalThis:this,function(G,F,R,S,D,V){
  'use strict'
  const C=D.palette
  const methods={fold:'反转尺 · 保序读窗',forest:'森林图',table:'精确表',linear:'原轴折阶',rank:'等序折阶'}
  const tasks={T1:'当前反转状态',T2:'最少破坏数',T6:'最高保证界'}
  const labels=['甲','乙','丙']
  const setups={applied:['fold','forest','table'],geometry:['fold','linear','rank']}
  const shuffle=(x,u)=>{
    const a=[...x]
    for(let i=a.length-1;i>0;i--){const j=Math.floor(u()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
    return a
  }
  function truth({rows,task,d,r}){
    const a=rows.map(c=>F.table(c,d,r))
    if(task==='T1')return R.labels[a[0].state]
    if(task==='T2')return String(a[0].g)
    const v=Math.max(...a.map(q=>q.G)),top=a.flatMap((q,i)=>q.G===v?[labels[i]]:[])
    return top.length>1?'并列':top[0]
  }
  // Each method receives a different instance. The task, threshold, group
  // count and deletion budget match inside each 3-trial block.
  function make(seed,mode='applied',blocks=1){
    if(!Object.hasOwn(setups,mode)||![1,2].includes(blocks))throw Error('Invalid study arm')
    const u=G.rng(seed),int=n=>Math.floor(u()*n),fraction=()=>Math.round((u()-.5)*100)/1000
    const deck=[]
    const cell=z=>{
      const a=5+int(5),b=2+int(3),near=mode==='geometry'&&int(3)!==0
      const n=near?4.01+int(4)*.01:a
      return ({A:[n,a+1,a+b],B:[-a-b,-a-1,-n],a:[int(4),a-2,n+2],b:[-n-2,-a+2,-int(4)],'?':[-a-b,0,a+1],'.':[-2,0,2]})[z]
    }
    const point=(z)=>{const a=cell(z);a[1]=Math.min(a[2],Math.max(a[0],a[1]));return a.map(v=>+(v.toFixed(3)))}
    for(let block=0;block<blocks;block++){
      const order=shuffle(Object.keys(tasks),u),arms=shuffle(setups[mode],u)
      const flip=int(2)?1:2
      for(let p=0;p<3;p++){
        const task=order[p],r=task==='T1'?1:0,d=4
        for(let b=0;b<3;b++){
          const method=arms[(b+flip*p)%3]
          let rows,options
          if(task==='T1'){
            const seq=shuffle(['AABB?.','AABBa.','AABb?.','ABab..','AB?...','A?B...','AAaB..','bbB?A.'][int(8)],u)
            rows=[seq.map(point)];options=['必有','可有','误配','未达']
          }else if(task==='T2'){
            const g=int(4)
            const chars='A'.repeat(g)+'B'.repeat(g)+Array.from({length:6-2*g},()=>['a','b','?','.'][int(4)]).join('')
            rows=[shuffle(chars,u).map(point)];options=['0','1','2','3']
          }else{
            const base=3+int(5),gap=mode==='geometry'?.02:1
            const xs=shuffle([base,+(base+gap).toFixed(2),int(4)===0?+(base+gap).toFixed(2):base-1],u)
            rows=xs.map(v=>shuffle([[v,v+1,v+3],[-v-4,-v-2,-v-1],[-3,0,3],[0,2,mode==='geometry'?50+int(20):10]],u))
            options=[...labels,'并列']
          }
          const item={block,task,mode,method,d,r,rows,options:shuffle(options,u)}
          item.expected=truth(item);deck.push(item)
        }
      }
    }
    return deck
  }
  function practice(){
    const rows=[[[6,8,9],[-11,-8,-6],[-9,0,10],[-1,1,3],[-2,-1,1],[0,0,2]]]
    return {rows,task:'T1',d:4,r:1,mode:'applied',expected:'误配'}
  }
  function draw(item,width){
    const W=Math.max(254,Math.floor(width)),{method,d,r,rows,task,mode}=item
    const n=rows[0].length,m=rows.length,byItem=task==='T6'
    const keys=byItem?labels:Array.from({length:n/2},(_,i)=>'删 '+i)
    const values=rows.map(c=>F.table(c,d,r)),q=byItem?values:values[0].bands.slice(0,n/2)
    const highlight=task==='T1'?r:-1
    if(method==='forest'){
      const mx=Math.max(d,...rows.flatMap(row=>row.flatMap(c=>[Math.abs(c[0]),Math.abs(c[2])])))
      const L=30,B=W-119,H=31+(n*25+9)*m,pt=v=>L+(B-L)*(1+v/mx)/2
      const s=new D.Scene(W,H,'试题')
      s.box(0,0,W,H,'#FFFFFF')
      s.text(L,16,'−'+mx,11,C.mid);s.text(B,16,mx,11,C.mid,'end')
      ;['下界','估计','上界'].forEach((label,j)=>s.text(W-98+38*j,16,label,11,C.mid,'middle'))
      for(let j=0;j<m;j++){
        const y=30+j*(n*25+9)
        s.box(pt(-d),y,pt(d)-pt(-d),n*25,'#F4EEE3')
        for(const v of [-d,d,0])s.line(pt(v),y,pt(v),y+n*25,v?C.X:C.mid,1,'',!!v)
        for(let i=0;i<n;i++){
          const a=rows[j][i],cy=y+12+25*i
          s.text(6,cy+4,byItem?labels[j]:V.id(i),12,C.ink)
          s.line(pt(a[0]),cy,pt(a[2]),cy,C.ink,1.75)
          for(const v of [a[0],a[2]])s.line(pt(v),cy-4,pt(v),cy+4,C.ink,1.5)
          s.dot(pt(a[1]),cy,3.7,C.C)
          a.forEach((v,i)=>s.text(W-98+38*i,cy+4,v,12,C.ink,'middle'))
        }
        s.line(0,y+n*25+4,W,y+n*25+4,C.line)
      }
      return s
    }
    const H=50+q.length*45
    const s=new D.Scene(W,H,'试题')
    s.box(0,0,W,H,'#fff')
    const nums=mode==='applied'
    const L=46,pw=method==='table'?0:W-L-(nums?121:12),Y=45
    const cols=(W-L-pw)/3,tx=j=>L+pw+cols*(.5+j)
    if(nums)['保证','可行','放宽'].forEach((k,j)=>s.text(tx(j),23,k,11,C.mid,'middle'))
    const max=Math.max(...q.map(a=>a.S),d+1)
    const axis=method==='table'?null:S.scale(pw,d,max,method==='fold'?'auto':method,q.flatMap(a=>[a.G,a.P,a.S]),14,q.map(a=>a.G))
    if(axis)V.axis(s,axis,L,24)
    q.forEach((b,i)=>{
      const y=Y+i*45
      if(i===highlight)s.box(0,y-3,W,42,C.fog)
      s.text(6,y+22,keys[i],13,i===highlight?C.C:C.ink,'start',i===highlight?700:500)
      if(axis){S.bands(s,b,axis,L,y+6,23,'q'+i);S.gate(s,axis,L,y+6,23)}
      if(nums)[b.G,b.P,b.S].forEach((v,j)=>s.text(tx(j),y+22,v,13,C.ink,'middle',650))
      s.line(0,y+39,W,y+39,C.line,.8)
    })
    return s
  }
  return {methods,tasks,setups,make,truth,draw,practice}
})
