"""Two camera compositions of the same original living-room close-up."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import box, camera, end, group, light, render, reset, setup, tube, wood
import toys
from interior import DARK, TEAL, books, legs, lightstand, picture, pot, rounded, sofa, window
import marmalade


def compose(vertical, out, px, samples):
    reset(712)
    setup(samples=samples, sky="fff4e1", strength=0.339, transparent=False)
    aspect = 1000 / 1870 if vertical else 1.68
    pixels = (round(px * aspect), px) if vertical else (px, round(px / aspect))
    target = (0.023, -0.31, 0.787) if vertical else (-0.788, -0.31, 0.909)
    cam = camera(target, 7, pixels, 0.273, 0.199, lens=51.6, distance=8.28, dof=0.269)
    cam.data.dof.focus_distance = 7.412 if vertical else 7.531
    # Woodgrain table with a bound edge and a loose strand of yarn.
    rounded(-0.585, 0.502, -0.117, 7.65, 3.901, 0.236, 0.264, 0.049, wood("ca783d", "e1a163", 0, 1.31))
    rounded(-0.585, 0.502, -0.089, 7.666, 3.909, 0.029, 0.267, 0.008, "fbbe76")
    rounded(-0.585, 0.509, -0.411, 7.298, 3.681, 0.354, 0.226, 0.031, wood("894125", "ac5a32"))
    group((-0.585, 0.504, -1.4))
    legs(7.1, 3.456, 1.3, "a05435", 0.184)
    end()
    # Main action.
    group((0.566, 0, 0), (0, 0, -0.024), 1.037)
    marmalade.cat("reach", "smug", (-0.019, -0.126, -0.041), 0.091)
    end()
    group((-0.535 if vertical else -0.642, -1.406, 0.045), (-0.157, -0.361, -0.208), 0.788)
    toys.duck()
    end()
    group((1.689, -0.995, 0), (0, 0, -0.614), 1.176)
    toys.yarn("e63250", "a42647")
    end()
    tube(
        [
            (1.753, -1.201, 0.109),
            (1.483, -1.25, 0.041),
            (1.068, -1.302, 0.027),
            (0.894, -1.378, 0.018),
            (0.862, -1.47, -0.041),
            (0.893, -1.551, -0.281),
            (1.131, -1.562, -0.526),
            (1.243, -1.552, -0.437),
            (1.046, -1.578, -0.425),
            (0.821, -1.562, -0.689),
            (0.982, -1.625, -1.266),
        ],
        0.02,
        "de2242",
    )
    books((2.31, 0.352, 0), 4, 1.735, True, -0.184)
    group((2.258, 0.435, 1.035), (0, 0, -0.349), 0.643)
    toys.paper()
    end()
    # Background furniture placed a few units behind the action.
    box((0, 5.433, 2), (29, 0.156, 13), "69b3a9")
    box((0, 0, -1.472), (27, 23, 0.138), "b8774c")
    group((0.811, 3.416, -1.39), scale=1.554)
    sofa((0, 0, 0), 0, 4.07, "eb6a38", "f8bb48")
    end()
    window((-3.292, 5.39, 1.557), 5.439, 4.885, curtain="ffaf43")
    picture((0.925, 5.27, 2.611), 1.929, 2.254, style=0)
    picture((3.319, 5.27, 3.006), 1.61, 1.582, style=2, c=DARK)
    pot((3.62, 2.051, -1.41), 1.942, "ef9d47", 2)
    pot((-3.71, 3.12, -1.413), 1.649, TEAL, 2)
    lightstand((-1.746, 3.941, -1.487), 3.03, "ffe0ac")
    # Window, warm bounce, rim and fill.
    light("AREA", (-3.616, -4.235, 4.592), 315, "fff5e4", 3.779)
    light("AREA", (3.614, -2.692, 3.67), 152, "dceaff", 3.997)
    light("AREA", (2.03, 2.143, 3.331), 553, "ffce83", 3.09)
    light("AREA", (-3.682, 1.726, 4.83), 386, "ffe1ab", 3.92)
    light("SUN", (-4.981, 2.612, 5.68), 2.061, "ffdfb3", 0.083)
    render(out)


if __name__ == "__main__":
    vflag, path, px, smp = sys.argv[sys.argv.index("--") + 1 :]
    compose(bool(int(vflag)), Path(path).resolve(), int(px), int(smp))
