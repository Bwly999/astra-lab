"""Touch gestures, challenge controls, storage and browser-compatibility probes.
The only mocked features are unavailable storage and native gzip support.
The game is operated exclusively via finger, keyboard and public controls.
"""
from play import SOURCE,OUTPUT,log,wait_ui
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json

def controls(p):
    opts={}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path']=str(Path(os.environ['CHROMIUM_EXECUTABLE']).resolve())
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'],**opts)
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,offline=True)
    page=ctx.new_page()
    page.add_init_script("""
        Object.defineProperty(globalThis,'DecompressionStream',{value:undefined});
        Object.defineProperty(globalThis,'localStorage',{get(){throw new Error('Unavailable private storage')}});
    """)
    page.set_default_timeout(55000)
    issues=[]
    requests=[]
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('request',lambda r:requests.append(r.url[:32]) if r.url.startswith(('https:','http:')) else None)
    bridge=ctx.new_cdp_session(page)
    el=page.locator
    def tap(key):
        ref=el('#panel [data-do="'+key+'"]:visible')
        if not ref.count():ref=el('button[data-do="'+key+'"]:visible')
        ref.first.tap()
    def gesture(kind,*points):
        bridge.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':[{'x':x,'y':y,'id':i,'radiusX':3,'radiusY':3} for i,(x,y) in enumerate(points)]})
    def shot(name):
        return page.screenshot(path=OUTPUT/('touch-'+name+'.jpg'),quality=95)
    def clock():return el('#clock').inner_text()
    def settle():
        page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
    def at(t):
        tap('seek')
        el('#mm').fill(str(55+int(t//60) if t<300 else 0))
        el('#ss').fill(str(round(t%60,1)))
        tap('locate')
        settle()
    def view(name):tap('views');tap('view-'+name);settle()
    def resize(w,h):
        page.set_viewport_size({'width':w,'height':h})
        settle()
        for key in ['.tools','.transport','#now','#top .lensname','#top .cluster','#time','#zoom']:
            box=el(key).bounding_box()
            assert box and box['x']>=-2 and box['x']+box['width']<=w+2 and box['y']+box['height']<=h+2,(key,box)
        assert el('body').evaluate('n=>n.scrollWidth')<=w
        shot('size-'+str(w))
    try:
        page.goto(SOURCE.as_uri())
        el('#loading').wait_for(state='hidden')
        tap('begin');tap('skip')
        assert clock()=='20:55:00.0'
        el('[data-id="jewel"]').wait_for(state='visible')
        tap('info')
        assert '仅保留本次进度' in el('#panel').inner_text()
        el('[data-opt="quality"]').select_option('eco')
        el('[data-opt="fx"]').uncheck()
        tap('close')
        log('offline, no storage or native DecompressionStream, scene opened')
        a=shot('before')
        gesture('Start',(79,177))
        for x,y in [(105,185),(133,174),(164,154),(190,142)]:gesture('Move',(x,y))
        gesture('End')
        settle();b=shot('orbit')
        gesture('Start',(155,222),(234,222))
        for delta in (8,20,33,47):
            gesture('Move',(155-delta,222),(234+delta,222))
        gesture('End')
        settle();c=shot('zoom')
        assert a!=b and b!=c and a!=c
        assert clock()=='20:55:00.0'
        tap('resetView');settle()
        tap('snap-jewel');tap('close')
        tap('guide2');assert '西侧柜台' in el('#camName').inner_text()
        log('one-finger orbit, two-finger pinch and guide')
        box=el('#time').bounding_box()
        pt=lambda u:(box['x']+box['width']*u,box['y']+.5*box['height'])
        gesture('Start',pt(.12))
        for f in [.18,.24,.34,.42,.5]:gesture('Move',pt(f))
        gesture('End');settle()
        v=float(el('#time').input_value())
        assert abs(v-150)<4,v
        shot('scrub')
        tap('seek');tap('jump-142')
        assert clock()=='20:57:22.0'
        tap('seek');tap('step--0.1')
        assert el('#seekText').inner_text()=='20:57:21.9'
        tap('step-1');tap('locate');assert clock()=='20:57:22.9'
        page.keyboard.press('Shift+ArrowRight');assert clock()=='20:57:23.0'
        page.keyboard.press('ArrowLeft');assert clock()=='20:57:18.0'
        tap('seek');el('#mm').fill('54');tap('locate')
        assert el('#panel').is_visible() and '55' in el('#toast').inner_text()
        tap('close')
        log('continuous touch scrub, cue jump, tenth-second step and range validation')
        tap('hint');tap('hints-0');tap('more');tap('more')
        assert '20:55:50' in el('#panel').inner_text()
        tap('align-part')
        assert clock()=='20:55:53.0' and el('#total').inner_text()=='1'
        tap('snap-part');tap('close')
        tap('pin');tap('pin');tap('notes');tap('pins')
        assert el('#panel .photoRow').count()==1
        tap('clip-0')
        tap('speed');tap('rate-4')
        el('#clipStatus').wait_for(state='hidden')
        assert clock()=='20:55:58.0',clock()
        tap('notes');tap('pins');tap('del-1')
        assert not el('#panel .photoRow').count()
        tap('voices');tap('voice-112')
        assert '许禾' in el('#camName').inner_text()
        assert '西边' in el('#speech').inner_text()
        tap('play')
        log('tiered hint did not auto-collect, bookmark replay, de-duplication, removal and testimony')
        at(139);view('plan')
        assert el('#planOverlay svg polyline').count()==3
        shot('plan')
        el('[data-actor="He"]').tap()
        assert '许禾' in el('#camName').inner_text()
        view('dial');at(139)
        assert el('[data-id="turn"]').is_visible()
        at(133.1)
        assert not el('[data-id="turn"]').is_visible()
        tap('speed');tap('rate-32')
        at(296)
        tap('play')
        wait_ui(page,lambda:el('#time').input_value()=='300')
        tap('seek')
        assert el('#hh').inner_text()=='21' and float(el('#mm').input_value())==0
        tap('locate');tap('cycle')
        wait_ui(page,lambda:float(el('#time').input_value())<270)
        tap('play')
        assert el('#total').inner_text()=='2'
        log('plan, track, missed shot window, 21:00 and restart with notes')
        view('bird');at(8)
        for size in [(844,390),(667,375),(360,760),(320,640),(390,844)]:resize(*size)
        tap('info');tap('eraseCheck');tap('info');tap('close')
        assert el('#total').inner_text()=='2'
        tap('pin');tap('info')
        with page.expect_download() as dl:
            tap('exportNotes')
        assert dl.value.suggested_filename=='Before-the-Bell-Notebook.json'
        file=OUTPUT/'transfer-test.json'
        dl.value.save_as(file)
        data=json.loads(file.read_text())
        assert list(data['notes'])==['jewel','part'] and len(data['pins'])==1 and 'options' not in data
        data['notes']['part']['lens']['id']='clock'
        el('#loadFile').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        wait_ui(page,lambda:'未导入' in el('#toast').inner_text())
        assert el('#total').inner_text()=='2'
        tap('eraseCheck');tap('erase')
        assert el('#menu').is_visible()
        page.set_viewport_size({'width':844,'height':390})
        tap('info')
        def select_backup():
            with page.expect_file_chooser() as dlg:
                tap('loadNotes')
            dlg.value.set_files(file)
            el('[data-do="replaceNotes"]').wait_for(state='visible')
            assert '照片 2 张' in el('#panel').inner_text()
        select_backup();tap('info')
        assert el('#total').inner_text()=='0'
        select_backup();tap('replaceNotes')
        assert el('#total').inner_text()=='2'
        tap('pins');assert el('#panel .photoRow').count()==1
        tap('close');tap('info')
        assert el('[data-opt="quality"]').input_value()=='eco'
        assert not el('[data-opt="fx"]').is_checked()
        tap('close')
        log('downloaded and restored notes at a new aspect ratio, invalid view rejected, cancellation and preferences OK')
        assert not requests and not issues,(requests,issues)
        report={'browser':browser.version,'viewport':[390,844],'resizes':5,'offline':True,'fallbackGzip':True,'noStorage':True,
                'gestures':['orbit','pinch','scrub','tap'],'speeds':[4,32],'guide':True,'bookmarks':True,'voice':True,'cycle':True,'backup':True,
                'errors':issues,'network':requests}
        (OUTPUT/'touch-result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
        log('touch regressions passed')
    except Exception:
        log('touch failure',issues,el('body').inner_text()[:800])
        try:shot('error')
        except Exception:pass
        raise
    finally:
        browser.close()

if __name__=='__main__':
    with sync_playwright() as p:controls(p)
