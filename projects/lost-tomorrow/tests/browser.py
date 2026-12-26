"""Playwright utility. Supply BROWSER_BIN or install Playwright Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from contextlib import contextmanager
import os

ROOT=Path(__file__).resolve().parents[1]
ENTRY=(ROOT/'dist'/'Lost-Tomorrow.html').resolve()
OUT=ROOT/'.work'/'screens'
OUT.mkdir(exist_ok=True,parents=True)
@contextmanager
def launch(software=False):
    with sync_playwright() as pw:
        custom=ROOT/'.work'/'browser'/'chromium'
        binary=os.getenv('BROWSER_BIN',str(custom) if custom.exists() else None)
        flags=['--disable-webgl'] if software else ['--use-gl=angle','--use-angle=swiftshader-webgl','--enable-unsafe-swiftshader','--disable-gpu-compositing']
        browser=pw.chromium.launch(executable_path=binary,args=flags+['--disable-dev-shm-usage'])
        try:yield browser
        finally:browser.close()

class Player:
    def __init__(self,browser,width=1440,height=900,touch=False,entry=ENTRY,tag='',motion=False,dpr=1):
        self.tag=tag or str(width)
        self.touch=touch
        self.motion=motion
        self.errors=[]
        self.requests=[]
        self.context=browser.new_context(viewport=dict(width=width,height=height),device_scale_factor=dpr,is_mobile=touch,has_touch=touch,
            offline=True,locale='zh-CN',accept_downloads=True,reduced_motion='no-preference' if motion else 'reduce')
        self.context.route("http**",lambda route:route.abort("internetdisconnected"))
        page=self.context.new_page()
        self.cdp=self.context.new_cdp_session(page)
        self.cdp.send('Network.enable')
        self.cdp.send('Network.emulateNetworkConditions',dict(offline=True,latency=0,downloadThroughput=0,uploadThroughput=0))
        page.set_default_timeout(25000)
        page.on('pageerror',lambda error:self.errors.append(str(error)))
        page.on('console',lambda m:self.errors.append(m.text) if m.type=='error' else None)
        page.on('request',lambda req: self.requests.append(req.url) if not req.url.startswith(('data:','file:','blob:')) else None)
        self.page=page
        page.goto(entry.as_uri(),wait_until='load')
        page.evaluate('document.fonts.ready')
        if self.errors:raise AssertionError(self.errors)
    def assert_view(self,name):
        assert self.page.locator('body').get_attribute('data-view')==name,(self.errors,self.page.locator('body').inner_text()[:500])
    def act(self,action):
        scope='dialog[open]' if self.page.locator('dialog[open]').count() else '#app'
        sel=self.page.locator(scope+' [data-action="'+action+'"]:visible').first
        try:
            if self.touch:sel.tap()
            else:sel.click()
        except Exception:
            print('Blocked on',action,self.page.locator('body').inner_text()[:400],self.errors,flush=True)
            self.shot('blocked',full=True)
            raise
        assert not self.errors,self.errors
    def actions(self,*items):
        for action in items:self.act(action)
    def shot(self,name,full=False):
        self.page.wait_for_timeout(690 if self.motion else 170)
        self.page.screenshot(timeout=60000,path=OUT/f'{self.tag}-{name}.png',full_page=full)
    def check(self):
        assert self.page.evaluate('navigator.onLine===false')
        assert not self.requests,self.requests
        assert not self.errors,self.errors
        assert self.page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),self.tag
    def close(self):
        self.check()
        self.context.close()

if __name__=='__main__':
    import sys
    width,height=(int(c) for c in sys.argv[1:3]) if len(sys.argv)>2 else (1440,900)
    with launch() as b:
        p=Player(b,width,height,width<800)
        p.shot('title')
        p.act('start');p.shot('arrival')
        p.act('land');p.shot('map')
        p.act('enter-0');p.shot('inspect')
        p.actions('observe-0','observe-1','observe-2');p.shot('back')
        p.act('work');p.shot('work')
        p.close()
