"""Public controls only. No test hook is injected into the game.

Two checks are independent:
 * a regular HTTP document on loopback, using Chromium's native frame clock
 * offline HTML string loading with a fixed frame clock and CDP contacts

The second exercises a mobile viewport, not the Android operating system.
"""
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
import threading,hashlib,sys,struct,json
from playwright.sync_api import sync_playwright
from browser import GAME,browser_type,page_setup,ROOT

log={'sha256':hashlib.sha256(GAME.read_bytes()).hexdigest(),'checks':[],'errors':[],'network':[]}
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def ok(test,label,extra=None):
    if not test:raise AssertionError((label,extra))
    log['checks'].append(label)
    print('ok',label,flush=True)
def save():
    (out/'entry.json').write_text(json.dumps(log,ensure_ascii=False,indent=2))
def watch(p):
    p.set_default_timeout(150000)
    p.on('request',lambda r:log['network'].append(r.url.split('/')[-1]) if r.url.startswith('http://127.0.0.1:') else log['network'].append(r.url[:150]) if r.url.startswith(('http:','https:','ftp:','wss:','ws:')) else None)
    p.on('pageerror',lambda e:log['errors'].append(e.stack[:480]))
    p.on('console',lambda m:log['errors'].append(m.text[:480]) if m.type=='error' else None)
def screenshot(p,name):
    p.screenshot(path=str(out/(name+'.png')),timeout=100000)
