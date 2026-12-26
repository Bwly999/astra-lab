"""Create the deliverable using an explicit allowlist. Dependencies and caches stay local."""
from pathlib import Path
import hashlib, os, subprocess, zipfile
ROOT=Path(__file__).resolve().parents[1]
subprocess.run(['node','scripts/verify.js'],cwd=ROOT,check=True)
paths=[Path(name) for name in ('README.md','LICENSE','index.js','package.json','requirements-dev.txt','rift-v1.schema.json','.gitignore')]
for folder in ('src','scripts','web','research','tests','data','results','examples','preview'):
    for p in (ROOT/folder).rglob('*'):
        rel=p.relative_to(ROOT)
        if p.is_symlink() or not p.is_file():continue
        if any(t.startswith('.') or t in {'__pycache__','node_modules'} for t in rel.parts):continue
        if rel.suffix not in {'.js','.py','.html','.css','.md','.json','.csv','.svg','.sha256','.png'}:continue
        paths.append(rel)
for name in ['RIFT.html','RIFT-editable.pptx','RIFT-editable.svg','RIFT-report.pdf','RIFT-preview.png']:
    paths.append(Path('dist')/name)
paths.sort(key=str)
assert len(set(paths))==len(paths)
target=ROOT/'dist/RIFT-source.zip'
if target.exists():
    raise SystemExit('Move the existing ZIP before creating a new bundle.')
temp=target.with_suffix('.zip.tmp')
def add(z,relative,content):
    entry=zipfile.ZipInfo('astra-invention-lab/'+str(relative),(2026,12,26,0,0,0))
    entry.external_attr=0o100644<<16
    z.writestr(entry,content,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
with zipfile.ZipFile(temp,'w') as z:
    lines=[]
    for rel in paths:
        p=ROOT/rel
        assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(ROOT)
        body=p.read_bytes()
        lines.append(hashlib.sha256(body).hexdigest()+'  '+rel.as_posix())
        add(z,rel.as_posix(),body)
    add(z,'SHA256SUMS',('\n'.join(lines)+'\n').encode('utf-8'))
with zipfile.ZipFile(temp) as z:assert z.testzip() is None
os.replace(temp,target)
print('Packed',len(paths),'files plus checksums.',target.stat().st_size,'bytes')
