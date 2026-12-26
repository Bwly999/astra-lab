"""Offline acceptance, via the same single HTML the player opens.
Requires Python Playwright and a Chromium executable. See README.
All case actions use the public interface, without changing application state.
"""
import os, sys, time, json, math, re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(os.environ.get('GAME_HTML',str(ROOT/'index.html'))).resolve()
OUTPUT=ROOT/'build'/'review'
OUTPUT.mkdir(parents=True,exist_ok=True)
MOBILE=os.environ.get('TOUCH','1')=='1'
WIDTH=int(os.environ.get('GAME_WIDTH',390 if MOBILE else 1216))
HEIGHT=int(os.environ.get('GAME_HEIGHT',844 if MOBILE else 744))
TAG=os.environ.get('TEST_TAG','mobile' if MOBILE else 'desktop')
FULL=os.environ.get('FULL_REEL','0')=='1'
ALL=os.environ.get('ALL_FACTS','0')=='1'
SCAN=os.environ.get('SCAN_REEL','0')=='1'
MANUAL=os.environ.get('MANUAL','0')=='1'
# Measured object locations in the 390 by 844 phone viewport. No app-state hooks.
PLAIN_TAPS={
    'jewel':(182,350),'ledger':(219,338),'slip':(72,425),'part':(222,286),
    'flash':(106,225),'wind':(152,368),'turn':(213,378),'after':(251,372),
    'family':(212,394),'lift':(193,245),'transit':(174,314),
    'arrived':(192,338),'nest':(206,382)
}
t0=time.monotonic()
def log(*a):print(f'{time.monotonic()-t0:6.1f}',*a,flush=True)

def el_marker_count(page):
    return page.locator('.expose:visible').count()

def wait_ui(page,condition,timeout=50):
    limit=time.monotonic()+timeout
    while not condition():
        if time.monotonic()>limit:raise TimeoutError('UI state did not settle')
        page.wait_for_timeout(50)

def watch_transport(page,sign):
    """Cross-check the visible time ruler, clock, shot name and playback order."""
    labels={'bird':'中央燕台','Ji':'纪闻 · 跟拍','Luo':'罗笙 · 跟拍','book':'西侧柜台','He':'许禾 · 跟拍',
            'bench':'东翼工桌','hall':'邮厅全景','dial':'燕台背板','clock':'北墙钟巢','rail':'空中邮路','west':'西退信匣'}
    source=(ROOT/'src/director.js').read_text()
    cuts=[(float(t),labels[key]) for t,key in re.findall(r"^  \[([0-9.]+),'(\w+)'",source,re.M)]
    assert len(cuts)==36
    # Observe DOM controls only, once per displayed frame. No internal driver.
    samples=page.evaluate("""()=>new Promise(resolve=>{
        const start=performance.now(),read=q=>document.querySelector(q)
        let result=[],previous=-1
        function readFrame(){
            const t=parseFloat(read('#played').style.width)*3
            if(t!==previous){
                result.push([t,+read('#time').value,read('#clock').textContent,read('#camName').textContent])
                previous=t
            }
            if(read('.play').getAttribute('aria-label')==='播放'||performance.now()-start>360000)resolve(result)
            else requestAnimationFrame(readFrame)
        }
        readFrame()
    })""")
    prev=0 if sign==1 else 300
    visited=set()
    for t,rail,clock,label in samples:
        assert sign*(t-prev)>=0 and abs(t-prev)<10,(prev,t)
        hh,mm,ss=clock.split(':')
        displayed=(int(hh)-20)*3600+(int(mm)-55)*60+float(ss)
        assert abs(displayed-t)<.051 and abs(rail-t)<.051,(t,rail,clock)
        frames=[i for i,(at,name) in enumerate(cuts) if t>=at-.001 and (i==35 or t<cuts[i+1][0]+.001) and name==label]
        assert frames,(t,clock,label)
        visited.add(frames[0])
        prev=t
    assert prev==(300 if sign==1 else 0) and len(visited)>=30,(len(samples),prev,visited)
    log('whole reel',sign,'frames checked',len(samples),'shot intervals',len(visited))
    return {'direction':sign,'samples':len(samples),'visitedShots':len(visited),'end':prev}

