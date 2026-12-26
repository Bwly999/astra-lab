"""Prepare the optional Blender library without the writer's file-browser paths.
Run after art/observatory.py. Only standalone, NUL-terminated UI bookmarks
are replaced. Block lengths, geometry and all internal offsets stay fixed.
"""
from pathlib import Path
import re
import subprocess

root=Path(__file__).resolve().parents[1]
source=root/'work/observatory.blend'
dest=root/'art/observatory.blend'
data=subprocess.check_output(['zstd','-dc',source])
assert data.startswith(b'BLENDER')
initial=len(data)
for name in [str(Path.home()).encode(),str(root).encode()]:
    if len(name)>2:
        data=data.replace(name+b'\0',b'//'+b'\0'*(len(name)-1))
data=re.sub(rb'//(?:\.\./)+Desktop/\x00',lambda m:b'//'+b'\0'*(len(m[0])-2),data)
assert len(data)==initial
assert str(root).encode() not in data and str(Path.home()).encode() not in data
with dest.open('wb') as f:
    subprocess.run(['zstd','-q','-T1','-5','-c'],input=data,stdout=f,check=True)
print(dest.name,dest.stat().st_size,'bytes')
