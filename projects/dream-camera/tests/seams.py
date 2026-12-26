"""Compare true WebGL framebuffers on both sides of each passage.
The positions are constructed by the test harness. No HUD or bob is added.
"""
from playwright.sync_api import sync_playwright
from browser import browser_type,page_setup,ROOT
import json,base64,sys
from pathlib import Path
save=Path(sys.argv[1]) if len(sys.argv)>1 else None
if save:save.mkdir(parents=True,exist_ok=True)
TEST="""(id)=>{
 const a=testLab,g=a.gates[id],cam=a.cam,gl=a.renderer.getContext();
 const pose=a.V(0,g.w.float||g.shape==='lens'?0:1.61-g.at.y,.0007).applyQuaternion(g.qLocal).add(g.at);
 a.pose(g.w.id,...pose.toArray(),g.yaw,0);
 function read(){
   const perf=a.draw(),buf=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,buf);
   return {perf,buf,jpeg:a.canvas.toDataURL('image/jpeg',.91)}
 }
 const left=read();
 a.crossGate(g,pose.clone().addScaledVector(a.V(0,0,1).applyQuaternion(g.qLocal),-.0014));
 const right=read();
 let n=0,error=0,over=0;
 for(let j=0;j<left.buf.length;j+=4){
   n++;
   const e=(Math.abs(left.buf[j]-right.buf[j])+Math.abs(left.buf[j+1]-right.buf[j+1])+Math.abs(left.buf[j+2]-right.buf[j+2]))/3;
   error+=e;if(e>32)over++;
 }
 return {gate:id,target:g.to,mean8bit:+(error/n).toFixed(2),above32Percent:+(over/n*100).toFixed(2),passes:[left.perf.passes,right.perf.passes],images:[left.jpeg,right.jpeg]}
}"""
with sync_playwright() as q:
    b=browser_type(q);p=page_setup(b,512,288,debug=True)
    p.evaluate('testLab.startPlaying();testLab.stage(5.23)')
    results=[]
    for id in p.evaluate('Object.keys(testLab.gates)'):
        data=p.evaluate(TEST,id)
        for j,url in enumerate(data.pop('images')):
            if save:(save/(id+'-'+str(j)+'.jpg')).write_bytes(base64.b64decode(url.split(',')[1]))
        results.append(data)
        print(json.dumps(data),file=sys.stderr,flush=True)
    b.close()
    print(json.dumps(results,indent=2))
    assert max(x['mean8bit'] for x in results)<14
