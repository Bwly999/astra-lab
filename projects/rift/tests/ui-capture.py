from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parents[1]
dist=(root/'dist/RIFT.html').as_uri()
local=root/'.test-runtime/chromium'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=str(local) if local.exists() else None,headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--renderer-process-limit=2'])
    for width in [int(x) for x in sys.argv[1:]] or [1360,390]:
        page=browser.new_page(viewport={'width':width,'height':900},is_mobile=width<500,has_touch=width<500,locale='zh-CN',offline=True)
        page.on('pageerror',lambda ex: print('ERROR',ex))
        page.on('console',lambda msg: print(msg.type,msg.text[:180]) if msg.type in ['error','warning'] else None)
        page.set_default_timeout(4500)
        page.goto(dist)
        def shot(name,target=None):
            out=root/'.test-runtime'/f'{name}-{width}.png'
            if target: page.locator(target).screenshot(path=out)
            else:page.screenshot(path=out)
            print(name,width,page.evaluate('document.body.scrollWidth'))
        for v in ['fold','count','plan','heat','forest','table']:
            page.locator('[data-view="'+v+'"]').click()
            page.evaluate('window.scrollTo(0,0)')
            shot(v,'.board')
        page.locator('nav [data-page=research]').click()
        shot('research')
        page.locator('#diagramID').select_option('matrix')
        shot('archive','.atlasGrid')
        page.locator('nav [data-page=blind]').click()
        shot('blind')
        page.locator('#train').click()
        shot('practice')
        page.locator('#begin').click()
        page.locator('#reveal').click()
        page.wait_for_selector('[data-choice]:enabled')
        shot('test')
        page.close()
    browser.close()
