"""Raster inspection of an office-rendered PDF, one contact sheet per 12 slides."""
import sys
from pathlib import Path

import subprocess
from PIL import Image

pdf = Path(sys.argv[1])
subprocess.run(["pdftoppm", "-r", "108", "-png", str(pdf), str(pdf.parent / "office")], check=True)
images = sorted(pdf.parent.glob("office-*.png"))
for start in range(0, len(images), 12):
    pages = min(12, len(images) - start)
    cols = 3 if pages > 4 else 2
    board = Image.new("RGB", (cols*492+12, ((pages+cols-1)//cols)*282+12), "#ccd1d3")
    for i in range(pages):
        slide = Image.open(images[start+i])
        board.paste(slide.resize((480, 270), Image.Resampling.LANCZOS),
                    (12+i%cols*492, 12+i//cols*282))
    board.save(pdf.parent / f"contact-{1+start//12}.png")
