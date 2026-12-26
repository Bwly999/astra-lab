"""Rehearse the same control stream without waiting for intermediate renders.

The gallery is captured directly from the WebGL canvas (no HTML interface).
All six shutter frames are rendered so the theatre has the player's prints.
After the continuous trip, a separate test visits each of the five prints.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import browser_type,page_setup,ROOT,GAME
import hashlib,base64,json,sys
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
take=json.loads((ROOT/'tests/take.json').read_text())
guide={99:'01-study',160:'silver',249:'02-sea',409:'causeway',502:'fold',654:'04-city',895:'parallax',966:'03-orbit',1237:'camera',1335:'05-garden',1569:'aisle',1644:'06-theatre'}
def save(url,name):
    assert url.startswith('data:image/jpeg;base64,')
    img=base64.b64decode(url.split(',')[1])
    assert len(img)>75000 and img[:2]==b'\xff\xd8'
    (out/(name+'.jpg')).write_bytes(img)
    return len(img)
rehearsal="""d=>{
 let a=testLab;
 for(let i=d.from;i<=d.until;i++){
   const [mode,dx,dy,command]=d.actions[i-d.from];
   if(command==='start')a.startPlaying();
   a.input.lookX+=dx*.0041;a.input.lookY+=dy*.0041;
   a.keys.clear();
   for(const k of mode)a.keys.add(k==='U'?'Space':k==='Z'?'ShiftLeft':'Key'+k);
   if(command==='E')a.requestedShot();
   a.preflight(1/d.fps,i===d.until)
 }
 return [a.current(),a.paths(),a.canvas.toDataURL('image/jpeg',.955)]
}"""
memories="""()=>{
 const a=testLab,{P,V,Q,worlds}=a,table=[];
 a.fullResetUI();
 for(let m of worlds[5].memories){
   const point=(z)=>V(0,1.61-m.at.y,z).applyQuaternion(m.qLocal).add(m.at);
   a.pose(5,...point(-.53).toArray(),m.yaw+Math.PI);
   a.keys.add('KeyW');
   for(let i=0;i<38;i++)a.walk(1/90);
   a.keys.clear();const backRejected=P.id===5&&a.gateLocal(m,P.p).z<0;
   a.pose(5,...point(1.47).toArray(),m.yaw);
   let seconds=0;a.keys.add('KeyW');
   for(let i=0;i<156&&P.id===5;i++){a.walk(1/90);seconds+=1/90}
   a.keys.clear();
   const err=P.p.distanceTo(m.dest.at),angle=Q(P.yaw,P.pitch,P.roll).angleTo(m.logicDelta.clone().multiply(m.qLocal));
   const arrived=P.id;a.returnOne();
   const back=a.gateLocal(m,P.p).z;
   const passed=backRejected&&arrived===m.slot&&P.id===5&&Math.abs(back-1.06)<.002&&err<.042&&angle<.000001;
   table.push({slot:m.slot,arrived,seconds,err,angle,back,backRejected,passed})
 }
 return table
}"""
def camera_approach(p,slot,distance):
    return p.evaluate("""arg=>{
      const a=testLab,g=a.worlds[5].memories[arg[0]];
      const v=a.V(0,1.61-g.at.y,arg[1]).applyQuaternion(g.qLocal).add(g.at);
      a.pose(5,...v.toArray(),g.yaw);a.advance(.72);a.draw();
      return a.canvas.toDataURL('image/jpeg',.955)
    }""",[slot,distance])
report={'html':hashlib.sha256(GAME.read_bytes()).hexdigest(),'size':[1920,1080],'gallery':[]}
errors=[]
with sync_playwright() as q:
    b=browser_type(q);p=page_setup(b,1280,720,debug=True,dpr=1.5)
    p.on('pageerror',lambda e:errors.append(e.stack[:380]))
    previous=0
    for frame,name in guide.items():
        pose,progress,url=p.evaluate(rehearsal,{'from':previous,'until':frame,'fps':take['fps'],'actions':take['moves'][previous:frame+1]})
        n=save(url,name)
        print(name,frame,n,progress['tally'],flush=True)
        report['gallery'].append({'frame':frame,'file':name+'.jpg','world':pose['id'],'position':pose['pos'],'tally':progress['tally']})
        previous=frame+1
    result=p.evaluate(rehearsal,{'from':previous,'until':1714,'fps':take['fps'],'actions':take['moves'][previous:1715]})
    assert result[1]['finished'] and result[1]['tally']==6 and result[1]['roll']==0 and result[1]['visited']==63
    report['exposures']=result[1]['tally']
    for idx,dist,label in [(1,2.66,'print-approach'),(2,1.59,'print-entry')]:
        print(label,save(camera_approach(p,idx,dist),label),flush=True)
    report['memories']=p.evaluate(memories)
    report['errors']=errors
    b.close()
print(json.dumps(report['memories'],indent=2))
(out/'stills.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
assert len(report['memories'])==5 and all(c['passed'] for c in report['memories']) and not errors
