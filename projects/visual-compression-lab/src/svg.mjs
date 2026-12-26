import { W,H,rnd } from './geometry.mjs'
import { leading,familyNames } from './type.mjs'
import { xml } from './syntax.mjs'

export function svg(scene,{interactive=false}={}) {
  const marks=scene.marks.map((m,i)=>{
    const prefix=interactive?' data-i="'+i+'"':''
    const fill=' fill="'+xml(m.fill||'none')+'"'
    if (m.type==='rect') return '<rect'+prefix+' x="'+m.x+'" y="'+m.y+'" width="'+m.w+'" height="'+m.h+'"'+fill+'/>'
    if (m.type==='oval') return '<ellipse'+prefix+' cx="'+(m.x+m.w/2)+'" cy="'+(m.y+m.h/2)+
      '" rx="'+m.w/2+'" ry="'+m.h/2+'"'+fill+'/>'
    if (m.xy) {
      const stroke=m.type==='line'?' stroke="'+xml(m.stroke)+'" stroke-width="'+m.width+'" stroke-linejoin="round"':''
      return '<'+(m.type==='line'?'polyline':'polygon')+prefix+' points="'+m.xy.join(' ')+'"'+stroke+fill+'/>'
    }
    const x=rnd(m.x+m.w*({left:0,center:.5,right:1}[m.align]))
    const font=familyNames[m.font]+(m.font==='sans'?', Liberation Sans':', Liberation Serif')+', Noto Sans CJK SC, sans-serif'
    const anchor={left:'start',center:'middle',right:'end'}[m.align]
    const spans=m.value.split('\n').map((s,j)=>{
      const baseline=rnd(m.y+m.size*(.91+leading*j))
      return '<tspan x="'+x+'" y="'+baseline+'">'+xml(s)+'</tspan>'
    }).join('')
    return '<text'+prefix+' font-family="'+font+'" font-size="'+m.size+'" font-weight="'+
      (m.bold?700:400)+'" text-anchor="'+anchor+'"'+fill+' xml:space="preserve">'+spans+'</text>'
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'">'+
    '<rect width="100%" height="100%" fill="'+xml(scene.paper)+'"/>'+marks.join('')+'</svg>'
}
