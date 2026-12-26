"""Encode the high resolution, transparent Blender render for the dock and sky."""
from pathlib import Path
from PIL import Image

raw = Image.open("dist/comet.png").convert("RGBA")
assert raw.getbbox()[0] > 0 and raw.getbbox()[2] < raw.width, "Clipped nucleus"
raw.thumbnail((192, 192), Image.Resampling.LANCZOS)
raw.save("art/comet.webp", quality=91, method=6)
print("art/comet.webp", Path("art/comet.webp").stat().st_size, "bytes")
