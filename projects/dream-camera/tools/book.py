"""Print the portfolio and Chinese field guide from original in-game stills.
Usage: python3 tools/book.py /path/to/output. No network or file URLs.
Requires Python Playwright, Chromium and fonts Noto Sans and Serif CJK SC.
"""
from pathlib import Path
import base64,json,os,mimetypes,re,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
D=root/'docs'
O=Path(sys.argv[1]) if len(sys.argv)>1 else root/'output'
O.mkdir(exist_ok=True,parents=True)
def load_page(p,name):
    html=(D/(name+'.html')).read_text()
    html=html.replace('<link rel="stylesheet" href="guide.css">','<style>'+(D/'guide.css').read_text()+'</style>')
    def embed(m):
        path=(D/m.group(1)).resolve()
        assert path.is_relative_to(root)
        src=base64.b64encode(path.read_bytes()).decode('ascii')
        return 'src="data:'+mimetypes.guess_type(path)[0]+';base64,'+src+'"'
    html=re.sub(r'src="([^"]+)"',embed,html)
    p.set_content(html,wait_until='load')
    p.evaluate('document.fonts.ready')
    assert p.evaluate('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
with sync_playwright() as q:
    b=q.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--no-sandbox'])
    p=b.new_page(viewport={'width':1200,'height':1000},device_scale_factor=2)
    p.context.set_offline(True)
    p.emulate_media(media='print')
    load_page(p,'guide')
    check=p.evaluate("""()=>Array.from(document.querySelectorAll('.page')).map((page,i)=>{
      const foot=page.querySelector('footer'),box=page.getBoundingClientRect();
      const last=foot.previousElementSibling.getBoundingClientRect();
      const highest=Math.max(...Array.from(page.querySelectorAll('*')).filter(e=>!e.matches('footer,footer *')).map(e=>e.getBoundingClientRect().bottom));
      const widest=Math.max(...Array.from(page.querySelectorAll('*')).map(e=>e.getBoundingClientRect().right));
      return {page:i+1,gap:Math.round(foot.getBoundingClientRect().top-highest),overflow:Math.round(widest-box.right)};
    })""")
    print(json.dumps(check,indent=2),flush=True)
    p.pdf(path=str(O/'dream-camera-guide.pdf'),print_background=True,prefer_css_page_size=True,tagged=True,outline=True)
    p.emulate_media(media='screen')
    load_page(p,'gallery')
    print('Gallery dimensions',p.evaluate('[document.body.offsetWidth*devicePixelRatio,document.body.offsetHeight*devicePixelRatio]'))
    p.screenshot(path=str(O/'dream-camera-frames.jpg'),full_page=True,type='jpeg',quality=95)
    b.close()
    assert all(v['gap']>8 and v['overflow']<=1 for v in check)
