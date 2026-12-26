// Small deterministic ZIP writer for UTF-8 XML parts. Store mode, no Zip64.
const utf8=new TextEncoder()
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  let r=n
  for (let j=0;j<8;j++) r=(r>>>1) ^ ((r&1)?0xedb88320:0)
  return r
})
function crc32(bytes) {
  let r=0xffffffff
  for (const b of bytes) r=crcTable[(r^b)&255]^(r>>>8)
  return (r^0xffffffff)>>>0
}
function concat(chunks) {
  const out=new Uint8Array(chunks.reduce((n,x)=>n+x.length,0))
  let pos=0
  for (const chunk of chunks) {
    out.set(chunk,pos)
    pos+=chunk.length
  }
  return out
}
function header(...fields) {
  const view=new DataView(new ArrayBuffer(fields.reduce((sum,f)=>sum+f[0],0)))
  let pos=0
  for (const [width,n] of fields) {
    if (width===2) view.setUint16(pos,n,true)
    else view.setUint32(pos,n,true)
    pos+=width
  }
  return new Uint8Array(view.buffer)
}
export function zip(parts) {
  const local=[],central=[]
  let offset=0
  const entries=Object.entries(parts)
  if (entries.length>=65535) throw new Error('Too many package parts')
  for (const [path,source] of entries) {
    const name=utf8.encode(path),body=utf8.encode(source)
    const common=[[2,20],[2,2048],[2,0],[2,0],[2,33],[4,crc32(body)],[4,body.length],
      [4,body.length],[2,name.length],[2,0]]
    const h=header([4,0x04034b50],...common)
    local.push(h,name,body)
    central.push(header([4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,offset]),name)
    offset+=h.length+name.length+body.length
    if (offset>0x7fffffff) throw new Error('Deck too large')
  }
  const directory=concat(central)
  const n=entries.length
  const end=header([4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,directory.length],[4,offset],[2,0])
  return concat([...local,directory,end])
}
