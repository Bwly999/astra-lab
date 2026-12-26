"""Original miniature furniture and sets for the six rooms and the title shot."""

import math
import random
from math import cos, pi, sin, tau
from studio import (
    bead,
    box,
    cyl,
    end,
    fabric,
    finish,
    group,
    hoop,
    light,
    mat,
    mesh,
    oval,
    pow_s,
    profile,
    stick,
    tube,
    wood,
)
import toys

IVORY = "ffefd3"
WHITE = "fff9ed"
INK = "3d3240"
OAK = "c77b44"
MAPLE = "f4b56c"
DARK = "8a4930"
GOLD = "f6ac31"
TEAL = "158988"
CORAL = "ef5934"
SAGE = "749e79"
PALETTE = ["d04e3f", "efad37", "59abaa", "fcdec1", "157477", "477393", "f28657"]


def rnd():
    return random.random()


def choice(p=PALETTE):
    return random.choice(p)


def rounded(x, y, z, w, d, h, r, b, col, rot=(0, 0, 0)):
    """Tabletop with a generous corner radius and a separate edge roundover."""
    r = min(w * 0.499, d * 0.499, r)
    ring = []
    for k in range(4):
        a = k * pi / 2
        cx, cy = (
            (w * 0.5 - r) * math.copysign(1, cos(a + 0.3)),
            (d * 0.5 - r) * math.copysign(1, sin(a + 0.3)),
        )
        for j in range(9):
            t = a + pi / 2 * j / 8
            ring.append((cx + r * cos(t), cy + r * sin(t)))
    q = len(ring)
    vertices = [(u, v, s * h / 2) for s in (-1, 1) for u, v in ring]
    faces = [list(range(q))[::-1], list(range(q, q * 2))]
    for i in range(q):
        j = (i + 1) % q
        faces.append((i, j, j + q, i + q))
    return finish(mesh((x, y, z), vertices, faces, col, rot, smooth=False), b, 3)


def rug(pos, w, d, c, trim, detail="lines", angle=0):
    group(pos, (0, 0, angle))
    rounded(0, 0, 0.023, w, d, 0.055, 0.419, 0.018, fabric(c, 105))
    rounded(0, 0, 0.05, w - 0.146, d - 0.146, 0.024, 0.356, 0.01, fabric(trim))
    rounded(0, 0, 0.064, w - 0.219, d - 0.219, 0.017, 0.307, 0.007, fabric(c))
    for s in (-1, 1):
        for i in range(2):
            box(
                (s * (w * 0.5 - 0.26 - 0.13 * i), 0, 0.073),
                (0.062 / (i + 1), d - 0.53, 0.008),
                trim,
                0.003,
            )
        for i in range(int((d - 0.61) * 6)):
            y = -(d - 0.67) * 0.5 + i / 6
            stick(
                (s * (w * 0.5 - 0.039), y, 0.019),
                (s * (w * 0.5 + 0.127), y + 0.015, 0.016),
                0.021,
                trim,
                n=8,
            )
    if detail == "lines":
        for k in range(4):
            for j in range(3):
                x = (k - 1.5) * (w - 1.53) / 3
                y = (j - 1) * (d - 1.3) * 0.5
                box((x, y, 0.073), (0.153, 0.153, 0.009), trim, 0.003, (0, 0, pi * 0.25))
    elif detail == "garden":
        for i in range(8):
            group((0, 0, 0.075), (0, 0, i * pi / 4))
            oval((0.661, 0, 0), (0.498, 0.203, 0.008), trim)
            end()
    end()


def legs(w, d, h, c=DARK, r=0.079, splay=0.082):
    for sx in (-1, 1):
        for sy in (-1, 1):
            x = sx * (w / 2 - 0.17)
            y = sy * (d / 2 - 0.17)
            stick((x + sx * splay, y + sy * splay, 0.023), (x, y, h), r * 0.764, c, r * 1.22)
            if h > 0.58:
                cyl(
                    (x + sx * splay * 0.95, y + sy * splay * 0.95, 0.073),
                    r * 0.86,
                    0.108,
                    mat("e29641", 0.36, 0.45),
                )


