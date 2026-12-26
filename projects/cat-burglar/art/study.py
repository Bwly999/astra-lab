"""Optional single-frame model check. Last argument is a PNG output path."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import box, camera, light, render, reset, setup, wood
import marmalade as cat

reset()
setup(samples=10, sky="fff6f1", strength=0.49, transparent=False)
camera((0, -0.3, 0.87), 4.2, (900, 700), 0.32, 0.29, lens=53, distance=5.4)
light("AREA", (-3, -4, 5), 348, "fff2df", 4)
light("AREA", (3, -2, 2), 82, "cde8ff", 3)
light("AREA", (1, 3, 3), 430, "ffcd89", 2)
box((0, 0, -0.24), (10, 12, 0.478), wood("aa5231", "d68646"), 0.12)
box((0, 4, 1), (12, 0.1, 9), "6eafa9")
cat.cat("reach", "smug", (-0.04, -0.105, 0.07))
render(sys.argv[-1])
