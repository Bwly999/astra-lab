"""Play the public, offline HTML with real browser inputs. No game-state injection.
Run: python3 tests/browser.py [--mobile] [--all-art] [--shots work/desktop]
"""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "dist" / "Galactic-Salvage.html"
KEY = "galactic-salvage.shop.1"
p = argparse.ArgumentParser()
p.add_argument('--mobile', action='store_true')
p.add_argument('--all-art', action='store_true')
p.add_argument('--season', action='store_true',help='Play through the first season using only the UI')
p.add_argument('--shots', type=Path)
p.add_argument('--browser', default='chromium', choices=['chromium','webkit','firefox'])
p.add_argument('--width', type=int)
p.add_argument('--height', type=int)
p.add_argument('--seed', type=int, default=20261226)
args = p.parse_args()
if args.shots:
    args.shots.mkdir(parents=True,exist_ok=True)
size = {'width':args.width or (390 if args.mobile else 1440),'height':args.height or (844 if args.mobile else 900)}
errors=[]
requests=[]
actions=0
latest='start'
def state():
    return json.loads(page.evaluate('key => localStorage.getItem(key)',KEY))
def check_screen():
    assert not errors,errors
    width=page.evaluate('document.documentElement.scrollWidth')
    assert width<=size['width']+1, (latest,width)
    dim=page.evaluate("""() => {
      const d=document.querySelector('dialog[open]');
      return d&&[d.clientWidth,d.scrollWidth];
    }""")
    assert not dim or dim[0]+1>=dim[1],(latest,dim)
def shot(name,wait=False):
    global latest
    latest=name
    check_screen()
    if not args.shots: return
    if wait: page.wait_for_timeout(3400)
    page.wait_for_timeout(80)
    page.screenshot(path=args.shots/(name+'.png'),full_page=False)
def control(code):
    parent='dialog[open]' if page.locator('dialog[open]').count() else '#app'
    return page.locator(parent+' [data-do="'+code+'"]').first
def click(code):
    global actions,latest
    latest=code
    c=control(code)
    if args.mobile: c.tap()
    else: c.click()
    actions+=1
    check_screen()
def panel(expected):
    actual=page.locator('#modal').get_attribute('data-panel')
    assert actual==expected,(latest,actual,expected,page.locator('#toast').inner_text())
def rotate_to_label():
    for i in range(13):
        if control('prove').is_enabled():break
        click('turn:1')
    assert control('prove').is_enabled()
    click('prove')
    panel('result')
def tune():
    # Aim by reading the tallest peak on the gold graph. No save data used here.
    line=page.locator('#target-wave').get_attribute('d')
    samples=[tuple(float(v) for v in pt.split()) for pt in line[1:].split('L')]
    pos=min(samples,key=lambda p:p[1])[0]
    r=page.locator('[data-range=tune]').bounding_box()
    target=r['x']+8+(r['width']-16)*max(0,min(1,(pos-35)/330))
    if args.mobile:page.touchscreen.tap(target,r['y']+r['height']*.5)
    else:page.mouse.click(target,r['y']+r['height']*.5)
    # Fine-tune using the direction shown by the detector.
    up='调高' in page.locator('#rf-readout').inner_text()
    if not args.mobile:page.locator('[data-range=tune]').focus()
    for i in range(81):
        if control('analyze').is_enabled(): return
        if args.mobile:click('adjust:tune:'+('1' if up else '-1'))
        else:page.keyboard.press('ArrowRight' if up else 'ArrowLeft')
    raise AssertionError('Wave lock unavailable')
def wire():
    # The highlighted tile comes from the in-game hint button.
    for i in range(30):
        if control('repair').is_enabled():return
        click('hint')
        key=page.locator('dialog .pipe.hint').get_attribute('data-do')
        click(key)
    raise AssertionError('Could not connect the board')
def close_day():
    click('night')
    panel('night')
    click('closeDay')
    panel('morning')
def choose_event():
    if control('choose:0').is_enabled(): click('choose:0')
    elif control('choose:1').is_enabled(): click('choose:1')
    else: click('go:bench')
def buy_one():
    base=state()['lot']
    for _ in range(25):
        if state()['lot']!=base:break
        key=page.locator('[data-do^="bid:"]').first.get_attribute('data-do')
        click(key)
    assert state()['lot']==base+1
    panel('result')
