"""Optional title and subtitle font subset. Supply the upstream OFL font
and its collection index (Simplified Chinese in the CJK collection is 2).
The shipped subset means the normal game build does not need fontTools.
"""
from fontTools import subset
from fontTools.ttLib import TTFont
from pathlib import Path
import sys,re
root=Path(__file__).resolve().parents[1]
font=TTFont(sys.argv[1],fontNumber=int(sys.argv[2]) if len(sys.argv)>2 else 2,recalcTimestamp=False)
text=''.join(p.read_text() for p in (root/'src').glob('*.js'))+(root/'tools'/'film.js').read_text()
glyphs=''.join(sorted(set(re.findall('[一-鿿，。·、！？「」——…]',text))))
options=subset.Options()
options.layout_features=[];options.name_IDs=[0,1,2,3,4,5,6,13,14]
sb=subset.Subsetter(options=options);sb.populate(text=glyphs);sb.subset(font)
for record in font['name'].names:
    if record.nameID in [1,3,4,6]:
        label={1:'Harbour Display',3:'Harbour Display 1.00',4:'Harbour Display Bold',6:'HarbourDisplay-Bold'}[record.nameID]
        record.string=label.encode(record.getEncoding())
font.flavor='woff'
font.save(root/'assets'/'harbour.woff')
print(len(glyphs),'display glyphs')