def table(spec):
    x, y, w, d, h, kind = spec
    group((x, y, 0))
    walnut = wood("9d593a", "af6c42")
    maple = wood("dc9659", "ecaf6c")
    if kind in ("oak", "desk", "stool", "bench", "party", "potting"):
        col = maple if kind == "oak" else walnut
        apron = walnut
        lc = DARK
        if kind == "party":
            col, apron, lc = "cd6061", "fcc06b", "5d4173"
        elif kind == "potting":
            col, apron, lc = maple, "99b375", "54856b"
        elif kind == "stool":
            col, apron, lc = maple, "e0923b", "368983"
        elif kind == "bench":
            col, apron, lc = "399893", "ffb242", "563b65"
        legs(w - 0.14, d - 0.14, h - 0.13, lc, 0.113)
        rounded(0, 0, h - 0.195, w - 0.208, d - 0.209, 0.146, 0.173, 0.018, apron)
        rounded(0, 0, h - 0.086, w, d, 0.176, 0.292 if kind == "oak" else 0.2, 0.039, col)
        if kind == "desk":
            rounded(0, 0, h - 0.256, w - 0.297, d - 0.263, 0.235, 0.11, 0.022, walnut)
            box((0, -d / 2 + 0.102, h - 0.263), (w - 0.531, 0.065, 0.173), OAK, 0.019)
            for s in (-1, 1):
                oval((s * w * 0.187, -d / 2 + 0.047, h - 0.261), (0.048, 0.029, 0.046), GOLD)
        if kind in ["party", "potting", "bench"]:
            for s in (-1, 1):
                for u in (-1, 1):
                    cyl((s * (w / 2 - 0.162), u * (d / 2 - 0.162), h), 0.035, 0.009, GOLD, 0.004, n=12)
        if kind == "oak":
            rounded(0, 0, h - 0.116, w + 0.008, d + 0.008, 0.014, 0.298, 0.005, "f8bd78")
            rounded(0, 0, h + 0.002, w - 0.208, d - 0.209, 0.008, 0.189, 0.003, "c07a4c")
            rounded(0, 0, h + 0.005, w - 0.252, d - 0.253, 0.008, 0.17, 0.003, wood("d28a4d", "e29854"))
    if kind == "pouf":
        col, trim = ("409a9b", "9fe1bf") if h > 0.54 else ("a969ab", "ecb1d6")
        legs(w - 0.3, d - 0.31, 0.248, DARK, 0.096)
        oval(
            (0, 0, (h + 0.083) / 2), (w / 2, d / 2, (h - 0.083) / 2), fabric(col), exp=(0.52, 0.51), n=48
        )
        path = [
            (
                w * 0.498 * pow_s(cos(a * pi / 24), 0.51),
                d * 0.498 * pow_s(sin(a * pi / 24), 0.51),
                h * 0.674,
            )
            for a in range(48)
        ]
        tube(path, 0.021, trim, loop=True)
    if kind in ("files", "island", "vanity"):
        col, front, top, handle = {
            "island": ("468e7b", "8ac6a2", "fff0c7", GOLD),
            "files": ("714330", "a9693c", "edab5e", "f0bb68"),
            "vanity": ("8e7593", "c9a5b8", "f7dbbf", GOLD),
        }[kind]
        rounded(0, 0, 0.124, w - 0.47, d - 0.41, 0.23, 0.092, 0.018, col)
        rounded(0, 0, h * 0.5, w - 0.186, d - 0.186, h - 0.188, 0.087, 0.016, col)
        rounded(0, 0, h - 0.078, w, d, 0.158, 0.168, 0.033, top)
        n = 3 if w > 2.3 else 2
        for i in range(n):
            cx = (i - (n - 1) / 2) * (w - 0.358) / n
            box(
                (cx, -d / 2 + 0.065, (h - 0.033) / 2),
                ((w - 0.362) / n - 0.039, 0.079, h - 0.389),
                front,
                0.029,
            )
            if kind == "files":
                box((cx, -d / 2 + 0.014, h * 0.465), (0.307, 0.037, 0.144), DARK, 0.012)
                box((cx, -d / 2 - 0.009, h * 0.465), (0.234, 0.017, 0.091), IVORY, 0.006)
            else:
                bead(
                    (cx - 0.086, -d / 2 - 0.016, h * 0.598),
                    (cx + 0.086, -d / 2 - 0.016, h * 0.598),
                    0.032,
                    handle,
                )
    if kind == "bed":
        legs(w - 0.19, d - 0.233, 0.411, "aa6674", 0.118)
        rounded(0, 0, 0.297, w - 0.067, d - 0.067, 0.261, 0.137, 0.044, wood("c48d73", "c99a78"))
        rounded(0, 0, 0.524, w, d, 0.294, 0.149, 0.068, IVORY)
        rounded(0, -0.108, h - 0.049, w + 0.031, d - 0.169, 0.153, 0.151, 0.052, fabric("7786ca"))
        for i in range(3):
            rounded(0, d / 2 - 0.369 - 0.079 * i, h + 0.03, w - 0.116, 0.05, 0.009, 0.03, 0.003, "e9ddff")
        for s in (-1, 1):
            for j in range(5):
                group((s * w * 0.321, 0.34 - 0.356 * j, h + 0.026), scale=0.115)
                toys.star("fff7de", False)
                end()
    end()


