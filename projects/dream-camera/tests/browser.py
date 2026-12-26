"""Chromium helpers. Imported only by developer checks and the video recorder."""
from pathlib import Path
import os
ROOT=Path(__file__).resolve().parents[1]
GAME=ROOT/'dream-camera.html'
def browser_type(q):
    return q.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=[
        '--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
# Deterministic animation scheduling to keep animation and simulation on the
# same timeline during slow software rendering. Use in a fresh test tab.
CLOCK="""(()=>{let held=[],time=0,initial=0,saved=requestAnimationFrame;
    window.release=(dt=1/30)=>{time+=dt*1000;let cur=held;held=[];cur.forEach(cb=>cb(time))};
    window.requestAnimationFrame=(cb)=>{if(initial++<2)return saved(cb);if(!time)time=performance.now();held.push(cb);return initial}
})()"""
def page_setup(b,w=640,h=360,mobile=False,debug=False,game=GAME,dpr=1,observer=None):
    p=b.new_page(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,device_scale_factor=dpr)
    p.context.set_offline(True);p.set_default_timeout(120000)
    if observer:observer(p)
    p.on('console',lambda a:print(a.text[:2600],flush=True) if a.type=='error' else None)
    p.on('pageerror',lambda e:print(e.stack,flush=True))
    p.evaluate(CLOCK)
    html=Path(game).read_text()
    if debug:html=html.replace('requestAnimationFrame(()=>requestAnimationFrame(boot));',(ROOT/'tests/harness.js').read_text()+'\nrequestAnimationFrame(()=>requestAnimationFrame(boot));')
    p.set_content(html,wait_until='load')
    p.wait_for_selector('#splash',state='hidden')
    return p
