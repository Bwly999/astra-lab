"""Encode Blender's transparent turntable renders as small WebP files."""
from pathlib import Path
import argparse
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--only',type=str,default='')
args=parser.parse_args()
out=ROOT/'assets'/'items'
out.mkdir(exist_ok=True,parents=True)
count=0
total=0
for index in (map(int,args.only.split(',')) if args.only else range(16)):
    for view in range(12):
        filename=f'{index:02d}-{view}'
        src=ROOT/'work'/'frames'/(filename+'.png')
        dest=out/(filename+'.webp')
        with Image.open(src) as im:
            assert im.mode=='RGBA', src
            x0,y0,x1,y1=im.getbbox()
            assert 0<x0<x1<im.width and 0<y0<y1<im.height, f'clipped silhouette: {src}'
            im.save(dest,format='WEBP',quality=88 if view==0 else 79,method=5)
        count+=1
        total+=dest.stat().st_size
print(f'{count} WebP sprites, {total:,} bytes')
