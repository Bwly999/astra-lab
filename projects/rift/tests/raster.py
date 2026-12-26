"""Read *raster pixels* from real browser screenshots. This is not a perceptual study.
T1 is only evaluated where an interior patch exists (fixed and adaptive windows).
T6 reads the farthest visible teal pixel for all three treatments with cursor and hatching.
"""
from pathlib import Path
from collections import Counter
import csv, json, io, os
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
(ROOT/'preview').mkdir(exist_ok=True)
local=ROOT/'.test-runtime/chromium'
exe=os.environ.get('RIFT_CHROME') or (str(local) if local.is_file() else None)
groups=json.loads((ROOT/'data/precision.json').read_text())
truth={}
with (ROOT/'results/precision.csv').open() as f:
    for row in csv.DictReader(f):
        if row['method']=='linear' and row['width']=='112':
            truth[int(row['panel'])]=(row['T1_expected'],list(map(int,row['expected'].split('|'))))
palette={'C':(0,122,105),'P':(168,191,238),'X':(246,176,139),'N':(233,238,236)}
def classify(im,x,y):
    rgb=ImageStat.Stat(im.crop((x-3,y-3,x+4,y+4))).median
    return min(palette,key=lambda c:sum((a-b)**2 for a,b in zip(palette[c],rgb)))
def teal_end(img,lo,yy,w):
    # One scanline, tolerance for anti-aliased edge pixels. No access to data-slot.
    for x in range(w-1,-1,-1):
        r,g,b=img.getpixel((x+lo,yy))
        if g-r>=64 and b-r>=43 and g>b and 78<g<168:return x+1
    return 0
render="""({trials,width,mode})=>{
 const stride=width+16,cols=3,rowH=21,panelH=24*rowH+8
 const s=new RiftDraw.Scene(stride*cols,2*panelH,'raster proof')
 s.box(0,0,s.w,s.h,'#fff')
 const probes=[]
 for(const [j,p] of trials.entries()){
   const q=p.items.map(v=>Rift.inspect(v,p.d,p.r))
   const max=Math.max(1,p.d,...p.items.map(c=>Rift.index(c).slice(0).S))
   const scale=RiftScale.scale(width,p.d,max,mode,[],14,q.map(v=>v.G))
   const x=j%cols*stride+8,y=Math.floor(j/cols)*panelH+7
   probes.push({x,y,probe:Math.floor(x+scale.probe)})
   for(const [i,t] of q.entries()){
     RiftScale.bands(s,t,scale,x,y+i*rowH,15.4,'',true)
     RiftScale.gate(s,scale,x,y+i*rowH,15.4)
   }
 }
 document.body.innerHTML=s.svg()
 return {probes,w:s.w,h:s.h}
}"""
stats={'source':'data/precision.json and independent truth in results/precision.csv','browser':'','DPR':1,'activeHeight':15.4,'scores':{},'note':'Synthetic pixel QA only. One scanline finds T6 in all modes. T1 median of 7 by 7 known-position interior pixels, unavailable with linear cursor.'}
csvrows=[['panel','width','mode','T1_errors','T6_error','expected_T1','raster_T1','expected_winners','raster_winners']]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=exe,headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--renderer-process-limit=2'])
    stats['browser']='Chromium '+b.version
    page=b.new_page(viewport={'width':1040,'height':1040},offline=True,device_scale_factor=1)
    page.goto((ROOT/'dist/RIFT.html').as_uri())
    page.evaluate('document.body.style="margin:0;padding:0;display:block;width:100%"')
    for width in (112,320):
        stats['scores'][width]={}
        for mode in ('linear','window','auto'):
            score={'n':0,'panels':0,'t1':0 if mode!='linear' else None,'t6':0,'classes':Counter()}
            stats['scores'][width][mode]=score
            for pos in range(0,len(groups),6):
                trials=groups[pos:pos+6]
                info=page.evaluate(render,dict(trials=trials,width=width,mode=mode))
                shot=page.screenshot(clip={'x':0,'y':0,'width':info['w'],'height':info['h']})
                img=Image.open(io.BytesIO(shot)).convert('RGB')
                if pos==0 and width==112 and mode=='auto':
                    (ROOT/'preview/raster-112.png').write_bytes(shot)
                for trial,probe in zip(trials,info['probes']):
                    decoded='';ends=[]
                    want,expected=truth[trial['id']]
                    assert 'M' not in want
                    for i in range(24):
                        y=probe['y']+21*i+7
                        if mode!='linear':decoded+=classify(img,probe['probe'],y)
                        ends.append(teal_end(img,probe['x'],y,width))
                    found=[i for i,h in enumerate(ends) if h==max(ends)]
                    t6=int(expected!=found)
                    t1=sum(a!=b for a,b in zip(want,decoded)) if mode!='linear' else None
                    score['classes'].update(want)
                    score['panels']+=1
                    score['n']+=len(want)
                    score['t6']+=t6
                    if t1 is not None:score['t1']+=t1
                    csvrows.append([trial['id'],width,mode,t1,t6,want,decoded,'|'.join(map(str,expected)),'|'.join(map(str,found))])
            print(width,mode,score,flush=True)
    b.close()
(ROOT/'results/raster.json').write_text(json.dumps(stats,indent=2)+'\n')
with (ROOT/'results/raster.csv').open('w',newline='') as file:csv.writer(file,lineterminator='\n').writerows(csvrows)
