/* Project consistency check. Run at the project root. */
'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const R=require('..')
const read=f=>fs.readFileSync(f,'utf8'),get=k=>JSON.parse(read('results/'+k+'.json'))
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
assert.equal(digest('research/protocol.md'),read('research/protocol.sha256').split(' ')[0])
assert.equal(digest('data/gistemp-2012-2024.csv'),get('transfer').sha256)
for(const [n,t] of [['systems','CPXCNNP'],['climate','CNPXC'],['learning','PCNXP'],['edges','XCNCPMCN'],['months','CCPCNPNCCCNC']]){
  const d=R.parse(read('data/'+n+'.json'))
  assert.equal(R.summary(d).map(a=>a.state).join(''),t)
}
assert.equal(get('core').errors,0)
assert.equal(get('core').queries,11413)
assert.equal(get('screen').summaries.length,15)
assert.equal(get('screen').decodes,6708)
assert.equal(get('branch').errors,0)
assert.equal(get('round2').errors,0)
assert.equal(get('ir').errors,0)
assert.equal(get('transfer').mismatches,0)
for(const key of ['browser','webkit']){
 const v=get(key)
 assert.equal(v.errors.length,0);assert.equal(v.renderedBoards,144)
 assert.equal(Object.values(v.exports).reduce((n,v)=>n+v,0),40)
 assert.equal(v.longListRowsVerifiedOn390,40)
 assert.equal(v.trialAnswersVerified,54)
}
assert.equal(get('slides').pages,5)
assert.equal(get('slides').pictures,0)
assert.equal(get('extremes').failures,0)
assert.equal(get('report').length,12)
assert(get('report').every(p=>p.bottomClearance>=10&&p.horizontal.length===0))
const html=read('dist/RIFT.html')
assert(!/<script[^>]+src=|<link[^>]+href=|<img[^>]+src="https?:/i.test(html))
assert(html.includes("connect-src 'none'"))
assert(html.includes('RIFT_PUBLIC'))
for(const f of ['README.md',...fs.readdirSync('research').filter(n=>n.endsWith('.md')).map(n=>'research/'+n)]){
 const data=read(f)
 for(const match of data.matchAll(/\]\(([^)]+)\)/g)){
    const s=match[1].split('#')[0]
    if(!s||s.includes('://')||!/^[-\w./]+$/.test(s))continue
    const target=path.join(path.dirname(f),s)
    assert(fs.existsSync(target),'Missing local link: '+target+' in '+f)
 }
}
console.log('Verified source, experimental snapshots, report layout, examples and internal links')
