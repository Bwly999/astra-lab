"""Grade and encode the baked backgrounds. Source poses are retained in art/."""

from pathlib import Path
from PIL import Image
from finish import grade
import sys


def encode(src, dst, name):
    cover = name.startswith("cover")
    im = grade(src / (name + ".png"), sat=1.11 if cover else 1.16, contrast=1.03, mix=0.894)
    if cover:
        im = im.convert("RGB")
    else:
        im = im.resize((1496, 1331), Image.Resampling.LANCZOS)
        im.putalpha(im.getchannel("A").point(lambda n: round(n / 15) * 15))
    dst.mkdir(exist_ok=True, parents=True)
    im.save(dst / (name + ".webp"), quality=91 if cover else 87, method=6, alpha_quality=80)


if __name__ == "__main__":
    src, dst, *names = sys.argv[1:]
    for name in names:
        encode(Path(src), Path(dst), name)
