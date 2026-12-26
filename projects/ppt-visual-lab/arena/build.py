"""Bundle the entire arena into a file:// document. No network during build or use."""
from pathlib import Path
import html, json, subprocess, hashlib
ROOT = Path(__file__).resolve().parent
src = ROOT / 'src'
def read(f):
    return (src / f).read_text(encoding='utf8')
sources = read('slides.js')
# Reuse the licensed subsets for the fixed synthetic case.
styles, license = read('fonts.css'), read('OFL.txt')
assert styles.count('data:font/woff;base64,') == 5 and 'SIL OPEN FONT LICENSE' in license
javascript = sources+'\n'+read('qa.js')+'\n'+read('app.js')
template = read('shell.html')
bundle = template.replace('/*TYPE*/',styles).replace('/*STYLE*/',read('style.css')).replace('/*SCRIPT*/',javascript).replace('<!--LICENSE-->',html.escape(license))
out=ROOT / 'index.html'
out.write_text(bundle,encoding='utf8')
cmd = 'console.log(JSON.stringify({case:caseData,layouts:plots,styles,designs:designs.map(d=>({name:d.name, ...scene(d)}))}))'
catalog = json.loads(subprocess.check_output(['node'],input=(sources+'\n'+cmd).encode()))
manifest={
    'schema':'astra.arena/1','title':'审美实验室 · 请求耗时','entry':'index.html',
    'singleFile':True,'network':False,'pages':20,'aspect':'16:9','width':1280,'height':720,
    'entry_sha256':hashlib.sha256(out.read_bytes()).hexdigest(),
    'report':'verification.md','contactSheet':'proof/all-20.png',
    'preference':{'method':'personal Elo','initial':1500,'K':32,'divisor':400,'where':'localStorage or in memory','modelEvaluation':False},
    'checks':{'facts':'independent text reference','overflow':'SVG text bounds and pair overlaps','minimumFontPx':24,'contrastRatio':4.5},
    **catalog
}
(ROOT/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print(f"Built {out.name}: {out.stat().st_size:,} bytes, {len(catalog['designs'])} designs")
