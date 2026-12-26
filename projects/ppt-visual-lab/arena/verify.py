"""End-to-end tests against the local, downloadable HTML. No HTTP server needed."""
import json, os, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
entry=ROOT/'index.html'
proof=ROOT/'proof'
proof.mkdir(exist_ok=True)
catalog=json.loads((ROOT/'manifest.json').read_text())
assert hashlib.sha256(entry.read_bytes()).hexdigest()==catalog['entry_sha256']
assert 'image/avif' not in entry.read_text().lower()
expected=['模拟案例','常规请求','超大请求','5.30','1.18','−77.7%','1.00','1.40','+40%','ms','超大请求待复测','暂不合并']
ids=[d['id'] for d in catalog['designs']]
assert len(set(ids))==20
errors=[]; requests=[]
results={'entry':entry.name,'sha256':catalog['entry_sha256'],'offline':True,'profiles':[]}
def begin(browser,w,h,mobile=False,seed=7,blocked=False):
    context=browser.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,device_scale_factor=1,offline=True,locale='zh-CN',accept_downloads=True)
    page=context.new_page()
    page.set_default_timeout(4500)
    page.on('request',lambda r: requests.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda c:errors.append(c.text) if c.type=='error' else None)
    if blocked:page.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled for test')}})""")
    elif seed is not None:
        page.add_init_script("""if(!localStorage.getItem('astra.personal.arena.v1')) localStorage.setItem('astra.personal.arena.v1',JSON.stringify({votes:[],seed:%d}))"""%seed)
    page.goto(entry.as_uri())
    page.wait_for_selector('.pair .preview')
    assert page.url.startswith('file:')
    assert page.evaluate('checks.length===20 && checks.every(q=>q.pass)'),page.evaluate('checks.filter(q=>!q.pass)')
    return context,page
def overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(page.viewport_size,page.evaluate('document.documentElement.scrollWidth'))
    assert page.evaluate("""Array.from(document.querySelectorAll('main .slide')).every(s=> Math.abs(s.getBoundingClientRect().width * 9/16-s.getBoundingClientRect().height)<1)""")
def write_ir(page):
    obj=json.loads(page.locator('#snippet').text_content())
    assert obj['id'] in ids and obj['series']==catalog['case']['series'] and obj['synthetic'] is True
    return obj['id']
def view(page,which,tap=False):
    button=page.locator('nav [data-view="'+which+'"]')
    button.tap() if tap else button.click()
def snap(page,path):
    page.mouse.move(0,0)
    page.screenshot(path=proof/path,full_page=True,animations='disabled')
def export(page):
    with page.expect_download() as download:page.locator('#export').click()
    return json.loads(download.value.path().read_text(encoding='utf8'))