def pot(pos, size=0.75, c="fff1d5", kind=0):
    group(pos, scale=size)
    profile(
        (0, 0, 0),
        [(0, 0.23), (0.04, 0.26), (0.368, 0.328), (0.411, 0.306), (0.412, 0.248), (0.315, 0.21)],
        c,
        b=0.018,
    )
    hoop((0, 0, 0.314), 0.321, 0.014, "f2bb68")
    cyl((0, 0, 0.358), 0.256, 0.057, "60362a")
    if kind == 1:
        for i in range(3):
            group(
                (0.122 * i - 0.098, 0, 0.363),
                (0, 0.319 * i - 0.291, 0.931 * i),
                0.704 + (0.39 if i == 1 else 0),
            )
            oval((0, 0, 0.371), (0.151, 0.147, 0.421), "49936d")
            for k in range(8):
                a = tau * k / 8
                tube(
                    [
                        (0.148 * cos(a), 0.146 * sin(a), 0.15),
                        (0.152 * cos(a), 0.149 * sin(a), 0.368),
                        (0.126 * cos(a), 0.128 * sin(a), 0.618),
                        (0.05 * cos(a), 0.05 * sin(a), 0.77),
                    ],
                    0.013,
                    "91b76c",
                    [0.5, 1, 0.87, 0.12],
                )
            if i == 1:
                for j in range(5):
                    oval(
                        (0.07 * cos(j * tau / 5), 0.07 * sin(j * tau / 5), 0.815),
                        (0.059, 0.061, 0.059),
                        "ff7567",
                    )
                oval((0, 0, 0.856), 0.06, GOLD)
            end()
    else:
        count = 13 if kind == 0 else 10
        leaf_colors = (
            ["3d8157", "519857", "779f49", "34785b", "79af54"]
            if kind == 0
            else ["26765d", "3a9263", "87b544", "4f8a52"]
        )
        for i in range(count):
            a = i * 2.399
            length = (0.87 + 0.22 * rnd()) * (1 if not kind else 1.24)
            angle = 0.31 + (i / count) * 1.14
            base = (0, 0, 0.385)
            group(base, (0, 0, a))
            dist = length * (0.49 if not kind else 0.495)
            x = dist * sin(angle)
            z = dist * cos(angle)
            stick((0, 0, -0.039), (x, 0, z), 0.022, "56854d")
            extra = 0.22 if kind == 0 else 0.292
            group((x + extra * sin(angle), 0, z + extra * cos(angle)), (0, angle, 0))
            oval(
                (0, 0, 0),
                (0.054 if not kind else 0.071, 0.148 if not kind else 0.239, length * 0.426),
                choice(leaf_colors),
                exp=0.926,
                reshape=lambda x, y, z: (x + 0.85 * z * z, y * (1 - 0.22 * z), z),
            )
            tube(
                [
                    (0.04, 0, -0.36 * length),
                    (-0.058, 0, -0.079 * length),
                    (-0.047, 0, 0.203 * length),
                    (0.017, 0, 0.337 * length),
                ],
                0.011,
                "9db558",
                [1, 0.83, 0.45, 0.1],
            )
            end()
            end()
    end()


