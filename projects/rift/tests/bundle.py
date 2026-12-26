"""Replay the release from a temporary extraction and compare the generated files."""
from pathlib import Path, PurePosixPath
import hashlib,os,tempfile,subprocess,sys,zipfile,json
root=Path(__file__).resolve().parents[1]
tmp=root/'.test-runtime';tmp.mkdir(exist_ok=True)
source=root/'dist/RIFT-source.zip'
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
summary={'archive_sha256':hashfile(source),'bytes':source.stat().st_size,'commands':[]}
with tempfile.TemporaryDirectory(prefix='replay-',dir=tmp) as work:
    with zipfile.ZipFile(source) as z:
        assert z.testzip() is None
        names=z.namelist()
        assert len(set(names))==len(names)
        assert all(n.startswith('astra-invention-lab/') and '..' not in PurePosixPath(n).parts and '.test-runtime' not in n and 'node_modules' not in n for n in names)
        assert all((obj.external_attr>>16)&0o170000==0o100000 for obj in z.infolist())
        z.extractall(work)
    base=Path(work)/'astra-invention-lab'
    checks={line.split('  ',1)[1]:line.split('  ',1)[0] for line in (base/'SHA256SUMS').read_text().splitlines()}
    assert len(checks)+1==len(names)
    for name,digest in checks.items():
        assert hashfile(base/name)==digest==hashfile(root/name),name
    summary['verifiedFiles']=len(checks)
    print('Verified',len(checks),'archive payload files.',flush=True)
    def call(args,env=None):
        run=subprocess.run(args,cwd=base,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env=env,timeout=300)
        if run.returncode:
            print(run.stdout[-3500:])
            run.check_returncode()
        print('passed',' '.join(args),flush=True)
        summary['commands'].append(' '.join(args))
    for cmd in [['npm','test'],['npm','run','study'],['npm','run','build'],['node','scripts/report.js'],['node','scripts/verify.js']]:
        call(cmd)
    changed=[name for name,digest in checks.items() if hashfile(base/name)!=digest]
    assert not changed,changed
    summary['postBuildDifferences']=changed
    print('Rebuilt data, screen, study, SVG, PPTX, report HTML and offline HTML without byte changes.',flush=True)
    if '--no-browser' not in sys.argv:
        env=os.environ.copy()
        if (tmp/'chromium').exists():env['RIFT_CHROME']=str(tmp/'chromium')
        env.pop('RIFT_ENGINE',None)
        call([sys.executable,'tests/browser.py','390'],env=env)
        summary['mobileReplay']=True
(tmp/'bundle-audit.json').write_text(json.dumps(summary,indent=2)+'\n')
print('Archive verified',summary['archive_sha256'])
