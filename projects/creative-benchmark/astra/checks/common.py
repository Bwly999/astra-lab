"""Observation helpers for the public browser probes.

Visibility here is deliberately conservative. It is a geometric sample, not a
claim that every glyph is readable. Callers should check pixels when relevant.
"""

import io

from PIL import Image

# Check ancestor opacity and clipping, then test several points in the visible
# portion. For off-screen elements scroll into view before hit testing.
_MEASURE = r"""
(sel) => {
 const e = document.querySelector(sel);
 if (!e) return null;
 e.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
 let r = e.getBoundingClientRect(), alpha=1;
 let l=Math.max(0,r.left), t=Math.max(0,r.top),
     b=Math.min(innerHeight,r.bottom), u=Math.min(innerWidth,r.right);
 for(let a=e;a;a=a.parentElement){
   const s=getComputedStyle(a);
   alpha *= Number(s.opacity);
   if(s.visibility!=='visible'||s.display==='none'||s.contentVisibility==='hidden'
     ||s.filter.match(/opacity\(0(?:%|\.0+)?\)/))return null;
   const h=a.getBoundingClientRect();
   if(/hidden|clip|auto|scroll/.test(s.overflowX)){l=Math.max(l,h.left);u=Math.min(u,h.right)}
   if(/hidden|clip|auto|scroll/.test(s.overflowY)){t=Math.max(t,h.top);b=Math.min(b,h.bottom)}
 }
 if(alpha<.5 || u-l<1 || b-t<1)return null;
 const hits=[[.5,.5],[.15,.5],[.85,.5],[.35,.2],[.65,.8]].some(([x,y])=>{
   const z=document.elementFromPoint(l+(u-l)*x,t+(b-t)*y);
   return z && (z===e || e.contains(z) ||
      (getComputedStyle(e).pointerEvents==='none' && z.contains(e)));
 });
 if(!hits)return null;
 return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,
         text:(e.innerText??e.textContent??'').replace(/\s+/g,' ').trim()};
}
"""


def visible(page, selector):
    """Whether the first matching element has visible area and a sample hit."""
    return page.evaluate(_MEASURE, selector) is not None


def text(page, selector):
    """First hit-tested visible element's text with whitespace collapsed."""
    return (page.evaluate(_MEASURE, selector) or {}).get("text", "")


def box(page, selector):
    """Document-relative box or None. Scrolling does not alter the origin."""
    result = page.evaluate(_MEASURE, selector)
    if result is not None:
        result.pop("text")
    return result


def ink(page, selector):
    """Read rendered pixels from a visible element as a Pillow RGB image."""
    bounds = box(page, selector)
    if not bounds or max(bounds["width"], bounds["height"]) > 4096:
        return None
    data = page.locator(selector).first.screenshot(animations="disabled", timeout=4000)
    return Image.open(io.BytesIO(data)).convert("RGB")


def contrast(page, selector):
    """sRGB text contrast on flat CSS backgrounds, or -1 when unsupported."""
    if not visible(page, selector):
        return -1
    return page.evaluate(
        r"""sel => {
        const e=document.querySelector(sel);
        const parse=s=>{
          if(!/^rgba?\(/.test(s))return null;
          const parts=s.match(/[\d.]+/g).map(Number);
          if(parts.length===3)parts.push(1);
          return parts;
        };
        const blend=(top,under)=>top.slice(0,3).map((c,i)=>c*top[3]+under[i]*(1-top[3]));
        const fg=parse(getComputedStyle(e).color);
        if(!fg)return -1;
        const layers=[];
        for(let a=e;a;a=a.parentElement){
          const s=getComputedStyle(a);
          if(+s.opacity!==1 || s.backgroundImage!=='none' ||
             s.mixBlendMode!=='normal' || s.filter!=='none')return -1;
          const bg=parse(s.backgroundColor);
          if(!bg)return -1;
          layers.push(bg);
          if(bg[3]===1)break;
        }
        let bg=[255,255,255];
        for(const layer of layers.reverse())bg=blend(layer,bg);
        const lum=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
             .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
        const f=lum(blend(fg,bg)), b=lum(bg);
        return (Math.max(f,b)+.05)/(Math.min(f,b)+.05);
        }""",
        selector,
    )