def books(pos, n, scale=1, flat=False, rot=0):
    group(pos, (0, 0, rot), scale)
    x = 0
    for i in range(n):
        width = 0.122 + rnd() * 0.084
        h = 0.499 + rnd() * 0.233
        d = 0.34 + rnd() * 0.073
        c = choice()
        if flat:
            group((rnd() * 0.034, 0, x + width / 2), (0, pi / 2, rnd() * 0.197 - 0.091))
        else:
            group((x + width / 2, 0, h / 2))
        box((0, 0, 0), (width, d, h), c, 0.023)
        box((0, 0.014, 0.012), (width - 0.028, d - 0.021, h - 0.008), IVORY, 0.007)
        for k in range(2):
            box((0, -d / 2 - 0.004, (0.294 + 0.089 * k) * h), (width - 0.023, 0.012, 0.024), IVORY, 0.005)
        box((0, -d / 2 - 0.004, -0.277 * h), (width * 0.6, 0.013, 0.051), GOLD, 0.006)
        end()
        x += width + 0.009
    end()


def picture(pos, w=1.57, h=1.26, rot=0, style=0, c=IVORY):
    group(pos, (0, 0, rot))
    box((0, 0, 0), (w, 0.107, h), c, 0.024)
    box((0, -0.056, 0), (w - 0.092, 0.026, h - 0.098), WHITE, 0.008)
    group((0, -0.075, 0), scale=(w / 1.46, 1, h / 1.16))
    box((0, 0, 0), (1.149, 0.02, 0.861), ["ffa65a", "7bbb9a", "eea3a9", "8491cc"][style % 4], 0.007)
    if style in (0, 3):
        oval((0.187, -0.032, 0.107), (0.213, 0.019, 0.213), "fff0b0")
        oval((-0.206, -0.046, -0.223), (0.367, 0.016, 0.208), TEAL if style == 0 else "4c558e")
        oval((0.272, -0.066, -0.292), (0.301, 0.016, 0.138), "407080")
        box((0, -0.083, -0.361), (1.143, 0.021, 0.137), "23616b" if not style else "393b70", 0.003)
        for x, z in [(-0.27, 0.22), (-0.1, 0.128)]:
            tube([(x - 0.065, -0.067, z), (x, -0.067, z - 0.048), (x + 0.069, -0.067, z)], 0.015, INK)
    elif style == 1:
        oval((0.19, -0.027, 0.062), (0.222, 0.029, 0.245), "f05229")
        oval((-0.126, -0.046, -0.043), (0.233, 0.039, 0.264), "ffc935")
        oval((-0.019, -0.077, 0.236), (0.158, 0.02, 0.066), "2a744a", rot=(0, 0.28, 0))
        box((0, -0.082, -0.279), (0.798, 0.024, 0.044), IVORY, 0.008)
    else:
        for i in range(6):
            a = i * tau / 6
            oval((0.225 * cos(a), -0.036, 0.225 * sin(a)), (0.157, 0.024, 0.107), IVORY, rot=(0, -a, 0))
        oval((0, -0.074, 0), (0.138, 0.026, 0.138), "ffac27")
    end()
    end()


