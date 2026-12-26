"""Optional regeneration of a caption-only font, under the SIL OFL 1.1.
Run after adding Chinese strings. The normal build only needs the prebuilt file.
"""

from pathlib import Path
import argparse
import hashlib
from fontTools import subset
from fontTools.ttLib import TTFont
from build import SRC, ASSETS

cli = argparse.ArgumentParser()
cli.add_argument(
    "collection", type=Path, nargs="?", default=Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc")
)
args = cli.parse_args()
codes = sorted(
    {
        ord(c)
        for p in SRC.iterdir()
        if p.suffix in {".mjs", ".html"}
        for c in p.read_text(encoding="utf8")
        if ord(c) > 256
    }
)
font = TTFont(args.collection, fontNumber=2, recalcTimestamp=False)
assert font["name"].getDebugName(1) == "Noto Sans CJK SC"
assert font["name"].getDebugName(2) == "Bold"
print("Input SHA256", hashlib.sha256(args.collection.read_bytes()).hexdigest())
options = subset.Options()
options.hinting = False
options.layout_features = []
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.recalc_timestamp = False
sub = subset.Subsetter(options=options)
sub.populate(unicodes=codes)
sub.subset(font)
missing = set(codes) - set(font.getBestCmap())
assert not missing, "".join(map(chr, missing))
for record in font["name"].names:
    new = {1: "Toy Bay SC", 3: "Toy Bay SC Caption Bold", 4: "Toy Bay SC Bold", 6: "ToyBaySC-Bold"}.get(
        record.nameID
    )
    if new:
        record.string = new.encode(record.getEncoding())
if "CFF " in font:
    data = font["CFF "].cff
    data.fontNames = ["ToyBaySC-Bold"]
    data.topDictIndex[0].FamilyName = "Toy Bay SC"
    data.topDictIndex[0].FullName = "Toy Bay SC Bold"
target = ASSETS / "toy-bay-sc.woff2"
font.flavor = "woff2"
font.save(target)
print("Glyphs requested", len(codes), "Bytes", target.stat().st_size)
