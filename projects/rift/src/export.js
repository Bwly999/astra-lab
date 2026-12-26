/* Standalone export API uses the same row compiler as the offline lab. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./rift'),require('./draw'),require('./view'),require('./pptx'))
 else root.RiftFiles=factory(root.Rift,root.RiftDraw,root.RiftView,root.RiftPptx)
})(typeof globalThis==='object'?globalThis:this,function(R,D,V,P){
 'use strict'
 const C=D.palette,W=1280,H=720,L=56
 const unit='application/vnd.openxmlformats-officedocument.presentationml.presentation'
 const mottos={
   fold:'各行向下逐层增加剔除预算，粗层为当前预算。实、可分别为保证界与可行界，门槛必须严格小于界值。',
   count:'横轴表示门槛，纵轴为每侧能同时满足的工况数。绿色保证，蓝色可行，橙色放宽。虚线为每侧所需组数。',
   heat:'↑ ↓ 确定方向　+ − 单侧可达　± 两侧皆可但不能复用　· 未达　∅ 缺失或移除　小字为代价。',
   table:'放宽界允许同一组在两侧复用。破坏数为失去原有保证所需的最低移除数。— 表示无法补足。',
   forest:'点为估计，线为输入区间，色带为门槛之间的范围。区间端点相等不算越过。只显示当前选中项目。',
   plan:'绿色为已有、蓝色为待核验。代价按有利结果计算，得到的只是下界，不代表复测一定成功。'
 }
 function base(m,title,sub){
   const s=new D.Scene(W,H,title)
   s.box(0,0,W,H,'#FFFFFF')
   s.box(L,29,29,6,C.C);s.box(L,38,23,6,C.C);s.box(L,47,16,6,C.C)
   s.text(L+43,50,'RIFT    /    反转尺',17,C.C,'start',720)
   s.text(W-L,49,m.ir.source+'     ·     '+m.ir.measure,15,C.mid,'end',500,'',820)
   s.text(L,99,title,32,C.ink,'start',700,'',810)
   s.text(W-L,96,sub,18,C.ink,'end',600,'',350)
   s.line(L,117,W-L,117,C.line)
   return s
 }
 function foot(s,m,i,t){
   s.line(L,656,W-L,656,C.line,1)
   const omit=m.omit.size?'　临时移除 '+[...m.omit].map(V.id).join('、'):''
   s.text(L,686,'仅就可用工况判断。同一工况限用一次。区间可独立取值，不代表概率或因果。'+omit,14,C.mid,'start',450,'',1050)
   s.text(W-L,686,(i+1)+' / '+t,15,C.mid,'end',650)
 }
 function scope(m){return '门槛 ±'+m.d+' '+m.ir.unit+'　·　任意剔除 '+m.r+' 组'}
 function evidence(m,a,slice){
   const t=a.t,pr=R.plan(a.cells,m.d,m.r)
   const s=base(m,a.name+'  /  工况依据',scope(m))
   const tr=slice.map(i=>({i,v:a.cells[i]})),leftW=748,sep=815
   const M=m.rawMax
   const px=v=>274+(1+v/M)*147
   s.text(L,151,'工况与输入区间',17,C.ink,'start',650)
   s.text(274,151,D.fmt(-M),13,C.mid)
   s.text(568,151,D.fmt(M),13,C.mid,'end')
   ;['下界','估计','上界','代价'].forEach((v,j)=>s.text(605+56*j,151,v,13,C.mid,'middle'))
   const h=Math.min(54,460/tr.length)
   s.box(px(-m.d),164,px(m.d)-px(-m.d),tr.length*h,'#F3F2EB')
   for(const v of [-m.d,0,m.d])s.line(px(v),164,px(v),164+tr.length*h,v?C.X:C.mid,1,'',v!==0)
   tr.forEach(({i,v},k)=>{
     const y=164+h*(k+.5)
     const hot=pr?.checks.some(c=>c.i===i)
     if(hot)s.box(L,y-h*.43,4,h*.86,C.P)
     s.text(L+11,y+5,V.id(i),14,C.mid)
     s.text(L+49,y+5,m.ir.g[i],15,hot?C.P:C.ink,'start',hot?700:500,'',156)
     if(v){
       s.line(px(v[0]),y,px(v[2]),y,C.ink,2)
       for(const u of [v[0],v[2]])s.line(px(u),y-5,px(u),y+5,C.ink,1.6)
       s.dot(px(v[1]),y,4.5,hot?C.P:C.C)
       ;[...v.slice(0,3),v[3]??1].forEach((q,j)=>s.text(605+56*j,y+5,q,14,C.ink,'middle',500,'cell'+i+'-'+j,53))
     }else s.text(632,y+5,m.omit.has(i)?'已移除':'缺失',14,C.dim)
     s.line(L,y+h/2,leftW+49,y+h/2,C.line,.85)
   })
   s.box(sep+20,146,388,472,'#F1F6F3','',13)
   const x=sep+45
   s.text(x,186,'当前判定',15,C.mid)
   s.text(x,227,R.labels[t.state],30,C[t.state],'start',700)
   const rows=[['所需组数','每侧 '+t.k+' 组'],['确定正向 / 负向',t.a+' / '+t.b],['可达正向 / 负向',t.p+' / '+t.n],['去重后工况',t.v],['保证 / 可行界',t.G+' / '+t.P],['破坏数',t.g],['核验代价下界',pr?.cost??'无解']]
   rows.forEach(([v,q],i)=>{
     const y=265+i*36
     s.text(x,y,v,15,C.mid)
     s.text(W-L-25,y,q,16,C.ink,'end',650,'',188)
   })
   s.line(x,510,W-L-25,510,C.line)
   let label,detail
   if(t.state==='P'){
     label='有利复测方向'
     detail=pr.checks.map(e=>V.id(e.i)+' '+(e.side==='+'?'> +':'< −')+t.d).join('，')
   }else if(t.state==='C'){
     label='再少一组就会改变判定的工况'
     detail=t.critical.map(V.id).join('、')||'没有单点依赖'
   }else{
     label=t.m?'补充独立工况':'缺乏可用证据'
     detail=t.m?'至少还需 '+t.gap+' 组方向合适的新工况':'先核查输入中的缺失项'
   }
   s.text(x,543,label,16,C.ink,'start',650)
   s.text(x,574,detail,15,C.mid,'start',500,'',338)
   s.text(L,643,'正向 > +'+t.d+'　负向 < −'+t.d+'　·　复测建议假设结果有利，不描述成功概率。长字段以原始 JSON 为准。',13,C.mid)
   return s
 }
 function pages(input,opt={}){
   const m=V.compile(input,opt),v=m.view
   const focus=opt.focus??m.ir.focus,a=m.rows[focus]
   if(!a)throw Error('选中行不存在')
   const ids=opt.indices??m.rows.map((_,i)=>i)
   const slides=[],mode=opt.mode||m.ir.axis
   if(v!=='forest'){
     let step=7
     const sample=V.chart(m,{width:1168,focus,mode,indices:[ids[0]]})
     if(sample.areas[0].h>456)throw Error('单项工况过多，演示图版装不下。请改用 svg() 单独输出图形或切换到精确表。')
     if(sample.areas[0].h>66)step=Math.max(1,Math.floor(456/sample.areas[0].h))
     for(let offset=0;offset<ids.length;offset+=step){
       const indices=ids.slice(offset,offset+step)
       const chart=V.chart(m,{width:1168,mode,focus,indices})
       const s=base(m,m.ir.title+'  /  '+V.names[v],scope(m))
       s.put(chart,L,123)
       if(v==='fold'){
         const cs=[['必有',C.bandC],['可有',C.bandP],['误配',C.bandX],['未达','#E9EEEC']]
         cs.forEach(([label,c],i)=>{
           const x=W-L-78*(4-i)
           s.box(x,79,20,13,c)
           if(i===1||i===2)s.hatch(x,79,20,13,i===2)
           s.text(x+28,91,label,14,C.ink)
         })
         // Keep the threshold separate from the swatches.
         const entry=s.e.find(e=>e.t==='t'&&e.s===scope(m))
         entry.x=W-L-334
         const title=s.e.find(e=>e.t==='t'&&e.s===s.title)
         if(title)title.s=D.fit(title.s,490,32)
       }
       const distortion=chart.map?(mode==='linear'?' 线性轴。':' '+V.axes[mode]+'，长度不代表精确比例。'):''
       s.text(L,643,mottos[v]+distortion,14,C.mid,'start',500,'',1162)
       slides.push(s)
     }
   }
   if(opt.details!==false||v==='forest'){
     for(let i=0;i<a.cells.length;i+=11)slides.push(evidence(m,a,Array.from({length:Math.min(11,a.cells.length-i)},(_,j)=>i+j)))
   }
   slides.forEach((s,i)=>foot(s,m,i,slides.length))
   return slides
 }
 function stack(pages){
   const sheet=new D.Scene(W,H*pages.length,'RIFT · 可编辑图版')
   pages.forEach((s,i)=>sheet.put(s,0,i*H,'p'+i+'-'))
   return sheet.svg()
 }
 function svg(input,opt={}){return stack(pages(input,opt))}
 function pptx(input,opt={}){return P.write(pages(input,opt))}
 function csv(m){
   const quote=v=>{
     let s=String(v)
     if(typeof v==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s
     return '"'+s.replaceAll('"','""')+'"'
   }
   const rows=[['项目','工况','下界','点估计','上界','核验代价','移除','门槛','剔除预算','判定','保证界','可行界','放宽界','误配缺口','最低代价','方向','单位','来源']]
   for(const a of m.rows){
     const pr=R.plan(a.cells,m.d,m.r)
     a.raw.forEach((c,i)=>{
       const t=a.t
       rows.push([a.name,m.ir.g[i],...(c?[...c.slice(0,3),c[3]??1]:['','','','']),m.omit.has(i)?1:0,m.d,m.r,R.labels[t.state],t.G,t.P,t.S,t.gap,pr?.cost??'',m.omit.has(i)?'已移除':R.meaning[t.marks[i]],m.ir.unit,m.ir.source])
     })
   }
   return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')
 }
 return {unit,pages,svg,pptx,stack,csv}
})
