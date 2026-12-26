"""Print the standalone research report and flag overfull pages before distribution."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,json,os
root=Path(__file__).resolve().parents[1]
tmp=root/'.test-runtime'
tmp.mkdir(exist_ok=True)
exe=tmp/'chromium'
out=root/'dist/RIFT-report.pdf'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('RIFT_CHROME') or (str(exe) if exe.exists() else None),headless=True,args=['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--renderer-process-limit=2'])
    page=b.new_page(offline=True,viewport={'width':850,'height':1160})
    page.emulate_media(media='print')
    page.goto((root/'research/report.html').as_uri())
    page.evaluate('document.fonts.ready')
    metrics=page.evaluate("""()=>[...document.querySelectorAll('article')].map((s,i)=>{
      const f=s.querySelector('footer').getBoundingClientRect(),m=s.querySelector('main').getBoundingClientRect()
      const clips=[...s.querySelectorAll('p,th,td,pre,h1,h2,h3,div,figure')].filter(e=>e.scrollWidth>e.clientWidth+2)
      return {page:i+1,bottomClearance:Math.round(f.top-m.bottom),horizontal:clips.map(e=>e.textContent.slice(0,24))}
    })""")
    print('layout',metrics,flush=True)
    page.pdf(path=out,print_background=True,prefer_css_page_size=True,tagged=True,outline=True)
    b.close()
pdf=fitz.open(out)
assert len(pdf)==len(metrics)
for i,p in enumerate(pdf):
    text=''.join(p.get_text().split())
    assert 'RIFT' in text and '反转尺' in text
    assert len(text)>180
    assert 593<=p.rect.width<=597 and 840<=p.rect.height<=844
    metrics[i].update(chars=len(text),links=len(p.get_links()))
    p.get_pixmap(matrix=fitz.Matrix(1,1)).save(str(tmp/f'report-page-{i+1}.png'))
print('pages',len(pdf),'bytes',out.stat().st_size,'links',sum(m['links'] for m in metrics))
assert sum(m['links'] for m in metrics)>=12
assert all(m['bottomClearance']>=10 and not m['horizontal'] for m in metrics), 'Report overflow'
(root/'results/report.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2)+'\n')
