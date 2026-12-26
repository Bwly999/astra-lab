/* RIFT primitive display list. All dimensions are CSS pixels. */
(function(root,factory){
  const api=factory()
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.RiftDraw=api
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict'
  const palette={
    ink:'#132F35', mid:'#4E6469', dim:'#65777A', line:'#DBE3E0', faint:'#EBEFED',
    paper:'#FFFFFF',fog:'#F6F8F7', selected:'#E8F4EF',
    C:'#007A69', P:'#365EB3',X:'#B9401F', N:'#5C6D73', M:'#718086',
    softC:'#DEF1E9',softP:'#E4EBFC',softX:'#FBE7DE',softN:'#EDF0EF',softM:'#F4F4F1',
    bandC:'#007A69',bandP:'#A8BFEE',bandX:'#F6B08B',hatchP:'#547CCC',hatchX:'#BE472B'
  }
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])}
  const fix=v=>Math.round(v*10000)/10000
  // Conservative approximation for CJK and Latin labels, applied before text reaches either backend.
  const em=s=>[...String(s)].reduce((t,c)=>t+(/[\u0000-\u007F]/.test(c)?(/[il.,: !|]/.test(c)?.31:/[MW@]/.test(c)?.98:.64):1.02),0)
  function fit(s,w,sz){
    s=String(s)
    if(em(s)*sz<=w)return s
    let a=''
    for(const c of s){if(em(a+c+'…')*sz>w)return a+'…';a+=c}
    return a
  }
  function fmt(v,n=6){
    const s=String(v)
    if(s.length<=n)return s
    return '≈'+Number(v).toPrecision(Math.max(1,n-3))
  }
  class Scene {
    constructor(w,h,title='RIFT'){
      if(!(Number.isFinite(w)&&w>0&&Number.isFinite(h)&&h>0))throw new Error('Invalid scene size')
      this.w=w;this.h=h;this.title=title;this.e=[]
    }
    box(x,y,w,h,f,tag='',radius=0){
      this.e.push({t:'r',x,y,w:Math.max(0,w),h:Math.max(0,h),f,tag,radius})
    }
    line(x,y,X,Y,f=palette.line,b=1,tag='',dash=false){this.e.push({t:'l',x,y,X,Y,f,b,tag,dash})}
    dot(x,y,r,f,tag=''){this.e.push({t:'c',x,y,r,f,tag})}
    text(x,y,s,size=13,f=palette.ink,anchor='start',weight=500,tag='',max=Infinity){
      const value=String(s)
      this.e.push({t:'t',x,y,s:fit(value,max,size),size,f,anchor,weight,tag})
    }
    hatch(x,y,w,h,cross=false){
      const color=cross?palette.hatchX:palette.hatchP
      for(let a=0;a<w+h;a+=cross?8:6){
        const x0=Math.max(0,a-h),x1=Math.min(w,a)
        if(x1<=x0)continue
        this.line(x+x0,y+a-x0,x+x1,y+a-x1,color,cross?1.25:1)
        if(cross)this.line(x+x0,y+h-a+x0,x+x1,y+h-a+x1,color,1.1)
      }
    }
    put(s,x,y,prefix=''){
      for(const elem of s.e){
        const a={...elem,x:elem.x+x,y:elem.y+y,tag:elem.tag?prefix+elem.tag:''}
        if(a.t==='l'){a.X+=x;a.Y+=y}
        this.e.push(a)
      }
      return this
    }
    svg(opts={}){
      const {w,h,title,e}=this
      const head='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(title)+'" font-family="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif" style="font-variant-numeric:tabular-nums;'+(opts.fluid?'width:100%;height:auto;display:block;':'')+'"><title>'+esc(title)+'</title>'
      let body=''
      for(const p of e){
        const tag=p.tag?' data-slot="'+esc(p.tag)+'"':''
        const x=fix(p.x),y=fix(p.y),f=esc(p.f)
        if(p.t==='r')body+='<rect x="'+x+'" y="'+y+'" width="'+fix(p.w)+'" height="'+fix(p.h)+'" rx="'+(p.radius||0)+'" fill="'+f+'"'+tag+'/>'
        if(p.t==='c')body+='<circle cx="'+x+'" cy="'+y+'" r="'+fix(p.r)+'" fill="'+f+'"'+tag+'/>'
        if(p.t==='l')body+='<line x1="'+x+'" y1="'+y+'" x2="'+fix(p.X)+'" y2="'+fix(p.Y)+'" stroke="'+f+'" stroke-width="'+fix(p.b)+'"'+(p.dash?' stroke-dasharray="3 3"':'')+tag+'/>'
        if(p.t==='t')body+='<text x="'+x+'" y="'+y+'" text-anchor="'+p.anchor+'" font-size="'+p.size+'" font-weight="'+p.weight+'" fill="'+f+'"'+tag+'>'+esc(p.s)+'</text>'
      }
      return head+body+'</svg>'
    }
  }
  return {Scene,palette,esc,em,fit,fmt}
})
