"""Marmalade, the resident troublemaker. All surfaces and markings built here."""

from math import cos, pi, sin, sqrt, tau
from studio import bead, end, fabric, group, hoop, mat, mesh, oval, pow_s, profile, tube, v
from math import exp

CREAM = "fff5e2"
GINGER = "f58224"
STRIPE = "bc4f21"
PINK = "fb8b83"
DARK = "482227"
TEAL = "07998c"
BRASS = "ffa521"


def ear(side):
    group((side * 0.412, 0.008, 0.362), (-0.12, side * 0.29, -side * 0.33))
    stages = [
        (-0.13, 0.287, 0.218),
        (0.00, 0.271, 0.176),
        (0.133, 0.2, 0.136),
        (0.29, 0.117, 0.093),
        (0.386, 0.049, 0.048),
        (0.396, 0.012, 0.012),
    ]
    profile((0, 0, 0), stages, GINGER, n=32, sub=2)
    profile(
        (0, -0.154, 0.002),
        [
            (-0.038, 0.194, 0.056),
            (0.00, 0.19, 0.063),
            (0.12, 0.131, 0.058, 0, 0.027),
            (0.25, 0.049, 0.036, 0, 0.067),
            (0.28, 0.012, 0.01, 0, 0.082),
        ],
        PINK,
        n=32,
        sub=2,
    )
    for i in range(2):
        bead(
            (-0.146 * side, -0.18 - i * 0.018, -0.01 + i * 0.052),
            (-0.035 * side, -0.201, 0.06 + i * 0.066),
            0.036,
            CREAM,
        )
    end()


def skin(a, b, offset=0):
    """Point along azimuth and latitude, with a subtle cheek bulge."""
    z = sin(b)
    r = cos(b) * (1 - 0.106 * z)
    return (
        0.672 * r * sin(a) * (1 + offset),
        -0.554 * r * cos(a) * (1 + offset),
        0.56 * z * (1 + offset),
    )


def hood():
    # A sweep split at the white blaze. The ginger side is continuous around the back.
    n, h = 128, 26
    vs, fs = [], []
    for j in range(-h, h + 1):
        for i in range(n):
            a = tau * i / n
            d = min(a, tau - a)
            border = -0.148 - 0.44 * (1 - cos(a)) + 0.665 * exp(-((d / 0.275) ** 2)) + 0.021 * sin(4 * a)
            b = border + ((pi / 2 - 0.001 - border) if j >= 0 else (pi / 2 - 0.001 + border)) * j / h
            vs.append(skin(a, b))
            if j > -h:
                p = (j + h - 1) * n
                k = (i + 1) % n
                fs.append((p + i, p + k, p + k + n, p + i + n))
    o = mesh((0, 0, 0), vs, fs, CREAM, name="marbled hood")
    o.data.materials.append(mat(GINGER))
    for q in o.data.polygons:
        if q.index >= n * h:
            q.material_index = 1
    for i in (-1, 0, 1):
        # Curved markings just over the brow.
        a = i * 0.279
        b = 0.63 if not i else 0.731
        tube(
            [skin(a * (1 - k * 0.065), b + 0.154 * k, -0.005) for k in range(6)],
            0.013,
            STRIPE,
            [0.06, 1.4, 2.1, 2.1, 1.51, 0.08],
        )
    for s in (-1, 1):
        for i in range(2):
            tube(
                [skin(s * (1.2 + k * 0.17 - i * 0.06), 0.225 - 0.26 * i + 0.027 * k) for k in range(6)],
                0.018,
                STRIPE,
                [0.05, 0.98, 1.51, 1.8, 1, 0.06],
            )
    for s in (-1, 1):
        for i in range(2):
            tube(
                [skin(pi + s * (0.03 + 0.15 * k), 0.45 - 0.38 * i - 0.035 * k, 0.001) for k in range(7)],
                0.025,
                STRIPE,
                [1.8, 2.2, 2.3, 2.0, 1.2, 0.8, 0.055],
            )


