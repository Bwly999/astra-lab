"""No dependencies. Assemble the standalone edition without a network step."""
import base64, json, re, hashlib, struct, zlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'src'
AS=ROOT/'assets'
OUT=ROOT/'dist'
def pack(file):
    return base64.b64encode(file.read_bytes()).decode('ascii')
def encode(s):
    return json.dumps(s,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
def grain():
    """Small, deterministic 4-bit tile. No live full-page SVG filter needed."""
    def block(name,data):
        return struct.pack('>I',len(data))+name+data+struct.pack('>I',zlib.crc32(name+data))
    state=95347
    scanlines=bytearray()
    for _ in range(96):
        scanlines.append(0)
        for _ in range(48):
            state=(1664525*state+1013904223)&0xFFFFFFFF
            scanlines.append(state>>24)
    palette=b''.join(bytes((17*i,)*3) for i in range(16))
    png=(b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>IIBBBBB',96,96,4,3,0,0,0))
         +block(b'PLTE',palette)+block(b'tRNS',bytes([13]*16))
         +block(b'IDAT',zlib.compress(scanlines,0))+block(b'IEND',b''))
    return base64.b64encode(png).decode('ascii')
def collect():
    assets={}
    for folder,ext in [('plates','webp'),('models','glb'),('audio','mp3')]:
        for f in sorted((AS/folder).glob('*.'+ext)):
            if f.stem in assets:raise ValueError(f.name)
            assets[f.stem]=pack(f)
    names={'arrival','survey','wake','tally','tablet','transit','fresco','valve','register','harbor','bolt','ratchet','notch'}
    if set(assets)!=names:raise ValueError('Unexpected or absent assets: '+str(set(assets)^names))
    return assets
def build():
    data="const ASSETS="+encode(collect())+"\n"
    data+="const SITE="+encode(json.loads((SRC/'site.json').read_text()))+"\n"
    data+="const LICENSES="+encode((ROOT/'LICENSE').read_text()+'\n'+(AS/'fonts'/'OFL.txt').read_text())+"\n"
    fonts=[':root{--fibres:url(data:image/png;base64,'+grain()+')}']
    for name in ['Tide','Voyage','Measure']:
        binary=pack(AS/'fonts'/(name.lower()+'.woff2'))
        fonts.append("@font-face{font-family:"+name+";src:url(data:font/woff2;base64,"+binary+") format('woff2');font-display:swap}")
    source='\n\n'.join((SRC/(f+'.js')).read_text() for f in ['logic','records','graphics','viewer','pages','puzzles','journal','main'])
    if re.search('</script',source,re.I):raise ValueError('Script terminator in source')
    css='\n'.join((SRC/(f+'.css')).read_text() for f in ['layout','bench','archive','compact'])
    template=(SRC/'index.html').read_text()
    code=template.replace('/*FONTS*/','\n'.join(fonts)).replace('/*STYLE*/',css).replace('/*SOURCE*/',source).replace('/*DATA*/',data)
    OUT.mkdir(exist_ok=True)
    target=OUT/'Lost-Tomorrow.html'
    target.write_text(code,encoding='utf8',newline='\n')
    print(target.name, target.stat().st_size, 'bytes',hashlib.sha256(target.read_bytes()).hexdigest())
if __name__=='__main__': build()
