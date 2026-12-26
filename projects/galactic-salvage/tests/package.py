"""Check the standalone file and asset provenance without launching a browser."""
from pathlib import Path
from base64 import b64decode
from html.parser import HTMLParser
import hashlib
import json
import re
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'dist/Galactic-Salvage.html'
class Package(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts=0
    def handle_starttag(self,tag,attrs):
        values=dict(attrs)
        if tag=='script':
            self.scripts+=1
            assert not values.get('src')
        if tag=='link': assert values.get('href','').startswith('data:')
        assert tag not in ('iframe','object','embed','form','base')
        for key in ('src','href','action','poster'):
            if values.get(key):assert values[key].startswith(('data:','#'))

doc=DOC.read_text('utf8')
p=Package()
p.feed(doc)
assert p.scripts==2
assert (ROOT/'LICENSE').read_text('utf8').strip() in doc
assert "connect-src 'none'" in doc and "default-src 'none'" in doc
assert not re.search(r'\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|eval)\s*\(',doc)
assert '/*__' not in doc and '＠{' not in doc
images=json.loads(doc.split('const IMAGES=',1)[1].split(';</script>',1)[0])
assert len(images)==192
digests=set()
for n,img in enumerate(images):
    data=b64decode(img,validate=True)
    assert data==(ROOT/f'assets/items/{n//12:02d}-{n%12}.webp').read_bytes()
    assert data[:4]==b'RIFF' and data[8:12]==b'WEBP'
    # WebP containers should contain only pixels, alpha and codec headers.
    off=12
    while off<len(data):
        tag=data[off:off+4]
        assert tag in (b'VP8X',b'VP8L',b'VP8 ',b'ALPH'),tag
        length=int.from_bytes(data[off+4:off+8],'little')
        off+=8+length+(length%2)
    assert off==len(data)
    digests.add(hashlib.sha256(data).digest())
assert len(digests)==len(images)
print(f'{len(digests)} unique images match the original WebP assets')
files=sorted((ROOT/'art/blend').glob('*.blend'))
if files and len(files) != 16:
    raise AssertionError('Incomplete set of Blender scenes')
if not files:
    print('No local .blend files. Run the models-only command to check editable scenes.')
elif shutil.which('zstd'):
    for i,f in enumerate(files):
        content=subprocess.check_output(['zstd','-d','-c',str(f)])
        assert content.startswith(b'BLENDER')
        assert ('//renders/%02d.png'%i).encode() in content
        for path in [b'/home/',b'/workspace/',b'/tmp/',b'/mnt/',b'/Users/']:
            assert path not in content,(f,path)
    print('16 compressed Blender scenes have portable output paths')
else:
    print('zstd unavailable, binary path audit skipped')
for path in [DOC,*sorted((ROOT/'src').glob('*'))]:
    data=path.read_bytes()
    for pattern in [rb'/(?:workspace|home|mnt)/',rb'-----BEGIN [A-Z ]*PRIVATE KEY',rb'gh[pousr]_[a-zA-Z0-9]{20,}']:
        assert not re.search(pattern,data),path
print('Self-contained:',DOC.name, DOC.stat().st_size, 'bytes')
print('SHA256:',hashlib.sha256(DOC.read_bytes()).hexdigest())