def identifier(x):return '[data-do="'+x+'"]'
class LocalOneFile(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/dream-camera.html':
            self.send_error(404)
            return
        data=GAME.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def log_message(self,*args):pass

def native(b):
    http=ThreadingHTTPServer(('127.0.0.1',0),LocalOneFile)
    t=threading.Thread(target=http.serve_forever,daemon=True);t.start()
    p=b.new_page(viewport={'width':864,'height':540},accept_downloads=True)
    watch(p)
    local='http://127.0.0.1:'+str(http.server_port)+'/dream-camera.html'
    webaudio=p.context.new_cdp_session(p)
    sound=[]
    webaudio.on('WebAudio.contextChanged',lambda e:sound.append(e['context']['contextState']))
    webaudio.on('WebAudio.contextCreated',lambda e:sound.append(e['context']['contextState']))
    webaudio.send('WebAudio.enable')
    def load():
        p.context.set_offline(False)
        response=p.goto(local,wait_until='load')
        assert response and response.status==200
        ok(response.body()==GAME.read_bytes(),'loopback exact HTML bytes')
        p.context.set_offline(True)
        p.wait_for_selector('#splash',state='hidden')
        ok(p.locator('#enter').is_visible(),'real title renders offline after load')
    try:
        load()
        ok(p.evaluate("typeof testLab==='undefined'&&typeof release==='undefined'"),'no clock or test hook on native page')
        p.click('#qualityTitle')
        ok('轻量' in p.locator('#qualityTitle').inner_text(),'title quality switch')
        p.click('#enter');p.wait_for_selector('#hud',state='visible')
        p.keyboard.press('e')
        p.locator('#count').filter(has_text='1/6').wait_for()
        ok(p.locator('#count').inner_text()=='1/6','native keyboard exposure')
        p.keyboard.press('p');p.wait_for_selector('#content .gallery')
        ok(p.locator('.frame:not(:disabled)').count()==1,'one saved frame')
        p.click(identifier('still0'))
        with p.expect_download() as downloaded:
            p.locator('[download]').click()
        photo=out/'saved-photo.jpg';downloaded.value.save_as(photo)
        data=photo.read_bytes()
        ok(data[:2]==b'\xff\xd8' and data[-2:]==b'\xff\xd9' and len(data)>15000,'photo JPEG download',len(data))
        p.click(identifier('returnFilm'));p.click(identifier('saveStrip'))
        p.wait_for_selector('[download="Dream-Contact-Sheet.jpg"]')
        ok(p.evaluate("document.querySelector('.detailPhoto').naturalWidth===2100&&document.querySelector('.detailPhoto').naturalHeight===1440"),'contact sheet dimensions')
        with p.expect_download() as downloaded:p.locator('[download]').click()
        sheet=out/'saved-contact.jpg';downloaded.value.save_as(sheet);data=sheet.read_bytes()
        ok(data[:2]==b'\xff\xd8' and data[-2:]==b'\xff\xd9' and len(data)>25000,'contact sheet JPEG download')
        p.keyboard.press('Escape');p.keyboard.press('Escape')
        p.keyboard.press('Tab');p.wait_for_selector('#plan')
        p.click(identifier('plan4'));p.click(identifier('nav4'))
        p.locator('#hint').filter(has_text='黄铜相机').wait_for()
        ok(p.locator('#hud').is_visible(),'plan to the lens garden')
        p.keyboard.press('Escape')
        p.wait_for_selector(identifier('quality'))
        ok('声音未加载' not in p.locator('#content').inner_text(),'audio decode has no error')
        ok('running' in sound,'Web Audio context running',sound)
        p.click(identifier('quiet'))
        ok('开启' in p.locator(identifier('quiet')).inner_text(),'reduce motion')
        p.click(identifier('mute'));ok('已关闭' in p.locator(identifier('mute')).inner_text(),'mute audio')
        screenshot(p,'native-settings')
        ok(log['network']==['dream-camera.html'],'no asset requests on first load',log['network'])
        load()
        ok('继续梦游' in p.locator('#enter').inner_text() and '轻量' in p.locator('#qualityTitle').inner_text(),'reload restores progress and quality')
        p.click('#enter');p.wait_for_selector('#hud',state='visible')
        ok(p.locator('#count').inner_text()=='1/6','exposure retained')
        p.keyboard.press('p');p.click(identifier('still0'))
        p.click(identifier('recall'))
        ok(p.locator('#hud').is_visible() and p.locator('#area').inner_text()=='夜航书房','restore camera from stored photo')
        p.keyboard.press('Escape');p.click(identifier('resetConfirm'));p.click(identifier('cancel'))
        ok(p.locator('#count').text_content()=='1/6','cancel retains photo')
        p.click(identifier('resetConfirm'));p.click(identifier('erase'));p.wait_for_selector('#hud')
        ok(p.locator('#count').inner_text()=='0/6','confirmed new game')
        p.keyboard.press('h')
        ok(p.locator('#showHud').is_visible() and not p.locator('#capture').is_visible(),'clean view')
        p.click('#showHud');ok(p.locator('#capture').is_visible(),'restore HUD')
        p.keyboard.press('f')
        p.locator('#zoom').filter(has_text='1.8×').wait_for()
        p.keyboard.press('r')
        p.locator('#zoom').filter(has_text='1×').wait_for()
        ok(p.locator('#area').inner_text()=='夜航书房','reset cancels zoom')
        p.keyboard.press('b')
        p.locator('#message span').filter(has_text='本区起点').wait_for()
        ok(p.locator('#hud').is_visible(),'back without history returns to spawn')
        ok(log['network']==['dream-camera.html']*2,'only two explicit document requests across reload',log['network'])
        # Real movement in the unmodified browser, including a fresh origin
        # checkpoint with zero exposures. WebGL by software can take a while.
        p.keyboard.down('w')
        p.locator('#area').filter(has_text='浮鲸浅海').wait_for(timeout=270000)
        p.keyboard.up('w')
        ok(p.locator('#area').inner_text()=='浮鲸浅海','native held W crosses into the sea')
        p.keyboard.press('Escape');p.wait_for_selector(identifier('quality'))
        load()
        ok('继续梦游' in p.locator('#enter').inner_text(),'position saved even without a photograph')
        p.click('#enter');p.wait_for_selector('#hud')
        ok(p.locator('#area').inner_text()=='浮鲸浅海','reload resumes at the sea')
        p.keyboard.press('b')
        ok(p.locator('#area').inner_text()=='夜航书房','reload keeps the return stack')
        ok(log['network']==['dream-camera.html']*3,'three requested documents only',log['network'])
        log['audioContext']=sound
    finally:
        p.close();http.shutdown();http.server_close();save()

def touch(b):
    initial=len(log['network'])
    p=page_setup(b,844,390,mobile=True,debug=False,game=GAME,observer=watch)
    def tick(n=1,dt=.1):
        for j in range(n):p.evaluate("dt=>release(dt)",dt)
    def hit(selector):
        el=p.locator(selector);el.scroll_into_view_if_needed()
        pos=el.bounding_box()
        if not pos:raise AssertionError(selector+' is not visible')
        p.touchscreen.tap(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
    def contacts(kind,*points):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'radiusX':6,'radiusY':6,'id':i+1,'force':.7} for i,(x,y) in enumerate(points)]})
    def resize(width,height):
        p.set_viewport_size({'width':width,'height':height})
        p.locator(f'#view[width="{width}"][height="{height}"]').wait_for(state='attached')
        colors=p.evaluate("""()=>{
          const canvas=document.getElementById('view');
          release(.05);
          const gl=canvas.getContext('webgl2'),buf=new Uint8Array(4),set=new Set();
          for(let x=1;x<=4;x++)for(let y=1;y<=3;y++){
            gl.readPixels(canvas.width*x/5,canvas.height*y/4,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
            set.add(buf.join(','));
          }
          return set.size
        }""")
        ok(colors>5,'rendered framebuffer after resize '+str(width),colors)
    cdp=p.context.new_cdp_session(p)
    try:
        ok(p.evaluate("navigator.maxTouchPoints>0&&document.body.classList.contains('touch')&&typeof testLab==='undefined'"),'touch UI, no debug bridge')
        if '轻量' not in p.locator('#qualityTitle').inner_text():hit('#qualityTitle')
        tick();screenshot(p,'touch-title')
        hit('#enter');tick()
        ok(p.locator('#stick').is_visible() and p.locator('#up').is_visible(),'mobile movement controls')
        hit('#shutter');tick()
        ok(p.locator('#count').inner_text()=='1/6','touch shutter')
        hit('#zoom');tick();ok(p.locator('#zoom').inner_text()=='1.8×','touch zoom')
        hit('#zoom');tick()
        contacts('touchStart',(136,248),(542,196))
        contacts('touchMove',(136,142),(562,147))
        tick(2)
        ok(p.locator('#stick.engaged').count()==1,'multitouch joystick engaged')
        screenshot(p,'two-contact')
        tick(15)
        contacts('touchEnd');tick(2)
        ok(p.locator('#stick.engaged').count()==0,'touch release clears joystick')
        ok(p.locator('#area').inner_text()=='浮鲸浅海','walk through silver mirror using touch')
        screenshot(p,'touch-sea')
        hit('#shutter');tick()
        ok(p.locator('#count').inner_text()=='2/6','second touch changed viewing direction onto whale')
        hit('#back');tick()
        ok(p.locator('#area').inner_text()=='夜航书房','touch back across mirror')
        hit('#compass');hit(identifier('plan4'));hit(identifier('nav4'));tick()
        ok('黄铜相机' in p.locator('#hint').inner_text(),'touch route selection')
        hit('#menu');hit(identifier('reset'));tick()
        ok(p.locator('#area').inner_text()=='夜航书房','touch region reset')
        resize(390,844)
        screenshot(p,'touch-portrait')
        ok(p.locator('#count').inner_text()=='2/6','portrait rotation preserves both frames')
        for selector in ['#shutter','#zoom','#stick','#up','#compass','#menu','#album','#back']:
            r=p.locator(selector).bounding_box()
            ok(r is not None and r['x']>=0 and r['y']>=0 and r['x']+r['width']<=391 and r['y']+r['height']<=845,'portrait bounds '+selector,r)
        hit('#album');screenshot(p,'touch-album')
        hit(identifier('still1'));hit(identifier('recall'));tick()
        ok(p.locator('#area').inner_text()=='浮鲸浅海','touch album returns to whale')
        hit('#back');tick();ok(p.locator('#area').inner_text()=='夜航书房','album recall is reversible')
        resize(320,568)
        screenshot(p,'touch-narrow')
        hit('#menu');hit(identifier('clearUI'));tick()
        ok(p.locator('#showHud').is_visible(),'touch clean view')
        hit('#showHud');tick()
        ok(p.locator('#shutter').is_visible(),'touch restore UI')
        ok(len(log['network'])==initial,'no external request during offline touch play')
    finally:
        p.close();save()

if __name__=='__main__':
    with sync_playwright() as q:
        b=browser_type(q);log['browser']=b.version
        try:
            if '--touch-only' not in sys.argv:native(b)
            if '--native-only' not in sys.argv:touch(b)
            ok(not log['errors'],'no page or console error',log['errors'])
            print('PASSED',len(log['checks']),flush=True)
        finally:
            b.close();save()
