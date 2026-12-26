"""The house rules: only soft, light, unbreakable toys go over the edge."""

import random
from math import cos, pi, sin, sqrt, tau
from studio import box, cyl, end, fabric, finish, group, hoop, mat, mesh, oval, pow_s, profile, tube, wood

INK = "372432"
MILK = "fff4d8"
LEAF = "419760"


def button_eyes(x, y, z, r=0.03, turn=0, glint=True):
    for side in (-1, 1):
        oval((side * x, y, z), (r, 0.62 * r, 1.13 * r), mat(INK, 0.27), rot=(0, 0, side * turn))
        if glint:
            oval(
                (side * x - 0.23 * r, y - 0.55 * r, z + 0.37 * r), r * 0.23, mat("fffaf1", emit=0.7), n=12
            )


def duck():
    yellow = mat("ffbc10", 0.37)
    lip = mat("fa541d", 0.42)
    oval((0, 0.026, 0.216), (0.353, 0.445, 0.217), yellow, n=40, exp=0.86)
    for s in (-1, 1):
        oval((s * 0.309, 0.04, 0.24), (0.088, 0.222, 0.114), "ff9908", rot=(0.27, 0, -s * 0.15))
    oval((0, -0.152, 0.516), (0.283, 0.278, 0.267), yellow, n=44)
    button_eyes(0.152, -0.388, 0.559, 0.038, 0.53)
    for s in (-1, 1):
        oval((s * 0.195, -0.352, 0.481), (0.046, 0.018, 0.022), "fb7534", rot=(0, 0, s * 0.71))
    for i in range(2):
        oval((0, -0.427, 0.451 + i * 0.044), (0.129, 0.119, 0.042), lip, rot=(0.088, 0, 0), n=32)
    for s in (-1, 1):
        oval((s * 0.039, -0.47, 0.536), (0.009, 0.012, 0.006), "b53519", n=12)
    for i in range(2):
        oval(
            (-0.030 + i * 0.09, -0.105, 0.759),
            (0.048, 0.093 - i * 0.023, 0.088 - i * 0.024),
            yellow,
            rot=(-0.52, 0.36, 0),
        )
    oval((0, 0.385, 0.339), (0.143, 0.129, 0.064), yellow, (0.761, 0, 0))


def yarn(c="e83953", shade="a52343", strength=1):
    random.seed(308)
    oval((0, 0, 0.39), 0.373, fabric(c, 90, 0.29), n=40)
    for i in range(7):
        group((0, 0, 0.39), (random.random() * pi, random.random() * pi, random.random() * pi))
        for j in range(-3, 4):
            z = j * 0.032
            r = sqrt((0.37 + 0.002 * i) ** 2 - z * z)
            hoop((0, 0, z), r, 0.0175, fabric(c, 80, 0.28), n=20)
        end()
    tube(
        [
            (0.30, -0.202, 0.24),
            (0.332, -0.252, 0.125),
            (0.404, -0.245, 0.052),
            (0.45, -0.122, 0.03),
            (0.403, 0.015, 0.026),
        ],
        0.022,
        c,
    )


def paper():
    random.seed(130)
    # Crumpled origami surface with a folded dog-ear.
    n = 11
    points = []
    faces = []
    for j in range(6):
        for i in range(n):
            t = pi * ((j + 0.46) / 6 - 0.5)
            a = tau * (i + 0.4 * (j % 2)) / n
            r = random.uniform(0.305, 0.429)
            points.append((r * cos(a) * cos(t), r * sin(a) * cos(t), r * sin(t)))
            if j > 0:
                u = n * (j - 1)
                k = u + (i + 1) % n
                faces.extend([(u + i, k, k + n), (u + i, k + n, u + i + n)])
    faces.extend([list(range(n))[::-1], list(range(5 * n, 6 * n))])
    m = mesh((0, 0, 0.36), points, faces, mat("fff9ea", 0.83), smooth=False)
    finish(m, 0.007, 2)
    vtx = [(-0.06, -0.23, 0.478), (0.16, -0.379, 0.57), (-0.17, -0.298, 0.68), (-0.216, -0.216, 0.8)]
    fold = mesh((0, 0, 0), vtx, [(0, 1, 2, 3)], "fff2d7", smooth=False)
    fold.modifiers.new("paper", "SOLIDIFY").thickness = 0.018
    for i in range(2):
        tube([(-0.148, -0.322, 0.651 - i * 0.042), (-0.019, -0.354, 0.6 - i * 0.042)], 0.009, "6ca4c8")


