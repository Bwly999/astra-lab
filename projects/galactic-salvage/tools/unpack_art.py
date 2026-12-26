"""Recover the 192 reviewed WebP files without executing any game code."""
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITION = ROOT / 'dist' / 'Galactic-Salvage.html'
OUT = ROOT / 'assets' / 'items'


def unpack():
    if not EDITION.exists():
        raise SystemExit('Restore dist/Galactic-Salvage.html or render the artwork with Blender.')
    html = EDITION.read_text('utf-8')
    start = html.index('const IMAGES=') + len('const IMAGES=')
    images, _ = json.JSONDecoder().raw_decode(html, start)
    if not isinstance(images, list) or len(images) != 192:
        raise ValueError('Expected 16 turntables of 12 views each')
    expected = json.loads((ROOT / 'art' / 'views.json').read_text('utf-8'))
    pending = {}
    for n, data in enumerate(images):
        name = f'{n//12:02d}-{n%12}.webp'
        raw = b64decode(data, validate=True)
        if sha256(raw).hexdigest() != expected[name]:
            raise ValueError(f'Unexpected image bytes for {name}. Use the original offline edition.')
        dest = OUT / name
        if dest.is_symlink() or (dest.exists() and dest.read_bytes() != raw):
            raise FileExistsError(f'Preserving local edit: {dest.name}. Use a fresh checkout.')
        if not dest.exists():
            pending[dest] = raw
    OUT.mkdir(parents=True, exist_ok=True)
    for dest, raw in pending.items():
        with dest.open('xb') as target:
            target.write(raw)
    print(f'Verified 192 views. Extracted {len(pending)} WebP files to assets/items/.')


if __name__ == '__main__':
    unpack()
