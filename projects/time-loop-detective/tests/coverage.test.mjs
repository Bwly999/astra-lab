import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion} from 'three'
import {blank,exportNotes,readNotes} from '../src/journal.js'
import {loadHall} from '../tools/headless.mjs'
import {xyz} from '../src/world.js'
import {pose} from '../src/rig.js'
import {cast,frameAt,subtitleAt,voices} from '../src/score.js'
import {facts} from '../src/evidence.js'
import {freshLens,aimLens,exposure,touched,project} from '../src/lenses.js'
import {sequence,recordLens,cutAt} from '../src/director.js'
import {Foley} from '../src/sound.js'
import {placeTags} from '../src/tracking.js'
import {comparison,archives} from '../src/dossier.js'

const world=await loadHall(),o=world.o
test('overhead names remain reachable in portrait, landscape and small viewports',()=>{
  // Model the top legend, zoom strip and optional caption across the whole roll.
  for(const [w,h] of [[390,681],[320,480],[667,255],[844,270],[1216,609]]){
    world.camera.aspect=w/h
    const lens=freshLens('plan')
    const top=h<400?49:68
    const reserved=[[w/2-112,top,w/2+112,top+31],[w-58,h/2-62,w-9,h/2+62],[15,h-64,w-15,h-6]]
    for(let t=0;t<=300;t+=.5){
      const f=frameAt(t)
      aimLens(world,lens,f)
      const points=cast.map(id=>{
        const {x,z}=f.people[id]
        const p=project(world,xyz(world.hall,[x,1.89,z]))
        return [p.x*w,p.y*h]
      })
      const tags=placeTags(points,w,h,top,reserved)
      for(const [j,{x,y}] of tags.entries()){
        assert(x>=31&&x<=w-31&&y>=top+17&&y<=h-17)
        assert(!reserved.some(([l,u,r,b])=>x>l-31&&x<r+31&&y>u-18&&y<b+18))
        assert(!tags.slice(0,j).some(p=>Math.abs(p.x-x)<62&&Math.abs(p.y-y)<36))
      }
    }
  }
})

