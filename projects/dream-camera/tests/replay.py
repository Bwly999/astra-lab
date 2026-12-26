"""Record the actual game with Chromium mouse and keyboard input.

Default mode advances one animation callback per frame in the unmodified
standalone HTML. --check adds diagnostics in memory and renders only sample
frames and photographs. Both modes dispatch real CDP input through Playwright.
"""
import argparse,json,hashlib,time,sys,os
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import ROOT,GAME,page_setup,browser_type

def replay(b,script,out,w,h,check=False,until=None,dpr=1):
    out.mkdir(parents=True,exist_ok=True)
    start=time.monotonic()
    p=page_setup(b,w,h,debug=check,dpr=dpr)
    events=[];errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda a:errors.append(a.text[:520]) if a.type=='error' else None)
    p.on('request',lambda r:events.append(r.url[:170]) if r.url.startswith(('http','ws','ftp')) else None)
    p.set_default_timeout(120000)
    keys=set()
    keyboard={'W':'w','A':'a','S':'s','D':'d','U':'Space','Z':'ShiftLeft','C':'c'}
    cx=w//2;cy=h//2;x=cx;y=cy
    steps=script['moves'];rate=script['fps'];counts=[]
    summary={'build':hashlib.sha256(GAME.read_bytes()).hexdigest(),'browser':b.version,
      'dimensions':[round(w*dpr),round(h*dpr)],'viewport':[w,h],'dpr':dpr,'fps':rate,'network':events,'errors':errors,'shutter':counts,'areas':[],'sampled':check}
    print('Boot',summary,'in',round(time.monotonic()-start,2),'s',flush=True)
    start=time.monotonic()
    held=False;last=None
    checkpoints={round(t*rate) for t in [0,2.7,3.3,4,5.2,6.3,6.67,6.76,7.2,8.3,9.1,11.2,13.2,15.3,15.6,17.5,18.3,19.5,20.2,21.5,22.3,23.2,24.5,26.34,26.86,27.4,28.8,30,31.6,32.29,33.1,34,34.8,35.62,36.5,37.12,38,39.3,40.25,41.26,41.96,42.24,42.4,43.19,44,44.5,45.42,46.1,47.6,49,50.4,51.16,52.2,53.34,54.8,55.51,57.6,58.22,59.93]}
    report=[]
    for i,(mode,dx,dy,command) in enumerate(steps):
        if until and i>=until:break
        if command=='start':
            p.click('#enter',timeout=70000)
            p.mouse.move(cx,cy);p.mouse.down();held=True
        for key in sorted(keys-set(mode)):p.keyboard.up(keyboard[key])
        for key in sorted(set(mode)-keys):p.keyboard.down(keyboard[key])
        keys=set(mode)
        if dx or dy:
            if x+dx<w*.16 or x+dx>w*.84 or y+dy<h*.13 or y+dy>h*.87:
                p.mouse.up();p.mouse.move(cx,cy);p.mouse.down();x=cx;y=cy
            x+=dx;y+=dy
            p.mouse.move(x,y)
        if command=='E':p.keyboard.press('e')
        sample=i in checkpoints or command=='E'
        if check:
            state=p.evaluate('args=>testLab.preflight(...args)',[1/rate,sample])
            if sample:
                report.append([i,*state])
                if state[0]['id']!=last:
                    last=state[0]['id'];summary['areas'].append(last)
        else:
            p.evaluate('dt=>release(dt)',1/rate)
            if i%10==0:
                current=p.locator('#area').inner_text()
                if current and current!=last:
                    last=current;summary['areas'].append([i,current])
        if command=='E':
            count=p.locator('#count').inner_text()
            counts.append([i,count]);print('SHUTTER',i,count,flush=True)
            assert count==str(len(counts))+'/6',(i,count,errors)
        if not check or sample:
            p.screenshot(path=str(out/f'f{i:04d}.png'),timeout=100000)
        if (not check and i%15==0) or command=='E':
            print('Frame',i,'of',len(steps),round((time.monotonic()-start)/(i+1),3),'s/frame',last,flush=True)
        if errors:raise RuntimeError(errors)
    if held:p.mouse.up()
    if not until:
        assert len(counts)==6 and p.locator('#modal').is_visible()
        assert p.locator('#modalTitle').inner_text().startswith('第六帧')
        summary['ending']=p.locator('#modalTitle').inner_text()
        assert not events and not errors
    summary['frames']=i+1 if not until else until
    summary['wallSeconds']=round(time.monotonic()-start,2)
    print('RESULT',summary,flush=True)
    (out/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
    if check:(out/'poses.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    p.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('output',type=Path)
    parser.add_argument('--take',type=Path,default=ROOT/'tests/take.json')
    parser.add_argument('--width',type=int,default=1280)
    parser.add_argument('--dpr',type=float,default=1.5)
    parser.add_argument('--height',type=int,default=720)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--until',type=int)
    args=parser.parse_args()
    script=json.loads(args.take.read_text())
    with sync_playwright() as q:
        browser=browser_type(q)
        try:replay(browser,script,args.output,args.width,args.height,args.check,args.until,args.dpr)
        finally:browser.close()
