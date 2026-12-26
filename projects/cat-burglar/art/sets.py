"""A few small windows into the household's everyday life."""

import random
from math import cos, pi, sin, tau
from studio import box, cyl, end, fabric, group, hoop, light, mat, mesh, oval, profile, stick, tube, wood
import toys
from interior import (
    CORAL,
    DARK,
    GOLD,
    INK,
    IVORY,
    MAPLE,
    OAK,
    SAGE,
    TEAL,
    books,
    cabinet,
    choice,
    lightstand,
    picture,
    pot,
    rnd,
    round_clock,
    rug,
    sofa,
    window,
)


def kettle(pos, col=CORAL, scale=1):
    group(pos, scale=scale)
    oval((0, 0, 0.259), (0.336, 0.336, 0.265), mat(col, 0.33), exp=0.819)
    cyl((0, 0, 0.487), 0.221, 0.065, mat(IVORY, 0.31))
    oval((0, 0, 0.56), 0.064, DARK)
    tube(
        [(-0.231, 0, 0.388), (-0.293, 0, 0.637), (0, 0, 0.844), (0.293, 0, 0.644), (0.23, 0, 0.388)],
        0.036,
        DARK,
    )
    tube(
        [(0.18, -0.056, 0.206), (0.375, -0.085, 0.282), (0.523, -0.073, 0.522)],
        0.11,
        col,
        [1.19, 0.824, 0.609],
    )
    end()


def pan(pos, turn=0, c="497576", scale=1):
    group(pos, (0, 0, turn), scale)
    profile(
        (0, 0, 0),
        [(0.013, 0.28), (0.033, 0.314), (0.113, 0.401), (0.172, 0.422), (0.16, 0.38), (0.056, 0.264)],
        mat(c, 0.379),
        b=0.012,
    )
    stick((0, 0.337, 0.119), (0, 0.951, 0.251), 0.062, DARK)
    end()


def jars(pos, n=3, rot=0):
    group(pos, (0, 0, rot))
    for i in range(n):
        x = 0.322 * i
        h = 0.293 + rnd() * 0.186
        cyl((x, 0, h / 2), 0.132, h, choice([IVORY, "509e84", "ffa53b", CORAL]), 0.035)
        cyl((x, 0, h), 0.124, 0.053, DARK, 0.011)
        box((x, -0.134, h * 0.52), (0.138, 0.017, 0.125), IVORY, 0.008)
        box((x, -0.147, h * 0.52), (0.079, 0.011, 0.021), TEAL, 0.003)
    end()


