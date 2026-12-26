"""Optional: measure printed widths, with PIL and the system's Liberation fonts.
Only numerical measurements are emitted. This renderer ships no font files.
"""
import subprocess
from pathlib import Path

from PIL import ImageFont

rows = []
for family in ("Liberation Sans", "Liberation Serif"):
    for style in ("Regular", "Bold"):
        font_path = subprocess.check_output(
            ["fc-match", f"{family}:style={style}", "-f", "%{file}"], text=True
        )
        font = ImageFont.truetype(font_path, 1000)
        assert font.getname() == (family, style), font.getname()
        widths = [round(font.getlength(chr(i))) for i in range(32, 127)]
        rows.append(f"  {widths},")
Path("src/widths.mjs").write_text(
    "// Measured ASCII widths in 1/1000 em, see tools/metrics.py.\n"
    "export const widths = [\n" + "\n".join(rows) + "\n]\n"
)
