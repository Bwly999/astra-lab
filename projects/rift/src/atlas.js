/* Phase I. Render every mechanism to stand-alone SVG.
   data-slot is an address only. The screen reader below takes VALUES
   exclusively from visible <text> elements. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./rift'),require('./reference'))
  else root.RiftAtlas=factory(root.Rift,root.RiftRef)
})(typeof globalThis==='object'?globalThis:this,function(R,F){
  'use strict'
  const ink='#162d35',muted='#546972',line='#dce5e5',green='#007967',blue='#3367b4',rust='#b34225',lite='#f2f6f6',warm='#fae6da'
  const palette={C:green,P:blue,X:rust,N:muted,M:muted}
  const symbol={C:'实',P:'可',X:'重',N:'空',M:'缺'}
  const inv=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[v,k]))
  const unsym=inv(R.sym),unst=inv(symbol)
  const titles={
    fold:['阈值折阶','横向是门槛，向下依次多剔除一组。绿色到保证上界，蓝色到可实现上界，橙色是因复用而虚高的部分。'],
    count:['事件扫描','从低到高扫过每个端点，观察确定、可行、分开计数的容量何时下降。表中取刚好到达端点后的值。'],
    rank:['五轨折叠','将上下界按方向翻折并分别排序。取前四轨第 k 项，再取并集轨第 2k 项，只有后者能揭露重复占用。'],
    flow:['共享节点','每项只有一个节点，实线通往确定方向，虚线通往可能方向。双向节点不能同时流向两端。'],
    plan:['核验配额','用代价最小的互斥分派填满正负两队。每个框含工况编号，蓝框还要复测。'],
    matrix:['配对矩阵','行取正向、列取负向，查找端点没有重叠的边集合。对角线仅供识别重复占用。'],
    world:['可达格点','每个点代表一组可同时出现的正负数量。色块内表示两边都够。点数没有概率意义。'],
    knockout:['删组分枝','从原始工况集合分出逐个删除的分支，显示每条分支还需要删几项才能破坏保证。'],
    path:['前缀轨迹','按录入顺序逐项加入，跟踪保证、可行、分开计数的累计容量。拐点显示哪一项改变了结论。'],
    cost:['成本边界','把每个删除预算能用的最低复测代价连成曲线。× 表示误配，— 表示未达，不能当作零。'],
    balance:['双侧分池','拆出只能归属一侧的成员，再把双向成员作为共享池逐个分给短的一边。'],
    mask:['阈值翻页','沿时间表一样的横轴改动门槛，保留每个工况的方向变化。每列为一个临界点后的完整状态。'],
    forest:['森林图','共享刻度的端点、估计和容差线，虚线为正负门槛。最右列保留复测代价。'],
    heat:['标注热图','每格用颜色与符号同时展示方向和确定性，保留复测代价。区间的绝对大小没有留下。'],
    table:['等计算表','独立扫描端点并给出每级预算下的三个界值，同时直接列当前判定、最少破坏数与代价。']
  }
  const names=Object.keys(titles)
  const taskMap={fold:'123',count:'123',rank:'123',flow:'124',plan:'124',matrix:'12',world:'12',knockout:'12',path:'12',cost:'124',balance:'12',mask:'123',forest:'12345',heat:'124',table:'1234'}
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])}
  const col=z=>({A:green,B:blue,a:green,b:blue,'?':rust,'.':muted,_:muted})[z]
  const pick=(n,f)=>Array.from({length:n},(_,i)=>f(i))
  const alpha=i=>i<26?String.fromCharCode(65+i):'#'+(i+1)
  const mag=a=>Math.max(1,...a)
  const cost=a=>a?(a[3]??1):'–'
  function lattice(z){
    let pts=new Set(['0,0'])
    for(const s of z){
      const next=new Set()
      for(const point of pts){
        const [p,n]=point.split(',').map(Number)
        if('Aa?'.includes(s))next.add((p+1)+','+n)
        if('Bb?'.includes(s))next.add(p+','+(n+1))
        if(s!=='A'&&s!=='B')next.add(point)
      }
      pts=next
    }
    return Array.from(pts,p=>p.split(',').map(Number))
  }
  function render(id,cells,d=4,r=1,desired=390){
    if(!names.includes(id))throw Error('Unknown atlas method')
    const m=cells.length,k=r+1,positive=Array.from(new Set(cells.flatMap(a=>a?[Math.abs(a[0]),Math.abs(a[2])]:[]))).filter(t=>t>0).sort((a,b)=>a-b)
    const cuts=[0,...positive],domain=mag([...positive,d])
    const W=Math.max(300,desired,({matrix:m*26+68,world:m*26+88,mask:cuts.length*40+48,rank:m*39+96})[id]||0)
    let h=170,body=''
    const text=(x,y,s,c=ink,sz=12,anchor='middle',key='',weight=500)=>{
      body+='<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+c+'" font-size="'+sz+'" font-weight="'+weight+'"'+(key?' data-slot="'+key+'"':'')+'>'+esc(s)+'</text>'
    }
    const rect=(x,y,w,h,c,rx=0)=>body+='<rect x="'+x+'" y="'+y+'" width="'+Math.max(w,0)+'" height="'+Math.max(h,0)+'" rx="'+rx+'" fill="'+c+'"/>'
    const dot=(x,y,r,c)=>body+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
    const rule=(x,y,xx,yy,c=line,b=1,dash='')=>body+='<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'" stroke="'+c+'" stroke-width="'+b+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'
    const header=(s)=>text(13,47,s,muted,11,'start')
    const value=(x,y,s,key,c=ink)=>text(x,y,s,c,13,'middle',key,650)
    const stamp=(x,y,state,key='state')=>{rect(x-13,y-15,26,20,palette[state],4);value(x,y,symbol[state],key,'white')}
    const t=R.inspect(cells,d,r),z=t.marks
    const pr=R.plan(cells,d,r),points=R.index(cells).all()
    const short=(x,y,tag,num,key,color)=>{text(x,y,tag,muted,11,'start');value(x+49,y,num,key,color)}
    rect(0,0,W,30,lite)
    text(13,20,'d = '+d+'    r = '+r+'    k = '+k,ink,12,'start')
    text(W-45,20,'可用',muted,11,'end')
    value(W-24,20,t.m,'m')
    if(id==='fold'||id==='table'){
      const B=id==='table'?F.table(cells,d,r):{...t,cost:pr?.cost??null,bands:points}
      stamp(24,54,B.state)
      short(56,54,'破坏',B.g,'g',green)
      if(id==='table')short(W-101,54,'代价',B.cost??'—','cost',blue)
      else text(W-12,54,'绿 / 蓝 / 橙 为各段右界',muted,11,'end')
      const b=B.bands
      h=92+24*b.length
      const left=42,right=W-125,x=a=>left+(right-left)*a/domain
      const cols=id==='table'?[W*.3,W*.55,W*.83]:[W-100,W-61,W-21]
      text(17,78,'r',muted)
      ;['保证','可行','放宽'].forEach((s,i)=>text(cols[i],78,s,[green,blue,rust][i],11))
      b.forEach((q,i)=>{
        const y=99+i*24
        if(i===r)rect(5,y-17,W-10,23,'#e7efee',3)
        text(17,y,i,i===r?ink:muted)
        if(id==='fold'){
          rect(left,y-13,right-left,14,'#e6ecee')
          rect(left,y-13,x(q.G)-left,14,green)
          rect(x(q.G),y-13,x(q.P)-x(q.G),14,'#99bde9')
          rect(x(q.P),y-13,x(q.S)-x(q.P),14,'#e99876')
          rule(x(d),y-18,x(d),y+6,ink,1.5)
        }
        ;['G','P','S'].forEach((s,j)=>value(cols[j],y,q[s],s+i,[green,blue,rust][j]))
      })
      h+=5
    }else if(id==='count'||id==='path'){
      const isCount=id==='count',seq=isCount?cuts:cells.map((_,i)=>i+1)
      const states=seq.map(a=>isCount?R.index(cells).depth(a):R.index(cells.slice(0,a)).depth(d))
      header(isCount?'门槛     容量随门槛变化':'前缀     容量随工况加入而变化')
      const cols=[W-104,W-63,W-22],x=v=>52+(W-183)*v/m
      ;['保证','可行','放宽'].forEach((s,i)=>text(cols[i],47,s,[green,blue,rust][i],11))
      h=66+seq.length*23
      seq.forEach((a,i)=>{
        const y=68+i*23,at=isCount?(a<=d&&!(cuts[i+1]<=d)):i===m-1
        if(at)rect(5,y-16,W-10,22,lite,3)
        value(22,y,isCount?a:alpha(i),'e'+i)
        rule(x(0),y-5,x(m),y-5)
        ;['s','h','g'].forEach((s,j)=>{
          const u=states[i][s],c=[rust,blue,green][j]
          if(i)rule(x(states[i-1][s]),y-28,x(u),y-5,c,1.8)
          dot(x(u),y-5,5-j,c)
          value(cols[2-j],y,u,s+i,c)
        })
      })
      rule(x(k),54,x(k),h-8,ink,1,'3 3')
    }else if(id==='rank'){
      header('框选前四轨第 k 项，并集第 2k 项')
      const seq=[a=>a[0],a=>-a[2],a=>a[2],a=>-a[0],a=>Math.max(-a[0],a[2])]
      seq.forEach((f,i)=>{
        const y=80+i*35,c=i<2?green:i<4?blue:rust
        text(12,y,['必正','必负','可正','可负','并集'][i],c,12,'start')
        const a=cells.map(v=>v?Math.max(0,f(v)):0).sort((a,b)=>b-a)
        a.forEach((v,j)=>{
          const x=79+j*39,chosen=j+1===(i===4?2*k:k)
          rect(x-18,y-19,36,28,chosen?c:lite,4)
          rect(x-16,y+5,32*v/domain,2,chosen?'white':c)
          value(x,y,v,'q'+i+'_'+j,chosen?'white':ink)
        })
      })
      h=248
    }else if(id==='heat'||id==='flow'||id==='forest'){
      const zz=id==='heat'?F.tags(cells,d):z
      if(id==='heat'){
        header('↑ ↓ 确定  + − 可达  ± 共用  · 未达  ∅ 缺失')
        const cols=Math.max(1,Math.floor((W-20)/44)),step=(W-20)/cols
        zz.forEach((s,i)=>{
          const y=69+Math.floor(i/cols)*77,x=10+step*(i%cols+.5)
          text(x,y,alpha(i),muted)
          const solid=s==='A'||s==='B'
          rect(x-step/2+2,y+6,step-4,30,solid?col(s):s==='?'?warm:lite,3)
          text(x,y+27,R.sym[s],solid?'white':col(s),19,'middle','z'+i,700)
          value(x,y+53,cost(cells[i]),'c'+i,muted)
        })
        h=66+Math.ceil(m/cols)*77
      }else if(id==='flow'){
        header('负向                工况    性质    代价                 正向')
        h=67+m*27
        const mid=W/2,hy=(h+46)/2
        zz.forEach((s,i)=>{
          const y=70+i*27
          if('bB?'.includes(s))rule(mid-56,y-5,27,hy,blue,1.8,s==='B'?'':'4 3')
          if('aA?'.includes(s))rule(mid+56,y-5,W-27,hy,green,1.8,s==='A'?'':'4 3')
          rect(mid-57,y-18,114,23,s==='?'?warm:lite,4)
          text(mid-36,y,alpha(i))
          value(mid,y,R.sym[s],'z'+i,col(s));value(mid+36,y,cost(cells[i]),'c'+i)
        })
        dot(26,hy,15,blue);dot(W-26,hy,15,green)
        text(26,hy+5,'−','white',18);text(W-26,hy+5,'+','white',18)
      }else{
        const left=30,right=W-142,x=a=>left+(right-left)*(1+a/domain)/2
        text(left,49,-domain,muted,11,'start');text(right,49,domain,muted,11,'end')
        const cols=[W-120,W-84,W-49,W-17]
        ;['下界','估计','上界','费'].forEach((s,j)=>text(cols[j],49,s,muted,11))
        h=63+m*26
        for(const v of [-d,0,d])rule(x(v),55,x(v),h-8,v?rust:muted,1,v?'3 2':'')
        cells.forEach((a,i)=>{
          const y=71+i*26
          text(14,y,alpha(i),muted)
          if(a){
            rule(x(a[0]),y-5,x(a[2]),y-5,ink,1.7)
            for(const e of [a[0],a[2]])rule(x(e),y-10,x(e),y,ink,1.25)
            dot(x(a[1]),y-5,3.8,green)
            ;[...a.slice(0,3),a[3]??1].forEach((v,j)=>value(cols[j],y,v,'v'+i+'_'+j))
          }else value(cols[0],y,'∅','v'+i+'_0',muted)
        })
      }
    }else if(id==='plan'){
      const ncols=Math.max(1,Math.floor((W/2-30)/45))
      stamp(24,54,t.state);short(57,54,'破坏',t.g,'g',green)
      short(W-98,54,'代价',pr?.cost??'—','cost',blue)
      if(pr){
        ;[pr.pos,pr.neg].forEach((items,j)=>{
          const mid=(j+.5)*W/2
          text(mid,84,j?'负向配额':'正向配额',muted)
          items.forEach((i,a)=>{
            const check=pr.checks.find(e=>e.i===i)
            const x=mid+(a%ncols-(Math.min(ncols,items.length)-1)/2)*45,y=117+Math.floor(a/ncols)*55
            rect(x-20,y-20,40,43,check?blue:green,4)
            value(x,y,alpha(i),'member'+j+'_'+a,'white')
            text(x,y+16,check?'费 '+check.fee:'已有','white',10)
          })
        })
        h=103+Math.ceil(k/ncols)*55
      }else{
        text(W/2,101,t.m?'至少还缺 '+t.gap+' 个可独立分配的工况':'没有可用工况',rust,13)
        h=134
      }
    }else if(id==='matrix'){
      header('行正列负   ● 确定   ○ 可行   × 重用   · 不可')
      z.forEach((a,i)=>{
        text(18,92+i*26,alpha(i),muted)
        text(51+i*26,66,alpha(i),muted)
        z.forEach((b,j)=>{
          const yes='Aa?'.includes(a)&&'Bb?'.includes(b)
          const s=!yes?'·':i===j?'×':a==='A'&&b==='B'?'●':'○',x=51+j*26,y=92+i*26
          rect(x-12,y-18,24,24,i===j?warm:lite)
          value(x,y,s,'e'+i+'_'+j,s==='×'?rust:s==='●'?green:s==='○'?blue:muted)
        })
      })
      h=85+m*26
    }else if(id==='world'){
      header('横轴正向数   纵轴负向数   绿区为双达标')
      h=112+m*26
      const x=p=>46+p*26,y=n=>h-39-n*26
      rect(x(k)-12,y(m)-12,26*(m+1-k),26*(m+1-k),'#daeee6')
      for(let i=0;i<=m;i++){
        text(17,y(i)+4,i,muted);text(x(i),h-13,i,muted)
        rule(x(i),y(0)+9,x(i),y(m)-9);rule(x(0)-9,y(i),x(m)+9,y(i))
      }
      lattice(z).forEach(([p,n],i)=>text(x(p),y(n)+4,'●',p>=k&&n>=k?green:rust,16,'middle','pt'+i))
    }else if(id==='knockout'){
      header('原始判定与删除单项后的破坏数')
      stamp(44,89,t.state)
      stamp(44,127,R.inspect(cells,d,0).state,'base')
      text(16,108,'当前 / r=0',muted,11,'start')
      const y0=69
      z.forEach((s,i)=>{
        const y=y0+i*24,x=W*.56
        const g=R.index(R.without(cells,[i])).depth(d).g
        rule(70,100,x-39,y-4,muted,1)
        text(x-17,y,'−'+alpha(i),muted)
        rect(x,y-14,(W-x-53)*g/Math.max(1,m/2),12,green)
        value(W-25,y,g,'drop'+i)
      })
      h=Math.max(155,69+m*24)
    }else if(id==='cost'){
      header('每级预算对应的最低核验代价')
      const fees=pick(m,i=>R.plan(cells,d,i)?.cost??(i<t.s?'×':'—'))
      const hi=mag(fees.filter(Number.isFinite))
      fees.forEach((f,i)=>{
        const y=74+i*24
        if(i===r)rect(7,y-17,W-14,22,lite,3)
        text(26,y,'r '+i,muted)
        if(Number.isFinite(f)){
          const x=53+(W-116)*f/hi
          if(i)rule(53+(W-116)*fees[i-1]/hi,y-29,x,y-5,blue,2)
          dot(x,y-5,4,f?blue:green)
        }
        value(W-29,y,f,'fee'+i,f==='×'?rust:ink)
      })
      h=72+m*24
    }else if(id==='balance'){
      header('专属正负与未分配共享池')
      ;['A','B','a','b','?'].forEach((s,i)=>{
        const v=z.filter(a=>a===s).length,y=78+i*27
        text(17,y,R.sym[s],col(s),16)
        for(let j=0;j<v;j++)dot(52+j*(W-95)/m,y-5,Math.min(7,(W-95)/m/2-1),col(s))
        value(W-24,y,v,'pool'+i,col(s))
      })
      text(14,224,'共享项依次分给人数较少的一侧',muted,11,'start')
      h=242
    }else if(id==='mask'){
      header('列为阈值，行是工况。± 仍只能分给一边')
      z.forEach((s,i)=>text(16,96+i*26,alpha(i),muted))
      cuts.forEach((v,j)=>{
        const x=52+j*40
        value(x,69,v,'cut'+j)
        cells.forEach((a,i)=>{
          const y=96+i*26,u=R.letter(a,v)
          rect(x-18,y-18,36,24,v<=d&&!(cuts[j+1]<=d)?'#d9e9eb':lite)
          value(x,y,R.sym[u],'mask'+j+'_'+i,col(u))
        })
      })
      h=94+m*26
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+h+'" viewBox="0 0 '+W+' '+h+'" role="img" aria-label="'+titles[id][0]+'" font-family="Arial, Noto Sans CJK SC, sans-serif"><rect width="100%" height="100%" fill="#fff"/>'+body+'</svg>'
  }
  return {titles,names,taskMap,render,symbol,unst,unsym}
})
