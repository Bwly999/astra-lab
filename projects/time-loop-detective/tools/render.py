"""Capture a reproducible trailer with the real WebGL scene and game effects.
Run 'node tools/build.mjs --film' then 'python3 tools/render.py --movie'.
Frames are kept under ignored build/ so an interrupted capture can resume.
"""
import argparse,base64,os,subprocess,time,wave,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
os.chdir(root)
p=argparse.ArgumentParser()
p.add_argument('--width',type=int,default=1280)
p.add_argument('--fps',type=int,default=24)
p.add_argument('--movie',action='store_true')
p.add_argument('--art',action='store_true')
p.add_argument('--force',action='store_true')
p.add_argument('--press',action='store_true',help='Save the exact in-game lettering for the native Blender file.')
p.add_argument('--from-second',type=float,default=0)
p.add_argument('--to-second',type=float,default=32)
opt=p.parse_args()
frames=root/'build'/f'frames-{opt.width}-{opt.fps}'
frames.mkdir(parents=True,exist_ok=True)
review=root/'build'/'reel'
review.mkdir(parents=True,exist_ok=True)
dist=root/'dist';dist.mkdir(exist_ok=True)
with sync_playwright() as playwright:
    opts={}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=str(Path(os.environ['CHROMIUM_EXECUTABLE']).resolve())
    browser=playwright.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'],**opts)
    page=browser.new_page(viewport={'width':opt.width,'height':opt.width*9//16},offline=True,device_scale_factor=1)
    page.on('console',lambda m:print(m.text[:510],flush=True))
    page.on('pageerror',lambda e:print(e,flush=True))
    stage='press.html' if opt.press and not opt.movie else 'stage.html'
    page.goto((root/'build'/stage).as_uri())
    page.locator('body[data-ready="yes"]').wait_for(state='attached',timeout=60000)
    def save(t,target,art=False):
        url=page.evaluate('([t,raw])=>preview.render(t,raw)',[t,art])
        data=base64.b64decode(url.split(',')[1])
        assert len(data)>3000 and data[:2]==b'\xff\xd8'
        tmp=target.with_suffix('.part')
        tmp.write_bytes(data)
        tmp.replace(target)
    if opt.press:
        prints=page.evaluate('()=>preview.prints()')
        folder=root/'assets'/'plates'
        folder.mkdir(parents=True,exist_ok=True)
        for name,info in prints.items():
            assert name.isalpha()
            (folder/(name+'.png')).write_bytes(base64.b64decode(info.pop('image').split(',')[1]))
        (folder/'plates.json').write_text(json.dumps(prints,indent=2)+'\n')
        print('Exported',len(prints),'plates',flush=True)
        if not opt.movie and not opt.art:
            browser.close()
            raise SystemExit(0)
    duration=page.evaluate('()=>preview.duration')
    wav=review/'sound.wav'
    with wave.open(str(wav),'wb') as audio:
        audio.setnchannels(1);audio.setframerate(44100);audio.setsampwidth(2)
        audio.writeframes(base64.b64decode(page.evaluate('()=>preview.sound()')))
    if opt.art:
        for t,title in [(1.9,'hall'),(5.2,'seven'),(20.25,'watchmaker'),(16.5,'registry')]:
            save(t,root/'preview'/(title+'.jpg'),True)
    if opt.movie:
        start=time.monotonic();done=0
        for i in range(opt.fps*duration):
            dest=frames/f'{i:05d}.jpg'
            redo=opt.force and opt.from_second<=i/opt.fps<opt.to_second
            if not redo and dest.exists() and dest.stat().st_size>3000:continue
            save(i/opt.fps,dest);done+=1
            if i%24==0 or i<3:print('frame',i,round(time.monotonic()-start,1),'s,',round((time.monotonic()-start)/done,2),'s/frame',flush=True)
    elif not opt.press:
        for i,t in enumerate(page.evaluate('()=>preview.stills')):
            save(t,review/f'cut{i}.jpg')
            print('cut',i,'at',t,flush=True)
    browser.close()
if opt.movie:
    final=dist/'Before-the-Bell-trailer.mp4'
    out=review/'trailer-in-progress.mp4'
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','warning','-y','-threads','2','-framerate',str(opt.fps),'-i',str(frames/'%05d.jpg'),'-i',str(wav),'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-threads','2','-crf','19','-preset','medium','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-af','loudnorm=I=-20:LRA=10:TP=-2,aresample=44100','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',str(out)],check=True)
    out.replace(final)
    print(final.name,final.stat().st_size,'bytes')