def finish_season():
    # An ordinary two-sales-a-day routine, with an occasional outsourced repair.
    for day in range(4,15):
        assert state()['day']==day
        click('go:bench')
        if control('drift').count() and control('drift').is_enabled():
            click('drift')
            click('go:bench')
        for j in range(2):
            if not state()['stock']:
                click('go:bid')
                buy_one()
                click('dismiss')
            x=state()['stock'][0]
            click('select:'+str(x['id']))
            if state()['ap']>=4 and not x['proof']:
                click('proof')
                rotate_to_label()
                click('go:bench')
            if state()['ap']>=3 and not x['scan']:
                click('scan')
                tune()
                click('analyze')
                click('go:bench')
            if x['hp']<70 and state()['ap']>=3 and not x['fix']:
                if state()['parts']<2:
                    click('go:store')
                    click('tab:upgrades')
                    click('buy:3')
                    click('go:bench')
                    click('select:'+str(x['id']))
                if not state()['stock'][0]['fix'] and state()['stock'][0]['hp']<100:
                    click('fix')
                    click('mode:2')
                    click('hire')
                    click('go:bench')
            click('display')
            click('place')
            guest=page.locator('.guest.interested:not([disabled])').first
            if not guest.count():guest=page.locator('.guest:not([disabled])').first
            click(guest.get_attribute('data-do'))
            if page.locator('dialog .pill').count():
                pitch=page.locator('dialog .pill.match').first
                if not pitch.count():pitch=page.locator('dialog .pill').first
                click(pitch.get_attribute('data-do'))
            if control('counter').count() and state()['talk']['patience']>=3:click('counter')
            if state()['talk']:click('accept')
            panel('result')
            click('go:bench')
        if day==9:shot('25-mid-season')
        close_day()
        if day==14:
            assert state()['ended'] and state()['day']==15
            shot('26-season-end')
            click('verdict')
            shot('27-season-paper')
            click('dismiss')
            break
        choose_event()
    verdict=state()['ended']
    click('go:store')
    click('verdict')
    panel('verdict')
    click('dismiss')
    click('go:bench')
    click('drift')
    click('go:bench')
    page.reload()
    assert state()['ended']==verdict and state()['day']==15
    print('Season report:',json.dumps(verdict))
