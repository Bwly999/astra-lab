"""Check that the release is reproducible and embeds all required resources.

Pure Python. The matching browser request log is produced by entry.py.
"""
import base64
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
data = (root/'dream-camera.html').read_bytes()
html = data.decode('utf-8')
with TemporaryDirectory() as dirname:
    out = Path(dirname)/'test.html'
    subprocess.run([sys.executable, str(root/'build.py'), str(out)],
                   check=True, stdout=subprocess.DEVNULL)
    assert out.read_bytes() == data

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.ids = set()
        self.scripts = 0
        self.policy = ''
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids
            self.ids.add(a['id'])
        if tag == 'script':
            assert not a.get('src') and not a.get('type')
            self.scripts += 1
        if tag == 'meta' and a.get('http-equiv') == 'Content-Security-Policy':
            self.policy = a['content']
        for key in ['src', 'href', 'xlink:href', 'action', 'poster', 'srcset']:
            if key in a:
                self.refs.append(a[key])

d = Document()
d.feed(html)
d.close()
assert d.scripts == 1 and all(x == 'data:,' or x.startswith('#') and x[1:] in d.ids for x in d.refs)
assert "default-src 'none'" in d.policy and 'connect-src' not in d.policy
assert not re.search(r'@import|url\s*\(', (root/'src/style.css').read_text())
code = '\n'.join(js.read_text() for js in sorted((root/'src').glob('*.js')))
assert not re.search(r'\b(fetch|import|XMLHttpRequest|WebSocket|EventSource)\s*\(', code)
assert not any(x in html for x in ['window.testLab', 'window.release=', 'take.json'])
assert (root/'vendor/THREE-LICENSE.txt').read_text() in html
assert 'SIL OPEN FONT LICENSE Version 1.1' in html
assets = json.loads(html.split('const DATA=', 1)[1].split(';', 1)[0])
assert sorted(assets) == ['camera','chair','moth','whale']
models = {}
for name, encoded in assets.items():
    blob = base64.b64decode(encoded, validate=True)
    path = root/'assets'/(name+'.dcm')
    assert blob == path.read_bytes()
    count, full = struct.unpack_from('<II', blob)
    offset = 8 + struct.calcsize('<3h3b5B') * count
    indices = [v[0] for v in struct.iter_unpack('<H', blob[offset:])]
    compact = len(indices) - full
    assert 0 < count < 65536 and max(indices) < count
    assert 0 < compact <= full and compact % 3 == full % 3 == 0
    models[name] = dict(vertices=count, triangles=full//3, lightTriangles=compact//3)

print(json.dumps(dict(bytes=len(data), sha256=sha256(data).hexdigest(),
    rebuildIdentical=True, scriptTags=d.scripts, localReferences=len(d.refs),
    csp=d.policy, embeddedContentsMatch=True, models=models,
    soundtrackBytes=0), indent=2))