def exercise(p):
    opts={}
    if os.environ.get('CHROMIUM_EXECUTABLE'):opts['executable_path']=str(Path(os.environ['CHROMIUM_EXECUTABLE']).resolve())
    br=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'],**opts)
    ctx=br.new_context(viewport={'width':WIDTH,'height':HEIGHT},device_scale_factor=1,has_touch=MOBILE,is_mobile=MOBILE,offline=True)
    page=ctx.new_page()
    page.set_default_timeout(50000)
    errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
    page.on('request',lambda req:requests.append(req.url.split(':')[0]) if req.url.startswith(('https:','http:')) else None)
    def shot(name):
        page.screenshot(path=OUTPUT/f'{TAG}-{name}.jpg',quality=94,timeout=70000)
    def button(action):
        target=page.locator(f'#panel button[data-do="{action}"]:visible')
        if target.count():return target.first
        return page.locator(f'button[data-do="{action}"]:visible').first
    def press(action):
        el=button(action)
        if MOBILE:el.tap()
        else:el.click()
    def number(css,v):
        a=page.locator(css)
        a.fill(str(v))
    def at(t):
        press('seek')
        mm=int(t//60)
        number('#mm',0 if t==300 else 55+mm)
        number('#ss',round(t-60*mm,1))
        press('locate')
        wait_ui(page,lambda:abs(float(page.locator('#time').input_value())-t)<.11)
    def view(name):
        press('people' if name in ['Luo','He','Ji'] else 'views')
        press('view-'+name)
    taps={}
    def take(id):
        marker=page.locator(f'button[data-id="{id}"]')
        if MANUAL:
            assert not marker.is_visible() and not el_marker_count(page)
            shot(id)
            x,y=PLAIN_TAPS[id]
            page.touchscreen.tap(x,y)
        else:
            marker.wait_for(state='visible')
            if id in ['jewel','part','turn','transit','arrived','family','ledger']:shot(id)
            box=marker.bounding_box()
            taps[id]=[round(box['x']+box['width']/2),round(box['y']+box['height']/2)]
            (OUTPUT/f'{TAG}-taps.json').write_text(json.dumps(taps))
            press('snap-'+id)
        page.locator('#panel.photoPanel .shot').wait_for(state='visible')
        assert page.locator('#panel .shot img').count()
        if id in ['family','slip','ledger']:
            details=page.locator('#panel summary')
            details.tap() if MOBILE else details.click()
            full=page.locator('#panel details[open] img')
            assert full.is_visible() and full.evaluate('a=>a.naturalWidth')==768
            if id=='ledger':shot('original')
        log('photographed',id,page.locator('#panelTitle').inner_text())
        press('close')
    def choose(k,v):
        page.locator('[data-field="'+k+'"]').select_option(str(v))
    def slot(k,id):
        press('slot-'+str(k))
        press('pick-'+str(k)+'-'+id)
    def passed(n):
        press('verify')
        assert page.locator('#solved').inner_text()==str(n)+'/3',page.locator('#panel').inner_text()
        log('accepted proof',n)
    def run_film(name):
        log('start reel',name)
        page.locator('#cinema').wait_for(state='visible')
        if not FULL:
            press('skip')
            return
        wait_ui(page,lambda:len(page.locator('#shotText').text_content())>1)
        page.wait_for_timeout(1500)
        if page.locator('#cinema').is_visible():shot(name)
        page.locator('#cinema').wait_for(state='hidden',timeout=360000)
        log('finish reel',name)
    try:
        page.goto(SOURCE.as_uri(),wait_until='domcontentloaded')
        page.locator('#loading').wait_for(state='hidden')
        log('loaded offline',br.version,'touch' if MOBILE else 'mouse',WIDTH,HEIGHT)
        shot('menu')
        if MANUAL:
            assert MOBILE and (WIDTH,HEIGHT)==(390,844)
            press('info')
            page.locator('[data-opt="markers"]').uncheck()
            press('close')
        press('begin');run_film('opening')
        page.locator('#hud').wait_for(state='visible')
        assert page.locator('#clock').inner_text()=='20:55:00.0'
        take('jewel')
        view('book');at(27);take('ledger')
        if ALL:at(45);take('slip')
        view('bench');at(53);take('part')
        if ALL:
            view('Ji');at(71.8);take('flash')
            view('dial');at(99.2);take('wind')
        view('dial');at(134)
        page.wait_for_timeout(480)
        assert not page.locator('[data-id="turn"]').is_visible()
        press('later');take('turn')
        if ALL:at(147);take('after')
        press('pin');press('notes');press('pins')
        assert button('clip-0').is_visible()
        press('clip-0')
        page.locator('#clipStatus').wait_for(state='visible')
        press('play')
        press('speed');press('rate-4')
        at(146);press('dir')
        wait_ui(page,lambda:float(page.locator('#time').input_value())<144.5)
        press('play')
        assert float(page.locator('#time').input_value())<146
        log('bookmark, speed and reverse OK')
        press('dir');press('play')
        view('bench');at(185);take('family')
        if ALL:view('bird');at(267);take('lift')
        view('rail');at(278.1);take('transit')
        view('west');at(292.6);take('arrived')
        if ALL:view('clock');at(300);take('nest')
        press('notes');press('pair')
        page.locator('select[data-compare="0"]').select_option('ledger')
        page.locator('select[data-compare="1"]').select_option('family')
        assert '寄件人一致' in page.locator('#relation').inner_text()
        shot('compare')
        press('board')
        choose('person',2);choose('when',139);choose('place',1);choose('tool',2)
        slot(0,'part');slot(1,'turn')
        press('verify')
        assert '伸手碰不到' in page.locator('#feedback').inner_text()
        assert page.locator('#solved').inner_text()=='0/3'
        log('inconsistent accusation rejected')
        assert not errors,errors
        assert button('survey').is_visible()
        shot('rejected')
        press('survey')
        wait_ui(page,lambda:'纪闻' in page.locator('.rulerKey').text_content())
        assert page.locator('#clock').inner_text()=='20:57:19.0'
        shot('survey')
        press('board');choose('person',0)
        assert '0.59 米' in page.locator('#positionCheck').inner_text()
        passed(1)
        press('chapter-1')
        press('schematic')
        assert '北墙钟巢' in page.locator('#trialState').inner_text()
        touch_control=lambda selector:page.locator(selector).tap() if MOBILE else page.locator(selector).click()
        touch_control('#compareTrial')
        assert '冲突' in page.locator('#trialResult').inner_text()
        touch_control('[data-dial="1"]')
        assert '没有拨片' in page.locator('#trialState').inner_text()
        touch_control('[data-trial="cam"]')
        assert '西退信匣' in page.locator('#trialState').inner_text()
        touch_control('[data-trial="light"]')
        touch_control('#compareTrial')
        assert '相符' in page.locator('#trialResult').inner_text()
        shot('drawing')
        touch_control('[data-trial="wound"]')
        assert '停在原台' in page.locator('#trialState').inner_text()
        press('board')
        assert page.locator('#total').inner_text()==('13' if ALL else '7')
        log('mechanical tests changed no recorded evidence')
        choose('mark',0);choose('carrier',2);choose('end',1)
        slot(0,'jewel');slot(1,'transit');slot(2,'arrived');passed(2)
        press('chapter-2');choose('owner',2);choose('why',1);choose('year',1)
        slot(0,'ledger');slot(1,'family');passed(3)
        shot('complete')
        press('reveal');run_film('reveal')
        page.locator('#panel.finale').wait_for(state='visible')
        assert '最后一枚邮戳' in page.locator('#panelTitle').inner_text()
        press('ending-return');run_film('delivery')
        page.get_by_text('迟到的回音',exact=True).wait_for(state='visible')
        shot('epilogue')
        press('choose');press('ending-seal');run_film('archive')
        page.get_by_text('明日再投',exact=True).wait_for(state='visible')
        assert '2 OF 2' in page.locator('#panel').inner_text()
        log('both endings reached')
        if ALL:
            press('coda')
            assert '第四把椅子' in page.locator('#panel').inner_text()
            shot('letter')
            log('extra letter read')
            press('notes');press('close');press('views')
        press('director')
        page.locator('#hud').wait_for(state='visible')
        assert page.locator('.lensindex').inner_text()=='映'
        press('play')
        at(27);assert page.locator('#camName').inner_text()=='西侧柜台'
        at(140);assert page.locator('#camName').inner_text()=='燕台背板'
        at(278);assert page.locator('#camName').inner_text()=='空中邮路'
        scans=[]
        if SCAN:
            at(0);press('speed');press('rate-4')
            for sign in [1,-1]:
                press('play' if sign==1 else 'dir')
                scans.append(watch_transport(page,sign))
        press('info');press('home')
        page.reload(wait_until='domcontentloaded')
        page.locator('#loading').wait_for(state='hidden')
        press('resume')
        assert page.locator('#total').inner_text()==('13' if ALL else '7')
        assert page.locator('#solved').inner_text()=='3/3'
        assert page.locator('#clock').inner_text()=='20:55:00.0'
        press('notes');press('pins')
        assert button('clip-0').is_visible()
        assert not errors,errors
        assert not requests,requests
        log('saved journal, sealed proofs, 0 network requests and 0 script errors')
        out={'engine':'Chromium '+br.version,'device':'touch emulation' if MOBILE else 'mouse','viewport':[WIDTH,HEIGHT],
             'entry':SOURCE.name,'offline':True,'externalRequests':len(requests),'errors':errors,
             'notes':13 if ALL else 7,'rejectedWrongSuspect':True,'verified':3,'endings':2,'reloaded':True,
             'automaticCuts':True,'transport':scans,'bonusLetter':ALL,'markers':not MANUAL,'actorMeasurement':True,'trialVerified':True,'taps':PLAIN_TAPS if MANUAL else taps,
             'reels':'unskipped' if FULL else 'skipped via button'}
        (OUTPUT/f'{TAG}-result.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
    except Exception:
        log('failed',errors)
        try:
            log(page.locator('body').inner_text()[:1520])
            shot('failure')
        except Exception:pass
        raise
    finally:
        br.close()
if __name__=='__main__':
    with sync_playwright() as p:exercise(p)
