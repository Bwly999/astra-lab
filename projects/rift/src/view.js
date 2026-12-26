/* RIFT 1.0 | reusable SVG and editable display-list compiler */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./rift'),require('./reference'),require('./draw'),require('./scale'))
  else root.RiftView=factory(root.Rift,root.RiftRef,root.RiftDraw,root.RiftScale)
})(typeof globalThis==='object'?globalThis:this,function(R,F,D,S){
  'use strict'
  const {Scene,palette:C,fmt,em}=D
  const names={fold:'反转尺',count:'事件扫描',plan:'核验配额',forest:'森林图',heat:'热图',table:'精确表'}
  const axes={auto:'保序读窗',window:'固定读窗',linear:'线性原轴',log:'对数轴',rank:'端点等距',elastic:'全量保序',pin:'只保序'}
  const id=i=>i>=26?'#'+(i+1):String.fromCharCode(i+65)
  const signed=n=>n>0?'+'+n:String(n)
  const kind=z=>z==='?'?'X':z==='A'||z==='a'?'C':z==='B'||z==='b'?'P':'N'
  function compile(input,opts={}){
    const ir=R.parse(input),d=opts.d??ir.at[0],r=opts.r??ir.at[1]
    if(!Number.isInteger(r)||r<0||r>=ir.g.length)throw Error('剔除预算超出工况数')
    const view=opts.view??ir.view
    if(!Object.hasOwn(names,view))throw Error('未知视图')
    const omit=new Set(opts.omit||[])
    const rows=ir.rows.map((row,i)=>{
      const raw=row.slice(1),cells=R.without(raw,omit)
      const ix=R.index(cells),t=R.inspect(cells,d,r)
      const b=view==='table'?F.table(cells,d,r):null
      const a={name:row[0],i,raw,cells,t,ix,b,miss:raw.filter(x=>!x).length}
      if(view==='plan')a.plan=R.plan(cells,d,r)
      return a
    })
    const levelCount=Math.min(4,ir.g.length)
    const start=Math.max(0,Math.min(r-1,ir.g.length-levelCount))
    const levels=Array.from({length:levelCount},(_,i)=>start+i)
    const max=Math.max(1e-7,d,...rows.map(a=>a.ix.slice(0).S))||1
    const rawMax=Math.max(1e-7,d,...rows.map(a=>a.ix.range))
    const maxG=Math.max(0,...rows.map(a=>a.t.G))
    return {ir,d,r,rows,view,levels,max:max===1e-7&&d===0&&!rows.some(a=>a.ix.slice(0).S)?1:max,
      rawMax:rawMax===1e-7&&d===0&&!rows.some(a=>a.ix.range)?1:rawMax,
      omit,winners:rows.filter(a=>a.t.m&&a.t.G===maxG).map(a=>a.i),maxG}
  }
  function mapFor(model,width,mode='auto'){
    const {d,max,rows}=model
    const events=mode==='rank'?rows.flatMap(a=>a.ix.all().flatMap(b=>[b.G,b.P,b.S])):[]
    return S.scale(width,d,max,mode,events,14,rows.map(a=>a.t.G))
  }
  function axis(s,map,x,y){
    const {max,d,width,probe}=map
    const tick=(v,end)=>s.text(x+map.x(v),y,fmt(v,6),11,C.mid,end?'end':'middle',500,'tick'+v)
    const label='±'+fmt(d,6)
    const size=em(label)*11+14,center=Math.max(size/2,Math.min(width-size/2,probe))
    // Reserve each actual label's footprint, including scientific notation.
    const reserved=[[center-size/2,center+size/2]]
    function fits(lo,hi){
      if(lo<0||hi>width||reserved.some(([a,b])=>a<hi+7&&b>lo-7))return false
      reserved.push([lo,hi]);return true
    }
    if(fits(0,8))s.text(x,y,'0',11,C.mid,'start')
    if(fits(width-em(fmt(max,6))*11,width))tick(max,true)
    if(width>=260&&max>.001){
      const step=10**Math.floor(Math.log10(max/3))
      const inc=[1,2,2.5,5,10].map(a=>a*step).find(a=>a>=max/(width>400?5:3))||step*10
      let last=-20
      for(let v=inc;v<max-1e-8;v+=inc){
        const value=+v.toPrecision(6),u=map.x(value),half=em(fmt(value,6))*5.5
        if(u>24&&u<width-18&&u-last>42&&fits(u-half,u+half)){tick(value);last=u}
      }
    }
    s.box(x+center-size/2,y-14,size,20,C.ink,'',4)
    s.text(x+center,y,label,11,'#fff','middle',700,'threshold')
    s.line(x+center,y+6,x+probe,y+11,C.ink,1.3)
  }
  function status(s,t,x,y,k,small=false){
    const state=t.state,txt=R.labels[state],w=small?43:54
    s.box(x-w/2,y-12,w,24,C['soft'+state],'',5)
    s.text(x,y+4.6,txt,small?12:13,C[state],'middle',700,k+'state')
  }
  function left(s,a,x,y,space,key,dens=false){
    const size=dens?12:14
    s.text(x,y-2,a.name,size,C.ink,'start',650,key+'name',space)
    const label=a.t.m+'/'+a.cells.length+' 组'
    s.text(x,y+15,label,11,C.mid,'start',500,key+'valid',space)
  }
  function region(s,a,y,h){
    s.areas.push({i:a.i,y,h,label:a.name+'，'+R.labels[a.t.state]+'，保证界 '+a.t.G+'，可行界 '+a.t.P+'，可用 '+a.t.m+' 组'})
  }
  function background(s,a,y,h,focus){
    region(s,a,y,h)
    if(focus===a.i){
      s.box(0,y,s.w,h,C.selected)
      s.box(0,y,3,h,C.C)
    }
    s.line(0,y+h,s.w,y+h,C.line,.8)
  }
  function foldRows(model,opt,rows,W){
    const {levels,r,d,view}=model,small=W<485,compact=W<370
    const wantCount=view==='count'
    const H=small?58:65,L=small?8:15,plotX=small?(compact?68:84):119
    const valW=small?0:(W<640?78:112),right=small?55:79,plotW=W-plotX-right-valW
    const map=mapFor(model,plotW,opt.mode||'auto'),y0=39
    const s=new Scene(W,y0+H*rows.length+1,model.ir.title+' · '+names[view])
    s.areas=[];s.map=map;s.plotX=plotX;s.levels=levels
    s.box(0,0,W,s.h,C.paper)
    s.text(L,23,'项目',12,C.mid)
    axis(s,map,plotX,22)
    if(!small)s.text(W-right+1-valW/2,23,wantCount?'容量  实 / 可':'界值  实 / 可',11,C.mid,'middle')
    s.text(W-right/2,23,'判定',11,C.mid,'middle')
    s.line(0,y0,W,y0,C.line)
    rows.forEach((a,i)=>{
      const y=y0+i*H,mid=y+H/2,key='r'+a.i+'-',t=a.t
      background(s,a,y,H,opt.focus)
      left(s,a,L,mid,plotX-L-(small?5:23),key,small)
      if(!t.m)s.text(plotX,mid+4,'无可用工况',12,C.M,'start',400,'',plotW)
      else if(wantCount){
        const ymax=Math.max(1,...model.rows.map(q=>q.ix.depth(0).s),r+1)
        const yt=c=>y+H-9-(H-20)*c/ymax
        s.line(plotX,yt(0),plotX+plotW,yt(0),C.line)
        s.line(plotX,yt(r+1),plotX+plotW,yt(r+1),C.mid,1,'',true)
        const steps=a.ix.all()
        for(const [role,color,weight] of [['S',C.X,1.4],['P',C.P,2],['G',C.C,2.2]]){
          const nonzero=steps.filter(q=>q[role]>0).map(q=>q[role]).reverse()
          let h=nonzero.length,last=plotX
          for(const v of nonzero){
            const xx=plotX+map.x(v)
            if(xx>last)s.line(last,yt(h),xx,yt(h),color,weight)
            s.line(xx,yt(h),xx,yt(h-1),color,weight,key+role+h)
            h--;last=xx
          }
          if(last<plotX+plotW)s.line(last,yt(0),plotX+plotW,yt(0),color,weight)
        }
        S.gate(s,map,plotX,y+9,H-17,key)
      }else{
        const ys=small?8:9,gap=1.1,fullHeight=small?39:44
        const levelH=(fullHeight-9)/levels.length
        let yy=y+ys
        for(const v of levels){
          const hh=levelH+(v===r?9:0)
          S.bands(s,a.ix.slice(v),map,plotX,yy,hh-gap,key+'k'+v+'-')
          if(v===r){
            if(!small)s.text(plotX-9,yy+hh/2+3.2,'r'+v,10,C.ink,'end',700,key+'active')
            s.box(plotX-4,yy,2.2,hh-gap,C.ink)
          }
          yy+=hh
        }
        S.gate(s,map,plotX,y+ys,fullHeight-gap,key)
      }
      if(!small){
        const cx=W-right-valW/2
        const values=wantCount?[t.g,t.h]:[t.G,t.P]
        s.text(cx-6,mid+4,fmt(values[0],W<640?4:6),13,C.C,'end',670,key+'value0',valW/2-6)
        s.text(cx,mid+4,'/',12,C.dim,'middle')
        s.text(cx+6,mid+4,fmt(values[1],W<640?4:6),13,C.P,'start',670,key+'value1',valW/2-6)
      }
      status(s,t,W-right/2,mid,key,small)
    })
    return s
  }
  function tableRows(model,opt,rows,W){
    const tight=W<530,leftW=tight?Math.min(78,W*.22):130
    const labels=tight?['实','可','松','破','费','判定']:['保证界','可行界','放宽界','破坏数','最低费','判定']
    const col=(W-leftW-(tight?50:78))/5
    const chars=Math.max(2,Math.floor((col-4)/7.3))
    const linesNeeded=Math.max(...rows.map(a=>Math.max(...[a.b.G,a.b.P,a.b.S,a.b.g,a.b.cost??0].map(v=>Math.ceil(String(v).length/chars)))))
    const wide=linesNeeded>1,H=wide?Math.max(66,linesNeeded*13+14):(tight?49:54),y0=38
    const s=new Scene(W,y0+H*rows.length+1,'精确表')
    s.areas=[]
    s.box(0,0,W,s.h,C.paper)
    const X=i=>i===5?W-(tight?25:39):leftW+(i+.5)*col
    s.text(8,23,'项目',12,C.mid)
    labels.forEach((label,i)=>s.text(X(i),23,label,tight?11:12,C.mid,'middle'))
    s.line(0,y0,W,y0,C.line)
    rows.forEach((a,i)=>{
      const y=y0+i*H,mid=y+H/2,key='r'+a.i+'-',b=a.b
      background(s,a,y,H,opt.focus)
      left(s,a,8,mid,leftW-9,key,tight)
      const vals=[b.G,b.P,b.S,b.g,b.cost??'—']
      vals.forEach((v,j)=>{
        const str=String(v),lines=wide?(str.match(new RegExp('.{1,'+chars+'}','g'))||['']):[str]
        lines.forEach((txt,q)=>s.text(X(j),mid+4+(q-(lines.length-1)/2)*13,txt,tight?11:12,[C.C,C.P,C.X,C.ink,C.ink][j],'middle',600,key+'t'+j+'-'+q))
      })
      status(s,b,X(5),mid,key,tight)
    })
    return s
  }
  function heatRows(model,opt,rows,W){
    const m=model.ir.g.length,small=W<510,leftW=small?70:115
    const n=Math.min(m,Math.max(1,Math.floor((W-leftW-8)/27))),w=(W-leftW-8)/n
    const H=Math.ceil(m/n)*60+8,y0=6
    const s=new Scene(W,H*rows.length+10,'标注热图')
    s.areas=[];s.box(0,0,W,s.h,'#FFF')
    rows.forEach((a,i)=>{
      const y=y0+H*i,key='r'+a.i+'-'
      background(s,a,y,H,opt.focus)
      left(s,a,8,y+H/2,leftW-10,key,small)
      F.tags(a.cells,model.d).forEach((z,j)=>{
        const x=leftW+w*(j%n),yy=y+Math.floor(j/n)*60
        const k=kind(z),solid=z==='A'||z==='B'
        s.text(x+w/2,yy+15,id(j),11,C.mid,'middle',500,key+'id'+j)
        s.box(x+1,yy+20,w-2,39,solid?C[k]:C['soft'+k],'',3)
        const tone=solid?'#FFF':C[k]
        s.text(x+w/2,yy+38,R.sym[z],17,tone,'middle',700,key+'mark'+j)
        s.text(x+w/2,yy+53,z==='_'?'–':(a.cells[j][3]??1),11,tone,'middle',500,key+'fee'+j,w-4)
      })
    })
    return s
  }
  function forestRows(model,opt,rows,W){
    const {ir,rawMax:M,d}=model,small=W<520
    const rowH=small?26:25,head=41,H=ir.g.length*rowH+head+12
    const s=new Scene(W,rows.length*H+1,ir.title+' · 森林图')
    s.areas=[];s.box(0,0,W,s.h,C.paper)
    const L=small?(ir.g.length>26?40:32):126,Rt=W-(small?141:206),x=v=>L+(Rt-L)*(.5+v/(2*M))
    const px=j=>Rt+((W-Rt-5)/4)*(j+.5)
    rows.forEach((a,i)=>{
      const y=H*i,key='r'+a.i+'-'
      background(s,a,y,H,opt.focus)
      s.text(9,y+24,a.name,small?12:14,C.ink,'start',700,key+'name',small?77:119)
      if(!small){
        s.text(L,y+24,fmt(-M),11,C.mid)
        s.text(Rt,y+24,fmt(M),11,C.mid,'end')
      }
      ;['下界','估计','上界','代价'].forEach((v,j)=>s.text(px(j),y+24,v,11,C.mid,'middle'))
      s.box(x(-d),y+head-6,Math.max(0,x(d)-x(-d)),H-head-3,'#F3EEE4')
      for(const q of [-d,0,d])s.line(x(q),y+head-7,x(q),y+H-9,q?C.X:C.mid,1,'',!!q)
      a.cells.forEach((v,j)=>{
        const yy=y+head+rowH*(j+.5)-5
        s.text(8,yy+4,id(j)+(small?'':'  '+ir.g[j]),12,C.mid,'start',500,key+'id'+j,L-12)
        if(!v){s.text(px(0),yy+4,model.omit.has(j)?'移除':'缺失',11,C.mid,'middle',500,key+'missing'+j);return}
        s.line(x(v[0]),yy,x(v[2]),yy,C.ink,1.7,key+'range'+j)
        for(const a of [v[0],v[2]])s.line(x(a),yy-4,x(a),yy+4,C.ink,1.5)
        s.dot(x(v[1]),yy,3.7,C.C,key+'est'+j)
        ;[...v.slice(0,3),v[3]??1].forEach((a,z)=>s.text(px(z),yy+4,a,small?11:12,z===1?C.ink:C.mid,'middle',z===1?680:500,key+'v'+j+'-'+z,(W-Rt-5)/4-1))
      })
    })
    return s
  }
  function planRows(model,opt,rows,W){
    const small=W<520,leftW=small?68:114,k=model.r+1,feeW=small?55:86
    const half=(W-leftW-feeW)/2,n=Math.max(1,Math.floor(half/33)),cell=Math.min(47,half/Math.min(n,k))
    const H=Math.max(63,Math.ceil(k/n)*43+12),y0=39
    const s=new Scene(W,y0+H*rows.length+1,'核验配额')
    s.areas=[];s.box(0,0,W,s.h,C.paper)
    s.text(9,24,'项目',12,C.mid)
    ;['正向  +','负向  −'].forEach((z,i)=>s.text(leftW+(i+.5)*half,24,z,12,C.mid,'middle'))
    s.text(W-feeW/2,24,'最低费',11,C.mid,'middle')
    s.line(0,y0,W,y0,C.line)
    rows.forEach((a,i)=>{
      const y=y0+H*i,mid=y+H/2,key='r'+a.i+'-'
      background(s,a,y,H,opt.focus)
      left(s,a,8,mid,leftW-10,key,small)
      if(!a.plan){
        const alert=a.t.state==='X'?'误配 · 重复占用':a.t.state==='M'?'无可用工况':'未达 · 至少缺 '+a.t.gap+' 组'
        s.text(leftW+half,mid+4,alert,small?12:13,C[a.t.state],'middle',600,key+'alert')
      }else{
        for(const [j,list] of [a.plan.pos,a.plan.neg].entries())list.forEach((entry,q)=>{
          const x=leftW+half*j+half/2+cell*(q%n-Math.min(n,k)/2)
          const yy=y+H/2-Math.ceil(k/n)*21.5+Math.floor(q/n)*43
          const todo=a.plan.checks.find(e=>e.i===entry)
          const tone=todo?C.P:C.C
          s.box(x+1,yy+2,cell-2,39,todo?C.softP:C.softC,'',4)
          s.text(x+cell/2,yy+18,id(entry),13,tone,'middle',720,key+'id'+j+'-'+q)
          s.text(x+cell/2,yy+33,todo?'费'+todo.fee:'有',11,tone,'middle',500,key+'fee'+j+'-'+q,cell-2)
        })
      }
      s.text(W-feeW/2,mid+5,a.plan?.cost??'—',15,C.ink,'middle',700,key+'cost',feeW-3)
    })
    return s
  }
  function chart(model,opt={}){
    opt={mode:model.ir.axis,focus:model.ir.focus,...opt}
    const width=Math.max(260,Math.floor(opt.width??760))
    const rows=opt.indices?opt.indices.map(i=>model.rows[i]):model.rows
    if(!rows.length)throw Error('没有可绘制的行')
    const f={fold:foldRows,count:foldRows,heat:heatRows,forest:forestRows,plan:planRows,table:tableRows}[model.view]
    return f(model,opt,rows,width)
  }
  function render(input,opt={}){
    const m=compile(input,opt)
    return chart(m,opt)
  }
  function svg(input,opt={}){return render(input,opt).svg()}
  return {compile,chart,render,svg,mapFor,names,axes,kind,id,signed,axis,status}
})