def sofa(pos, turn, w=3.39, c="e47748", accent="ffca83"):
    group(pos, (0, 0, turn))
    legs(w - 0.3, 1.25, 0.327, DARK, 0.108)
    rounded(0, 0, 0.416, w, 1.342, 0.448, 0.156, 0.11, fabric(c))
    box((0, 0.527, 1.085), (w, 0.391, 1.35), fabric(c), 0.171, rot=(-0.076, 0, 0), seg=6)
    for s in (-1, 1):
        box((s * (w / 2 - 0.165), -0.019, 0.865), (0.351, 1.393, 0.651), fabric(c), 0.147, seg=7)
        box(
            (s * (w / 2 - 0.356) * 0.5, -0.139, 0.724),
            ((w - 0.745) * 0.5, 1.14, 0.269),
            fabric(c),
            0.12,
            seg=6,
        )
        box(
            (s * (w / 2 - 0.356) * 0.5, 0.268, 1.285),
            ((w - 0.738) * 0.5, 0.297, 0.811),
            fabric(c),
            0.141,
            rot=(-0.172, 0, 0),
            seg=6,
        )
        for i in (-1, 1):
            oval((s * (w / 2 - 0.356) * 0.5 + i * 0.189, 0.094, 1.27), (0.033, 0.036, 0.036), accent)
        group((s * (w / 2 - 0.639), -0.188, 1.174), (1.097, s * 0.169, s * 0.203), 0.89)
        toys.pillow(accent if s > 0 else TEAL, IVORY, False)
        end()
    end()


def cabinet(pos, w, h=1.04, d=0.87, c=OAK, rot=0, n=3, drawers=False):
    group(pos, (0, 0, rot))
    legs(w - 0.094, d - 0.052, 0.32, DARK, 0.068)
    box((0, 0, h / 2 + 0.058), (w - 0.025, d - 0.031, h - 0.23), DARK, 0.043)
    rounded(0, 0, h - 0.059, w, d, 0.124, 0.083, 0.023, c)
    for k in range(n):
        span = (w - 0.085) / n
        x = (k - (n - 1) / 2) * span
        for i in range(1 + int(drawers)):
            ht = (h - 0.357) / (1 + int(drawers))
            z = 0.206 + ht * (i + 0.5)
            box((x, -d / 2 + 0.006, z), (span - 0.026, 0.072, ht - 0.028), c, 0.023)
            oval((x, -d / 2 - 0.054, z + 0.034), (0.054, 0.044, 0.054), mat(GOLD, 0.37, 0.29))
        if not drawers:
            for j in range(4):
                u = x + (j - 1.5) * 0.117
                box(
                    (u, -d / 2 - 0.036, 0.329),
                    (0.063, 0.019, 0.091),
                    "bb693b" if c == OAK else DARK,
                    0.009,
                )
    end()


def lightstand(pos, h=2.34, c=GOLD):
    group(pos)
    cyl((0, 0, 0.059), 0.257, 0.117, DARK, 0.034)
    cyl((0, 0, h / 2), 0.043, h, mat("bb8149", 0.4, 0.32))
    oval((0, 0, h - 0.102), 0.152, mat("ffdf8c", emit=1.7))
    profile(
        (0, 0, h),
        [(-0.236, 0.435), (0.241, 0.257), (0.24, 0.236), (-0.234, 0.411)],
        mat(c, emit=0.221),
        cap=False,
        b=0.006,
    )
    hoop((0, 0, h - 0.221), 0.432, 0.016, IVORY)
    hoop((0, 0, h + 0.233), 0.26, 0.014, IVORY)
    light("POINT", (0, 0, h - 0.279), 21, "ffc05e", 0.204)
    end()


def round_clock(pos, rot=0, c=TEAL):
    group(pos, (0, 0, rot))
    cyl((0, 0, 0), 0.454, 0.134, c, 0.038, (pi / 2, 0, 0), n=56)
    cyl((0, -0.068, 0), 0.379, 0.023, IVORY, 0.009, (pi / 2, 0, 0), n=48)
    for i in range(12):
        a = i * tau / 12
        oval((0.323 * cos(a), -0.088, 0.323 * sin(a)), 0.024, DARK, n=10)
    for a, length in [(0.997, 0.229), (2.56, 0.175)]:
        bead((0, -0.103, 0), (cos(a) * length, -0.103, sin(a) * length), 0.026, INK)
    oval((0, -0.124, 0), 0.041, CORAL)
    end()


