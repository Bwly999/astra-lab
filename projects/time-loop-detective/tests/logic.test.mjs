import {test} from 'node:test'
import {mechanism,recorded} from '../src/score.js'
import {compareStudy} from '../src/schematic.js'
import assert from 'node:assert/strict'
import {frameAt,cast,timecode,actorAt,birdAt} from '../src/score.js'
import {chapters,assess,facts,newForm} from '../src/evidence.js'
import {blank,sanitize} from '../src/journal.js'
import {rolls,cut,lengths} from '../src/reel.js'
import {freshLens} from '../src/lenses.js'
test('five-minute closed interval and analogue hands agree to the displayed tenth',()=>{
  assert.equal(timecode(-1,true),'20:55:00.0')
  assert.equal(timecode(140.2,true),'20:57:20.2')
  assert.equal(timecode(300,true),'21:00:00.0')
  assert.equal(timecode(337,true),'21:00:00.0')
  for(let t=0;t<=300;t+=.25){
    const s=frameAt(t)
    assert(Math.abs(60*s.second/(2*Math.PI)+t)<1e-9)
    assert(Math.abs(3600*s.minute/(2*Math.PI)+55*60+t)<1e-9)
    assert(Math.abs(12*3600*s.hour/(2*Math.PI)+8*3600+3300+t)<1e-9)
  }
})
test('every route stays on the floor, avoids fixtures and other people, and uses the doors',()=>{
  const minGap={person:100,table:100,rope:100,station:100,terminal:100,bench:100}
  const first=Object.fromEntries(cast.map(id=>[id,actorAt(id,0)]))
  const track=(k,d)=>{minGap[k]=Math.min(minGap[k],d)}
  for(let i=0;i<=6000;i++){
    let t=i/20,f=frameAt(t),p=f.people
    for(let id of cast){
      let {x,z}=p[id]
      assert(Math.hypot(x-first[id].x,z-first[id].z)<.08,'teleport at '+t)
      first[id]=p[id]
      if(Math.abs(x)>7.03&&Math.abs(x)<7.8){
        assert(Math.abs(z-.6)<.60)
        assert((x>0?f.eastDoor:f.westDoor)>.91,'closed door at '+t)
      }
      for(let j of cast)if(j>id)track('person',Math.hypot(x-p[j].x,z-p[j].z))
      const box=(cx,cz,hx,hz)=>Math.hypot(Math.max(0,Math.abs(Math.abs(x)-cx)-hx),Math.max(0,Math.abs(z-cz)-hz))
      track('station',Math.hypot(x,z)-1.06)
      track('table',box(4.21,3.25,1.62,.707))
      track('terminal',box(4.92,0,.939,.775))
      track('bench',box(4.03,-3.991,1.2,.391))
      track('rope',Math.min(...[[1.59,2.92],[.89,3.265],[.138,3.47]].map(([a,b])=>Math.hypot(Math.abs(x)-a,z-b)))-.155)
    }
  }
  assert(minGap.person>.69)
  for(let [k,v] of Object.entries(minGap))assert(v>.31,k+' only '+v+' m')
})
test('the carrier moves continuously and both shutters are independently reversible',()=>{
  let old=birdAt(0)
  for(let j=0;j<=3000;j++){
    const t=j/10,s=frameAt(t),b=s.bird
    assert(Math.hypot(b.x-old.x,b.y-old.y)<.081)
    if(s.route>0&&s.route<1)assert.equal(s.instrument,'dial')
    if(facts.turn.active(s))assert.equal(s.hatch,1)
    if(facts.arrived.active(s))assert.equal(s.bird.stage,'return')
    if(s.west>0)assert(t>284.50&&t<299.31)
    if(s.nest>0)assert(t>296.65&&s.bird.stage==='return')
    old=b
  }
  assert.equal(frameAt(72.08).shutter,1)
  assert.equal(frameAt(264.4).shutter,1)
  assert.equal(frameAt(148.16).shutter,0)
  assert.equal(frameAt(300).nest,1)
  assert.equal(frameAt(300).west,0)
  assert.equal(frameAt(0).west,0)
})
function solution(){
  let d=blank()
  for(let [id,f] of Object.entries(facts))d.notes[id]={t:f.focus,lens:freshLens(f.lens)}
  d.forms[0].fields={person:0,when:140,place:1,tool:2}
  d.forms[1].fields={mark:0,carrier:2,end:1}
  d.forms[2].fields={owner:2,why:1,year:1}
  d.forms.forEach((f,i)=>f.proof=chapters[i].slots.map(s=>s[1]))
  return d
}
test('three linked proofs require seven genuine stamps and reject every one-field substitution',()=>{
  const d=solution()
  for(let [i,c] of chapters.entries()){
    const form=d.forms[i]
    assert.equal(assess(i,form,d.notes),null)
    assert(assess(i,form,{}))
    assert(assess(i,newForm()[i],d.notes))
    for(let [name,,options] of c.lines){
      const a=form.fields[name]
      for(let v of name==='when'?[0,53,100,136.9,142.5,277,300]:options.keys()){
        if(v===a)continue
        form.fields[name]=v
        assert(assess(i,form,d.notes),name+' should reject '+v)
      }
      form.fields[name]=a
    }
    for(let j=0;j<form.proof.length;j++){
      const old=form.proof[j]
      for(let other of Object.keys(facts)){
        if(other===old)continue
        form.proof[j]=other
        assert(assess(i,form,d.notes),'wrong photo '+other)
      }
      form.proof[j]=old
    }
    assert.equal(assess(i,form,d.notes),null)
  }
  d.notes.turn.t=132.5
  assert(assess(0,d.forms[0],d.notes))
})
test('restoring a journal rechecks time windows, submitted theories, and both conclusions',()=>{
  const d=solution()
  d.sealed=[true,true,true];d.ends=['seal','return']
  assert.deepEqual(sanitize(d).sealed,d.sealed)
  assert.equal(sanitize(d).ends.length,2)
  d.notes.turn.t=82
  let r=sanitize(d)
  assert(!r.notes.turn&&!r.sealed[0]&&!r.ends.length)
  assert.doesNotThrow(()=>sanitize(null))
})
test('the mechanism latches the route only with a wound drive and the correct cam',()=>{
  const at=(t,fields)=>mechanism(t,{...recorded,...fields})
  assert.equal(at(258,{}).outlet,'platform')
  assert.equal(at(272,{wound:false}).outlet,'platform')
  assert.equal(at(292,{wound:false}).bird.y,1.768)
  assert.equal(at(292,{cam:false}).outlet,'north')
  assert.equal(at(292,{cam:false}).west,0)
  assert.equal(at(292,{setting:0}).outlet,'north')
  assert.equal(at(292,{setting:-1}).east,1)
  assert.equal(at(292,{setting:-1}).outlet,'east')
  assert.equal(at(292,{setting:1}).outlet,'west')
  assert.equal(at(292,{setting:1}).west,1)
  assert.equal(at(264.38,{light:false}).shutter,0)
  for(let i=0;i<=400;i++){
    const a=at(260+i/10,{light:false}),b=frameAt(260+i/10)
    assert.deepEqual(a.bird,b.bird)
    assert.equal(a.route,b.route)
    assert.equal(a.west,b.west)
  }
})
test('paper experiments can be contradicted only by exposures in the player’s own notebook',()=>{
  const {notes}=solution(),wrong={...recorded,cam:false},copy=structuredClone(notes)
  const exact=compareStudy(recorded,notes)
  assert.equal(exact.count,7)
  assert.deepEqual(exact.conflicts,[])
  assert.deepEqual(compareStudy({...recorded,light:false},notes).conflicts,[])
  assert.deepEqual(compareStudy(wrong,{}),{count:0,conflicts:[]})
  assert.deepEqual(compareStudy(wrong,{turn:notes.turn}).conflicts,['turn'])
  assert.deepEqual(compareStudy(wrong,{transit:notes.transit}).conflicts,['transit'])
  assert(compareStudy({...recorded,wound:false},notes).conflicts.includes('lift'))
  assert.deepEqual(notes,copy)
})
test('every cinematic shot plays inside the same recorded 300 seconds',()=>{
  for(let name of Object.keys(rolls)){
    let seen=new Set()
    for(let i=0;i<=lengths[name];i+=.2){
      let s=cut(name,i)
      seen.add(s.index)
      assert(s.t>=0&&s.t<=300)
      assert(s.fade>=0&&s.fade<=1)
    }
    assert.equal(seen.size,rolls[name].length)
  }
})
