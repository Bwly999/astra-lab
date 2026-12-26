"""Save real screenshots of the distributed file and arrange two of them on a preview sheet."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os,base64
root=Path(__file__).resolve().parents[1]
dist=(root/'dist/RIFT.html').as_uri()
runtime=root/'.test-runtime'
runtime.mkdir(exist_ok=True)
preview=root/'preview';preview.mkdir(exist_ok=True)
exe=runtime/'chromium'
screens=[(1440,1050),(390,844),(320,730),(1024,820)]
if len(sys.argv)>1:screens=[s for s in screens if str(s[0]) in sys.argv[1:]]
def png(bytes):return 'data:image/png;base64,'+base64.b64encode(bytes).decode()
wide=phone=None
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('RIFT_CHROME') or (str(exe) if exe.exists() else None),headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--no-first-run','--renderer-process-limit=2'])
    for width,height in screens:
        page=browser.new_page(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500,locale='zh-CN',offline=True,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda ex:errors.append(str(ex)))
        page.goto(dist)
        page.evaluate('document.fonts.ready')
        print(width,page.evaluate("({width:document.body.scrollWidth,height:document.body.scrollHeight,chart:document.querySelector('#chart').clientWidth})"))
        page.screenshot(path=preview/f'lab-{width}.png',full_page=True)
        if width==1440:
            end=page.locator('#detail').evaluate('e=>Math.floor(e.getBoundingClientRect().top)-3')
            wide=png(page.screenshot(clip={'x':0,'y':0,'width':1440,'height':end}))
            page.locator('nav [data-page=research]').click()
            page.screenshot(path=preview/'research.png')
            page.locator('#diagramID').select_option('flow')
            page.locator('.atlasGrid').screenshot(path=preview/'archive.png')
            page.locator('nav [data-page=blind]').click()
            page.locator('#train').click()
            page.screenshot(path=preview/'practice.png')
        if width==390:
            page.locator('[data-action=branch]').tap()
            page.wait_for_timeout(350)
            phone=png(page.locator('#modal').screenshot(path=preview/'branches-390.png'))
            page.locator('#dismiss').tap()
            page.locator('#scene').select_option('5')
            page.locator('.board').screenshot(path=preview/'monthly-390.png')
        page.close()
        assert not errors,errors
    if wide and phone:
        page=browser.new_page(viewport={'width':1744,'height':1200},offline=True,locale='zh-CN')
        sheet="""<!doctype html><meta charset="utf-8"><style>
        *{box-sizing:border-box}body{font:16px/1.5 'Noto Sans CJK SC',sans-serif;margin:0;background:#edf2ee;color:#142e32}
        .mast{padding:38px 54px 31px;display:flex;align-items:center;justify-content:space-between}
        .brand{font:bold 20px Arial;letter-spacing:2px;color:#007766;display:flex;align-items:center;gap:14px}
        .brand i{display:block;width:31px;height:26px;background:linear-gradient(currentColor,currentColor) 0 0/100% 6px no-repeat,linear-gradient(currentColor,currentColor) 0 10px/80% 6px no-repeat,linear-gradient(currentColor,currentColor) 0 20px/55% 6px no-repeat}
        h1{margin:0;font-size:36px;letter-spacing:-1px}span{font-size:17px;color:#375957}b{color:#007666}
        .body{display:grid;grid-template-columns:1224px 380px;gap:32px;margin:0 54px}
        .shot{border-radius:16px;overflow:hidden;background:white;box-shadow:0 10px 32px #122f3512,0 1px 2px #092d3119}
        img{display:block;width:100%}.label{display:flex;align-items:center;justify-content:space-between;line-height:1.5;margin-bottom:13px}
        .phone{background:#123438;padding:12px;border-radius:27px;align-self:start}
        .col{display:flex;flex-direction:column}
        .note{margin-top:20px;padding:4px 5px;font-size:17px;color:#344f54;line-height:1.75}
        .note b{display:block;font-size:19px;margin-bottom:3px;color:#123438}
        .foot{margin:31px 54px 0;border-top:1px solid #cad8d4;padding-top:19px;display:flex;justify-content:space-between;color:#476367;font-size:16px}
        </style>
        <div class="mast"><div class="brand"><i></i>RIFT　/　反转尺</div><h1>追查一项反转，推演下一次复测</h1><span>离线视觉实验室　·　V1.0</span></div>
        <div class="body"><div class="col"><div class="label"><b>01　同一门槛下比较多项改动</b><span>服务延迟　/　合成案例</span></div><div class="shot"><img src="WIDE"></div></div>
        <div class="col"><div class="label"><b>02　逐次复测</b><span>手机视图</span></div><div class="phone shot"><img src="PHONE"></div>
        <div class="note"><b>如果 F 没超过 +4 ms 呢？</b>先花 1 机时复测 F。若仍缺正向证据，可再查 G。每格显示该结果出现后，最少还要花多少。</div></div></div>
        <div class="foot"><div>独占工况　 /　 严格阈值　 /　 删组压力测试　 /　 可编辑 SVG 与 PowerPoint</div><div>图中复测只作条件推演，不估计成功率。</div></div>"""
        page.set_content(sheet.replace('WIDE',wide).replace('PHONE',phone))
        page.evaluate('document.fonts.ready')
        page.evaluate('Promise.all([...document.images].map(x=>x.decode()))')
        height=page.locator('.foot').evaluate('x=>Math.ceil(x.getBoundingClientRect().bottom)+30')
        page.set_viewport_size({'width':1744,'height':height})
        page.screenshot(path=root/'dist/RIFT-preview.png')
        page.screenshot(path=runtime/'combined.png',full_page=True)
        page.close()
    browser.close()