test('entrances, turns and open ledgers leave a clear path to every tracked face',()=>{
  world.camera.aspect=1.46
  const rect={width:1,height:1,left:0,top:0}
  let probes=0
  for(let i=0;i<=3000;i++){
    const f=pose(world,i/10)
    for(const id of cast){
      aimLens(world,freshLens(id),f)
      const p=project(world,xyz(o[id+'Head'],[0,.144,0]))
      assert(p.inFrame,id+' off screen at '+f.t)
      const hit=touched(world,p.x,p.y,rect)
      assert.equal(hit?.top,id,id+' obscured by '+hit?.top+' at '+f.t)
      probes++
    }
  }
  assert.equal(probes,9003)
})
test('continuous body and eye bearings when changing direction, sampled at 24 fps',()=>{
  const prev={}
  let body=0,head=0
  for(let i=0;i<=7200;i++){
    pose(world,i/24)
    for(const id of cast)for(const suffix of ['','Head']){
      const k=id+suffix,q=o[k].getWorldQuaternion(new Quaternion())
      if(i){
        const a=prev[k].angleTo(q)
        if(suffix)head=Math.max(head,a)
        else body=Math.max(body,a)
      }
      prev[k]=q
    }
  }
  assert(body<.21,body+' radians in one frame')
  assert(head<.39,head+' radians in one frame')
})
test('the roller grip, ledger cover and portrait lid stay inside the gloves',()=>{
  for(const [a,b,hand,obj,offset] of [
    [92.8,95.1,'LuoLHand','Grip'],[105.6,107.7,'LuoLHand','Grip'],[130.28,132.81,'HeLHand','Grip'],
    ...[[18,21.3],[40,43],[216,219],[237,239.3]].map(([a,b])=>[a,b,'LuoRHand','LedgerLid',[.137,.064,-.246]]),
    ...[[170,173.5],[201,204.2]].map(([a,b])=>[a,b,'HeLHand','LocketLid',[.159,0,.116]])
  ]){
    for(let i=0;i<=40;i++){
      const t=a+(b-a)*i/40
      pose(world,t)
      const d=xyz(o[hand]).distanceTo(xyz(o[obj],offset))
      assert(d<.061,hand+' at '+t+' missed '+obj+' by '+d)
    }
  }
  // The second shutter is spring loaded: the operator has already stepped away.
  const spring=pose(world,151.5)
  assert(spring.hatch<1&&spring.hatch>0)
  assert(xyz(o.HeLHand).distanceTo(xyz(o.Grip))>1)
})
test('all 36 cuts are deterministic and all 13 traces can be seen on the long reel',()=>{
  const l=freshLens('director')
  assert.equal(sequence.length,36)
  const cuts=sequence.map(([time,id],i)=>{
    assert.equal(cutAt(time),i)
    assert.equal(recordLens(l,time).id,id)
    if(i)assert.equal(cutAt(time-.001),i-1)
    return recordLens(l,time+.41)
  })
  for(let i=sequence.length-1;i>=0;i--)assert.deepEqual(recordLens(l,sequence[i][0]+.41),cuts[i])
  for(let aspect of [.452,1.62,2.88]){
    world.camera.aspect=aspect
    for(let [id,clue] of Object.entries(facts)){
      const t=({jewel:4,slip:45})[id]??clue.focus
      const f=pose(world,t)
      aimLens(world,l,f)
      assert(exposure(world,clue,f),id+' at '+t+' on aspect '+aspect)
    }
  }
})
test('the recorded dialogue, name matches and before/after comparisons require actual notes',()=>{
  for(let i=1;i<voices.length;i++)assert(voices[i-1][1]<=voices[i][0])
  for(let entry of archives)assert.equal(subtitleAt(entry.time+.5)[3],entry.line)
  const notes={family:{t:185},ledger:{t:27},turn:{t:139},part:{t:53}}
  assert.equal(comparison('jewel','ledger',notes),null)
  assert.deepEqual(comparison('part','turn',notes),comparison('turn','part',notes))
  assert(comparison('family','ledger',notes).text.includes('寄件人'))
  assert(comparison('part','turn',notes).text.includes('袖口'))
})
test('portable notebooks verify the original view even on a different screen',()=>{
  const d=blank();d.rounds=2
  for(const [id,fact] of Object.entries(facts)){
    d.notes[id]={t:fact.focus,lens:freshLens(fact.lens),aspect:.455,img:''}
  }
  world.camera.aspect=2.53
  const restored=readNotes(exportNotes(d),world)
  assert.equal(Object.keys(restored.notes).length,13)
  assert.equal(world.camera.aspect,2.53)
  assert.equal(restored.notes.family.aspect,.455)
  d.notes.turn.lens=freshLens('east')
  assert.throws(()=>readNotes(exportNotes(d),world),/位置/)
  d.notes.turn.t=85
  assert.throws(()=>readNotes(exportNotes(d),world),/时间/)
  assert.throws(()=>readNotes('{}',world))
  assert.throws(()=>readNotes('wrong',world))
})
test('mechanism and subtitle start together at forty seconds to the bell, with reversible cue crossings',()=>{
  const a=new Foley(),events=[]
  a.fx=(name,delay,back)=>events.push([name,!!back])
  for(let [t,name] of [[49,'engage'],[72,'shutter'],[137,'wind'],[260,'valve'],[264.35,'shutter']]){
    events.length=0
    a.follow(t-.12,t);a.follow(t,t+.12);a.follow(t+.12,t);a.follow(t,t-.12)
    assert.deepEqual(events.filter(e=>e[0]===name),[[name,false],[name,true]])
  }
  assert.equal(frameAt(259.95).bird.folded,0)
  assert(frameAt(260.1).bird.folded>0)
  assert(subtitleAt(260)[3].includes('双翼'))
  events.length=0;a.follow(290,300);assert.deepEqual(events,[['bell',false]])
})
