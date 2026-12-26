import { zip } from './zip.mjs'
import { xml, check } from './syntax.mjs'
import { W, H, bounds } from './geometry.mjs'
import { leading, familyNames } from './type.mjs'

// Transitional PresentationML. Coordinates are measured on a 1440 × 810 artboard.
// One unit corresponds to 2/3 point on a 13 1/3 × 7 1/2 inch widescreen slide.
const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const schema='http://schemas.openxmlformats.org/'
const office=schema+'officeDocument/2006/relationships'
const drawing=schema+'drawingml/2006/main'
const ns=' xmlns:p="'+schema+'presentationml/2006/main" xmlns:a="'+drawing+'" xmlns:r="'+office+'"'
const emu=v=>Math.round(v*12700*2/3)
const pt=v=>Math.round(v*100*2/3)
const solid=hex=>'<a:solidFill><a:srgbClr val="'+hex.slice(1)+'"/></a:solidFill>'
const background=hex=>'<p:bg><p:bgPr>'+solid(hex)+'<a:effectLst/></p:bgPr></p:bg>'
const plainLine='<a:ln><a:noFill/></a:ln>'
const treeStart='<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/>'+
  '<p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'
const preset=name=>'<a:prstGeom prst="'+name+'"><a:avLst/></a:prstGeom>'
function xfrm(b,group=false) {
  const left=emu(b.x),top=emu(b.y),cx=Math.max(1,emu(b.w)),cy=Math.max(1,emu(b.h))
  const pos=' x="'+left+'" y="'+top+'"/>',size=' cx="'+cx+'" cy="'+cy+'"/>'
  return '<a:xfrm><a:off'+pos+'<a:ext'+size+(group?'<a:chOff'+pos+'<a:chExt'+size:'')+'</a:xfrm>'
}
function geometry(m,b) {
  if (!m.xy) return preset(m.type==='oval'?'ellipse':'rect')
  const x=m.xy
  const cmd=[]
  for (let i=0;i<x.length;i+=2) {
    const kind=i===0?'moveTo':'lnTo'
    cmd.push('<a:'+kind+'><a:pt x="'+emu(x[i]-b.x)+'" y="'+emu(x[i+1]-b.y)+'"/></a:'+kind+'>')
  }
  const closed=m.type==='poly'
  return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>'+
    '<a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="'+Math.max(1,emu(b.w))+
    '" h="'+Math.max(1,emu(b.h))+'" fill="'+(closed?'norm':'none')+'" stroke="'+
    (closed?'0':'1')+'" extrusionOk="0">'+cmd.join('')+(closed?'<a:close/>':'')+
    '</a:path></a:pathLst></a:custGeom>'
}
function textBody(m) {
  const align={left:'l',center:'ctr',right:'r'}[m.align]
  const props=' lang="en-US" altLang="zh-CN" sz="'+pt(m.size)+'" b="'+
    Number(m.bold)+'" i="0" dirty="0"'
  const runs=m.value.split('\n').map(s=>
    '<a:p><a:pPr algn="'+align+'" marL="0" indent="0">'+
    '<a:lnSpc><a:spcPts val="'+pt(m.size*leading)+'"/></a:lnSpc>'+
    '<a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft>'+
    '<a:buNone/></a:pPr><a:r><a:rPr'+props+'>'+solid(m.fill)+
    '<a:latin typeface="'+familyNames[m.font]+'"/><a:ea typeface="Noto Sans CJK SC"/>'+
    '<a:cs typeface="Arial"/></a:rPr><a:t>'+xml(s)+'</a:t></a:r><a:endParaRPr'+props+'/></a:p>'
  ).join('')
  return '<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr">'+
    '<a:noAutofit/></a:bodyPr><a:lstStyle/>'+runs+'</p:txBody>'
}
function native(m,id,name) {
  const b=bounds(m),text=m.type==='text'
  const fill=text || m.type==='line'?'<a:noFill/>':solid(m.fill)
  const stroke=m.type==='line'?'<a:ln w="'+Math.max(1,emu(m.width))+'" cap="flat">'+
    solid(m.stroke)+'<a:prstDash val="solid"/><a:round/></a:ln>':plainLine
  return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="'+xml(name)+'"/>'+
    '<p:cNvSpPr'+(text?' txBox="1"':'')+'/><p:nvPr/></p:nvSpPr>'+
    '<p:spPr>'+xfrm(b)+geometry(m,b)+fill+stroke+'</p:spPr>'+(text?textBody(m):'')+'</p:sp>'
}
function slide(scene) {
  const groups=new Map((scene.regions||[]).filter(r=>
    !['row','col','grid','panel','auto'].includes(r.tag) && r.end-r.start>1).map(r=>[r.start,r]))
  const elements=[]
  let groupId=scene.marks.length+2,stop=-1
  scene.marks.forEach((m,i)=>{
    const group=groups.get(i)
    if (group) {
      stop=group.end
      elements.push('<p:grpSp><p:nvGrpSpPr><p:cNvPr id="'+groupId+'" name="'+
        xml(group.tag)+' '+groupId+'"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr>'+
        xfrm(group,true)+'</p:grpSpPr>')
      groupId++
    }
    const role=scene.meta?.[i]?.role||m.type
    elements.push(native(m,i+2,role+' '+(i+1)))
    if (i+1===stop) elements.push('</p:grpSp>')
  })
  return '<p:sld'+ns+'><p:cSld>'+background(scene.paper)+treeStart+elements.join('')+
    '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'
}
function rels(entries) {
  return '<Relationships xmlns="'+schema+'package/2006/relationships">'+entries.map(([type,target],i)=>
    '<Relationship Id="rId'+(i+1)+'" Type="'+office+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>'
}
function themePart() {
  const colors={dk1:'122331',lt1:'FFFFFF',dk2:'183849',lt2:'F4F6F8',accent1:'006E67',
    accent2:'B64522',accent3:'0059BB',accent4:'5436C4',accent5:'A13656',accent6:'2C625A',
    hlink:'0059BB',folHlink:'5436C4'}
  const scheme=Object.entries(colors).map(([tag,c])=>'<a:'+tag+'><a:srgbClr val="'+c+'"/></a:'+tag+'>').join('')
  const font=tag=>'<a:'+tag+'><a:latin typeface="Arial"/><a:ea typeface="Noto Sans CJK SC"/>'+
    '<a:cs typeface="Arial"/></a:'+tag+'>'
  const fill='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
  const lines=[6350,12700,25400].map(w=>'<a:ln w="'+w+'">'+fill+'<a:prstDash val="solid"/></a:ln>').join('')
  return '<a:theme xmlns:a="'+drawing+'" name="Fold"><a:themeElements>'+
    '<a:clrScheme name="Studio">'+scheme+'</a:clrScheme><a:fontScheme name="Studio">'+
    font('majorFont')+font('minorFont')+'</a:fontScheme><a:fmtScheme name="Studio">'+
    '<a:fillStyleLst>'+fill.repeat(3)+'</a:fillStyleLst><a:lnStyleLst>'+lines+'</a:lnStyleLst>'+
    '<a:effectStyleLst>'+'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)+'</a:effectStyleLst>'+
    '<a:bgFillStyleLst>'+fill.repeat(3)+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>'
}
export function pptx(scenes) {
  check(Array.isArray(scenes) && scenes.length>=1 && scenes.length<=500,'Expected 1–500 slides')
  const parts={},overrides=[]
  function add(path,content,type) {
    parts[path]=decl+content
    if (type) {
      const suffix=type==='theme'?'theme+xml':'presentationml.'+type+'+xml'
      overrides.push('<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.'+suffix+'"/>')
    }
  }
  add('_rels/.rels',rels([['officeDocument','ppt/presentation.xml']]))
  const ids=scenes.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(2+i)+'"/>').join('')
  add('ppt/presentation.xml','<p:presentation'+ns+'><p:sldMasterIdLst>'+
    '<p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+ids+
    '</p:sldIdLst><p:sldSz cx="'+emu(W)+'" cy="'+emu(H)+'" type="screen16x9"/>'+
    '<p:notesSz cx="6858000" cy="9144000"/></p:presentation>','presentation.main')
  add('ppt/_rels/presentation.xml.rels',rels([['slideMaster','slideMasters/slideMaster1.xml'],
    ...scenes.map((_,i)=>['slide','slides/slide'+(i+1)+'.xml'])]))
  add('ppt/theme/theme1.xml',themePart(),'theme')
  add('ppt/slideMasters/slideMaster1.xml','<p:sldMaster'+ns+'><p:cSld>'+treeStart+'</p:spTree></p:cSld>'+
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" '+
    'accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'+
    '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>'+
    '<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>','slideMaster')
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels',rels([['slideLayout','../slideLayouts/slideLayout1.xml'],
    ['theme','../theme/theme1.xml']]))
  add('ppt/slideLayouts/slideLayout1.xml','<p:sldLayout'+ns+' type="blank" preserve="1">'+
    '<p:cSld name="Blank">'+treeStart+'</p:spTree></p:cSld>'+
    '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>','slideLayout')
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels',rels([['slideMaster','../slideMasters/slideMaster1.xml']]))
  scenes.forEach((scene,i)=>{
    add('ppt/slides/slide'+(i+1)+'.xml',slide(scene),'slide')
    add('ppt/slides/_rels/slide'+(i+1)+'.xml.rels',rels([['slideLayout','../slideLayouts/slideLayout1.xml']]))
  })
  add('[Content_Types].xml','<Types xmlns="'+schema+'package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+overrides.join('')+'</Types>')
  return zip(parts)
}