def kitchen():
    pistachio = "76b9a6"
    cream = "fff1c6"
    # An L-shaped kitchen with a mint enamel range and its exhaust hood.
    for i in range(21):
        for j in range(3):
            box(
                ((i - 10) * 0.447, 4.167, 1.45 + 0.403 * j),
                (0.438, 0.075, 0.394),
                ["b3dece", "d6eecb", "9fd7c4"][(i + j) % 3],
                0.023,
            )
    cabinet((0.028, 3.692, 0), 8.983, 1.336, 0.894, pistachio, n=8)
    box((0, 3.679, 1.354), (9.046, 0.992, 0.109), cream, 0.032)
    for x in (-2.95, -0.71):
        box((x, 3.916, 2.892), (2.114, 0.509, 1.13), wood("c88f61", "dfa46b"), 0.053)
        for s in (-1, 1):
            box((x + s * 0.509, 3.639, 2.911), (0.999, 0.122, 1.048), cream, 0.04)
            oval((x + s * 0.156, 3.552, 2.627), 0.058, GOLD)
    stick((-3.434, 3.814, 2.231), (-1.377, 3.814, 2.231), 0.025, DARK)
    for i in range(3):
        x = -3.198 + i * 0.269
        hoop((x, 3.774, 2.213), 0.061, 0.014, "926132", (pi / 2, 0, 0))
        stick((x, 3.747, 2.198), (x, 3.747, 1.936), 0.022, DARK)
        oval((x, 3.74, 1.877), (0.069, 0.047, 0.102), choice([OAK, GOLD, TEAL]))
    picture((3.819, 4.06, 2.541), 1.313, 1.329, style=1, c="2c8b83")
    box((1.787, 4.017, 2.959), (1.15, 0.356, 0.922), "ffebc7", 0.067)
    box((1.787, 3.813, 2.65), (1.797, 0.795, 0.299), "3b7f77", 0.077)
    for i in range(3):
        oval((2.08 + i * 0.176, 3.408, 2.638), 0.041, IVORY)
    light("POINT", (1.849, 3.61, 2.348), 21, "ffb353", 0.282)
    box((1.789, 3.686, 1.422), (1.857, 0.889, 0.065), INK, 0.027)
    for s in (-1, 1):
        hoop((1.78 + s * 0.439, 3.69, 1.454), 0.305, 0.028, "b1ac8c")
    cyl((1.352, 3.68, 1.685), 0.306, 0.445, "e75a39", 0.079)
    cyl((1.352, 3.68, 1.93), 0.312, 0.062, IVORY, 0.024)
    oval((1.352, 3.68, 2.015), 0.065, DARK)
    for s in (-1, 1):
        box((1.352 + 0.33 * s, 3.68, 1.793), (0.173, 0.115, 0.084), INK, 0.04)
    pan((2.177, 3.64, 1.46), -1.012, "448584", 0.71)
    kettle((-0.081, 3.636, 1.407), "f2ac24", 0.78)
    pot((4.023, 3.752, 1.409), 0.627, TEAL)
    jars((-0.98, 3.641, 1.411), 2)
    # Basin and faucet.
    box((-2.347, 3.626, 1.414), (1.709, 0.779, 0.061), "7bafae", 0.041)
    box((-2.347, 3.627, 1.446), (1.429, 0.594, 0.041), "418583", 0.021)
    tube(
        [(-2.416, 3.979, 1.444), (-2.416, 3.979, 1.953), (-2.416, 3.659, 2.043), (-2.416, 3.6, 1.911)],
        0.046,
        mat("abc1ba", 0.28, 0.49),
    )
    # Fridge
    group((-4.023, 1.931, 0), (0, 0, pi / 2))
    box((0, 0, 1.479), (1.693, 1.259, 2.948), "2a867d", 0.163, seg=6)
    for z, h in [(0.994, 1.749), (2.377, 0.912)]:
        box((0, -0.623, z), (1.619, 0.25, h), "7ccbb4", 0.123, seg=6)
        box((-0.58, -0.782, z + 0.153 if z < 1 else z), (0.083, 0.106, 0.426), IVORY, 0.041)
    for x, z, c in [(-0.228, 2.269, "e2bd62"), (0.244, 1.403, "ee966c")]:
        box((x, -0.779, z), (0.418, 0.031, 0.461), IVORY, 0.013, (0, -x, 0))
        oval((x, -0.827, z + 0.192), 0.074, c)
        for k in range(3):
            box((x, -0.809, z - 0.136 + k * 0.074), (0.23, 0.016, 0.018), c, 0.007, (0, -x, 0))
    end()
    window((-4.765, -1.073, 2.447), 2.338, 1.507, pi / 2, curtain="f88446")
    cabinet((-4.095, -1.262, 0), 3.283, 1.428, 1.041, pistachio, pi / 2, n=3)
    jars((-4.017, -1.281, 1.429), 3, pi / 2)
    pot((-4.046, -2.414, 1.43), 0.621, IVORY, 1)
    # Ridged fruit hamper.
    group((-3.923, -3.558, 0))
    profile((0, 0, 0.089), [(-0.084, 0.37), (0.434, 0.452), (0.451, 0.361), (0.193, 0.329)], OAK, b=0.026)
    for i in range(4):
        hoop((0, 0, 0.153 + i * 0.107), 0.411 + 0.014 * i, 0.027, MAPLE)
    for i in range(7):
        oval(
            (0.23 * cos(tau * i / 6), 0.23 * sin(tau * i / 6), 0.471 + i * 0.021),
            0.169,
            choice([GOLD, CORAL, SAGE]),
        )
    oval((0, 0, 0.714), 0.167, "e94b32")
    end()
    rug((-0.57, -0.41, 0), 4.231, 3.721, "f9dc8b", "d27144", "garden")


def globe(pos):
    group(pos)
    cyl((0, 0, 0.081), 0.287, 0.156, DARK, 0.037)
    cyl((0, 0, 0.224), 0.061, 0.311, GOLD, 0.015)
    group((0, 0, 0.688), (0, -0.352, 0))
    hoop((0, 0, 0), 0.469, 0.031, GOLD, (pi / 2, 0, 0))
    oval((0, 0, 0), 0.416, "449cb8", n=44)
    for i in range(10):
        a = i * 2.39
        group(rot=(random.uniform(-0.91, 0.91), 0, a))
        oval((0, -0.391, 0), (0.118 + rnd() * 0.103, 0.048, 0.108 + rnd() * 0.083), "9bc165")
        end()
    hoop((0, 0, 0), 0.418, 0.012, "85d2df")
    end()
    end()