def pillow(c="f05757", accent="ffd775", motif=True):
    c = fabric(c)

    def p(x, y, z):
        return (
            x * (1 + 0.11 * y * y),
            y * (1 + 0.11 * x * x),
            z * (1 - 0.178 * (x * x + y * y)) + 0.19 * (x * x + y * y),
        )

    oval((0, 0, 0.219), (0.472, 0.356, 0.223), c, exp=(0.76, 0.36), n=64, h=28, reshape=p)
    path = []
    for i in range(32):
        a = i * tau / 32
        x, y, z = p(pow_s(cos(a), 0.36), pow_s(sin(a), 0.36), 0)
        path.append((x * 0.47, y * 0.356, 0.22 + z * 0.223))
    tube(path, 0.018, accent, loop=True)
    if motif:
        # Paw applique.
        oval((0, -0.041, 0.442), (0.108, 0.082, 0.022), accent)
        for i in (-1, 0, 1):
            oval(
                (i * 0.112, 0.099 - 0.045 * abs(i), 0.437 - i * i * 0.008), (0.048, 0.058, 0.022), accent
            )


def star(c="ffc342", smile=True):
    vtx = []
    for z, r in [(-0.143, 0.37), (-0.07, 0.52), (0, 0.54), (0.07, 0.52), (0.143, 0.37)]:
        for i in range(10):
            a = (i + 0.5) * pi / 5
            d = r * (0.418 if i % 2 else 1.21)
            vtx.append((d * cos(a), d * sin(a), z))
    fs = [list(range(10))[::-1], list(range(40, 50))]
    for j in range(4):
        for i in range(10):
            k = j * 10
            nxt = k + (i + 1) % 10
            fs.append((i + k, nxt, nxt + 10, i + k + 10))
    finish(mesh((0, 0, 0.153), vtx, fs, fabric(c)), sub=1)
    if smile:
        for s in (-1, 1):
            oval((0.092 * s, 0.03, 0.305), (0.022, 0.035, 0.017), "6f3925")
        tube([(-0.031, -0.021, 0.31), (0, -0.047, 0.313), (0.031, -0.021, 0.31)], 0.012, "6f3925")


def bunny():
    milk = fabric("fff2db")
    pink = fabric("f47886")
    for s in (-1, 1):
        oval((s * 0.111, 0.002, 0.777), (0.093, 0.092, 0.251), milk, (0.13, s * 0.215, 0))
        oval((s * 0.115, -0.081, 0.804), (0.047, 0.019, 0.163), pink, (0.13, s * 0.215, 0))
        oval((s * 0.134, -0.126, 0.096), (0.106, 0.147, 0.096), milk)
        oval((s * 0.17, -0.04, 0.298), (0.094, 0.103, 0.16), milk, (0.33, s * 0.41, 0))
    oval((0, 0, 0.25), (0.21, 0.181, 0.23), pink)
    oval((0, -0.071, 0.511), (0.305, 0.252, 0.254), milk, n=34, exp=0.88)
    button_eyes(0.115, -0.31, 0.516, 0.032, 0.22)
    oval((0, -0.328, 0.472), (0.031, 0.016, 0.024), "cd5367")
    tube([(-0.038, -0.316, 0.443), (0, -0.322, 0.425), (0.038, -0.316, 0.443)], 0.007, INK)
    for s in (-1, 1):
        oval((s * 0.169, -0.282, 0.449), (0.043, 0.014, 0.027), "feaca1", rot=(0, 0, s * 0.58))
    oval((0, -0.199, 0.229), (0.066, 0.025, 0.066), "ffa91c")


def fish():
    group((0, 0, 0.188))
    col = fabric("3fb5bc")
    oval((-0.055, 0, 0), (0.417, 0.278, 0.187), col, n=32)
    for s in (-1, 1):
        oval((0.393, s * 0.094, 0), (0.156, 0.094, 0.089), "178290", rot=(0, 0, s * 0.635))
        oval((0.022, s * 0.218, 0), (0.116, 0.111, 0.052), "178290", rot=(0, 0, -s * 0.412))
    for i in range(3):
        x = 0.012 + 0.086 * i
        r = sqrt(1 - ((x + 0.055) / 0.416) ** 2)
        hoop((x, 0, 0), r * 0.188, 0.017, "fff4b7", rot=(0, pi / 2, 0), ratio=1.467)
    oval((-0.296, -0.016, 0.15), (0.048, 0.048, 0.024), INK)
    oval((-0.31, -0.029, 0.173), 0.012, MILK)
    end()