def window(pos, w, h, rot=0, night=False, curtain=None):
    group(pos, (0, 0, rot))
    glass = mat("697db4", emit=0.56) if night else mat("afe8fc", emit=1.16)
    box((0, -0.108, 0), (w, 0.095, h), glass, 0.033)
    # Silhouettes of rooflines, small clouds and a sun in a paper-cut landscape.
    if night:
        for i in range(11):
            oval(
                ((rnd() - 0.5) * w * 0.84, -0.171, (rnd() - 0.17) * h * 0.489),
                0.02,
                mat("fff5bf", emit=1.9),
                n=10,
            )
        oval((w * 0.225, -0.177, h * 0.181), (0.184, 0.024, 0.184), mat("fff1b3", emit=2))
    else:
        for i in (-1, 0, 1):
            oval(
                (-w * 0.203 + i * 0.166, -0.179, 0.169 * h),
                (0.213, 0.031, 0.176 - 0.068 * abs(i)),
                mat("fff8f1", emit=1.18),
            )
        oval((w * 0.259, -0.171, 0.198 * h), (0.172, 0.026, 0.172), mat("ffdc85", emit=1.7))
    for i in range(8):
        ht = h * random.uniform(0.112, 0.379)
        col = choice(["91bbe1", "86cbc9", "78aecb"]) if not night else choice(["373b7b", "464a8c"])
        x = (i - 3.5) * w / 8.4
        box((x, -0.169, -h / 2 + 0.052 + ht / 2), (w / 7.96, 0.042, ht), mat(col, emit=0.73), 0.012)
        for k in range(int(ht / 0.182)):
            box(
                (x, -0.194, -h / 2 + 0.126 + k * 0.178),
                (0.072, 0.016, 0.092),
                mat("fff1af", emit=1.25),
                0.006,
            )
    for s in (-1, 1):
        box((s * w * 0.5, -0.207, 0), (0.132, 0.274, h + 0.104), IVORY, 0.021)
        box((0, -0.199, s * h * 0.5), (w + 0.107, 0.241, 0.133), IVORY, 0.022)
    for s in (-1, 0, 1):
        box((w * 0.25 * s, -0.227, 0), (0.069, 0.117, h), WHITE, 0.017)
    box((0, -0.231, 0), (w, 0.119, 0.068), WHITE, 0.013)
    box((0, -0.293, -h * 0.5 - 0.021), (w + 0.342, 0.522, 0.137), OAK, 0.035)
    if curtain:
        stick(
            (-w * 0.5 - 0.433, -0.38, h * 0.5 + 0.13),
            (w * 0.5 + 0.433, -0.38, h * 0.5 + 0.13),
            0.044,
            DARK,
        )
        for side in (-1, 1):
            oval((side * (w * 0.5 + 0.444), -0.38, h * 0.5 + 0.13), 0.087, GOLD)
            for i in range(6):
                x = side * (w * 0.5 - 0.303 + i * 0.116)
                y = -0.425 + sin(i * 2.35) * 0.048
                hoop((x, -0.386, h * 0.5 + 0.097), 0.081, 0.019, CORAL, (0, pi / 2, 0))
                profile(
                    (x, y, 0),
                    [
                        (-h * 0.5 - 0.245, 0.112, 0.111),
                        (-h * 0.5 - 0.216, 0.122, 0.109),
                        (-h * 0.27, 0.072, 0.084, side * 0.172, 0.012),
                        (-0.1, 0.09, 0.107, side * 0.149, -0.033),
                        (h * 0.5, 0.105, 0.128),
                        (h * 0.5 + 0.054, 0.092, 0.113),
                    ],
                    fabric(curtain),
                    n=14,
                    sub=1,
                )
            oval((side * (w * 0.5 + 0.16), -0.416, -h * 0.258), (0.389, 0.226, 0.083), GOLD, exp=0.68)
    end()