def bookcase(pos, w, h, rot=0, columns=3, rows=4):
    group(pos, (0, 0, rot))
    panel = wood("8f4a2c", "b4673b")
    box((0, 0.34, h / 2), (w, 0.133, h), "5a3831", 0.034)
    for j in range(rows + 1):
        z = 0.087 + j * (h - 0.18) / rows
        box((0, 0, z), (w, 0.814, 0.142), panel, 0.026)
        if j == rows:
            continue
        for i in range(columns):
            span = (w - 0.133) / columns
            x = -w * 0.5 + 0.066 + span * (i + 0.5)
            if (i + 2 * j) % 6 == 2:
                books((x, -0.079, z + 0.069), 3, 0.919, True, 0.033)
            elif (i + 3 * j) % 7 == 3:
                box((x, 0, z + 0.286), (span - 0.223, 0.645, 0.419), choice([SAGE, TEAL, CORAL]), 0.022)
                box((x, -0.328, z + 0.295), (0.265, 0.029, 0.134), IVORY, 0.013)
                box((x, -0.343, z + 0.295), (0.161, 0.021, 0.032), DARK, 0.008)
            elif (i + j) % 7 == 4:
                pot((x, -0.069, z + 0.069), 0.454, IVORY)
            else:
                books((x - span * 0.5 + 0.104, -0.088, z + 0.072), int((span - 0.158) / 0.194), 0.876)
    for i in range(columns + 1):
        x = (i / columns - 0.5) * (w - 0.134)
        box((x, 0, h / 2), (0.127, 0.81, h), panel, 0.021)
    end()


def studio():
    bookcase((-4.163, -1.377, 0), 5.26, 3.342, pi * 0.5, 4)
    bookcase((-2.143, 3.653, 0), 4.246, 3.338, columns=3)
    window((-4.774, 2.39, 2.232), 1.839, 1.872, pi / 2, curtain="598578")
    window((1.943, 4.311, 2.351), 2.926, 1.64)
    cabinet((2.257, 3.728, 0), 4.215, 1.147, 0.853, "b2613e", n=3, drawers=True)
    globe((3.668, 3.621, 1.148))
    books((2.31, 3.668, 1.156), 3, 1.19, True)
    pot((0.658, 3.594, 1.151), 0.705, IVORY, 1)
    round_clock((4.116, 4.06, 2.963), c="bc753e")
    lightstand((-3.665, 2.44, 0), 2.646, "ffc45c")
    # A compass rose woven into a teal rug.
    rug((0.214, -0.369, 0), 5.897, 4.696, "4d8e88", "d7ba7e", "plain")
    for i in range(8):
        group((0, -0.295, 0.074), (0, 0, i * pi / 4))
        vtx = [(-0.162, 0, 0), (0, -1.73 if i % 2 == 0 else -1.15, 0), (0.162, 0, 0), (0, 0, 0)]
        mesh((0, 0, 0.001), vtx, [(0, 1, 2, 3)], "cfa673")
        end()
    cyl((0, -0.295, 0.092), 0.283, 0.034, "d7ba7e", 0.007)
    cyl((0, -0.295, 0.114), 0.2, 0.028, "40756b", 0.006)
    hoop((0, -0.295, 0.079), 1.181, 0.023, "d7ba7e")
    hoop((0, -0.295, 0.079), 1.297, 0.01, "d7ba7e")
    for j in range(18):
        s = j * pi / 9
        oval((1.418 * cos(s), -0.295 + 1.418 * sin(s), 0.077), (0.037, 0.037, 0.009), "edd38c", n=10)


def wall_stars(pos, w, h, rot=0, n=25):
    group(pos, (0, 0, rot))
    for k in range(n):
        x = (rnd() - 0.5) * w
        z = (rnd() - 0.5) * h
        size = 0.072 + rnd() * 0.126
        group((x, 0, z), (pi / 2, 0, rnd() * 0.441), size)
        toys.star(mat("ffe574", emit=0.9), False)
        end()
    end()


