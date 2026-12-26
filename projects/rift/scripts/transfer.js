/* Cross-domain transfer, protocol and data citations in research/transfer.md. */
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const R=require('../src/rift'),F=require('../src/reference'),V=require('../src/view'),{geometry}=require('../tests/geometry')
const data=fs.readFileSync('data/gistemp-2012-2024.csv','utf8')
const hash=crypto.createHash('sha256').update(data).digest('hex')
assert.equal(hash,'b5e1f2fb97a5c753eaba0983e6e9a4cfb316205ba62eae7755ac85916003947a')
const raw=data.trim().split('\n').slice(1).map(row=>row.split(',').map(Number))
assert.equal(raw.length,13)
for(const [i,row] of raw.entries()){
 assert.equal(row[0],2012+i);assert.equal(row.length,13);assert(row.every(Number.isInteger))
}
const ir={v:1,title:'月度温差',source:'公开月值 · NASA GISTEMP v4，2012–2024，另加演示容差',measure:'各月全球陆海气温距平同比差',unit:'0.01℃',at:[5,1],
 note:'用本年减上年同月。人为设置 ±1 单位的容差和统一代价 1，不代表 NASA 观测误差。月份可能相关，不用于趋势判断。GISTEMP Team，2026-12-26 访问 data.giss.nasa.gov/gistemp/。Lenssen 等 (2024)，doi.org/10.1029/2023JD040179。',
 g:Array.from({length:12},(_,j)=>(j+1)+' 月'),
 rows:raw.slice(1).map(([year,...months],i)=>[String(year)+' 年',...months.map((v,j)=>{const delta=v-raw[i][j+1];return [delta-1,delta,delta+1]})])}
fs.writeFileSync('data/months.json',JSON.stringify(ir,null,1)+'\n')
const transfer={dataset:'NASA GISTEMP v4, monthly global LOTI, release through 2026-11, 2012-2024 subset',sha256:hash,
  scope:'12 year-on-year rows. ±1 and costs added by experimenter. No analysis of climate trends.',
  rawValues:156,differences:144,queries:0,states:{C:0,P:0,X:0,N:0,M:0},mismatches:0,defaults:[],geometry:{}}
const csv=['year,d,r,state,g,G,P,S,cost,width,mode,T1_decoded,T6_expected_member,T6_decoded_member']
for(const d of [0,5,10,20])for(const r of [0,1,2,4]){
 const model=V.compile(ir,{d,r})
 const refs=model.rows.map(a=>F.table(a.cells,d,r)),max=Math.max(...refs.map(a=>a.G))
 for(const [j,a] of model.rows.entries()){
    const b=refs[j]
    for(const key of ['state','G','P','S','g','h'])assert.equal(a.t[key],b[key])
    assert.equal(R.plan(a.cells,d,r)?.cost??null,b.cost)
    transfer.queries++
    transfer.states[b.state]++
    if(d===ir.at[0]&&r===ir.at[1])transfer.defaults.push({year:2013+j,state:b.state,g:b.g,G:b.G,P:b.P,S:b.S})
 }
 for(const width of [112,320])for(const mode of ['linear','auto']){
   const bucket=transfer.geometry[width]??={}
   const stats=bucket[mode]??={panels:0,queries:0,errors:0,rankErrors:0}
   const map=V.mapFor(model,width,mode),q=model.rows.map(a=>geometry(a.t,map,a.t.m))
   const peak=Math.max(...q.map(t=>t.g))
   stats.panels++
   stats.rankErrors+=+q.some((x,i)=>(x.g===peak)!==(refs[i].G===max))
   q.forEach((x,i)=>{
     const b=refs[i]
     stats.queries++;stats.errors+=+(x.state!==b.state)
     csv.push([2013+i,d,r,b.state,b.g,b.G,b.P,b.S,b.cost??'NA',width,mode,x.state,+(b.G===max),+(x.g===peak)].join(','))
   })
 }
}
fs.writeFileSync('results/transfer.json',JSON.stringify(transfer,null,2)+'\n')
fs.writeFileSync('results/transfer.csv',csv.join('\n')+'\n')
console.log(transfer.states,transfer.defaults.map(a=>a.state).join(''),transfer.geometry)