def interactive(b,folder,w,h,mob=False):
    c,p=begin(b,w,h,mob,seed=408)
    fn=lambda q:p.locator(q).first.tap() if mob else p.locator(q).first.click()
    overflow(p)
    assert p.locator('.pair .slide').count()==2
    assert p.evaluate("""!document.querySelector('main').innerText.includes('Elo') && !designs.some(d=>document.querySelector('main').innerText.includes(d.name))""")
    pair=p.evaluate("pair.map(id)")
    snap(p,folder+'.png')
    fn('.preview')
    assert p.locator('dialog[open] .stage').count()==1 and p.locator('#snippet').count()==0
    fn('[data-do=zoom]')
    assert p.locator('.stage').evaluate('(s)=>s.scrollWidth===1280')
    fn('[data-do=zoom]');fn('[data-do=close]')
    fn('[data-vote=a]')
    assert p.locator('.counter strong').inner_text()=='1'
    after=p.evaluate('pair.map(id)')
    assert set(pair).isdisjoint(after)
    p.reload();p.wait_for_selector('.pair')
    assert p.evaluate('pair.map(id)')==after
    fn('[data-vote=b]');fn('[data-vote=tie]');fn('[data-vote=skip]')
    assert p.locator('.counter strong').inner_text()=='3'
    fn('[data-do=undo]')
    assert p.evaluate('votes.length')==3
    fn('[data-vote=skip]')
    view(p,'rank',mob);overflow(p)
    assert p.locator('.results .row').count()==20
    assert p.locator('.results .score').first.inner_text()=='1516.0'
    fn('[data-rank=history]')
    assert p.locator('.timeline .row').count()==4
    overflow(p)
    data=export(p);assert data['rated']==3 and len(data['objective'])==20
    assert [e['choice'] for e in data['history']]==['a','b','tie','skip']
    assert [data['history'][0][k] for k in ('a','b')]==pair
    table={d['id']:d['elo'] for d in data['ranking']}
    assert [table[x] for x in pair]==[1516,1484]
    assert sum(v is None for v in table.values())==14
    view(p,'gallery',mob)
    assert p.locator('.shelf .preview').count()==20
    overflow(p)
    fn('[data-filter=poster]');assert p.locator('.shelf .preview').count()==4
    fn('[data-select="5"]');fn('[data-filter=slope]');fn('[data-select="10"]')
    fn('[data-view=compare]');overflow(p)
    snap(p,folder+'-compare.png')
    assert p.locator('.pair .preview').first.get_attribute('data-open')=='5'
    fn('[data-do=swap]')
    assert p.locator('.pair .preview').first.get_attribute('data-open')=='10'
    fn('.compare-nav button')
    assert write_ir(p)==ids[10]
    fn('[data-code=JSX]')
    assert '<PerformanceSlide' in p.locator('#snippet').inner_text()
    fn('[data-do=copy]')
    p.locator('[data-do=copy]').filter(has_text='已').wait_for()
    assert p.locator('[data-do=copy]').inner_text()=='已复制'
    fn('[data-code=IR]');fn('[data-do=copy]')
    p.locator('[data-do=copy]').filter(has_text='已复制').wait_for()
    with p.expect_download() as download:fn('[data-do=svg]')
    svg=download.value.path().read_text(encoding='utf8')
    assert 'font/woff;base64,' in svg and 'SIL OPEN FONT LICENSE' in svg and all(k in svg for k in expected)
    fn('[data-do=close]');fn('[data-do=checks]')
    assert p.locator('.issue').count()==20 and p.locator('.issue .bad').count()==0
    fn('[data-do=close]')
    assert p.evaluate('votes.length===4')
    view(p,'vote',mob)
    if not mob:
        p.keyboard.press('1');p.keyboard.press('2');p.keyboard.press('0');p.keyboard.press('s')
        assert p.evaluate("votes.slice(-4).map(v=>v.choice).join(',')")=='a,b,tie,skip'
    results['profiles'].append({'viewport':[w,h],'touch':mob,'pair':pair,'flow':'pass','clipboard':'copy reported success','offlineJSON':'parsed','offlineSVG':'font + content passed'})
    c.close()

