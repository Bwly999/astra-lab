"""Bounce the same Soundscape graph with the events of a rehearsal.
Audio starts on the Enter click. The title screen is silent.
"""
from browser import ROOT,page_setup,browser_type
from playwright.sync_api import sync_playwright
import wave,sys,base64,json
from pathlib import Path
OUTPUT=Path(sys.argv[1])
TAKE=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'tests/take.json'
RENDER="""async d=>{
  const rate=44100,frames=Math.round(rate*d.count/d.fps);
  const ctx=new OfflineAudioContext(2,frames,rate);
  const mixer=new testLab.Soundscape(ctx,true);
  for(const [n,action,...args] of d.events){
    mixer.at=n/d.fps;
    if(action==='start')await mixer.start(...args);
    else if(['shutter','foot','region','cross'].includes(action))mixer[action](...args)
  }
  const audio=await ctx.startRendering();
  const channels=[audio.getChannelData(0),audio.getChannelData(1)];
  const pcm=new Int16Array(frames*2);
  let peak=0,square=0;
  for(let i=0;i<frames;i++){
    for(let j=0;j<2;j++){
      let v=channels[j][i];peak=Math.max(peak,Math.abs(v));square+=v*v;
      pcm[i*2+j]=Math.round(Math.max(-1,Math.min(1,v))*32767)
    }
  }
  window.PCM=new Uint8Array(pcm.buffer);
  return {rate,frames,bytes:pcm.length*2,peak,rms:Math.sqrt(square/(frames*2))}
}"""
with sync_playwright() as q:
    b=browser_type(q)
    p=page_setup(b,196,110,debug=True)
    result=p.evaluate(RENDER,json.loads(TAKE.read_text()))
    print(result,flush=True)
    assert 0.02<result['peak']<1 and result['rms']>0.004
    with wave.open(str(OUTPUT),'wb') as out:
        out.setnchannels(2);out.setsampwidth(2);out.setframerate(result['rate'])
        for i in range(0,result['bytes'],49152):
            part=p.evaluate('i=>btoa(String.fromCharCode(...window.PCM.subarray(i,i+49152)))',i)
            out.writeframesraw(base64.b64decode(part))
    b.close()
