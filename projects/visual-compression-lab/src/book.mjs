// Multi-page adapter. A prelude of shared facts and definitions, followed by
// one independent program per separator. No page can mutate another's state.
import { check, parse } from './syntax.mjs'
import { compile } from './compiler.mjs'

export function compileBook(source, external) {
  check(typeof source==='string' && source.length<=300000,'Expected a book of up to 300,000 characters')
  const lines=source.replace(/\r\n?/g,'\n').split('\n')
  const fences=[]
  for (const [i,line] of lines.entries()) if (/^---[ \t]*$/.test(line)) fences.push(i)
  check(fences.length>0 && fences.length<=64,'A book needs 1–64 pages beginning with ---')
  const header=lines.slice(0,fences[0])
  const shared=header.join('\n')
  check(shared.length*fences.length+source.length<=1000000,'Book prelude is too large')
  if (shared.trim()) {
    // Check declarations by appending a temporary page, never emitting its marks.
    const stub=shared.trimStart().startsWith('<')?'<canvas theme="linen"/>':'canvas linen'
    parse(shared+'\n'+stub,external)
  }
  let count=0
  return fences.map((start,i)=>{
    const body=lines.slice(start+1,fences[i+1])
    const page=header.concat(body).join('\n')
    const locate=n=>n<=header.length?n:n+start+1-header.length
    try {
      const scene=compile(page,external)
      count+=scene.marks.length
      check(count<=40000,'Too many marks in book')
      // Diagnostics retain their original one-page numbers. 'locate' converts
      // them to the corresponding one-based line numbers of the whole book.
      return {source:page,scene,first:start+2,locate}
    } catch (e) {
      const msg=e.message.replace(/^Line (\d+)/,(_,n)=>'Line '+locate(Number(n)))
      throw new Error('Page '+(i+1)+' · '+msg)
    }
  })
}
