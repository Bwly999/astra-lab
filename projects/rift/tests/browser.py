"""End-to-end, fully offline UI checks against the distributed HTML.
Synthetic test clicks are QA. No participant observations are produced or saved.
"""
from pathlib import Path
import sys, os, csv, io, json, re, itertools, tempfile
from collections import Counter
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright, expect
from pptx import Presentation
ROOT=Path(__file__).resolve().parents[1]
(ROOT/'preview').mkdir(exist_ok=True)
BASE=(ROOT/'dist/RIFT.html').as_uri()
local=ROOT/'.test-runtime/chromium'
EXE=os.environ.get('RIFT_CHROME') or (str(local) if local.is_file() else None)
WK=os.environ.get("RIFT_ENGINE")=="webkit"
SIZES=[(320,730),(390,844),(768,1024),(1440,1000)]
if len(sys.argv)>1:SIZES=[x for x in SIZES if str(x[0]) in sys.argv[1:]]
stats={'input':'dist/RIFT.html via file://','offline':True,'scope':'synthetic browser QA only, no human results','screens':[],'scenes':0,'renderedBoards':0,'exports':Counter(),'axisChoices':0,'archiveViews':0,'trialAnswersVerified':0,'trialSets':0,'longListRowsVerifiedOn390':0,'errors':[]}
def verify_truth(rec):
    rows,d,r=rec['rows'],rec['d'],rec['r']
    if rec['task']=='T1':
        def choices(c):
            l,_,u=c
            s=[]
            if l < -d:s.append(-1)
            if u > d:s.append(1)
            if l<=d and u>=-d:s.append(0)
            return s
        choicesets=[choices(c) for c in rows[0]]
        truth=[v.count(1)>r and v.count(-1)>r for v in itertools.product(*choicesets)]
        loose=all(sum(z in s for s in choicesets)>r for z in (1,-1))
        return '必有' if all(truth) else '可有' if any(truth) else '误配' if loose else '未达'
    if rec['task']=='T2':
        return str(min(sum(c[0]>d for c in rows[0]),sum(c[2]<-d for c in rows[0])))
    if rec['task']=='T6':
        guaranteed=[max([0]+[min(c[0],-b[2]) for c in row for b in row if b is not c]) for row in rows]
        return '并列' if guaranteed.count(max(guaranteed))>1 else '甲乙丙'[guaranteed.index(max(guaranteed))]
    raise ValueError('unknown task')
