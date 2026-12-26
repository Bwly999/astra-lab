'use strict';
// Advance a whole shop year and restore the exported, pretty-printed JSON each night.
const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {simulate}=require('./season.js');
const days=365;
for(const style of ['flip','contracts','restore','invent']){
  let saved=0, longest=0, stamp;
  const report=simulate(20261226,style,days,s=>{
    const json=JSON.stringify(s,null,2);
    const size=Buffer.byteLength(json,'utf8');
    assert.ok(size<=150000,'The browser must be able to re-import this file.');
    longest=Math.max(size,longest);
    const restored=E.parse(json);
    assert.deepEqual(restored,s);
    assert.equal(restored.day,++saved+1);
    assert.equal(restored.history.length,Math.min(saved,14));
    assert.ok(restored.logs.length<=28);
    if(saved===E.DAYS)stamp=structuredClone(restored.ended);
    if(saved>=E.DAYS)assert.deepEqual(restored.ended,stamp);
    return restored;
  });
  assert.equal(saved,days);
  console.log(style,JSON.stringify({saved,longest,actions:report.actions,sold:report.sold,grade:stamp.grade}));
}