def bedroom():
    window((0.453, 4.276, 2.232), 3.716, 2.147, night=True, curtain="796ab7")
    box((-1.63, 1.246, 0.818), (2.742, 0.183, 1.027), "c88993", 0.086, seg=5)
    box((-1.63, 1.172, 1.018), (2.502, 0.199, 0.522), "ebafb2", 0.094, seg=6)
    for x in (-2.352, -1.63, -0.903):
        oval((x, 1.066, 1.041), (0.048, 0.025, 0.048), "fff1d0")
    wall_stars((-4.558, 0.143, 2.45), 7.346, 1.773, pi / 2, 29)
    wall_stars((3.662, 4.092, 2.381), 1.717, 1.823, n=14)
    cabinet((0.477, 3.771, 0), 4.928, 0.869, 0.795, "c8869a", n=4)
    books((-0.818, 3.661, 0.876), 3, 0.841, True)
    pot((2.357, 3.647, 0.871), 0.694, "efb877")
    oval((0.648, 3.734, 1.146), 0.281, mat("ffcd68", emit=2.632))
    light("POINT", (0.648, 3.419, 1.197), 29, "ff9145", 0.345)
    pot((3.836, 3.471, 0), 1.021, "c57baa", 2)
    lightstand((-2.631, 3.584, 0), 2.289, "ffad78")
    # Wardrobe with a moon inlay.
    group((-4.045, 1.678, 0), (0, 0, pi / 2))
    box((0, 0, 1.553), (2.761, 1.17, 3.077), "887493", 0.135, seg=6)
    for s in (-1, 1):
        box((s * 0.658, -0.569, 1.6), (1.278, 0.226, 2.698), "f4c1ae", 0.116, seg=5)
        box((s * 0.659, -0.683, 1.606), (1.022, 0.073, 2.418), "d994a3", 0.031)
        oval((s * 0.15, -0.734, 1.586), 0.087, mat(GOLD, emit=0.089))
    end()
    cabinet((-4.032, -1.218, 0), 2.258, 1.107, 1.123, "f8be96", pi / 2, 2, True)
    group((-4.371, -1.275, 1.194), (0, 0, pi / 2))
    cyl((0, 0, 0.857), 0.787, 0.114, "fabb75", 0.033, (pi / 2, 0, 0), n=64)
    cyl((0, -0.069, 0.857), 0.671, 0.034, "bdbfe0", 0.013, (pi / 2, 0, 0), n=56)
    for i in range(11):
        a = tau * i / 11
        oval((0.732 * cos(a), -0.091, 0.857 + 0.732 * sin(a)), 0.044, mat("ffe5b5", emit=1.973))
    for i in (-1, 1):
        box(
            (i * 0.067, -0.116, 0.857),
            (0.076 if i > 0 else 0.037, 0.013, 1.09),
            "efe0ea",
            0.006,
            (0, 0.538, 0),
        )
    end()
    jars((-3.792, -2.012, 1.112), 2, pi / 2)
    group((-3.687, -3.136, 0.03), (0.053, 0, 0.117), 1.368)
    toys.bunny()
    end()
    # Low circular braided mat with rings across the moonlit floor.
    cyl((0.269, -0.521, 0.031), 2.699, 0.061, fabric("bd95cb"), 0.022, n=80)
    for i in range(5):
        hoop((0.269, -0.521, 0.063), 2.086 + i * 0.113, 0.024, "e0b7d6" if i % 2 else "ffdfab", n=48)
    for i in range(18):
        a = i * pi / 9
        group((0.264 + 1.817 * cos(a), -0.522 + 1.817 * sin(a), 0.064), (0, 0, a), 0.16)
        toys.star("ffe694", False)
        end()
    light("AREA", (-2.62, -2.62, 3.71), 143, "ffc8ae", 1.744)
    light("POINT", (3.348, 1.88, 2.043), 84, "a396ff", 0.564)


def vine(pos, len_, a=0):
    group(pos, (0, 0, a))
    path = []
    for i in range(14):
        t = i / 13
        x = 0.079 * sin(t * 9)
        y = -0.094 * cos(t * 7)
        z = -t * len_
        path.append((x, y, z))
        s = 1 if i % 2 else -1
        oval(
            (x + 0.094 * s, y, z),
            (0.131, 0.043, 0.081),
            choice(["4ca66d", "297e56", "7ac659"]),
            (0, s * 0.561, s * 0.177),
        )
    tube(path, 0.021, "508650")
    end()