def carrot():
    group((0, 0, 0.2), (0, -0.145, 0))
    profile(
        (0, 0, 0),
        [(-0.511, 0.016), (-0.44, 0.066), (0.114, 0.207), (0.195, 0.201), (0.272, 0.131), (0.284, 0.051)],
        fabric("fe7523"),
        rot=(0, pi / 2, 0),
        sub=1,
    )
    for i in range(3):
        r = 0.102 + 0.041 * i
        tube([(-0.301 + 0.179 * i, r * cos(q / 5), r * sin(q / 5)) for q in range(3, 9)], 0.014, "f65714")
    for i in range(-1, 2):
        oval(
            (0.372, 0.091 * i, 0.01),
            (0.197, 0.077, 0.071),
            ["4fbd51", "519f35", "6bce42"][i + 1],
            rot=(0, -0.162, i * 0.563),
        )
    end()


def toast():
    box((0, 0, 0.136), (0.633, 0.603, 0.259), fabric("bd5e28"), 0.117, seg=6)
    box((0, 0, 0.162), (0.549, 0.515, 0.248), fabric("ffdfa3"), 0.096, seg=5)
    for s in (-1, 1):
        oval((s * 0.152, 0.26, 0.14), (0.229, 0.163, 0.134), "d67929", exp=0.69)
        oval((s * 0.143, 0.243, 0.259), (0.18, 0.129, 0.035), "ffdda3")
    box((0, 0.021, 0.313), (0.233, 0.215, 0.062), "ffb40a", 0.047, (0, 0, -0.338), seg=5)


def tomato():
    oval((0, 0, 0.303), (0.394, 0.39, 0.304), fabric("f0392f"), exp=0.93, n=40)
    for i in range(6):
        a = i * pi / 3
        oval((0.11 * cos(a), 0.11 * sin(a), 0.599), (0.143, 0.058, 0.028), "56a340", rot=(0, 0.232, a))
    tube([(0, 0, 0.585), (0.024, 0, 0.672), (0.102, 0, 0.738)], 0.034, "429541", [1, 0.83, 0.5])
    button_eyes(0.135, -0.371, 0.315, 0.042, 0.355)


def mouse():
    oval((0, 0, 0.201), (0.27, 0.374, 0.194), fabric("8795ba"), exp=0.9)
    for s in (-1, 1):
        oval(
            (s * 0.204, -0.072, 0.37),
            (0.114, 0.082, 0.132),
            fabric("8b99b9"),
            rot=(0, s * 0.52, s * 0.504),
        )
        oval(
            (s * 0.214, -0.133, 0.377),
            (0.081, 0.022, 0.089),
            fabric("f38f9d"),
            rot=(0, s * 0.52, s * 0.504),
        )
    button_eyes(0.115, -0.332, 0.224, 0.03, 0.572)
    oval((0, -0.366, 0.172), (0.052, 0.051, 0.044), "dc4862")
    tube(
        [
            (0, 0.323, 0.127),
            (0.034, 0.437, 0.06),
            (0.221, 0.487, 0.03),
            (0.369, 0.423, 0.03),
            (0.385, 0.268, 0.04),
        ],
        0.022,
        "f17889",
    )


def ball():
    oval((0, 0, 0.369), 0.369, "1779c4", n=36)
    group((0, 0, 0.369), (0.16, -0.52, -0.26))
    for i in range(5):
        a = i * pi * 0.4
        tube(
            [
                (
                    0.364 * cos(k * pi / 16) * cos(a),
                    0.364 * cos(k * pi / 16) * sin(a),
                    0.364 * sin(k * pi / 16),
                )
                for k in range(-8, 9)
            ],
            0.069,
            ["f34a44", "ffb61e", "fbf0d3", "40c6b1", "ff774f"][i],
            [0.08 + 0.92 * cos(k * pi / 16) for k in range(-8, 9)],
        )
    for s in (-1, 1):
        oval((0, 0, s * 0.362), (0.112, 0.112, 0.036), MILK)
    end()


def daisy():
    for i in range(8):
        a = tau * i / 8
        oval(
            (0.278 * cos(a), 0.278 * sin(a), 0.139),
            (0.216, 0.118, 0.111),
            fabric("fff2dd"),
            rot=(0, -0.23, a),
        )
    oval((0, 0, 0.151), (0.235, 0.235, 0.158), fabric("ffb614"))
    for s in (-1, 1):
        oval((s * 0.082, -0.004, 0.302), (0.017, 0.03, 0.017), INK)


