"""Optional. Recut the OFL type subsets on a host with the original faces.
The supplied WOFF2 assets are already sufficient for an offline build.
"""
from pathlib import Path
import argparse, re, logging
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'/'fonts'
OUT.mkdir(exist_ok=True,parents=True)
logging.getLogger('fontTools').setLevel(logging.ERROR)
source='\n'.join(f.read_text() for f in (ROOT/'src').glob('*.js'))
latin=''.join(chr(i) for i in range(32,127))+'·÷×–—Ø°›′´‘’“”'
cjk=''.join(sorted(set(re.findall('[\u3000-\u303f\u3400-\u9fff\uff01-\uff65]',source))))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--voyage', type=Path, required=True, help='Cormorant Garamond Italic TTF')
parser.add_argument('--measure', type=Path, required=True, help='DM Mono Regular TTF')
parser.add_argument('--tide', type=Path, required=True, help='Noto Serif CJK Regular TTC, SC at index 2')
parser.add_argument('--ofl', type=Path, required=True, help='Cormorant OFL text including attribution')
args = parser.parse_args()
def cut(file,number,letters,name):
    font=TTFont(file,fontNumber=number,recalcTimestamp=False)
    opts=subset.Options()
    opts.name_IDs=[0,1,2,3,4,5,6,13,14]
    opts.hinting=False
    opts.layout_features=['kern','liga']
    sub=subset.Subsetter(options=opts)
    sub.populate(text=letters)
    sub.subset(font)
    alias='LT '+name
    for row in font['name'].names:
        if row.nameID in (1,3,4,6):
            row.string=(alias.replace(' ','') if row.nameID==6 else alias).encode(row.getEncoding())
    font.flavor='woff2'
    target=OUT/(name.lower()+'.woff2')
    font.save(target)
    print(name,len(font.getBestCmap()),target.stat().st_size)
cut(args.voyage,0,latin,'Voyage')
cut(args.measure,0,latin,'Measure')
cut(args.tide,2,cjk,'Tide')
license_text=args.ofl.read_text()
credits="""Offline subsets, renamed for this edition

Noto Serif CJK SC / LT Tide
© 2017-2024 Adobe (http://www.adobe.com/).
Copyright 2010-2012 Google Corporation

DM Mono / LT Measure
Copyright 2020 The DM Mono Project Authors (https://www.github.com/googlefonts/dm-mono)

Cormorant Garamond Italic / LT Voyage
"""
(OUT/'OFL.txt').write_text(credits+'\n'.join(line.rstrip() for line in license_text.rstrip().splitlines())+'\n')
