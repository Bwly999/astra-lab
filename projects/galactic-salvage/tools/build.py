"""Make an offline game, using Python's standard library and local assets."""
import argparse
from pathlib import Path
from base64 import b64encode
import json
import hashlib
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('--preview',action='store_true',help='Use placeholder views if renders are unfinished. Never writes dist/.')
p.add_argument('--check',action='store_true',help='Check the existing HTML against the source without writing files.')
args=p.parse_args()
if not (ROOT/'assets'/'items').is_dir() and not args.preview:
    from unpack_art import unpack
    unpack()
images=[]
for k in range(16):
    for view in range(12):
        path=ROOT/'assets'/'items'/f'{k:02d}-{view}.webp'
        if args.preview and not path.is_file():
            path=ROOT/'assets'/'items'/'00-0.webp'
        raw=path.read_bytes()
        assert raw[:4]==b'RIFF' and raw[8:12]==b'WEBP', path
        images.append(b64encode(raw).decode('ascii'))
def src(name): return (ROOT/'src'/name).read_text('utf8')
script='\n'.join(src(name) for name in ['content.js','engine.js','art.js','game.js'])
assert '</script' not in script.lower()
license_text=(ROOT/'LICENSE').read_text('utf8').strip()
assert '-->' not in license_text
doc=src('index.html').replace('__LICENSE__',license_text).replace('/*__CSS__*/',src('style.css')).replace(
    '/*__SPRITES__*/',json.dumps(images,separators=(',',':'))).replace('/*__SCRIPTS__*/',script)
out=ROOT/('work/preview.html' if args.preview else 'dist/Galactic-Salvage.html')
if args.check:
    if not out.is_file() or out.read_bytes()!=doc.encode('utf8'):
        raise SystemExit('Standalone file is missing or stale. Run python3 tools/build.py')
else:
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(doc.encode('utf8'))
print(out.name, out.stat().st_size,'bytes',hashlib.sha256(out.read_bytes()).hexdigest())
