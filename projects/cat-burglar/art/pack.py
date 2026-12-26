"""Build trimmed, mip-safe animation atlases and offsets in world units."""

import sys
import json
from pathlib import Path
from PIL import Image
from finish import grade


def bake(root, dst, name, px=109):
    src = root / name
    sprites = []
    for row in (src / "parts.tsv").read_text().splitlines():
        asset, n, span, z = row.split("\t")
        span, z = float(span), float(z)
        for i in range(int(n)):
            im = grade(src / f"{asset}_{i}.png", sat=1.12, mix=0.81)
            size = round(span * px)
            im = im.resize((size, size), Image.Resampling.LANCZOS)
            im.putalpha(im.getchannel("A").point(lambda q: round(q / 17) * 17))
            x, y, r, b = im.getchannel("A").getbbox()
            if min(x, y, size - r, size - b) < 1:
                print("Check bounds", asset, i, (x, y, r, b), size)
            img = im.crop((x, y, r, b))
            sprites.append((asset, i, img, x - size / 2, y - size / 2, z))
    sprites.sort(key=lambda s: -s[2].height)
    w = 1024 if name != "toys" else 640
    atlas = Image.new("RGBA", (w, 4096))
    x = y = 2
    bot = 0
    meta = {}
    for asset, i, im, dx, dy, z in sprites:
        if x + im.width + 2 > w:
            x = 2
            y = bot + 4
        atlas.paste(im, (x, y))
        bot = max(bot, y + im.height)
        meta.setdefault(asset, {})[i] = [x, y, *im.size, dx, dy, z]
        x += im.width + 4
    assert bot <= 4094
    atlas = atlas.crop((0, 0, w, bot + 2))
    out = {a: [frames[i] for i in range(len(frames))] for a, frames in meta.items()}
    print(name, atlas.size)
    dst.mkdir(parents=True, exist_ok=True)
    atlas.save(dst / (name + ".webp"), quality=84, method=5, alpha_quality=75, exact=False)
    (dst / (name + ".json")).write_text(
        json.dumps({"px": px, "frames": out}, separators=(",", ":"), sort_keys=True) + "\n"
    )


if __name__ == "__main__":
    folder, assets, *parts = sys.argv[1:]
    for part in parts or ["toys", "cat", "tao"]:
        bake(Path(folder), Path(assets), part, 122 if part == "toys" else (88 if part == "cat" else 76))
