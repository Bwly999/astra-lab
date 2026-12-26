/* Minimal PresentationML writer for RIFT primitive lists. No external templates
   or binaries. ZIP store mode, native text boxes, editable shapes and patterns. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./draw'))
  else root.RiftPptx=factory(root.RiftDraw)
})(typeof globalThis==='object'?globalThis:this,function(D){
  'use strict'
  const enc=new TextEncoder()
  const crcTable=Array.from({length:256},(_,x)=>{
    for(let i=0;i<8;i++)x=x&1?0xEDB88320^(x>>>1):x>>>1
    return x>>>0
  })
  const crc=data=>{
    let v=-1
    for(const c of data)v=(v>>>8)^crcTable[(v^c)&255]
    return (v^-1)>>>0
  }
  const u16=(v)=>[v&255,(v>>>8)&255]
  const u32=(v)=>[...u16(v),...u16(v>>>16)]
  function zip(entries){
    const parts=[],directory=[]
    let offset=0
    for(const [path,s] of entries){
      const name=enc.encode(path),data=enc.encode(s)
      const common=[...u16(20),...u16(2048),...u16(0),...u16(0),...u16(0x5821),...u32(crc(data)),...u32(data.length),...u32(data.length),...u16(name.length),0,0]
      const header=Uint8Array.from([80,75,3,4,...common,...name])
      parts.push(header,data)
      directory.push(Uint8Array.from([80,75,1,2,...u16(20),...common,0,0,0,0,0,0,0,0,0,0,...u32(offset),...name]))
      offset+=header.length+data.length
    }
    const ds=directory.reduce((v,x)=>v+x.length,0)
    const end=Uint8Array.from([80,75,5,6,0,0,0,0,...u16(directory.length),...u16(directory.length),...u32(ds),...u32(offset),0,0])
    const out=new Uint8Array(offset+ds+end.length)
    let pos=0
    for(const a of [...parts,...directory,end]){out.set(a,pos);pos+=a.length}
    return out
  }
  const prefix='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const doc='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const ns=`xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${doc}"`
  const mime='application/vnd.openxmlformats-officedocument.'
  const rels=list=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([type,to],i)=>`<Relationship Id="rId${i+1}" Type="${doc}/${type}" Target="${to}"/>`).join('')}</Relationships>`
  const start='<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name="RIFT"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
  const ending='</p:spTree>'
  const blank=`<p:cSld name="RIFT">${start}${ending}</p:cSld>`
  const mapping='<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
  const useMaster='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'
  const rgb=c=>`<a:srgbClr val="${c.slice(1).toUpperCase().replace(/^([A-F0-9])([A-F0-9])([A-F0-9])$/,'$1$1$2$2$3$3')}"/>`
  const solid=c=>`<a:solidFill>${rgb(c)}</a:solidFill>`
  const colors={dk1:'#132F35',lt1:'#FFFFFF',dk2:'#153B3B',lt2:'#F4F5F1',accent1:'#007A69',accent2:'#365EB3',accent3:'#B9401F',accent4:'#849994',accent5:'#D89C43',accent6:'#96ACCB',hlink:'#00594D',folHlink:'#684E91'}
  const fonts='<a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/>'
  function theme(){
    const fills='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
    const line=v=>`<a:ln w="${v}" cap="flat" cmpd="sng" algn="ctr">${fills}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>`
    return `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="RIFT"><a:themeElements><a:clrScheme name="RIFT">${Object.entries(colors).map(([k,c])=>'<a:'+k+'>'+rgb(c)+'</a:'+k+'>').join('')}</a:clrScheme><a:fontScheme name="RIFT"><a:majorFont>${fonts}</a:majorFont><a:minorFont>${fonts}</a:minorFont></a:fontScheme><a:fmtScheme name="RIFT"><a:fillStyleLst>${fills.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[9525,12700,19050].map(line).join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fills.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`
  }
  const noFill='<a:noFill/>',noLine='<a:ln><a:noFill/></a:ln>'
  function shape(p,idx,unit,wMax){
    const u=v=>Math.round(unit*v)
    const {esc,em,palette:C}=D
    if(p.t==='l'&&(p.f===C.hatchP||p.f===C.hatchX))return ''
    if(p.t==='r'&&(!p.w||!p.h))return ''
    let x=p.x,y=p.y,w=p.w,h=p.h,flip='',geo='rect',body='',fill=solid(p.f),stroke=noLine
    if(p.t==='l'){
      x=Math.min(p.x,p.X);y=Math.min(p.y,p.Y);w=Math.abs(p.x-p.X);h=Math.abs(p.y-p.Y)
      flip=(p.X<p.x?' flipH="1"':'')+(p.Y<p.y?' flipV="1"':'')
      geo='line';fill=noFill
      stroke=`<a:ln w="${Math.max(1,u(p.b))}" cap="flat">${solid(p.f)}<a:prstDash val="${p.dash?'dash':'solid'}"/></a:ln>`
    }
    if(p.t==='c'){geo='ellipse';x-=p.r;y-=p.r;w=h=p.r*2}
    if(p.t==='t'){
      const align={start:'l',middle:'ctr',end:'r'}[p.anchor]
      w=Math.min(wMax,Math.max(p.size*1.8,(em(p.s)+.65)*p.size*1.09))
      if(p.anchor==='middle')x-=w/2
      if(p.anchor==='end')x-=w
      x=Math.max(0,x);w=Math.min(w,wMax-x)
      h=p.size*1.54;y-=p.size*1.16
      const size=Math.max(100,Math.round(p.size*unit/127))
      const b=p.weight>=600?1:0
      fill=noFill
      body=`<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="${align}"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr><a:r><a:rPr lang="zh-CN" sz="${size}" b="${b}" dirty="0">${solid(p.f)}${fonts}</a:rPr><a:t>${esc(p.s)}</a:t></a:r><a:endParaRPr lang="zh-CN" sz="${size}"/></a:p></p:txBody>`
    }
    if(p.t==='r'&&(p.f===C.bandP||p.f===C.bandX)){
      const z=p.f===C.bandP
      fill=`<a:pattFill prst="${z?'ltUpDiag':'diagCross'}"><a:fgClr>${rgb(z?C.hatchP:C.hatchX)}</a:fgClr><a:bgClr>${rgb(p.f)}</a:bgClr></a:pattFill>`
    }
    const name=esc(p.tag||(p.t==='t'?p.s.slice(0,45):geo))+' '+idx
    return `<p:sp><p:nvSpPr><p:cNvPr id="${idx}" name="${name}"/><p:cNvSpPr${p.t==='t'?' txBox="1"':''}/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${flip}><a:off x="${u(x)}" y="${u(y)}"/><a:ext cx="${u(w)}" cy="${u(h)}"/></a:xfrm><a:prstGeom prst="${geo}"><a:avLst/></a:prstGeom>${fill}${stroke}</p:spPr>${body}</p:sp>`
  }
  function write(scenes){
    if(!Array.isArray(scenes)||!scenes.length||scenes.length>300)throw Error('Expected 1–300 slide scenes')
    const files=[],types=[]
    const put=(name,xml,type)=>{files.push([name,prefix+xml]);if(type)types.push([name,mime+(type==='theme'?type:'presentationml.'+type)+ '+xml'])}
    const unit=12192000/scenes[0].w,cy=Math.round(scenes[0].h*unit)
    put('_rels/.rels',rels([['officeDocument','ppt/presentation.xml']]))
    put('ppt/theme/theme1.xml',theme(),'theme')
    put('ppt/slideMasters/slideMaster1.xml',`<p:sldMaster ${ns}>${blank}${mapping}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`,'slideMaster')
    put('ppt/slideMasters/_rels/slideMaster1.xml.rels',rels([['slideLayout','../slideLayouts/slideLayout1.xml'],['theme','../theme/theme1.xml']]))
    put('ppt/slideLayouts/slideLayout1.xml',`<p:sldLayout ${ns} type="blank" preserve="1">${blank}${useMaster}</p:sldLayout>`,'slideLayout')
    put('ppt/slideLayouts/_rels/slideLayout1.xml.rels',rels([['slideMaster','../slideMasters/slideMaster1.xml']]))
    const links=[['slideMaster','slideMasters/slideMaster1.xml']]
    scenes.forEach((s,i)=>{
      if(s.w!==scenes[0].w||s.h!==scenes[0].h)throw Error('Slide sizes must match')
      const path='slides/slide'+(i+1)+'.xml'
      links.push(['slide',path])
      const content=s.e.map((p,j)=>shape(p,j+2,unit,s.w)).join('')
      put('ppt/'+path,`<p:sld ${ns}><p:cSld name="${D.esc(s.title)}">${start}${content}${ending}</p:cSld>${useMaster}</p:sld>`,'slide')
      put('ppt/slides/_rels/slide'+(i+1)+'.xml.rels',rels([['slideLayout','../slideLayouts/slideLayout1.xml']]))
    })
    put('ppt/_rels/presentation.xml.rels',rels(links))
    put('ppt/presentation.xml',`<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${scenes.map((s,i)=>`<p:sldId id="${256+i}" r:id="rId${i+2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="${cy}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`,'presentation.main')
    put('[Content_Types].xml',`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.map(([name,type])=>`<Override PartName="/${name}" ContentType="${type}"/>`).join('')}</Types>`)
    return zip(files)
  }
  return {write}
})
