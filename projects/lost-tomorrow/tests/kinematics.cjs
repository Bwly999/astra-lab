/* Use the game's actual packed GLB parser and mechanical transforms in Node.
 * This file never opens the UI or changes a save. */
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const vm=require('node:vm')
const SITE=require('../src/site.json')
const logic=require('../src/logic.js')(SITE)
const ASSETS=Object.fromEntries(['fresco','valve'].map(name=>[name,
  fs.readFileSync(path.join(__dirname,'../assets/models',name+'.glb')).toString('base64')]))
const context={ASSETS,SITE,atob,TextDecoder}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/viewer.js'),'utf8'),context)
function check(name) {
  const data=context.readModel(name)
  const {spans,rig,v}=data
  const before=v.slice()
  const tiles=name==='fresco'
  const n=tiles?4:9
  assert.equal(rig.pivots.length,n)
  const owners=new Map()
  for(const [slot,first,end] of spans){
    assert(slot>=0&&slot<n&&first>=0&&end<=v.length&&first<end)
    for(let i=first;i<end;i+=9){
      assert(!owners.has(i),'a vertex cannot belong to two mechanisms')
      owners.set(i,slot)
    }
  }
  assert.equal(new Set(owners.values()).size,n)
  // Every triangle is rigid. Nothing connects a moving part directly to the chassis.
  for(let j=0;j<data.i.length;j+=3){
    const slots=Array.from(data.i.slice(j,j+3),index=>owners.get(index*9))
    assert.equal(new Set(slots).size,1)
  }
  const s=logic.fresh()
  s.panels=[0,1,2,3]
  s.pipes=Array(9).fill(0)
  const apply=context.modelMotion(data,s)
  const close=(x,y)=>assert(Math.abs(x-y)<1e-6)
  for(const t of [0,.16,.5,.78,1,0,1]){
    apply(t)
    for(let i=0;i<v.length;i+=9){
      if(t===0||!owners.has(i)){
        for(let j=0;j<9;j++)close(v[i+j],before[i+j])
        continue
      }
      const slot=owners.get(i)
      const [cx,cy]=rig.pivots[slot]
      if(tiles){
        close(v[i+1],before[i+1])
        if(t===1){
          close(v[i],before[i]+(SITE.mural.loose[slot]-slot)*.71)
          close(v[i+2],before[i+2])
        }
      }else{
        let x=before[i]-cx,y=before[i+1]-cy
        close(Math.hypot(x,y),Math.hypot(v[i]-cx,v[i+1]-cy))
        if(t===1){
          for(let k=0;k<SITE.gate.initial[slot];k++) [x,y]=[-y,x]
          close(v[i],x+cx);close(v[i+1],y+cy);close(v[i+2],before[i+2])
        }
      }
      for(let j=3;j<9;j++)close(v[i+j],before[i+j])
    }
  }
  console.log('PASS',name,n,'parts,',owners.size,'moving vertices. Stable original and restored positions.')
}
check('fresco')
check('valve')