def run():
    page.goto(GAME.resolve().as_uri(),wait_until='load')
    assert page.url.startswith('file:')
    assert state()['day']==1
    click('options')
    click('reset')
    page.locator('#seed').fill(str(args.seed))
    click('new-game')
    assert state()['seed']==args.seed
    shot('01-bench',True)
    if args.all_art:
        # This only reads rendered image dimensions. Game actions below use visible controls.
        decoded=page.evaluate("""async () => {
          let n=0;
          for(let i=0;i<16;i++)for(let j=0;j<12;j++){
            const img=new Image();img.src=Art.sprite(i,j);await img.decode();
            if(img.naturalWidth!==480||img.naturalHeight!==480)throw Error('Wrong resolution');
            n++;
          }
          return n;
        }""")
        assert decoded==192
    click('proof')
    panel('proof')
    assert control('prove').is_disabled()
    if args.mobile and args.browser=='chromium':
        surface=page.locator('dialog .rotor').bounding_box()
        x=surface['x']+surface['width']*.22
        y=surface['y']+surface['height']*.54
        driver=context.new_cdp_session(page)
        for i in range(7):
            driver.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove',
                'touchPoints':[{'x':x+i*10,'y':y}]})
        driver.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        driver.detach()
        assert '000' not in page.locator('dialog .turn-hint em').inner_text()
    if not args.mobile:
        box=page.locator('dialog .rotor').bounding_box()
        x=box['x']+box['width']*.35
        y=box['y']+box['height']*.5
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+110,y,steps=10)
        page.mouse.up()
        assert '000' not in page.locator('dialog .turn-hint em').inner_text()
    for _ in range(12):
        if control('prove').is_enabled():break
        click('turn:1')
    shot('02-aligned')
    click('prove')
    panel('result')
    assert state()['stock'][0]['proof']
    shot('03-proof')
    click('scan')
    panel('scan')
    shot('04-scanner')
    tune()
    shot('05-tuned')
    click('analyze')
    assert state()['stock'][0]['scan']
    click('fix')
    panel('fix')
    click('mode:2')
    shot('06-board')
    wire()
    shot('07-wired',True)
    click('repair')
    assert state()['stock'][0]['hp']==100 and state()['stats']['repaired']==1
    click('display')
    click('pitch:1')
    click('adjust:ask:5')
    click('adjust:ask:5')
    shot('08-price')
    click('place')
    shot('09-showroom',True)
    click('visit:0')
    panel('talk')
    shot('10-talk')
    click('show:1')
    assert state()['talk']['shown']==1
    persisted=state()
    page.reload(wait_until='load')
    assert persisted==state()
    panel('talk')
    shot('11-counter')
    # Make a counter at the bottom of the offered range.
    if control('counter').count():
        if args.mobile:
            rect=page.locator('[data-range=counter]').bounding_box()
            page.touchscreen.tap(rect['x']+9,rect['y']+rect['height']/2)
        else:
            page.locator('[data-range=counter]').focus()
            page.keyboard.press('Home')
        click('counter')
    if state()['talk']:click('accept')
    assert state()['stats']['sold']==1
    shot('12-receipt')
    click('go:bench')
    click('select:2')
    click('proof')
    rotate_to_label()
    click('go:bench')
    click('go:orders')
    shot('13-orders')
    click('contract:0')
    click('deliver:2')
    assert state()['stats']['contracts']==1
    click('go:bench')
    click('drift')
    click('go:bench')
    click('select:3')
    click('scan')
    tune()
    click('analyze')
    click('go:bench')
    click('fuse')
    shot('14-fusion')
    click('build:'+str(state()['stock'][1]['id']))
    assert state()['stock'][0]['k']==14 and state()['stats']['built']==1
    click('go:bench')
    shot('15-built')
    close_day()
    assert state()['day']==2
    shot('16-morning')
    choose_event()
    click('go:orders')
    click('mail:0')
    shot('16b-postcard')
    click('reply:0')
    assert state()['mail'][0]['choice']==0
    click('go:bid')
    shot('17-auction',True)
    click('peek:2')
    buy_one()
    shot('18-auction-won')
    click('dismiss')
    click('go:store')
    shot('19-shop')
    click('upgrade:shelf')
    click('install')
    assert 'shelf' in state()['kit']
    click('tab:collection')
    shot('20-museum')
    click('museum:14')
    click('museum-turn:1')
    click('dismiss')
    click('tab:awards')
    shot('21-awards')
    click('tab:ledger')
    shot('22-ledger')
    click('go:bench')
    click('select:3')
    click('display')
    click('place')
    click('visit:1')
    click('accept')
    click('go:bench')
    close_day()
    choose_event()
    click('go:store')
    click('tab:upgrades')
    click('work')
    click('buy:1')
    click('go:bid')
    click('pass')
    buy_one()
    click('dismiss')
    click('display')
    click('place')
    click('visit:0')
    click('accept')
    click('go:bench')
    close_day()
    choose_event()
    assert state()['day']==4 and state()['stats']['sold']==4
    click('options')
    shot('23-settings')
    with page.expect_download() as downloaded:click('export')
    data=downloaded.value.path().read_bytes()
    assert json.loads(data)==state()
    click('dismiss')
    click('drift')
    click('go:bench')
    assert state()!=json.loads(data)
    click('options')
    page.locator('#loadfile').set_input_files({'name':'save.json','mimeType':'application/json','buffer':data})
    page.locator('dialog[data-panel=replace]').wait_for()
    click('replace-save')
    assert state()==json.loads(data)
    page.reload()
    assert state()==json.loads(data)
    shot('24-restored')
    if args.season:finish_season()
    assert not [r for r in requests if r.startswith(('http:','https:','ws:','wss:'))],requests
    assert not errors,errors
    print(json.dumps({'size':size,'mobile':args.mobile,'seed':args.seed,'actions':actions,'day':state()['day'],
      'cash':state()['cash'],'rep':state()['rep'],'stats':state()['stats'],'http_requests':0,'page_errors':0,'export_bytes':len(data)}))
with sync_playwright() as api:
    opts={'headless':True}
    if os.environ.get('BROWSER_BIN'):opts['executable_path']=os.environ['BROWSER_BIN']
    if args.browser=='chromium':opts['args']=['--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=2']
    browser=getattr(api,args.browser).launch(**opts)
    context=browser.new_context(offline=True,reduced_motion='reduce',locale='zh-CN',viewport=size,
        device_scale_factor=1,is_mobile=args.mobile,has_touch=args.mobile)
    page=context.new_page()
    page.set_default_timeout(9000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' else None)
    page.on('request',lambda r:requests.append(r.url))
    try:
        run()
    except BaseException:
        print('Last control/screen:',latest,'Browser errors:',errors)
        if args.shots:page.screenshot(path=args.shots/'failure.png')
        raise
    finally:
        context.close()
        browser.close()
