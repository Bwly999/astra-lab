import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {pose} from '../src/rig.js'
import {xyz} from '../src/world.js'
import {facts} from '../src/evidence.js'
import {aimLens,freshLens,exposure} from '../src/lenses.js'
import {loadHall} from '../tools/headless.mjs'
const w=await loadHall(),o=w.o
function stamp(t){
  let f=pose(w,t)
  let matrices={}
  w.hall.traverse(g=>matrices[g.name]=g.matrixWorld.elements.slice())
  return {matrices,shutter:f.shutter}
}
test('all GLB transforms agree after forward, backward, and non-sequential seeks',()=>{
  assert(Object.keys(o).length>=100)
  let times=[0,18.2,26.98,49,50.45,59.96,72.06,88.3,97,131.5,137,139.15,141.13,148.2,176,203,236,261,264.44,267,271.4,277.44,281,290,299.45,300]
  let stamps=times.map(stamp)
  for(let i=times.length-1;i>=0;i--)assert.deepEqual(stamp(times[i]),stamps[i])
  for(let i of [6,0,12,16,20,3,18,19,9,20,4,1])assert.deepEqual(stamp(times[i]),stamps[i])
})
test('the fingers reach the actual key, winding handle, service dial and camera',()=>{
  for(let t of [49,50,53,55.6,58.1,59.84,132.77,134.51,136.87,139.52,142.47]){
    pose(w,t)
    assert(xyz(o.HeRHand).distanceTo(xyz(o.Cam))<.078,'key at '+t)
    if(t>136.8)assert(xyz(o.Cam).distanceTo(xyz(o.Arrow))<.056)
  }
  for(let i=0;i<24;i++){
    pose(w,96.4+i*.33)
    assert(xyz(o.LuoLHand).distanceTo(xyz(o.Winder,[.075,0,0]))<.086)
  }
  for(let t of [72,264.33]){
    pose(w,t)
    for(let s of [-1,1]){
      const hand=xyz(o[s<0?'JiRHand':'JiLHand'])
      assert(hand.distanceTo(xyz(o.Camera,[s*.179,-.012,.005]))<.029)
    }
  }
})
test('all photographs have a visible line of sight at their suggested times on three aspect ratios',()=>{
  for(let aspect of [.455,1.62,2.88]){
    w.camera.aspect=aspect
    for(let [id,clue] of Object.entries(facts)){
      const f=pose(w,clue.focus)
      aimLens(w,freshLens(clue.lens),f)
      const hit=exposure(w,clue,f)
      assert(hit&&hit.x>.045&&hit.x<.958&&hit.y>.20&&hit.y<.88,id+' in '+aspect+' '+JSON.stringify(hit))
    }
  }
})
test('an obstructed or mistimed view does not yield the routing photo',()=>{
  const f=pose(w,140)
  w.camera.aspect=1.65
  for(let view of ['hall','bird','book','east','bench','clock']){
    aimLens(w,freshLens(view),f)
    assert.equal(exposure(w,facts.turn,f),null)
  }
  for(let time of [136.9,142.5,260]){
    const e=pose(w,time)
    aimLens(w,freshLens('dial'),e)
    assert.equal(exposure(w,facts.turn,e),null)
  }
})
test('the courier fits the 0.496 m bore, including both elbows and wing tips',()=>{
  const v=new Vector3()
  let vertical=0,across=0,bend=0,junction=0
  const sample=t=>{
    const f=pose(w,t),pos=o.Seven.position
    o.Seven.traverse(g=>{
      if(!g.geometry)return
      const a=g.geometry.getAttribute('position')
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i).applyMatrix4(g.matrixWorld)
        if(t<270.72||t>=282.8){
          vertical=Math.max(vertical,Math.hypot(v.x-pos.x,v.z))
        }else if(t<272.32){
          junction=Math.max(junction,Math.abs(v.x),Math.abs(v.y-pos.y),Math.abs(v.z))
        }else if(pos.x> -4.1){
          across=Math.max(across,Math.hypot(v.y-pos.y,v.z))
        }else{
          const dx=-v.x-4.1,dy=v.y-3.034
          let error=dx<0?dy-.82:dy<0?dx-.82:Math.hypot(dx,dy)-.82
          bend=Math.max(bend,Math.hypot(error,v.z))
        }
      }
    })
  }
  for(let t=265.5;t<287.9;t+=.19)sample(t)
  console.log('maximum envelope in metres',{vertical,across,bend,junction})
  assert(vertical<.496&&across<.496&&bend<.496&&junction<.503)
})
