"""Structural review of a five-slide, completely editable PresentationML export.
Optionally render through LibreOffice and check decoded PDF text off the slide canvas.
"""
from pathlib import Path
import shutil, subprocess, json, zipfile, re, tempfile
from xml.etree import ElementTree as ET
from pptx import Presentation
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/'dist/RIFT-editable.pptx'
out=ROOT/'.test-runtime';out.mkdir(exist_ok=True)
with zipfile.ZipFile(src) as pkg:
    assert pkg.testzip() is None
    assert not any('/media/' in name for name in pkg.namelist())
    parts=[f for f in pkg.namelist() if f.endswith(('.xml','.rels'))]
    for part in parts:
        body=ET.fromstring(pkg.read(part))
        assert not any(i.attrib.get('TargetMode')=='External' for i in body.iter())
    pages=[p for p in parts if re.fullmatch('ppt/slides/slide[0-9]+.xml',p)]
    assert len(pages)==5
pres=Presentation(src)
total=0;counts=[]
for n,slide in enumerate(pres.slides,1):
    shapes=list(slide.shapes)
    texts=[a.text for a in shapes if a.has_text_frame and a.text.strip()]
    assert str(n)+' / 5' in texts
    assert len(shapes)>40 and len(texts)>20
    assert not any(a.shape_type==13 for a in shapes)
    assert len({a.shape_id for a in shapes})==len(shapes)
    for x in shapes:
        assert x.left>=-50 and x.top>=-50
        assert x.width+x.left<=pres.slide_width+50 and x.top+x.height<=pres.slide_height+50
    total+=len(shapes)
    counts.append(dict(page=n,native=len(shapes),nonemptyText=len(texts)))
for path in [ROOT/'dist/RIFT-editable.svg',*(ROOT/'examples').rglob('*.svg')]:
    doc=ET.parse(path).getroot()
    assert doc.tag.endswith('svg') and not doc.findall('.//{*}image')
    assert doc.findall('.//{*}text')
stats={'pages':len(counts),'nativeShapes':total,'nonemptyText':sum(a['nonemptyText'] for a in counts),'pictures':0,'details':counts,'packageXMLParts':len(parts),'parsedSVG':1+len(list((ROOT/'examples').rglob('*.svg')))}
if shutil.which('soffice'):
    import fitz
    with tempfile.TemporaryDirectory(dir=out) as store:
        subprocess.run(['soffice','-env:UserInstallation='+Path(store).as_uri(),'--headless','--convert-to','pdf','--outdir',str(out),str(src)],check=True,timeout=100)
    pdf=fitz.open(out/'RIFT-editable.pdf')
    assert len(pdf)==len(pres.slides)
    for i,p in enumerate(pdf):
        compact=''.join(p.get_text().split())
        assert '反转尺' in compact and '门槛' in compact and f'{i+1}/5' in compact
        missing=[]
        for block in p.get_text('blocks'):
            if min(block[:2])<-.5 or block[2]>p.rect.width+.5 or block[3]>p.rect.height+.5:missing.append(block[:4])
        assert not missing,missing
        p.get_pixmap(matrix=fitz.Matrix(1.2,1.2)).save(str(out/f'native-{i}.png'))
        counts[i]['renderedChars']=len(compact)
    stats['rendered']='LibreOffice headless + PDF text and bounds'
    stats['rendererVersion']=subprocess.check_output(['soffice','--version'],text=True).strip()
else:stats['rendered']='Not available'
(ROOT/'results/slides.json').write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n')
print(stats)