def gift():
    box((0, 0, 0.286), (0.645, 0.632, 0.56), "df445b", 0.048)
    box((0, 0, 0.512), (0.671, 0.669, 0.153), "f15560", 0.038)
    for i in range(2):
        group(rot=(0, 0, i * pi / 2))
        box((0, 0, 0.296), (0.137, 0.681, 0.608), "ffbf1d", 0.012)
        end()
    for s in (-1, 1):
        hoop((0.134 * s, 0, 0.691), 0.135, 0.037, "ffbb25", rot=(1.43, -s * 0.423, 0), ratio=0.54)
    oval((0, 0, 0.641), 0.076, "ee9723")


def train():
    box((0, 0, 0.196), (0.904, 0.46, 0.14), "faad23", 0.038)
    box((0.234, 0, 0.45), (0.352, 0.432, 0.426), "ee4242", 0.04)
    box((0.234, 0, 0.668), (0.412, 0.508, 0.097), "157e91", 0.03)
    for s in (-1, 1):
        box((0.228, s * 0.217, 0.476), (0.21, 0.026, 0.189), "aceddc", 0.012)
        for x in (-0.26, 0.228):
            cyl((x, s * 0.218, 0.139), 0.139, 0.093, "175381", 0.026, (pi / 2, 0, 0))
            cyl((x, s * 0.27, 0.139), 0.059, 0.017, "ffcb35", 0.008, (pi / 2, 0, 0))
    cyl((-0.185, 0, 0.365), 0.159, 0.496, "10b189", 0.027, (0, pi / 2, 0))
    cyl((-0.275, 0, 0.558), 0.071, 0.189, "ff9f09", 0.015, r2=0.112)
    cyl((-0.43, 0, 0.365), 0.104, 0.05, "ffca21", 0.017, (0, pi / 2, 0))


def box_hide(front=False):
    # Two passes let an animated kitten peek through the open top.
    kraft = wood("c68c50", "d69754", scale=11)
    rim = "ffd393"
    for s in (-1, 1):
        if (s > 0) == front:
            box((s * 0.627, 0, 0.41), (0.06, 1.145, 0.796), kraft, 0.016)
            box((s * 0.627, 0, 0.812), (0.068, 1.142, 0.021), rim, 0.008)
            box((s * 0.813, 0, 0.792), (0.384, 1.113, 0.035), "dfa76c", 0.012, (0, s * 0.135, 0))
        if (s < 0) == front:
            box((0, s * 0.564, 0.413), (1.27, 0.059, 0.8), kraft, 0.012)
            box((0, s * 0.564, 0.815), (1.29, 0.064, 0.018), rim, 0.007)
            box((0, s * 0.729, 0.754), (1.22, 0.354, 0.031), "e0ac6d", 0.009, (-s * 0.314, 0, 0))
    if not front:
        box((0, 0, 0.051), (1.263, 1.136, 0.101), "89502f", 0.019)
        box((0, 0.51, 0.415), (1.18, 0.06, 0.764), "9f6334", 0.009)
        box((-0.581, 0, 0.415), (0.054, 1.06, 0.756), "a86b37", 0.009)
        return
    box((-0.377, -0.602, 0.455), (0.36, 0.014, 0.244), "fff0cb", 0.006, (0, -0.072, 0))
    for i in range(8):
        box((-0.491 + 0.032 * i, -0.611, 0.47), (0.011 * (1 + i % 2), 0.01, 0.118), "845334", 0.002)
    box((0.088, -0.604, 0.136), (0.172, 0.02, 0.254), "ffc370", 0.004)
    oval((0.337, -0.604, 0.36), (0.093, 0.014, 0.067), "884926")
    for i in (-1, 0, 1):
        oval((0.337 + i * 0.081, -0.605, 0.476 - 0.041 * abs(i)), (0.032, 0.014, 0.04), "884926")
    for i in (0, 1):
        box((0.657, -0.19 + 0.162 * i, 0.316), (0.016, 0.046, 0.211), "884926", 0.004)
        for s in (-1, 1):
            box(
                (0.657, -0.19 + 0.162 * i + s * 0.034, 0.393),
                (0.016, 0.029, 0.119),
                "884926",
                0.003,
                (s * 0.754, 0, 0),
            )
    box((0.658, 0.282, 0.421), (0.022, 0.233, 0.408), "ffce91", 0.011)


TOYS = dict(
    duck=duck,
    yarn=yarn,
    paper=paper,
    pillow=pillow,
    star=star,
    bunny=bunny,
    fish=fish,
    carrot=carrot,
    toast=toast,
    tomato=tomato,
    mouse=mouse,
    ball=ball,
    daisy=daisy,
    gift=gift,
    train=train,
    cushion=lambda: pillow("43bbb3", "fdf3da"),
    wool=lambda: yarn("42bba6", "206788"),
)
