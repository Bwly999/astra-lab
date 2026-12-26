"""Layout checks on generated limits and long, valid custom inputs."""
from pathlib import Path
import json,os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
exe=root/'.test-runtime/chromium'
def data(n,m,d,r,kind):
    rows=[]
    for j in range(n):
        row=['W'*45+str(j+1)]
        for i in range(m):
            if kind=='missing':cell=None
            elif kind=='decimal':
                cell=[0.000000000000000123456789,45678.98,987654.32,1000000] if i%2 else [-876543.21,-12345.67,-0.00000001234567,1000000]
            elif kind=='large':
                cell=[999997.86,999998,1000000,1000000] if i%2 else [-999899,-999886,-999777.776543,1000000]
            else:cell=[-1000000,0,1000000,1000000]
            row.append(cell)
        rows.append(row)
    return {'v':1,'title':'M'*60,'unit':'W'*12,'measure':'x'*60,'focus':n-1,'at':[d,r],
        'g':['宽工况名'*9+str(i) for i in range(m)],'rows':rows}
tests=[(1,1,0,0,'missing'),(5,6,0.00000000000000001,1,'decimal'),(3,64,999998.777,31,'large'),(1,64,0,31,'flex'),(240,64,1000000,63,'missing')]
rows=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('RIFT_CHROME') or (str(exe) if exe.exists() else None),headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=2'])
    for w in [320,768,1440]:
        page=b.new_page(viewport={'width':w,'height':900},is_mobile=w<500,has_touch=w<500,locale='zh-CN',offline=True,reduced_motion='reduce')
        page.set_default_timeout(10000)
        page.on('pageerror',lambda ex:print('ERROR',ex))
        page.goto((root/'dist/RIFT.html').as_uri())
        for j,params in enumerate(tests):
            ir=data(*params)
            page.locator('#import').press('Enter')
            page.locator('#rawInput').fill(json.dumps(ir,ensure_ascii=False,separators=(',',':')))
            page.locator('#loadInput').press('Enter')
            assert page.locator('#modal[open]').count()==0, page.locator('#parseError').inner_text()
            assert page.evaluate('Lab.state.focus')==params[0]-1
            for v in ['fold','count','plan','table','forest','heat']:
                page.locator('[data-view='+v+']').press('Enter')
                a=page.evaluate("""()=>{
                    const width=document.documentElement.scrollWidth-document.documentElement.clientWidth
                    const s=document.querySelector('#chart>svg'),box=s.getBoundingClientRect()
                    const texts=[...s.querySelectorAll('text')],bounds=texts.map(x=>x.getBoundingClientRect()),bad=[]
                    const clips=bounds.filter(x=>x.left<box.left-1||x.right>box.right+1||x.top<box.top-1||x.bottom>box.bottom+1).length
                    for(let i=0;i<bounds.length;i++)for(let j=0;j<i;j++){
                      const a=bounds[i],b=bounds[j]
                      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)bad.push([texts[i].textContent,texts[j].textContent])
                    }
                    const offenders=[...document.querySelectorAll('#lab *:not(svg *)')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(t=>t.className+'#'+t.id)
                    return {pageOverflow:width,clips,collisions:bad.length,sample:bad.slice(0,2),offenders,shortened:texts.filter(t=>t.textContent.includes('…')||t.textContent.includes('≈')).length,invalid:/NaN|Infinity/.test(s.outerHTML)}
                }""")
                if a['invalid'] or a['pageOverflow']>1 or a['collisions'] or a['clips']:
                    print('FAIL',w,j,v,a,flush=True)
                rows.append(dict(viewport=w,test=j,view=v,**a))
            if j in (1,2) and w==320:page.screenshot(path=root/'.test-runtime'/f'edge-{j}.png')
        page.close()
    b.close()
summary={'runs':len(rows),'tests':tests,'failures':sum(int(x['pageOverflow']>1 or x['clips'] or x['collisions'] or x['invalid']) for x in rows),'shortened':sum(x['shortened'] for x in rows),'details':rows}
(root/'results/extremes.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n')
print('layout stress',summary['runs'],'runs',summary['failures'],'failures')
assert summary['failures']==0
