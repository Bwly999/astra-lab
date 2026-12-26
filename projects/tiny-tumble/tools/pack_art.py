"""Convert the three sources produced by Blender to compact RGBA WebP files."""

from PIL import Image, ImageFilter, ImageEnhance
from pathlib import Path

for name, width, radius, sat, quality in [
    ("duck", 268, 1.15, 1.31, 85),
    ("balloon", 192, 1.4, 1.24, 81),
    ("bay", 1760, 3.6, 1.24, 73),
]:
    src = Image.open(Path(".build", name + ".png")).convert("RGBA")
    size = (width, round(width * src.height / src.width))
    # Premultiply before filtering so the transparent edges stay clean.
    img = (
        src.convert("RGBa")
        .filter(ImageFilter.GaussianBlur(radius))
        .resize(size, Image.Resampling.LANCZOS)
        .convert("RGBA")
    )
    img = ImageEnhance.Color(img).enhance(sat)
    target = Path("assets", name + ".webp")
    img.save(target, quality=quality, method=6)
    print(target, target.stat().st_size)