def watering(pos, turn=0, c=TEAL):
    group(pos, (0, 0, turn))
    profile(
        (0, 0, 0),
        [(0.014, 0.316), (0.067, 0.349), (0.47, 0.344), (0.503, 0.299), (0.498, 0.243), (0.437, 0.237)],
        mat(c, 0.357),
        b=0.017,
    )
    tube([(-0.178, 0, 0.358), (-0.566, 0, 0.566), (-0.795, 0, 0.746)], 0.071, c, [1.571, 1.05, 0.721])
    stick((-0.798, 0, 0.754), (-0.871, 0, 0.819), 0.064, IVORY, 0.15)
    hoop((0.333, 0, 0.32), 0.24, 0.054, c, (pi / 2, 0, 0))
    tube([(-0.287, 0, 0.496), (-0.167, 0, 0.717), (0.196, 0, 0.708), (0.329, 0, 0.441)], 0.043, c)
    end()


def garden():
    # Panes of greenhouse glass, staggered trellises and two tiers of pots.
    for k in (-1, 1):
        window((k * 2.128, 4.297, 2.098), 3.917, 2.372)
        window((-4.766, k * 1.973, 2.108), 3.351, 2.351, pi * 0.5)
    for i in range(5):
        group((-4.106, -3.181 + i * 1.468, 0), (0, 0, pi / 2))
        cyl((0, 0, 0.09), 0.419, 0.177, OAK, 0.026)
        pot(
            (0, 0, 0.163),
            0.989 if i % 2 == 0 else 0.917,
            choice([IVORY, "e97b45", "eeae65"]),
            2 if i % 2 == 0 else 1,
        )
        end()
    # Hanging planters.
    for i in range(3):
        x = -3.236 + i * 3.014
        z = 2.082 if i != 1 else 2.275
        for s in (-1, 1):
            stick((x + s * 0.166, 3.525, z + 0.14), (x, 3.61, 3.495), 0.015, DARK, n=8)
        box((x, 3.914, 3.427), (0.137, 0.897, 0.127), OAK, 0.029)
        pot((x, 3.542, z), 0.627, "ffae68")
        vine((x + 0.134, 3.384, z + 0.216), 0.742, 0.074)
        vine((x - 0.092, 3.406, z + 0.195), 0.487, 0.133)
    cabinet((0.348, 3.677, 0), 5.229, 0.883, 0.874, "7c9f68", n=5)
    for i in range(3):
        pot(
            (-1.801 + i * 1.189, 3.692, 0.884),
            0.74 if i != 2 else 0.911,
            choice([IVORY, OAK, CORAL]),
            (i + 1) % 2,
        )
    watering((2.21, 3.615, 0.888), 0.022, "f78f28")
    pot((3.862, 3.503, 0), 1.009, "ed8246", 2)
    pot((-3.337, 3.704, 0), 1.131, "de7943", 2)
    vine((-4.167, -3.821, 3.521), 1.616, pi / 2)
    vine((-4.286, -2.523, 3.454), 0.992, 0.95)
    vine((4.421, 4.02, 3.499), 1.682)
    for i in (0, 1):
        vine((-4.289, -0.716 + i * 0.36, 3.429), 1.469 + i * 0.313, 1.14)
    # Door mat and a few scattered petals.
    rug((0.336, -2.998, 0), 2.038, 1.52, "8eae57", "346b50", "plain")
    for j in range(37):
        x = random.uniform(-3.54, 4.31)
        y = random.uniform(-3.95, 2.58)
        oval(
            (x, y, 0.011),
            (0.102, 0.051, 0.009),
            choice(["edd985", "95a946", "65884a", "ee9647"]),
            (0, 0, rnd() * pi),
        )
    light("AREA", (-1.4, 2.845, 5.34), 244, "fffcce", 3.126)


def vinyl(pos, rot=0, r=0.53, col="ee555e"):
    group(pos, (0, 0, rot), r / 0.5)
    cyl((0, 0, 0), 0.5, 0.061, "282c49", 0.015, (pi / 2, 0, 0), n=64)
    for k in range(4):
        hoop((0, -0.033, 0), 0.271 + 0.063 * k, 0.005, "656079", (pi / 2, 0, 0))
    cyl((0, -0.035, 0), 0.175, 0.024, col, 0.009, (pi / 2, 0, 0), n=32)
    oval((0, -0.052, 0), 0.032, IVORY)
    end()


def speaker(pos, rot=0):
    group(pos, (0, 0, rot))
    box((0, 0, 0.954), (0.993, 0.888, 1.88), wood("6c3c44", "9e5747", 2), 0.108)
    box((0, -0.422, 0.954), (0.863, 0.081, 1.711), "302940", 0.038)
    for h, r in ((0.62, 0.35), (1.382, 0.254)):
        hoop((0, -0.465, h), r, 0.032, GOLD, (pi / 2, 0, 0))
        cyl((0, -0.483, h), r - 0.034, 0.086, "554964", 0.023, (pi / 2, 0, 0))
        oval((0, -0.552, h), (r * 0.53, 0.134, r * 0.53), "282239")
    end()


