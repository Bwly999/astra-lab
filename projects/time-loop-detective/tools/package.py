"""Build a self-contained edition. Run after npm run model and npm run animate.

Only the enumerated source trees and two selected binary exports are released.
Each archive contains a manifest for checking the extracted files offline.
"""
from pathlib import Path
from hashlib import sha256
import gzip, zipfile

ROOT = Path(__file__).resolve().parents[1]
TITLE = 'Before-the-Bell'
DIST = ROOT/'dist'
TARGET = DIST/(TITLE+'-Source.zip')
ROOT_FILES = ['.gitattributes', '.gitignore', 'README.md', 'LICENSE', 'index.html',
              'package.json', 'package-lock.json', 'requirements.txt']
INCLUDE = {
    'art': ('.py',),
    'assets': ('.gz', '.woff'),
    'assets/plates': ('.json', '.png'),
    'docs': ('.md',),
    'preview': ('.jpg',),
    'src': ('.js', '.html', '.css'),
    'tests': ('.py', '.mjs'),
    'tools': ('.py', '.mjs', '.js'),
    'vendor': ('.txt', '.md'),
}

def released():
    for path in ROOT_FILES:
        yield path, ROOT/path
    for name, endings in INCLUDE.items():
        for p in sorted((ROOT/name).iterdir()):
            if p.is_file() and not p.name.startswith('.') and p.suffix in endings:
                yield name+'/'+p.name, p
    yield 'art/'+TITLE+'.blend', ROOT/'build'/(TITLE+'.blend')

def main():
    DIST.mkdir(exist_ok=True)
    animated = ROOT/'build'/(TITLE+'.blend')
    if not animated.is_file():
        raise SystemExit('Missing Blender animation. Run npm run model and npm run animate first.')
    if (ROOT/'index.html').read_bytes() != (DIST/(TITLE+'.html')).read_bytes():
        raise SystemExit('Refresh the playable edition with npm run build first.')
    hashes = {}

    def put(name, data):
        if name in hashes:
            raise ValueError('Duplicate release entry '+name)
        entry = zipfile.ZipInfo(TITLE+'/'+name, (2026, 1, 1, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        mode = zipfile.ZIP_STORED if name.endswith(('.jpg','.png','.gz','.woff','.blend')) else zipfile.ZIP_DEFLATED
        z.writestr(entry, data, compress_type=mode, compresslevel=9)
        hashes[name] = sha256(data).hexdigest()

    tmp = DIST/(TITLE+'-Source.tmp')
    with zipfile.ZipFile(tmp, 'w') as z:
        for name, path in released():
            if path.is_symlink() or path.resolve() != path:
                raise ValueError('Expected a plain release file '+name)
            put(name, path.read_bytes())
        put('assets/hall.glb', gzip.decompress((ROOT/'assets/hall.glb.gz').read_bytes()))
        manifest = ''.join(f'{h}  {path}\n' for path,h in sorted(hashes.items()))
        put('CHECKSUMS.sha256', manifest.encode('utf-8'))
    with zipfile.ZipFile(tmp) as z:
        if len(hashes) != len(z.infolist()) or z.testzip() is not None:
            raise ValueError('Archive failed CRC or inventory test')
        for name, digest in hashes.items():
            if sha256(z.read(TITLE+'/'+name)).hexdigest() != digest:
                raise ValueError('Archive mismatch '+name)
    tmp.replace(TARGET)
    print(TARGET.name, len(hashes), 'files,', TARGET.stat().st_size, 'bytes')
    print(sha256(TARGET.read_bytes()).hexdigest(), TARGET.name)

if __name__ == '__main__':
    main()
