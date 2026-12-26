"""Measure responsive breakpoints and check fallbacks for blocked/corrupt local storage."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import json
import argparse

p=argparse.ArgumentParser()
p.add_argument('--shots',type=Path)
args=p.parse_args()
if args.shots:args.shots.mkdir(exist_ok=True,parents=True)
ROOT=Path(__file__).resolve().parents[1]
game=(ROOT/'dist/Galactic-Salvage.html').as_uri()
sizes=[(320,568),(360,740),(390,844),(412,915),(600,880),(768,1024),(500,315),(568,320),(667,375),(740,360),(844,390),(932,430),(980,840),
       (1024,768),(1190,800),(1280,720),(1366,768),(1440,900),(1920,1080)]
key='galactic-salvage.shop.1'
errors=[]
def click(code):
    scope='dialog[open]' if page.locator('dialog[open]').count() else '#app'
    page.locator(scope+' [data-do="'+code+'"]').first.click()
def audit(name):
    for w,h in sizes:
        page.set_viewport_size({'width':w,'height':h})
        report=page.evaluate("""() => {
            const d=document.querySelector('dialog[open]');
            const main=document.querySelector('main');
            const controls=document.querySelectorAll(d?'dialog button':'#app button');
            const clipped=Array.from(controls).filter(b=>b.offsetWidth>0&&b.clientWidth+3<b.scrollWidth).map(b=>b.dataset.do);
            const stage=main.querySelector('.stage');
            const hero=document.querySelector('.hero');
            const vis=el=>el&&Math.round(el.getBoundingClientRect().height);
            return {over:document.documentElement.scrollWidth-innerWidth,
                modal:d?d.scrollWidth-d.clientWidth:0,clipped,hero:vis(hero),stage:vis(stage)};
        }""")
        if report['over']>0 or report['modal']>1 or report['clipped']:
            errors.append((name,w,h,report))
        if args.shots and ((name=='bench' and w in [320,568,667,768,844,1024,1920]) or
            (name in ['auction','window','shop','fix','talk'] and w in [320,360,844,1024])):
            page.screenshot(path=args.shots/(name+'-'+str(w)+'.png'))
with sync_playwright() as api:
    opts={'headless':True,'args':['--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=2']}
    if os.environ.get('BROWSER_BIN'):opts['executable_path']=os.environ['BROWSER_BIN']
    browser=api.chromium.launch(**opts)
    ctx=browser.new_context(offline=True,reduced_motion='reduce',locale='zh-CN')
    page=ctx.new_page()
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.set_default_timeout(9000)
    page.goto(game)
    audit('bench')
    for nav,name in [('bid','auction'),('show','window'),('orders','orders'),('store','shop')]:
        click('go:'+nav);audit(name)
    click('go:bench')
    # A label seen in the loupe should still be aligned on the workbench.
    click('turn:1')
    click('zoom')
    for _ in range(3):click('turn:1')
    assert page.locator('dialog .sticker').is_visible()
    click('dismiss')
    assert page.locator('#app .stamp-key').is_visible()
    if args.shots:
        page.set_viewport_size({'width':390,'height':844})
        page.screenshot(path=args.shots/'label-390.png')
    click('read-label')
    assert page.locator('dialog [data-do=prove]').is_enabled()
    click('turn:-1')
    click('dismiss')
    assert not page.locator('#app .stamp-key').is_visible()
    assert page.locator('#app .turn-hint em').inner_text()=='090°'
    click('select:1')
    for dialog in ['detail','proof','scan','options','help']:
        click(dialog);audit(dialog);click('dismiss')
    click('scan')
    page.locator('[data-range=tune]').focus()
    for _ in range(29):page.keyboard.press('ArrowRight')
    click('analyze')
    click('go:bench')
    click('fix')
    audit('fix')
    click('dismiss')
    click('fuse')
    audit('fuse')
    click('dismiss')
    click('display')
    audit('price')
    click('place')
    click('visit:0')
    audit('talk')
    click('leave')
    click('dismiss')
    page.evaluate('k=>localStorage.setItem(k,"bad data")',key)
    page.reload()
    assert '恢复上一份' in page.locator('#toast').inner_text()
    ctx.close()
    fallback=browser.new_context(offline=True,reduced_motion='reduce',locale='zh-CN')
    fallback.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage disabled')}})")
    page=fallback.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(game)
    assert '导出' in page.locator('#toast').inner_text()
    click('drift')
    click('go:bench')
    click('options')
    with page.expect_download() as download:click('export')
    assert len(json.loads(download.value.path().read_bytes())['stock'])==4
    fallback.close()
    browser.close()
print('Checked',len(sizes),'viewports across 14 screens, recovery and storage-disabled export')
print('Issues:',json.dumps(errors,ensure_ascii=False))
assert not errors