def garland(pos, length, rot=0, bulbs=True):
    group(pos, (0, 0, rot))

    def p(t):
        return ((t - 0.5) * length, -0.08, -0.581 * abs(sin(2 * pi * t)))

    tube([p(i / 24) for i in range(25)], 0.021, "4e3451" if bulbs else IVORY)
    colors = ["ffbd34", "ee595b", "55cabb", "f88d52", "fae488"]
    for i in range(18):
        x, y, z = p((i + 0.5) / 18)
        c = colors[i % 5]
        if bulbs:
            cyl((x, y, z - 0.039), 0.043, 0.091, "392a37")
            oval((x, y, z - 0.156), (0.087, 0.087, 0.122), mat(c, emit=1.95))
            if i % 4 == 1:
                light("POINT", (x, -0.253, z - 0.195), 7, c, 0.119)
        else:
            mesh((x, y, z), [(-0.163, 0, 0), (0.163, 0, 0), (0, 0, -0.281)], [(0, 2, 1)], c, smooth=False)
    end()


def party():
    for s in (-1, 1):
        speaker((s * 3.682, 3.593, 0))
        vinyl((s * 2.668, 4.057, 2.138), r=0.446, col=TEAL if s < 0 else CORAL)
        vinyl((s * 3.62, 4.057, 2.461), r=0.337, col=GOLD)
    window((0, 4.288, 2.308), 3.798, 1.643, night=True)
    garland((0, 3.868, 3.461), 9.13)
    garland((-4.248, 0.041, 3.42), 8.14, pi / 2)
    garland((-4.33, -0.017, 2.671), 8.179, pi / 2, False)
    cabinet((0, 3.68, 0), 5.588, 1.134, 0.936, "7d5473", n=4)
    for s in (-1, 1):
        group((s * 1.634, 3.681, 1.191))
        box((0, 0, 0), (1.359, 0.811, 0.142), "262445", 0.04)
        group((-0.181, 0, 0.114), (-pi / 2, 0, 0))
        vinyl((0, 0, 0), r=0.383, col=GOLD)
        end()
        stick((0.519, 0.243, 0.141), (0.099, -0.036, 0.183), 0.044, IVORY)
        end()
    for i in range(4):
        for j in range(3):
            box(
                (-0.311 + 0.213 * i, 3.367 + 0.212 * j, 1.164),
                (0.136, 0.144, 0.061),
                mat(choice([GOLD, CORAL, TEAL]), emit=0.512),
                0.019,
            )
    sofa((-3.974, 0.738, 0), pi / 2, 3.337, "8c5798", "ffaf2a")
    for i in range(4):
        group((-3.76, -1.751 - 0.557 * i, 0.012), (0, 0, rnd()), 0.782 + 0.166 * i)
        toys.gift()
        end()
    # Helium balloons on short strings.
    for i in range(4):
        x = -3.808 + i * 0.111
        y = -2.914 + i * 0.537
        z = 2.06 + 0.341 * sin(i * 2.94 + 0.8)
        c = ["faa915", "ed4954", "38c5be", "e086c0"][i]
        tube([(-3.741, -2.42, 0.746), (x - 0.077, y + 0.077, 1.112), (x, y, z - 0.36)], 0.011, "ffe1be")
        oval(
            (x, y, z),
            (0.349, 0.359, 0.458),
            mat(c, 0.28),
            reshape=lambda x, y, z: (x * (1 + 0.123 * z), y * (1 + 0.123 * z), z),
        )
        cyl((x, y, z - 0.456), 0.068, 0.103, c, 0.016, r2=0.029)
    rug((0.502, -0.146, 0), 6.171, 4.816, "705e9e", "c5a8ce", "lines")
    for i in range(99):
        x, y = rnd() * 7.84 - 3.699, rnd() * 7.19 - 3.869
        box(
            (x, y, 0.079),
            (0.042, 0.101, 0.014),
            choice(["ffba2f", "ee616b", "7fdfca", "edc8ff"]),
            0.005,
            (0, 0, rnd() * pi),
        )
    light("POINT", (3.36, 2.003, 2.964), 174, "ff7674", 0.897)
    light("POINT", (-2.68, -1.646, 2.272), 108, "795aff", 0.844)