def head(mood="normal", glance=(-0.21, -0.19), detail=True):
    hood()
    for s in (-1, 1):
        ear(s)
        # cheek tufts
        for i in range(2):
            tube(
                [
                    (s * 0.55, -0.062, 0.0 - 0.09 * i),
                    (s * 0.634, -0.089, -0.109 - 0.084 * i),
                    (s * (0.734 - i * 0.035), -0.10, -0.111 - 0.103 * i),
                ],
                0.114,
                CREAM,
                [1, 0.73, 0.082],
            )
    # face
    for s in (-1, 1):
        group((s * 0.269, -0.50, 0.018), (0.045, -s * 0.03, s * 0.365))
        if mood in ("sleep", "happy", "squint"):
            sign = 1 if mood == "happy" else -1
            tube(
                [(-0.108, -0.022, 0), (-0.015, -0.04, 0.041 * sign), (0.098, -0.028, 0)],
                0.024,
                DARK,
                [0.64, 1, 0.71],
            )
            if mood == "squint":
                tube(
                    [(-0.113 * s, -0.02, 0.105), (0, -0.04, 0.14), (0.085 * s, -0.029, 0.135)],
                    0.018,
                    STRIPE,
                    [0.2, 1, 0.38],
                )
        else:
            sz = 1.06 if mood == "wide" else 1
            group((glance[0] * 0.036, -0.005, glance[1] * 0.04), scale=sz)
            oval((0, 0, 0), (0.114, 0.052, 0.143), mat("3e2225", 0.29), n=40)
            oval((0, -0.007, -0.011), (0.105, 0.053, 0.127), mat("a35124", 0.3), n=36)
            oval((0, -0.022, 0.013), (0.102, 0.052, 0.12), mat("271c25", 0.24, spec=0.14), n=40)
            for x, z, r in [(-0.037, 0.063, 0.029), (0.037, -0.042, 0.011)]:
                oval((x, -0.073, z), (r, 0.011, r), mat("fffcf3", emit=0.63))
            end()
            arc = []
            for x, z in [
                (-0.064, 0.211),
                (0.009, 0.232 + (0.02 * s if mood == "smug" else 0)),
                (0.092, 0.201 + (0.029 * s if mood == "smug" else 0)),
            ]:
                # Sit the brow flush on the hood instead of projecting over the eye.
                u = (z + 0.018) / 0.56
                X = 0.269 + x * 0.933
                Y = -0.554 * sqrt((1 - u * u) * (1 - 0.106 * u) ** 2 - (X / 0.672) ** 2)
                arc.append(
                    (x * s, (Y + (0.496 if mood == "smug" else 0.506) - 0.354 * x + 0.046 * z) / 0.936, z)
                )
            tube(arc, 0.014, "aa491f", [0.2, 1.15, 0.22])
        oval((s * 0.112, -0.018, -0.139), (0.084, 0.016, 0.043), "ffab8c", rot=(0.17, -s * 0.08, 0))
        end()
        if detail:
            # Whiskers emerge over the outer cheeks.
            for k in range(3):
                tube(
                    [
                        (s * 0.419, -0.411, -0.152 - 0.035 * k),
                        (s * 0.643, -0.386, -0.122 - 0.065 * k),
                        (s * (0.822 - 0.02 * k), -0.342, -0.088 - 0.113 * k),
                    ],
                    0.009,
                    "78443b",
                    [0.42, 1, 0.16],
                )
        oval((s * 0.092, -0.505, -0.138), (0.155, 0.076, 0.117), CREAM, n=36)
        for x, z in [(0.156, -0.132), (0.192, -0.157), (0.14, -0.183)]:
            oval((s * x, -0.566 + (0.015 if x > 0.178 else 0), z), 0.009, "aa7259", n=12)
    if mood in ("smug", "happy", "wide", "normal"):
        open_mouth = mood in ("wide", "happy")
        if open_mouth:
            oval((0, -0.553, -0.217), (0.077, 0.016, 0.078), DARK)
            oval((0, -0.567, -0.246), (0.055, 0.014, 0.037), "f27c73")
        for s in (-1, 1):
            tube(
                [
                    (0, -0.59, -0.125),
                    (s * 0.024, -0.583, -0.169),
                    (s * 0.066, -0.582, -0.181),
                    (s * 0.102, -0.582, -0.149 + s * 0.011 if mood == "smug" else -0.16),
                ],
                0.012,
                DARK,
                [1, 1, 0.87, 0.35],
            )
    else:
        tube(
            [(-0.066, -0.584, -0.167), (0, -0.58, -0.182), (0.066, -0.584, -0.167)],
            0.012,
            DARK,
            [0.48, 1, 0.48],
        )
    profile(
        (0, -0.586, -0.09),
        [(-0.05, 0.01, 0.01), (-0.015, 0.052, 0.034), (0.026, 0.073, 0.042), (0.043, 0.041, 0.027)],
        "b74e4b",
        sub=2,
    )
    oval((-0.014, -0.621, -0.068), (0.024, 0.007, 0.009), "ffb6a3")


def torso():
    oval((0, 0.046, 0.542), (0.437, 0.625, 0.41), GINGER, exp=0.902, n=40)
    oval((0, -0.189, 0.571), (0.393, 0.435, 0.418), CREAM, n=36)
    for j in range(3):

        def p(t):
            y = 0.07 + j * 0.161 + 0.048 * cos(t)
            r = (1 - abs((y - 0.046) / 0.625) ** (2 / 0.902)) ** (0.902 / 2)
            return (0.437 * r * pow_s(sin(t), 0.902), y, 0.542 + 0.41 * r * pow_s(cos(t), 0.902))

        tube(
            [p(k * 0.235) for k in range(-5, 6)],
            0.028,
            STRIPE,
            [0.05, 0.61, 1, 1.4, 1.58, 1.7, 1.58, 1.4, 1, 0.61, 0.05],
        )


