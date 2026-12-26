"""Save the playable HTML via Chromium and compare physical image crops.

The attachment response is provided in memory. No server, public host or
network is necessary. Only visible UI affects the game. No state is patched.
"""
import json, os
from pathlib import Path
from hashlib import sha256
from playwright.sync_api import sync_playwright
from play import SOURCE, OUTPUT, log, wait_ui

def check(p):
    opts={}
    if os.environ.get('CHROMIUM_EXECUTABLE'):
        opts['executable_path']=str(Path(os.environ['CHROMIUM_EXECUTABLE']).resolve())
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'],**opts)
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1,offline=True,accept_downloads=True)
    page=ctx.new_page()
    page.set_default_timeout(55000)
    errors=[]
    network=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    fixture='https://attachment.invalid/Before-the-Bell.html'
    dest=OUTPUT/'downloaded.html'
    def tap(key):
        page.locator('button[data-do="'+key+'"]:visible').last.tap()
    def settle():
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
    def seek(t):
        tap('seek')
        page.locator('#mm').fill(str(55+int(t//60) if t<300 else 0))
        page.locator('#ss').fill(str(round(t%60,1)))
        tap('locate')
        wait_ui(page,lambda:abs(float(page.locator('#time').input_value())-t)<.01)
        settle()
    def view(id):
        tap('views')
        tap('view-'+id)
        settle()
    def capture(frame):
        # Keep the 3D scene. The toolbar, circular zoom keys and toasts
        # sit outside this region. Leave rain, particles and highlights on.
        path=OUTPUT/('roundtrip-'+frame+'.png')
        raw=page.screenshot(path=path,clip={'x':18,'y':109,'width':308,'height':420},type='png')
        assert len(raw)>18000
        return sha256(raw).hexdigest()
    try:
        page.route(fixture,lambda r:r.fulfill(path=SOURCE,headers={
            'Content-Type':'text/html','Content-Disposition':'attachment; filename="Before-the-Bell.html"'}))
        page.set_content('<!doctype html><a href="'+fixture+'">Save game</a>')
        with page.expect_download(timeout=15000) as download:
            page.locator('a').tap()
        assert download.value.suggested_filename=='Before-the-Bell.html'
        download.value.save_as(dest)
        page.unroute(fixture)
        page.on('request',lambda r:network.append(r.url[:32]) if r.url.startswith(('http:','https:')) else None)
        assert dest.read_bytes()==SOURCE.read_bytes()
        log('file download matches source',dest.stat().st_size)
        page.goto(dest.as_uri())
        page.locator('#loading').wait_for(state='hidden')
        tap('begin');tap('skip')
        tap('info')
        for opt in ['assist','markers','dialogue']:
            page.locator('[data-opt="'+opt+'"]').uncheck()
        page.locator('[data-opt="quality"]').select_option('sharp')
        tap('close')
        seek(87);view('plan')
        edge=page.locator('[data-actor="He"]')
        assert edge.get_attribute('data-edge')=='right'
        page.screenshot(path=OUTPUT/'map.jpg',quality=96)
        edge.tap()
        assert '许禾' in page.locator('#camName').inner_text()
        # Two independent position tests with an intermediate visible change.
        digest={}
        for lens,when in [('dial',139),('rail',278.1)]:
            view(lens);seek(when)
            first=capture(lens+'-source')
            tap('later');settle()
            assert capture(lens+'-later')!=first
            tap('earlier');settle()
            assert capture(lens+'-earlier')==first
            seek(when+7)
            tap('play' if page.locator('.dir.active').count() else 'dir')
            wait_ui(page,lambda:float(page.locator('#time').input_value())<when+5.9)
            tap('play')
            seek(when)
            assert capture(lens+'-reverse')==first
            seek(8);view('hall');seek(when);view(lens)
            assert capture(lens+'-revisit')==first
            digest[lens]=first
            log('pixel-identical after stepping, reverse play with re-seek, and revisit',lens)
        assert not errors and not network,(errors,network)
        report={'browser':browser.version,'offline':True,'HTML':sha256(dest.read_bytes()).hexdigest(),
                'PNG':digest,'network':network,'errors':errors}
        (OUTPUT/'roundtrip-result.json').write_text(json.dumps(report,indent=2)+'\n')
        log('downloaded file opened and verified, no HTTP requests')
    finally:
        browser.close()

if __name__=='__main__':
    with sync_playwright() as p:
        check(p)
