import { widths } from './widths.mjs'
import { check } from './syntax.mjs'

export const leading=1.16
export const familyNames={sans:'Arial',serif:'Times New Roman'}

export function advance(s,font='sans',bold=false) {
  const metrics=widths[Number(bold)+(font==='serif'?2:0)]
  let sum=0
  for (const c of s) {
    const n=c.codePointAt(0)
    if (n>=32 && n<127) sum+=metrics[n-32]
    else if (/\p{M}/u.test(c)) continue
    else if ('−–·•‘’“”°%×÷≤≥→±'.includes(c)) sum+=c==='→'?1050:670
    else if (n<592) sum+=740
    else sum+=1020
  }
  return sum/1000
}
// Wrap words as units, giving East Asian characters independent break opportunities.
// An unbreakable oversized word stays visible and causes a diagnostic.
function wrap(s,max,font,bold) {
  const lines=[]
  for (const p of s.split('\n')) {
    let line='', width=0
    for (const word of p.match(/[^\s\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]+|[^\s]|\s+/gu)||[]) {
      const w=advance(word,font,bold)
      if (width+w>max && line.trim() && word.trim() && !/^[、。，！：）？！]$/.test(word)) {
        lines.push(line.trimEnd())
        line=''
        width=0
      }
      line+=word
      width+=w
    }
    lines.push(line.trimEnd())
  }
  return lines
}
export function fit(s,w,h,{font='sans',bold=false,hi=32,lo=18,lines=12}={}) {
  check(typeof s==='string' && s.length<=2000 && s.trim(),'Expected 1–2000 characters')
  check(Object.hasOwn(familyNames,font) && hi>=lo && lo>=5 && hi<=500,'Invalid text style')
  const available=w*.965
  const attempt=size=>{
    const parts=lines===1 ? s.split('\n') : wrap(s,available/size,font,bold)
    const actual=Math.max(...parts.map(l=>advance(l,font,bold)*size))
    const height=parts.length*size*leading
    return {size,parts,actual,height,ok:actual<=available+.01 && height<=h+.01 && parts.length<=lines}
  }
  let low=Math.ceil(lo), high=Math.floor(hi), best=attempt(lo)
  while (low<=high) {
    const mid=Math.floor((low+high)/2), r=attempt(mid)
    if (r.ok) { best=r; low=mid+1 }
    else high=mid-1
  }
  return best
}