def scarf(col=TEAL):
    group((0, -0.34, 0.655), (0.19, 0, 0))
    oval((0, 0, 0), (0.474, 0.393, 0.121), fabric(col), exp=0.78)
    tube([(-0.433, -0.126, 0.026), (0, -0.396, -0.02), (0.436, -0.117, 0.049)], 0.043, col)
    for i in range(2):
        oval(
            (0.424 + 0.175 * i, 0.168 + 0.13 * i, -0.041 - 0.036 * i),
            (0.242, 0.096, 0.101),
            col,
            rot=(0.35, -0.6 + i, 0.6 + i * 0.07),
        )
    oval((0.419, 0.107, -0.014), (0.106, 0.106, 0.1), col)
    for i in range(4):
        u = (i - 1.5) * 0.228
        oval((u, -0.407 * sqrt(1 - (u / 0.464) ** 2), 0.015), 0.025, "a9e8d1")
    # Gold bell and slit
    gold = mat(BRASS, 0.27, 0.46)
    hoop((0, -0.424, -0.061), 0.052, 0.017, gold, (pi / 2, 0, 0))
    oval((0, -0.444, -0.165), 0.103, gold, n=32)
    hoop((0, -0.444, -0.176), 0.103, 0.012, gold)
    oval((0, -0.544, -0.194), (0.023, 0.009, 0.024), DARK)
    tube([(0, -0.544, -0.196), (0, -0.52, -0.237), (0, -0.46, -0.268)], 0.008, DARK)
    end()


def paw(pads=False):
    oval((0, 0, 0), (0.161, 0.149, 0.13), CREAM, n=28)
    for i in (-1, 0, 1):
        x = i * 0.093
        oval((x, -0.088 + abs(i) * 0.023, -0.019), (0.074, 0.089, 0.094), CREAM)
        if pads:
            oval((x, -0.094 + abs(i) * 0.023, -0.107), (0.039, 0.046, 0.019), PINK)
    if pads:
        oval((0, 0.031, -0.126), (0.073, 0.058, 0.02), PINK)
        for i in (-1, 1):
            oval((i * 0.043, 0.045, -0.119), (0.047, 0.049, 0.022), PINK)


def tail(path):
    pts = [v(p) for p in path]
    # Catmull-Rom spine with parallel-transported circular sections.
    centers = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(10):
            t = k / 10
            centers.append(
                0.5
                * (
                    2 * b
                    + (c - a) * t
                    + (2 * a - 5 * b + 4 * c - d) * t * t
                    + (3 * (b - c) + d - a) * t**3
                )
            )
    centers.append(pts[-1])
    axis = (centers[-1] - centers[-2]).normalized()
    r = 0.125
    radii = [r] * len(centers)
    for i in range(1, 9):
        centers.append(pts[-1] + axis * r * sin(i * pi / 16))
        radii.append(r * cos(i * pi / 16))
    vs, fs = [], []
    u = v((0, 0, 1))
    n = 24
    for i, p in enumerate(centers):
        t = (centers[min(i + 1, len(centers) - 1)] - centers[max(i - 1, 0)]).normalized()
        w = t.cross(u).normalized()
        u = w.cross(t).normalized()
        for j in range(n):
            vs.append(p + radii[i] * (u * cos(tau * j / n) + w * sin(tau * j / n)))
            if i:
                k = (i - 1) * n
                nxt = (j + 1) % n
                fs.append((k + j, k + nxt, k + nxt + n, k + j + n))
    o = mesh((0, 0, 0), vs, fs, GINGER)
    o.data.materials.append(mat(STRIPE))
    o.data.materials.append(mat(CREAM))
    for f in o.data.polygons:
        i = f.index // n
        f.material_index = 2 if i >= 49 else int(8 <= i < 13 or 23 <= i < 29 or 38 <= i < 44)


def cat(gesture="stand", mood="normal", look=(0.18, 0, 0), weight=0):
    torso()
    for s in (-1, 1):
        oval((s * 0.279, 0.331, 0.389), (0.206, 0.237, 0.286), GINGER)
        bead((s * 0.292, 0.334, 0.295), (s * 0.307, 0.30, 0.123), 0.122, CREAM)
        group((s * 0.309, 0.256, 0.115))
        paw()
        end()
        if gesture == "reach" and s == -1:
            a = (-0.32, -0.412, 0.633)
            b = (-0.635, -0.874, 0.60)
            c = (-0.819, -1.21, 0.451 + weight)
            bead(a, b, 0.143, GINGER)
            bead(v(b) + v((0.039, 0.061, 0.006)), c, 0.134, CREAM)
            group(c, (-1.418, -0.43, -0.18), 1.26)
            paw(True)
            end()
        else:
            bead((s * 0.281, -0.343, 0.56), (s * 0.294, -0.41, 0.19), 0.137, CREAM)
            group((s * 0.306, -0.479, 0.124))
            paw()
            end()
    tail(
        [
            (0, 0.496, 0.554),
            (0.255, 0.877, 0.61),
            (0.57, 1.088, 0.809),
            (0.72, 1.106, 1.011),
            (0.814, 1.072, 1.258),
            (0.956, 0.969, 1.438),
            (1.147, 0.866, 1.463),
        ]
    )
    scarf()
    group((0, -0.462, 1.135), look)
    head(mood)
    end()