def run(b,w,h,tmp):
    ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500,device_scale_factor=1,locale='zh-CN',offline=not WK,accept_downloads=True,reduced_motion='reduce')
    # Playwright WebKit offline emulation can reject file: navigations.
    # Block HTTP(S) before navigation, then enable offline mode for all interactions.
    ctx.route(re.compile(r"^https?://"),lambda route:route.abort())
    page=ctx.new_page()
    page.set_default_timeout(6500)
    page.on('pageerror',lambda x:stats['errors'].append(str(x)))
    page.on('console',lambda x:stats['errors'].append(x.text[:330]) if x.type=='error' else None)
    page.on('request',lambda x:stats['errors'].append('external request '+x.url[:120]) if not x.url.startswith(('file:','blob:','data:')) else None)
    page.goto(BASE)
    if WK:ctx.set_offline(True)
    page.evaluate('document.fonts.ready')
    page.wait_for_selector('#chart [data-row]')
    loc=page.locator
    def click(sel):
        a=loc(sel)
        if WK and w<500:
            # Stabilize nested scroll containers before tapping the visible element.
            a.evaluate('e=>e.scrollIntoView({block:"center",behavior:"instant"})')
            page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
        if w<500:a.tap()
        else:a.click()
    def text(sel):return loc(sel).inner_text()
    def choose(sel,val):loc(sel).select_option(str(val))
    def setnum(sel,val):
        loc(sel).fill(str(val))
        loc(sel).press('Enter')
        loc(sel).blur()
    def read(expr):return page.evaluate(expr)
    def state():return read('Lab.model.rows[Lab.state.focus].t.state')
    def download(sel,tag):
        with page.expect_download() as wait: click(sel)
        stream=wait.value
        assert stream.failure() is None
        path=tmp/stream.suggested_filename
        stream.save_as(path)
        assert path.is_file() and path.stat().st_size>40
        stats['exports'][tag]+=1
        return path
    def overflow():
        delta=read('document.documentElement.scrollWidth-document.documentElement.clientWidth')
        assert delta<=1,(w,delta)
        assert not stats['errors'],stats['errors']
    def close():click('#dismiss')
    def row(i):click(f'#chart .hit[data-row="{i}"]')
    assert state()=='P'
    initial=read("""()=>{
       const box=e=>document.querySelector(e).getBoundingClientRect()
       const areas=Lab.scene.areas,q=box('#chart'),view=box('#chartScroll')
       const ht=Lab.scene.h,scale=q.width/Lab.scene.w
       return {viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints,
           chartWidth:q.width,dataWidth:Lab.scene.map.width,windowWidth:Lab.scene.map.gap,
           activeLayerHeight:document.querySelector('[data-slot="r1-k1-G"]').getBoundingClientRect().height,
           thinnestLayerHeight:document.querySelector('[data-slot="r1-k0-G"]').getBoundingClientRect().height,
           chartRows:areas.length,fullRowsWithinScrollableBoard:areas.filter(a=>q.top+(a.y+a.h)*scale<=view.bottom+1).length,
           fullRowsInFirstViewport:areas.filter(a=>q.top+(a.y+a.h)*scale<=innerHeight).length,
           minRowHitHeight:Math.min(...[...document.querySelectorAll('#chart .hit')].map(t=>t.getBoundingClientRect().height))}
    }""")
    initial.update({'marks':0,'text':0,'shortenedText':0,'clippedText':0,'labelCollisions':0,'horizontalOverflow':0,'rowsWithoutVerticalScroll':{}})
    stats['screens'].append(initial)
    print('screen',w,initial,flush=True)
    for scene in range(6):
        choose('#scene',scene)
        stats['scenes']+=1
        for v in ['fold','count','plan','heat','forest','table']:
            click(f'[data-view="{v}"]')
            assert read('Lab.model.view')==v
            geom=read("""()=>{
              const s=document.querySelector('#chart>svg'),r=s.getBoundingClientRect(),t=[...s.querySelectorAll('text')],box=t.map(x=>x.getBoundingClientRect())
              const visible=document.querySelector('#chartScroll').getBoundingClientRect()
              const collisions=[]
              for(let i=0;i<t.length;i++)for(let j=0;j<i;j++){
                  const a=box[i],b=box[j]
                  if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)
                    collisions.push([t[i].textContent,t[j].textContent])
              }
              return {text:t.length,marks:s.children.length,shortenedText:t.filter(x=>x.textContent.includes('…')).length,
                clippedText:box.filter(x=>x.left<r.left-1 || x.right>r.right+1||x.top<r.top-1||x.bottom>r.bottom+1).length,
                labelCollisions:collisions.length, examples:collisions.slice(0,4),
                complete:[...document.querySelectorAll('#chart .hit')].filter(x=>x.getBoundingClientRect().bottom<=visible.bottom+1).length,
                invalid:/NaN|Infinity/.test(s.outerHTML)}
            }""")
            for k in ['marks','text','shortenedText','clippedText','labelCollisions']:initial[k]+=geom[k]
            if scene==0:initial['rowsWithoutVerticalScroll'][v]=geom['complete']
            if geom['clippedText'] or geom['labelCollisions']:print('TEXT',w,scene,v,geom,flush=True)
            assert not geom['invalid']
            overflow()
            stats['renderedBoards']+=1
        if scene==4:
            click('[data-view=fold]')
            if w==390:
                for target in range(24):
                    row(target)
                    assert read('Lab.state.focus')==target,('first page',target,read('Lab.state.focus'))
                    stats['longListRowsVerifiedOn390']+=1
            click('#boardBottom button[data-to]:enabled')
            assert read('Lab.state.focus')==24
            if w==390:
                for target in range(24,40):
                    row(target)
                    assert read('Lab.state.focus')==target,('second page',target,read('Lab.state.focus'))
                    stats['longListRowsVerifiedOn390']+=1
            else:row(39)
            assert read('Lab.state.focus')==39
    choose('#scene',0)
    for axis in ['linear','window','log','rank','auto']:
        choose('#axisMode',axis)
        assert read('Lab.scene.map.mode')==axis
        stats['axisChoices']+=1
    click('#minus');assert state()=='C'
    click('#plus');assert state()=='P'
    setnum('#d','8.25')
    assert read('Lab.state.d')==8.25
    click('#reset');assert read('Lab.state.d')==4
    click('[data-action=branch]')
    assert loc('.br-row').count()==4 and loc('.br-choice.marked').count()==1
    assert read("document.querySelector('#modal').scrollWidth-document.querySelector('#modal').clientWidth")<2
    if w==390 and not WK:
        page.wait_for_timeout(320)
        loc('#modal').screenshot(path=ROOT/'preview/branches-390.png')
    click('[data-probe="5"][data-side="0"]')
    assert '冷启动' in text('#modalBody') and '已花 1' in text('.br-summary')
    saved=json.loads(download('#brSave','decision-path').read_text())
    assert saved['path']==[[5,'0']] and saved['result']['best']['cost']==2
    click('[data-probe="6"][data-side="+"]')
    assert '已花 3' in text('.br-summary') and '必有' in text('.br-summary')
    click('#brUndo');click('#brRestart');assert '已花 0' in text('.br-summary')
    close()
    assert state()=='P'
    click('[data-action=confirm]')
    assert state()=='C' and loc('#changes').is_visible()
    click('#revert');assert state()=='P'
    click('.trace [data-omit="5"]')
    assert '冷启动' in text('.diagnosis') and '下界 2' in text('.diagnosis')
    click('.trace [data-omit="5"]')
    assert '弱网重试' in text('.diagnosis')
    row(2);assert state()=='X'
    click('.trace [data-action=raw].link')
    assert '-10' in text('#modalBody') and '正' in text('#modalBody')
    close()
    click('[data-action=allLevels]');click('#modalBody [data-r="0"]')
    assert state()=='C'
    click('#help');click('#tryExample');assert state()=='X'
    if w<500:click('#boardBottom .jump')
    click('#reset');choose('#axisMode','rank')
    click('#export')
    files={ext:download('[data-file="'+ext+'"]',ext) for ext in ['svg','pptx','json','packed','csv']}
    close()
    root=ET.parse(files['svg']).getroot()
    assert root.tag.endswith('svg') and len(root.findall('.//{*}text'))>60 and not root.findall('.//{*}image')
    pres=Presentation(files['pptx'])
    assert len(pres.slides)==2 and all(len(s.shapes)>30 for s in pres.slides)
    assert sum(x.shape_type==13 for s in pres.slides for x in s.shapes)==0
    with files['csv'].open(encoding='utf-8-sig',newline='') as f:rec=list(csv.DictReader(f))
    assert len(rec)==56 and rec[8]['项目']=='请求合并' and rec[16]['判定']=='误配'
    plain,packed=[json.loads(files[k].read_text()) for k in ('json','packed')]
    assert plain['focus']==1 and plain['axis']=='rank' and 'p' in packed
    assert page.evaluate('(s)=>Rift.compact(s)',packed)==files['json'].read_text()
    click('#import')
    loc('#rawInput').fill('{"v":1}')
    click('#loadInput')
    assert '请检查' in text('#parseError')
    if WK:ctx.set_offline(False)  # WPE network simulation also blocks local File.text().
    loc('#fileIn').set_input_files(str(files['packed']))
    expect(loc('#rawInput')).to_have_value(re.compile('请求合并'))
    if WK:ctx.set_offline(True)
    click('#loadInput')
    assert state()=='P' and read('Lab.state.focus')==1 and read('Lab.scene.map.mode')=='rank'
    click('[data-action=confirm]');click('.trace [data-omit="6"]')
    assert read('Lab.state.sim===null')
    click('[data-action=confirm]')
    click('#export')
    stored=json.loads(download('[data-file=json]','omitted-simulation').read_text())
    close()
    assert all(row[7] is None for row in stored['rows']) and stored['rows'][1][6][:3]==[8,8,8]
    hostile={'v':1,'title':'<em>literal & text</em>','g':['=1+2','<img src=x>'],'rows':[['<i>名字</i>',[1,2,3],None]]}
    click('#import')
    loc('#rawInput').fill(json.dumps(hostile,ensure_ascii=False));click('#loadInput')
    assert not loc('#lab img,#lab em').count() and text('#headline')==hostile['title']
    overflow()
    click('nav [data-page=research]')
    assert '误配' in text('#puzzleStatus')
    click('#toggleC');click('#toggleD');assert '可有' in text('#puzzleStatus')
    choose('#diagramSample',1);choose('#protoR',0)
    names=loc('#diagramID option').evaluate_all('items=>items.map(i=>i.value)')
    assert len(names)==15
    for name in names:
        choose('#diagramID',name)
        assert loc('#prototype svg').count()==1 and text('#prototypeCaption h3')
        stats['archiveViews']+=1
        overflow()
    for group in ['generated','adversarial','precision']:
        choose('#samples',group)
        for pw in [112,156,320,560]:
            choose('#plotWidth',pw)
            assert str(pw) in text('#geometrySummary') and loc('#geometryTable tbody tr').count()==6
    metrics=json.loads(download('#saveMetrics','benchmarks').read_text())
    assert metrics['core']['queries']==11413
    click('nav [data-page=blind]')
    mode='applied' if w in [320,1440] else 'geometry'
    blocks=1 if w in [320,768] else 2
    loc('[name=arm][value='+mode+']').check()
    loc('[name=length][value="'+str(blocks)+'"]').check()
    click('#train');assert loc('.practice-stack svg').count()==3
    overflow()
    click('#begin')
    for i in range(9*blocks):
        click('#reveal')
        page.wait_for_selector('[data-choice]:enabled')
        assert '反转尺' not in text('#blind') and loc('#trialFig svg').count()==1
        if i==1:page.evaluate("window.dispatchEvent(new Event('blur'))")
        overflow()
        click('#skip' if i==0 else '[data-choice="0"]')
    assert '本轮完成' in text('#blind')
    record=json.loads(download('#trialJSON','trialJSON').read_text())
    exported=list(csv.DictReader(io.StringIO(download('#trialCSV','trialCSV').read_text(encoding='utf-8-sig'))))
    assert record['complete'] and record['planned']==len(exported)==len(record['records'])==9*blocks
    assert record['records'][0]['given'] is None and record['records'][1]['interrupted']
    regenerated=page.evaluate('s=>RiftTrialCore.make(s.seed,s.mode,s.blocks)',{k:record[k] for k in ['seed','mode','blocks']})
    count=Counter()
    for i,(rec,csvrec,stimulus) in enumerate(zip(record['records'],exported,regenerated)):
        assert rec['index']==i+1 and rec['expected']==verify_truth(rec)==csvrec['expected']
        assert all(rec[k]==v for k,v in stimulus.items())
        assert rec['correct']==(rec['given']==rec['expected'])
        assert rec['ms']>=0 and rec['viewport']==[w,h] and rec['figure'][0]>=254
        assert rec['options'][0]==rec['given'] or rec['given'] is None
        assert json.loads(csvrec['rows'])==rec['rows']
        count[(rec['method'],rec['task'])]+=1
        stats['trialAnswersVerified']+=1
    assert len(count)==9 and set(count.values())=={blocks}
    stats['trialSets']+=1
    click('[data-review="0"]');assert loc('#modalBody svg').count()==1
    close();click('#again');click('#resumeResults');assert '本轮完成' in text('#blind');click('#again')
    click('#begin');click('#reveal');page.wait_for_selector('[data-choice]:enabled');click('#skip')
    click('#stopTrial');assert '已结束' in text('#blind')
    click('nav [data-page=lab]');choose('#scene',0)
    assert state()=='P'
    overflow()
    ctx.close()
with tempfile.TemporaryDirectory(prefix='rift-check-',dir=ROOT/'.test-runtime' if (ROOT/'.test-runtime').exists() else ROOT) as tmp:
    with sync_playwright() as p:
        wk=next((ROOT/'.test-runtime/pw').glob('webkit-*/pw_run.sh'),None)
        if WK:b=p.webkit.launch(headless=True,executable_path=os.environ.get("RIFT_WEBKIT") or (str(wk) if wk else None))
        else:b=p.chromium.launch(executable_path=EXE,headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--renderer-process-limit=2'])
        stats['engine']=('WebKit ' if WK else 'Chromium ')+b.version
        stats['networkGuard']='HTTP(S) guarded throughout, WebKit offline emulation except for local navigation and File.text()' if WK else 'HTTP(S) blocked plus offline mode throughout'
        for w,h in SIZES:run(b,w,h,Path(tmp))
        b.close()
assert not stats['errors']
print('passed',stats['renderedBoards'],'boards',stats['trialAnswersVerified'],'automated answers')
if len(SIZES)==4:(ROOT/('results/webkit.json' if WK else 'results/browser.json')).write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
