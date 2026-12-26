"""Black-box playthrough. No storage editing or injected answers.
All in-game changes use visible controls on the local offline HTML.
"""
from browser import launch,Player
from pathlib import Path
import sys,tempfile, json

def run(browser,w,h,touch,tag='',reverse=False,shots=True,motion=False,engine='WebGL2'):
    p=Player(browser,w,h,touch,tag=tag,motion=motion)
    page=p.page
    click=p.act
    do=p.actions
    def snap(name,full=False):
        p.check()
        if shots:p.shot(name,full)
    def status():
        return page.locator('.feedback').inner_text()
    def wrong():
        click('submit')
        p.assert_view('work')
        assert status(),'A contradiction should have an explanation'
    def reload():
        page.reload()
        p.assert_view('home')
        click('start')
    def observe(i,full=False):
        print(p.tag,'Inspect',i+1,flush=True)
        p.assert_view('map')
        click('place-'+str(i))
        click('enter-'+str(i))
        p.assert_view('inspect')
        canvas=page.locator('.object')
        assert canvas.get_attribute('data-engine')==engine
        if full:
            initial=canvas.get_attribute('data-yaw')
            rect=canvas.bounding_box()
            x=rect['x']+rect['width']*.34
            y=rect['y']+rect['height']*.76
            if touch:
                session=p.cdp
                def event(kind,*points):
                    session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=a,y=b,id=j) for j,(a,b) in enumerate(points)]))
                event('touchStart',(x,y))
                for step in range(5):event('touchMove',(x+20*(step+1),y-4*step))
                event('touchEnd')
                page.wait_for_timeout(180)
                assert canvas.get_attribute('data-yaw')!=initial
                event('touchStart',(x,y),(x+20,y))
                event('touchMove',(x-10,y),(x+33,y));event('touchEnd')
                page.wait_for_timeout(180)
                assert float(canvas.get_attribute('data-zoom'))>1
                # Retain the touch CDP session until the offline browser context closes.
                p.context.set_offline(True)
            else:
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+110,y-40,steps=6);page.mouse.up()
                page.wait_for_timeout(150)
                assert canvas.get_attribute('data-yaw')!=initial
                page.keyboard.press('ArrowLeft')
            do('tool-plus','tool-minus','tool-flip','tool-rake')
            assert page.locator('[data-tool="rake"]').get_attribute('aria-pressed')=='true'
            click('tool-reset')
        if i==0:
            do('observe-0','observe-1','observe-2')
        else:
            do('next-spot','next-spot','next-spot')
        assert not page.locator('.inspection-pin:visible').count()
        if shots:snap(f'art-{i+1}')
        click('work');p.assert_view('work')
        wrong()
        click('hints')
        do('more-hint','more-hint','more-hint')
        assert page.locator('.hint-piece').count()==3
        click('close')
        click('ref');assert page.locator('.record-line').count()==3
        click('close')
        snap(f'challenge-{i+1}',i==5)
    def compare(i):
        click('inspect')
        obj=page.locator('.object')
        assert obj.get_attribute('data-arrangement')=='restored'
        click('tool-original')
        assert obj.get_attribute('data-arrangement')=='original'
        if motion:page.wait_for_timeout(1050)
        snap('original-'+str(i+1))
        click('tool-restored')
        assert obj.get_attribute('data-arrangement')=='restored'
        if motion:page.wait_for_timeout(1050)
        snap('restored-'+str(i+1))
        click('work')
    def complete(i):
        click('submit')
        p.assert_view('brief')
        if i==0:snap('record')
        if i!=5:click('next-site')
        p.check()
    snap('title')
    do('guide','close','settings','contrast-toggle','contrast-toggle','close')
    click('sound')
    page.wait_for_timeout(230)
    assert page.locator('[data-action="sound"]').get_attribute('aria-label')=='关闭声音'
    click('sound')
    do('start','land')
    click('place-5');assert page.locator('.map-card').inner_text().find('先复原')>=0
    snap('locked')
    observe(0,True)
    do('dial-0-down','dial-0-down','dial-1-down','dial-1-down','dial-1-down','dial-1-down','dial-2-up','dial-2-up')
    do('note')
    note='明日的家 / <b>字面文字</b> "双月" 🌊'
    page.locator('textarea#notes').fill(note)
    do('close')
    reload();p.assert_view('work')
    assert page.locator('.wheel output').all_inner_texts()==['7','5','2']
    click('note');assert page.locator('#notes').input_value()==note
    click('close')
    complete(0)
    observe(1)
    do('water-7');assert '没有刻渠' in status()
    do('water-2','water-5','water-7','water-9');wrong()
    do('reset-board','water-1','water-4','water-6','water-8')
    snap('channel');complete(1)
    snap('fork')
    do('book','folio-0','memory-0')
    assert page.locator('.marginal p').inner_text()
    do('links','pick-0','pick-1')
    assert page.locator('.pairing').count()==1
    do('unlink-0-1','pick-0','pick-1','close')
    for i in ([3,2] if reverse else [2,3]):
        observe(i)
        if i==2:
            do('bearing-west','day-5');wrong()
            do('day-16','next-day')
            snap('eclipse')
        else:
            do('trace','tile-0','tile-1','tile-1','tile-3','tile-2','tile-3','sign-0')
            wrong()
            do('trace','sign-1')
            snap('mural')
            compare(i)
        complete(i)
    observe(4)
    for i,count in enumerate([3,1,2,3,2,1,2,3,1]):
        for _ in range(count):click('pipe-'+str(i))
    assert '两池接通' in page.locator('.flow-state').inner_text()
    snap('flow')
    compare(4)
    click('submit');p.assert_view('work')
    assert '拔出系销' in page.locator('[data-action=submit]').inner_text()
    reload();p.assert_view('work')
    complete(4)
    observe(5)
    do('claim-0','proof-0','proof-5');wrong()
    do('claim-1');wrong()
    do('links','pick-2','pick-5','cite-2-5')
    assert page.locator('.evidence-card.selected').count()==2
    do('submit')
    reload();p.assert_view('work')
    do('claim-2','proof-3','proof-6','submit')
    do('claim-0','proof-4','proof-7')
    snap('case',True)
    complete(5)
    do('seal','match')
    p.assert_view('seal')
    assert '没有吻合' in status()
    do('turn','turn','match')
    snap('matched')
    do('ending');p.assert_view('ending')
    snap('ending')
    click('name-1');p.assert_view('report')
    snap('report')
    with tempfile.TemporaryDirectory() as tmp:
        f=Path(tmp)/'copy.json'
        with page.expect_download() as dl:click('export-report')
        report=Path(tmp)/'report.txt'
        dl.value.save_as(report)
        contents=report.read_text()
        assert note in contents and '本港' in contents and '第十八夜' in contents
        assert contents.count('　〔')==6 and '本港已无系泊的浮街' in contents
        do('settings','export')
        with page.expect_download() as dl:click('download-save')
        dl.value.save_as(f)
        saved=json.loads(f.read_text())
        assert len(saved['solved'])==6 and saved['note']==note and saved['hints']==[3]*6
        assert saved['attempts'][0] and saved['attempts'][5]>=3 and len(saved['links'])==4
        do('close','settings','import')
        page.locator('#save-content').fill('{"format":"LT/1"}')
        click('parse-save')
        assert '已保留' in page.locator('#import-error').inner_text()
        do('close','settings','reset-confirm','reset-confirmed')
        p.assert_view('home')
        assert '进入遗址' in page.locator('[data-action="start"]').inner_text()
        do('settings','import')
        page.locator('input[type=file]').set_input_files(str(f))
        click('accept-save')
        click('start')
        p.assert_view('report')
    do('replay','name-0');assert '漂流的露汀' in page.locator('main h1').inner_text()
    do('map','index','pinpoint-0','enter-0')
    p.assert_view('inspect')
    do('read-0','next-site','book','folio-5')
    snap('archive')
    for i in range(1,6):
        do('book','folio-'+str(i),'memory-'+str(i))
    do('book','postscript')
    assert '小禾' in page.locator('dialog').inner_text()
    snap('letter')
    click('close')
    p.close()
    print('PASS',w,h,'touch' if touch else 'mouse','offline file, all chapters, negative cases, downloads and restore',flush=True)

if __name__=='__main__':
    mode=sys.argv[1] if len(sys.argv)>1 else 'all'
    if mode in ('all','desktop','touch'):
        with launch() as b:
            if mode!='touch':run(b,1440,900,False,tag='desktop',motion=True)
            if mode!='desktop':run(b,390,844,True,tag='touch',reverse=True)
    if mode in ('all','fallback','landscape'):
        with launch(software=True) as b:
            if mode!='landscape':run(b,320,667,True,tag='compact',shots=False,engine='CPU')
            if mode!='fallback':run(b,844,390,True,tag='landscape',engine='CPU',reverse=True)
    if mode not in ('all','desktop','touch','fallback','landscape'):
        raise ValueError('Choose all, desktop, touch, fallback or landscape')