with sync_playwright() as pw:
    candidate=os.environ.get('ARENA_CHROME') or (str(ROOT/'.browser/chrome') if (ROOT/'.browser/chrome').is_file() else None)
    b=pw.chromium.launch(executable_path=candidate,args=['--disable-gpu','--disable-dev-shm-usage'])
    results['browser']='Chromium '+b.version
    interactive(b,'desktop',1440,900)
    interactive(b,'mobile',390,844,True)

    for w,h in [(320,568),(360,800),(412,915),(844,390),(768,1024),(1280,720)]:
        c,p=begin(b,w,h,mobile=w<1000,seed=21)
        overflow(p)
        p.locator('.pick').nth(1).click()
        assert p.locator('.counter strong').inner_text()=='1'
        view(p,'gallery')
        assert p.locator('.shelf .preview').count()==20
        overflow(p)
        p.locator('.preview').first.click()
        assert p.locator('dialog').evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
        p.locator('[data-do=close]').click()
        view(p,'rank');overflow(p)
        results['profiles'].append({'viewport':[w,h],'touch':w<1000,'flow':'vote + gallery + details + rank / bounds'})
        c.close()
    c,p=begin(b,360,800,True,blocked=True)
    p.locator('.pick').first.tap()
    assert p.locator('#local').text_content()=='仅本次'
    assert export(p)['rated']==1
    results['storageDisabled']='in-memory vote and JSON download passed'
    c.close()
    c,p=begin(b,1440,900,seed=None)
    assert p.evaluate('schedule.length')==190
    pairs=p.evaluate('schedule')
    assert len({tuple(sorted(q)) for q in pairs})==190
    for i in range(0,190,10):
        assert len({k for q in pairs[i:i+10] for k in q})==20
    results['roundRobin']='190 unique pairs, 19 complete rounds'
    checks=p.evaluate('checks')
    results['checks']={key:checks[i] for i,key in enumerate(ids)}
    # Negative controls against actual DOM inspection, then restore the original text.
    flags=p.evaluate("""()=>{
      const pic=document.querySelector('main .slide'), t=pic.querySelector('[data-role=delta0]');
      const temp=t.cloneNode(true), fail=[];
      t.textContent='0%'; fail.push(!inspect(pic).tests.facts);
      t.setAttribute('x',-400); fail.push(!inspect(pic).tests.bounds);
      t.setAttribute('font-size',15); fail.push(!inspect(pic).tests.size);
      t.setAttribute('fill',t.dataset.bg); fail.push(!inspect(pic).tests.contrast);
      t.replaceWith(temp); return fail;
    }""")
    assert all(flags)
    results['negativeControls']=['wrong fact','out of bounds','small text','insufficient contrast']
    view(p,'gallery')
    # Test every displayed variant in the UI and both code formats.
    for i,slide_id in enumerate(ids):
        tile=p.locator('.shelf article').nth(i)
        content=tile.locator('svg.slide').text_content()
        assert all(k in content for k in expected),(slide_id,content)
        tile.locator('.preview').click()
        assert write_ir(p)==slide_id
        p.locator('[data-code=JSX]').click()
        assert 'id="'+slide_id+'"' in p.locator('#snippet').text_content()
        p.locator('[data-do=close]').click()
    results['verifiedScenes']=20
    # Screenshot a contact sheet of the same rendered SVG elements from the gallery.
    p.set_viewport_size({'width':2096,'height':1850})
    p.evaluate("""()=>{
       const node=document.createElement('section');
       node.id='contact';
       node.style='padding:28px 32px 36px 32px;display:grid;grid-template-columns:repeat(4,1fr);gap:21px 20px;background:#eeefee';
       node.innerHTML='<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;padding-bottom:6px"><h1 style="font-size:34px">审美实验室　/　性能评审</h1><div style="font-size:21px">模拟案例　·　5 种构图 × 4 种风格　　16∶9</div></div>';
       document.querySelectorAll('.shelf article').forEach((entry,i)=>{
         const cell=document.createElement('article');
         cell.appendChild(entry.querySelector('.slide'));
         let caption=document.createElement('p');
         caption.style='font-size:17px;font-weight:600;margin-top:8px';
         caption.textContent=String(i+1).padStart(2,'0')+'　'+designs[i].name;
         cell.appendChild(caption);node.appendChild(cell)
       });
       document.body.replaceChildren(node);
    }""")
    p.locator('#contact').screenshot(path=proof/'all-20.png')
    c.close()
    b.close()
assert not errors and not requests,(errors,requests)
results['pageErrors']=errors;results['httpRequests']=requests
(proof/'checks.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
print('PASS',results['browser'],'profiles',len(results['profiles']),'checks',len(results['checks']),'minimum contrast',min(q['minContrast'] for q in checks),'errors',errors,'requests',requests)
