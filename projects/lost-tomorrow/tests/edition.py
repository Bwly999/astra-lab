"""Read-only offline-edition and GLB format checks with the Python standard library."""
from pathlib import Path
import base64, hashlib, json, re, struct
from html.parser import HTMLParser
from math import isfinite
ROOT=Path(__file__).resolve().parents[1]
AS=ROOT/'assets'
HTML=ROOT/'dist'/'Lost-Tomorrow.html'

def glb(name,blob):
    tag,version,length,jlen,js=struct.unpack_from('<4sIIII',blob)
    assert (tag,version,length,js)==(b'glTF',2,len(blob),0x4E4F534A)
    assert not jlen%4
    doc=json.loads(blob[20:20+jlen])
    size,code=struct.unpack_from('<II',blob,20+jlen)
    binary=memoryview(blob)[28+jlen:]
    assert code==0x004E4942 and size==len(binary) and size%4==0
    assert doc['buffers']==[{'byteLength':size}]
    assert doc['asset']['version']=='2.0'
    assert doc['nodes']==[{'mesh':0,'name':name}]
    assert doc['scenes'][doc['scene']]['nodes']==[0]
    assert len(doc['meshes'])==1 and not doc.get('images') and 'extensionsRequired' not in doc
    def values(key,kind,num,fmt):
        a=doc['accessors'][key]
        assert a['type']==kind and a['componentType']==num
        v=doc['bufferViews'][a['bufferView']]
        start=v.get('byteOffset',0)
        length=struct.calcsize(fmt)*a['count']
        assert start%4==0 and v['buffer']==0 and v['byteLength']==length and start+length<=size
        return list(struct.iter_unpack(fmt,binary[start:start+length])),a
    verts=triangles=0
    for part in doc['meshes'][0]['primitives']:
        assert part.get('mode',4)==4
        pos,limits=values(part['attributes']['POSITION'],'VEC3',5126,'<3f')
        assert len(pos) and all(isfinite(x) and abs(x)<2 for p in pos for x in p)
        assert list(map(min,zip(*pos)))==limits['min'] and list(map(max,zip(*pos)))==limits['max']
        colors,c=values(part['attributes']['COLOR_0'],'VEC4',5121,'<4B')
        assert c['normalized'] and len(colors)==len(pos) and all(r==g==b and a==255 for r,g,b,a in colors)
        faces,_=values(part['indices'],'SCALAR',5123,'<H')
        assert len(faces)%3==0 and set(t[0] for t in faces)==set(range(len(pos)))
        assert all(len(set(faces[i:i+3]))==3 for i in range(0,len(faces),3))
        material=doc['materials'][part['material']]['pbrMetallicRoughness']
        assert all(0<=n<=1 for n in [*material['baseColorFactor'],material['metallicFactor'],material['roughnessFactor']])
        verts+=len(pos)
        triangles+=len(faces)//3
    print(f'  {name:10s}  {verts:5d} vertices, {triangles:5d} triangles, {len(blob):6d} B')
    return verts,triangles

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.inline=0
        self.csp=''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script':self.inline+=1
        if a.get('http-equiv')=='Content-Security-Policy':
            self.csp=a['content']
        for attr in ('href','src','srcset','action'):
            if a.get(attr):assert a[attr].startswith('data:')
        assert tag not in ['iframe','object','embed','base','frame','form']

def main():
    body=HTML.read_text('utf-8')
    assert HTML.stat().st_size<3*1024**2
    parsed=Document()
    parsed.feed(body)
    assert parsed.inline==1 and "connect-src 'none'" in parsed.csp and "default-src 'none'" in parsed.csp
    for token in ('/*DATA*/','/*FONTS*/','/*STYLE*/','/*SOURCE*/','fetch(','XMLHttpRequest','new WebSocket(','navigator.sendBeacon('):
        assert token not in body
    for url in re.findall(r'''url\(["']?([^'")]+)''',body):
        assert url.startswith('data:'),url[:50]
    def constant(key):
        return json.loads(re.search(r'^const '+key+'=(.+)$',body,re.M).group(1))
    assert constant('SITE')==json.loads((ROOT/'src'/'site.json').read_text())
    assert constant('LICENSES')==(ROOT/'LICENSE').read_text()+'\n'+(AS/'fonts'/'OFL.txt').read_text()
    embedded=constant('ASSETS')
    vert=tri=0
    for part,suffix,n in [('models','glb',6),('plates','webp',3),('audio','mp3',4)]:
        paths=sorted((AS/part).glob('*.'+suffix))
        assert len(paths)==n
        for path in paths:
            data=base64.b64decode(embedded.pop(path.stem),validate=True)
            assert data==path.read_bytes()
            if suffix=='glb':
                v,t=glb(path.stem,data)
                vert+=v;tri+=t
            if suffix=='webp':assert data[:4]==b'RIFF' and data[8:12]==b'WEBP'
            if suffix=='mp3':assert data[:3]==b'ID3' or data[0]==255
    assert not embedded
    for font in ('tide','measure','voyage'):
        binary=(AS/'fonts'/(font+'.woff2')).read_bytes()
        assert binary[:4]==b'wOF2' and base64.b64encode(binary).decode() in body
    for source in sorted((ROOT/'src').glob('*')):
        if source.suffix in ('.css','.js'):
            assert source.read_text() in body,source.name
    print('PASS',vert,'vertices',tri,'triangles. Exact embedded assets and rules, no remote dependencies.')
    print(HTML.name,HTML.stat().st_size,'bytes',hashlib.sha256(HTML.read_bytes()).hexdigest())
if __name__=='__main__':main()
