"""SPELLFORGE • the garden of falling stars
Original procedural sculptures. Run 'npm run art' with Blender 4.3.
The modeling helper uses x east, y up and z south, converted to Blender on flush.
"""

import itertools
import json
import random
import struct
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "garden.glb"
OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(113871)
rand = random.uniform
pick = random.choice
tau = pi * 2
V = Vector
SUN = V((-0.58, 0.79, 0.27)).normalized()
UP = V((0, 1, 0))
SEAGLASS = ["205166", "26657b", "327e83", "277071", "2d596a"]
JADE = ["287976", "328a7a", "3fa082", "6cbd88", "386f73", "71b47e"]
GOLD = ["da8740", "efb85c", "fcd582", "ffebb2", "bd743f"]
BRASS = "c58143"
LIGHT = "ffdd8b"
IVORY = "f8e5bb"
BARK = ["5e3645", "6f4545", "824937", "975438", "532f43"]
SLATE = ["273354", "333f60", "32506a", "33445a", "263854", "486683", "394968"]
BLUE = ["517492", "355773", "254761", "306c85"]


def rgb(c):
    if not isinstance(c, str):
        return c
    return tuple(int(c[i : i + 2], 16) / 255 for i in (0, 2, 4))


def mul(c, f):
    return tuple(min(1, v * f) for v in rgb(c))


def tint(c, n, lum, noise=0):
    # Paint cool occluded facets and warm sunlit faces into each vertex colour.
    sun = max(n.dot(SUN), 0.0)
    ambient = 0.72 + 0.12 * n.y
    q = rand(-noise, noise) if noise else 0
    fac = (ambient + q + 0.36 * sun) * (1 - lum) + lum
    r, g, b = rgb(c)
    cool = (1 - sun) * (1 - lum)
    return tuple(
        max(0, min(1, x))
        for x in (r * fac + 0.024 * sun, g * fac + 0.014 * sun, b * fac + 0.082 * cool)
    )


vertices, faces, pigment = [], [], []


def face(ps, col, lum=0, noise=0, flat=False):
    ps = [V(p) for p in ps]
    n = (ps[1] - ps[0]).cross(ps[2] - ps[0]).normalized()
    if n.length < 0.1:
        return
    c = tint(col, n, lum, noise)
    idx = len(vertices)
    # Loop vertices are intentionally split for painted planar facets.
    vertices.extend((p.x, -p.z, p.y) for p in ps)
    faces.append(tuple(range(idx, idx + len(ps))))
    pigment.extend((c[0], c[1], c[2], 1.0) for p in ps)


def flush(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    co = mesh.color_attributes.new(name="Ink", type="BYTE_COLOR", domain="POINT")
    co.data.foreach_set("color_srgb", [v for value in pigment for v in value])
    mesh.color_attributes.active_color = co
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    vertices.clear()
    faces.clear()
    pigment.clear()
    return obj


def radial(r, a, h=0):
    return V((cos(a) * r, h, sin(a) * r))


def circle(o, r, count, phase=0, noise=0, rz=None):
    rz = r if rz is None else rz
    ring = []
    for i in range(count):
        a = phase + tau * i / count
        f = 1 + rand(-noise, noise) if noise else 1
        ring.append(V(o) + V((cos(a) * f * r, 0, sin(a) * f * rz)))
    return ring


def choose(c):
    return pick(c) if isinstance(c, list) else c


def loft(rings, cols, caps=True, lum=0, noise=0.025, split=False):
    n = len(rings[0])
    if caps:
        face(rings[0], choose(cols[0]), lum)
        face(rings[-1][::-1], choose(cols[-1]), lum)
    for a, b, c in zip(rings, rings[1:], cols):
        for i in range(n):
            j = (i + 1) % n
            p, q, r, t = a[i], b[i], b[j], a[j]
            color = choose(c)
            if split:
                face([p, q, r], color, lum, noise)
                face([p, r, t], color, lum, noise)
            else:
                face([p, q, r, t], color, lum, noise)


def vase(o, profile, colors, n=12, lum=0, phase=0, caps=True):
    rings = [circle(V(o) + UP * h, r, n, phase) for h, r in profile]
    loft(rings, colors, caps, lum)


def tube(ps, rs, col, n=6, lum=0, caps=True):
    ps = [V(p) for p in ps]
    rs = rs if isinstance(rs, (list, tuple)) else [rs] * len(ps)
    rings = []
    u = None
    for i, p in enumerate(ps):
        forward = (ps[min(i + 1, len(ps) - 1)] - ps[max(i - 1, 0)]).normalized()
        if u is None or abs(forward.dot(u)) > 0.96:
            u = V((1, 0, 0)) if abs(forward.x) < 0.8 else V((0, 0, 1))
        v = forward.cross(u).normalized()
        u = v.cross(forward).normalized()
        rings.append([p + (u * cos(j * tau / n) + v * sin(j * tau / n)) * rs[i] for j in range(n)])
    if caps:
        face(rings[0][::-1], choose(col), lum)
        face(rings[-1], choose(col), lum)
    for a, b in itertools.pairwise(rings):
        for i in range(n):
            j = (i + 1) % n
            face([a[i], a[j], b[j], b[i]], choose(col), lum, 0.035)


def stone(o, size, col, n=6, lum=0, jitter=0.18):
    sx, sy, sz = size
    k = rand(0, tau)
    rings = [
        circle(V(o) + UP * (h * sy), w * sx, n, k + off, jitter, sz * w)
        for h, w, off in [(-0.85, 0.58, 0), (-0.08, 1, 0.08), (0.64, 0.8, 0.02), (0.92, 0.34, 0.2)]
    ]
    loft(rings, [col] * 3, lum=lum, noise=0.045)


def gem(o, w, h, c, lum=0.6, n=5):
    vase(o, [(-h, 0.008), (-0.08 * h, w), (0.28 * h, w * 0.86), (h, 0.006)], [c, c, c], n, lum)


def slab(o, size, col, a=0, lum=0):
    w, h, d = size

    def corners(s):
        return [
            V(o)
            + V((x * w * cos(a) - z * d * sin(a), h * s, x * w * sin(a) + z * d * cos(a))) * 0.5
            for x, z in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ]

    loft([corners(-1), corners(1)], [col], lum=lum)


def leaf(p, a, d, w, h, c, lum=0.18):
    side = radial(w, a + pi / 2)
    base = V(p)
    middle = base + radial(d * 0.56, a, h * 0.67)
    tip = base + radial(d, a, h)
    ridge = middle + UP * w * 0.56
    face([base, middle + side, tip, ridge], c, lum, 0.04)
    face([base, ridge, tip, middle - side], mul(c, 0.91), lum, 0.04)


def grass(o, scale=1, n=6, shade=False):
    for _ in range(n):
        a = rand(0, tau)
        leaf(
            o,
            a,
            rand(0.1, 0.24) * scale,
            0.034 * scale,
            rand(0.09, 0.32) * scale,
            pick(["276877", "338078", "5ea575", "92ca70", "b1d879"] if not shade else JADE),
            0.25,
        )


def bloom(o, color, scale=1):
    t = V(o) + UP * 0.21 * scale
    tube([o, t], 0.011 * scale, "59a589", 3)
    for i in range(4):
        a = tau * i / 4
        p = t + radial(0.052 * scale, a, 0.052 * scale)
        face(
            [
                t,
                p + radial(0.047 * scale, a - pi / 2),
                p + radial(0.06 * scale, a, 0.015),
                p + radial(0.047 * scale, a + pi / 2),
            ],
            color,
            0.89,
        )


def ivy(o, length, seed):
    p = V(o)
    trail = [p]
    for i in range(1, 7):
        t = i / 6
        q = V(o) + V((sin(seed + t * 7) * 0.11, -t * length, cos(t * 8 + seed) * 0.08))
        a = seed + i * 2.4
        leaf(q, a, 0.16, 0.06, -rand(0.12, 0.26), pick(JADE), 0.26)
        trail.append(q)
    tube(trail, [0.023, 0.021, 0.019, 0.017, 0.015, 0.012, 0.006], "326361", 3)
    if seed % 3 == 0:
        gem(trail[-1], 0.063, 0.143, "ffbc66")


def rim(r0, r1, y, h, a, b, c, lum=0.12, n=2):
    def pt(i, r, f):
        return radial(r, a + (b - a) * i / n, y + f)

    for i in range(n):
        j = i + 1
        for verts in (
            [pt(i, r0, h), pt(j, r0, h), pt(j, r1, h), pt(i, r1, h)],
            [pt(i, r1, 0), pt(i, r1, h), pt(j, r1, h), pt(j, r1, 0)],
            [pt(i, r0, 0), pt(j, r0, 0), pt(j, r0, h), pt(i, r0, h)],
        ):
            face(verts, c, lum)
    face([pt(0, r0, 0), pt(0, r0, h), pt(0, r1, h), pt(0, r1, 0)], c, lum)
    face([pt(n, r0, h), pt(n, r0, 0), pt(n, r1, 0), pt(n, r1, h)], c, lum)


# The basalt heart is struck through by long azurite crystals.
def earth():
    strata = [
        (-4.27, 0.53),
        (-3.15, 2.87),
        (-2.21, 4.54),
        (-1.57, 5.07),
        (-0.86, 5.49),
        (-0.31, 5.58),
        (-0.14, 5.57),
    ]
    rings = [circle((0, y, 0), r, 38, 0.04 * k, 0.041) for k, (y, r) in enumerate(strata)]
    loft(rings, [SLATE, SLATE, BLUE, BLUE, SEAGLASS, JADE], noise=0.12, split=True)
    for i in range(38):
        a = tau * i / 38
        o = radial(rand(4.57, 5.33), a)
        size = rand(0.43, 0.79)
        bottom = rand(-2.8, -1.48)
        rings = [
            circle(o * scale + UP * y, size * r, 5, a, 0.18)
            for y, r, scale in [
                (bottom, 0.44, 0.91),
                (-1.23, 1, 0.99),
                (-0.55, 0.94, 1),
                (-0.27, 0.74, 1),
            ]
        ]
        loft(rings, [SLATE, BLUE, SEAGLASS], split=True, noise=0.1)
        stone(o + UP * -0.28, (size * 1.1, 0.19, size * 1.09), JADE, 6)
        if i % 2 == 0:
            gem(
                o * 0.94 + UP * bottom,
                rand(0.19, 0.35),
                rand(0.53, 1.13),
                pick(["4793c7", "3765a3", "6dbfc1", "855ba1"]),
                0.12,
                5,
            )
        if i % 3 != 1:
            ivy(o * 1.085 + UP * -0.14, rand(0.85, 2.04), i)
    # Ornamental floating struts and a glowing pendant below the core.
    vase(
        (0, -3.52, 0),
        [(-1.1, 0.23), (-0.73, 0.83), (-0.69, 0.86), (-0.41, 1.45), (-0.33, 1.51)],
        ["73425b", LIGHT, BRASS, "f0b668"],
        18,
        0.19,
    )
    gem((0, -4.91, 0), 0.39, 0.98, "64e2dd", 0.64, 7)
    for i in range(17):
        a = rand(0, tau)
        p = radial(rand(2.4, 5.75), a, rand(-3.9, -2.45))
        stone(p, (0.16, 0.21, 0.16), SLATE, 5)
    flush("HangingBasalt")


def terrace():
    # Raised brass astrolabe on sea-glazed tiles. The working surface is
    # supplied by the procedural inlay painter at runtime.
    vase(
        (0, 0, 0),
        [(-0.36, 4.97), (-0.16, 5.05), (-0.13, 5.1), (-0.08, 5.1), (-0.018, 4.86)],
        ["235362", BRASS, LIGHT, "487783"],
        96,
        0.2,
    )
    for i in range(48):
        a, b = tau * i / 48 + 0.003, tau * (i + 1) / 48 - 0.003
        rim(
            4.74,
            5.075,
            -0.12,
            0.151,
            a,
            b,
            pick(["286367", "307573", "367c79", "398382", "347878"]),
            0.32,
        )
        if i % 4 == 0:
            middle = (a + b) / 2
            p = radial(4.9, middle, 0.044)
            slab(p, (0.145, 0.056, 0.145), LIGHT, middle + pi / 4, 0.56)
        else:
            rim(4.84, 4.89, 0.03, 0.012, a + 0.042, b - 0.042, BRASS, 0.4, 1)
    rim(4.69, 4.75, -0.01, 0.052, 0, tau, LIGHT, 0.6, 96)
    rim(5.06, 5.101, -0.03, 0.06, 0, tau, BRASS, 0.25, 96)
    # Compass petals.
    for i in range(8):
        a = i * pi / 4
        p = radial(5.03, a, -0.12)
        vase(
            p,
            [(-0.2, 0.36), (0.05, 0.34), (0.12, 0.28), (0.18, 0.28), (0.24, 0.22)],
            ["234759", "377478", BRASS, "aa6541"],
            8,
            0.1,
        )
        if i not in [1, 2, 3]:
            gem(p + UP * 0.5, 0.136, 0.348, "f9c681", 0.9, 6)
        else:
            gem(p + UP * 0.32, 0.105, 0.176, "ffd88a", 0.9, 6)
    flush("StarDial")


def border():
    for i in range(152):
        a = rand(0, tau)
        p = radial(rand(5.04, 5.53), a, -0.104)
        scale = rand(0.72, 1.55) if sin(a) < 0.2 else rand(0.48, 1)
        grass(p, scale, randint(3, 5))
        if i % 2 == 0:
            bloom(p, pick(["f9bf59", "ffbd9d", "fc7870", "e6dfff", "fff5b4"]), scale * 1.3)
        if i % 5 == 0:
            stone(p, (0.19, 0.16, 0.24), pick(SEAGLASS), 5)
    for i in range(21):
        a = pi + rand(0.1, pi - 0.1)
        p = radial(rand(5.21, 5.52), a, 0.05)
        s = rand(0.28, 0.58)
        stone(p, (s * 1.43, s, s * 1.22), JADE, 6)
        grass(p + UP * s * 0.6, 1.47)
    flush("Wildflowers")


def lantern(p, drop, scale=1):
    o = V(p) - UP * drop
    tube([p, o], 0.013 * scale, BRASS, 4)
    vase(
        o,
        [
            (-0.18 * scale, 0.067 * scale),
            (-0.13 * scale, 0.115 * scale),
            (0, 0.14 * scale),
            (0.13 * scale, 0.112 * scale),
            (0.16 * scale, 0.058 * scale),
        ],
        [BRASS, "ffae49", "ffdd7e", LIGHT],
        7,
        0.98,
    )
    gem(o - UP * 0.24 * scale, 0.044 * scale, 0.076 * scale, "fa7451")


def maple():
    # A spiral trunk supports asymmetric fans of amber gingko leaves.
    for i in range(7):
        a = tau * i / 7
        tube(
            [
                (0.04, 0.6, 0.04),
                radial(0.44, a, 0.17),
                radial(0.87, a, 0.04),
                radial(1.23, a, -0.08),
            ],
            [0.24, 0.14, 0.071, 0.02],
            BARK,
            6,
        )
    spine = [
        (0, -0.25, 0),
        (-0.12, 0.5, 0),
        (-0.03, 1.05, 0.06),
        (0.29, 1.62, 0.16),
        (0.26, 1.97, 0.11),
        (-0.12, 2.51, -0.06),
        (-0.2, 2.91, 0),
        (0.1, 3.39, 0.02),
        (0.6, 3.86, -0.2),
    ]
    tube(spine, [0.51, 0.38, 0.34, 0.31, 0.28, 0.235, 0.18, 0.145, 0.046], BARK, 9)
    branches = [
        (2, (-0.45, 1.6, 0.09), (-1.1, 1.81, 0.32), (-1.64, 2.32, 0.42), 1.09),
        (3, (0.8, 1.95, 0.07), (1.15, 2.06, 0.41), (1.62, 2.74, 0.61), 1.1),
        (3, (0.04, 2.01, -0.56), (-0.56, 2.43, -0.9), (-0.76, 2.92, -1.25), 1.22),
        (4, (-0.05, 2.61, 0.42), (-0.72, 2.82, 0.89), (-0.8, 3.24, 1.04), 1.05),
        (5, (-0.64, 2.91, -0.15), (-1.32, 3.13, 0.08), (-1.52, 3.62, 0.12), 1.1),
        (6, (-0.08, 3.38, -0.33), (-0.31, 3.86, -0.35), (-0.5, 4.37, -0.41), 1.29),
        (6, (0.45, 3.14, 0.3), (0.69, 3.32, 0.67), (1.13, 3.72, 0.7), 1),
        (7, (0.52, 3.52, -0.2), (1.06, 3.87, -0.38), (1.13, 4.05, -0.61), 0.87),
        (4, (0.65, 2.53, -0.41), (1.58, 2.8, -0.71), (2.08, 3.11, -0.66), 0.78),
        (6, (0, 3.21, 0.55), (0.3, 3.45, 0.99), (0.32, 3.91, 1.09), 0.77),
    ]
    tips = []
    for i, (root, w, q, end, s) in enumerate(branches):
        tube([spine[root], w, q, end], [0.17, 0.126, 0.075, 0.027], BARK, 7)
        mid = V(q)
        twig = mid + V((rand(-0.52, 0.46), 0.32, rand(-0.61, 0.63)))
        tube([mid, twig, twig + V((0.17, 0.26, 0.2))], [0.074, 0.043, 0.01], BARK, 5)
        if i in [0, 1, 3, 6, 8]:
            lantern(mid, rand(0.47, 1.02), 1.18)
        tips.append((V(end), s))
    # Broken gold bark seams.
    tube(
        [V(p) + V((-0.2, 0.0, 0.16)) for p in spine[:6]],
        [0.021, 0.03, 0.022, 0.012, 0.017, 0.002],
        BRASS,
        4,
        0.5,
    )
    flush("TwistedGinkgo")
    for i, (p, s) in enumerate(tips):
        hues = [
            ["b14436", "d65432", "eb7531", "f58d37", "ffbd48"],
            ["bc5831", "df752d", "f4992e", "ffbc3c", "ffdb62"],
            ["bd563c", "d46542", "fd8943", "ffad4b", "ffcf70"],
        ][i % 3]
        for j in range(5):
            a = tau * j / 5 + i
            o = p + radial(s * rand(0.34, 0.67), a, rand(-0.17, 0.25))
            k = s * rand(0.49, 0.91)
            rings = [
                circle(o + UP * y * k, r * k, 7, a, 0.21, k * r * 0.87)
                for y, r in [(-0.42, 0.5), (-0.14, 1.1), (0.16, 0.95), (0.48, 0.58)]
            ]
            loft(rings, [hues[:2], hues[1:4], hues[2:]], lum=0.42, noise=0.053)
            for _ in range(9):
                b = rand(0, tau)
                pt = o + radial(k * rand(0.6, 1), b, k * rand(-0.15, 0.36))
                leaf(
                    pt,
                    b,
                    k * rand(0.14, 0.54),
                    rand(0.07, 0.14),
                    rand(-0.22, 0.11),
                    pick(hues[1:]),
                    0.76,
                )
    flush("AmberCrown")


def cupola():
    o = V((0, 0, 0))
    vase(
        o,
        [
            (-0.56, 1.01),
            (0.02, 1.03),
            (0.15, 0.95),
            (0.21, 0.91),
            (0.31, 0.84),
            (1.75, 0.81),
            (1.87, 0.94),
            (1.98, 0.98),
            (2.1, 0.88),
            (2.19, 0.76),
            (3.25, 0.75),
            (3.29, 0.89),
            (3.37, 0.91),
            (3.46, 0.94),
            (3.55, 0.84),
        ],
        [
            SLATE,
            "5e877e",
            LIGHT,
            "936a53",
            "e6c691",
            "c69153",
            "887661",
            "f5d28c",
            "db9f57",
            "243c54",
            LIGHT,
            BRASS,
            "345a6d",
            LIGHT,
        ],
        16,
        0.11,
        pi / 16,
    )
    for i in range(8):
        a = tau * i / 8
        # Columns and warm stained glass of the upper gallery.
        for j in [0, 1]:
            q = radial(0.763, a + j * pi / 8, 2.16)
            vase(
                q,
                [(0, 0.092), (0.12, 0.083), (0.91, 0.068), (1.07, 0.116)],
                [LIGHT, "f8dfb0", BRASS],
                6,
            )
            slab(
                radial(0.745, a + j * pi / 8 + pi / 16, 2.62),
                (0.032, 0.77, 0.139),
                "ffc660",
                a + j * pi / 8 + pi / 16,
                0.97,
            )
        slab(radial(0.813, a, 1.12), (0.057, 0.84, 0.309), "754756", a)
        slab(radial(0.848, a, 1.13), (0.045, 0.68, 0.193), "ffbd60", a, 0.86)
        gem(radial(0.84, a, 1.62), 0.082, 0.163, LIGHT)
        for k in [-0.22, 0.22]:
            q = radial(0.828, a + k, 0.27)
            tube([q, q + UP * 1.48], [0.092, 0.052], "fae1ab", 5)
    # Spiral stair and rail.
    for j in range(15):
        a = 0.12 + j * 0.221
        slab(radial(1.073, a, j * 0.116), (0.56, 0.12, 0.32), "d2bb8e", a)
        vase(
            radial(1.27, a, j * 0.116), [(0, 0.04), (0.34, 0.035), (0.4, 0.037)], [BRASS, LIGHT], 5
        )
    tube([radial(1.27, 0.12 + j * 0.221, j * 0.116 + 0.402) for j in range(15)], 0.03, LIGHT, 5)
    dome = [(3.52, 0.92), (3.61, 0.91), (3.93, 0.79), (4.23, 0.56), (4.46, 0.228), (4.6, 0.098)]
    vase(o, dome, [SEAGLASS, SEAGLASS, SEAGLASS, SEAGLASS, GOLD], 24, 0.1)
    for i in range(12):
        a = tau * i / 12
        tube([radial(r + 0.008, a, h) for h, r in dome], 0.024, LIGHT, 4, 0.39)
    vase(
        o,
        [(4.42, 0.136), (4.54, 0.173), (4.79, 0.064), (5.43, 0.013)],
        [LIGHT, BRASS, LIGHT],
        9,
        0.49,
    )
    gem((0, 4.93, 0), 0.129, 0.205, "ffca7a", 0.85)
    for i in [0, 1, 2]:
        a = 2.24 + i * 0.5
        tube(
            [radial(0.95, a, 0.05), radial(1.64, a, 0.81), radial(1.92, a, 0.92)],
            [0.119, 0.09, 0.03],
            BRASS,
        )
        lantern(radial(1.92, a, 0.92), 0.48, 0.89)
    flush("Observatory")
    # A meridian instrument, placed independently for animation.
    for a in [0, pi / 2]:
        ring = [
            V((cos(t) * cos(a), sin(t), cos(t) * sin(a))) * 0.67
            for t in [i * tau / 28 for i in range(29)]
        ]
        tube(ring, 0.025, GOLD, 5, 0.55, False)
    vase((0, 0, 0), [(-0.025, 0.834), (0.025, 0.834)], [LIGHT], 32, 0.67, 0, False)
    for i in range(4):
        gem(radial(0.83, i * pi / 2), 0.067, 0.11, LIGHT, 0.97)
    gem((0, 0, 0), 0.175, 0.28, "ffcf75", 1)
    flush("Meridian")


def outpost():
    ring = [
        circle((0, y, 0), r, 11, 0, 0.13)
        for y, r in [(-2.57, 0.15), (-1.15, 1.39), (-0.21, 1.67), (0.13, 1.53)]
    ]
    loft(ring, [SLATE, BLUE, JADE], split=True, noise=0.06)
    for i in range(8):
        a = tau * i / 8
        stone(radial(1.42, a, 0.027), (0.47, 0.31, 0.48), JADE, 5)
        ivy(radial(1.64, a, 0.07), rand(0.64, 1.68), i)
        grass(radial(1.23, a, 0.19))
    goldstone = ["b68e70", "d5b687", "f8d59d", "e6bb82"]
    for x in [-0.9, 0.9]:
        vase(
            (x, 0, 0),
            [(0.14, 0.36), (0.33, 0.39), (0.4, 0.22), (1.79, 0.215), (1.97, 0.322), (2.05, 0.239)],
            ["78666a", goldstone, "eec998", goldstone, LIGHT],
            8,
        )
    for i in range(11):
        a = pi * (i + 0.5) / 11
        pts = []
        for z in [-0.25, 0.25]:
            pts.append(
                [
                    V((cos(t) * r, 2.02 + sin(t) * r, z))
                    for t, r in [
                        (a - 0.135, 0.68),
                        (a - 0.135, 1.15),
                        (a + 0.135, 1.15),
                        (a + 0.135, 0.68),
                    ]
                ]
            )
        # Caps and sides of individual limestone voussoirs.
        face(pts[0][::-1], pick(goldstone))
        face(pts[1], pick(goldstone))
        for k in range(4):
            face([pts[0][k - 1], pts[0][k], pts[1][k], pts[1][k - 1]], pick(goldstone))
    lantern((0, 2.8, 0), 1.16, 2.03)
    flush("MoonBridge")


def orchard():
    # A distant satellite with pillar cypresses and an azure crystal cluster.
    rings = [
        circle((0, y, 0), r, 11, 0, 0.14)
        for y, r in [(-1.94, 0.27), (-1.03, 1.5), (-0.24, 2.12), (0.02, 2.16), (0.18, 1.88)]
    ]
    loft(rings, [SLATE, SLATE, BLUE, JADE], split=True, noise=0.09)
    for i in range(15):
        a = tau * i / 15
        o = radial(1.85, a, 0.06)
        stone(o, (0.52, 0.33, 0.53), JADE, 5)
        if i % 2 == 1:
            ivy(radial(2.06, a), rand(0.74, 1.8), i)
    for i in range(8):
        a = tau * i / 8
        x = radial(rand(0.72, 1.53), a, 0.16)
        s = rand(0.52, 1.67)
        vase(x, [(0, 0.145), (0.43 * s, 0.11), (0.67 * s, 0.023)], [BARK, BARK], 6)
        vase(
            x,
            [(0.26 * s, 0.32), (0.48 * s, 0.39), (0.96 * s, 0.28), (1.28 * s, 0.018)],
            ["264662", SEAGLASS, JADE],
            6,
        )
    for j in range(3):
        gem((j * 0.37 - 0.38, 1.02, 0), 0.32, 1.2 + (j % 2) * 0.69, "79ffe7", 0.67, 5)
    flush("SapphireOrchard")


def cetacean():
    # A horned lantern whale. Nose points east along local X.
    profile = [
        (-2.43, 0.13, 0.14, 0.3),
        (-1.88, 0.19, 0.24, 0.14),
        (-1.27, 0.39, 0.43, 0.03),
        (-0.4, 0.66, 0.73, 0.11),
        (0.46, 0.84, 0.88, 0.1),
        (1.12, 0.82, 0.91, 0.07),
        (1.62, 0.62, 0.71, 0.05),
        (1.86, 0.36, 0.47, 0.07),
        (1.98, 0.11, 0.138, 0.036),
    ]
    n = 14
    rings = [
        [V((x, h + cos(i * tau / n) * ry, sin(i * tau / n) * rz)) for i in range(n)]
        for x, ry, rz, h in profile
    ]
    palette = [
        "2c7390",
        "308ca5",
        "4995ad",
        "4eb6bd",
        "f5c07c",
        "f8e4bc",
        "fcf1cd",
        "fcf1cd",
        "f8e4bc",
        "f5c07c",
        "4eb6bd",
        "4995ad",
        "308ca5",
        "2c7390",
    ]
    for k, (a, b) in enumerate(itertools.pairwise(rings)):
        for i in range(n):
            j = (i + 1) % n
            face([a[i], a[j], b[j], b[i]], palette[i], 0.32)
    face(rings[0][::-1], "2b646b")
    face(rings[-1], "5ea9b5")
    for side in [-1, 1]:
        t = side
        for x, y, z, r in [(1.47, 0.113, 0.778, 0.095), (1.49, 0.159, 0.85, 0.03)]:
            stone((x, y, t * z), (r, r, r * 0.53), "16314a" if r > 0.05 else "fff7cf", 6, 0.66, 0)
        for j in range(13):
            a = rand(-1.2, 0.88)
            h = rand(0.12, 0.52)
            r = min(0.69, (a + 1.63) * 0.6)
            d = rand(0.017, 0.055)
            stone((a, h, (r + 0.06 - h * h * 0.34) * t), (d, d, d), "ffe6a3", 4, 1)
        # Paper fan fins with two tones.
        for points in [
            [
                (0.59, -0.16, 0.51),
                (0.17, -0.09, 1.27),
                (-1.04, -0.02, 1.85),
                (-0.54, -0.31, 0.92),
                (-0.34, -0.24, 0.47),
            ],
            [
                (-2.03, 0.17, 0.01),
                (-2.47, 0.47, 0.79),
                (-3.25, 0.68, 1.02),
                (-2.82, 0.43, 0.39),
                (-2.64, 0.34, 0.01),
            ],
        ]:
            a, b, c, d, e = [V((x, h, z * t)) for x, h, z in points]
            ridge = (b + d) * 0.5 + UP * 0.095
            for q, r, col in [
                (a, b, "6fddce"),
                (b, c, "47b8b5"),
                (c, d, "27669c"),
                (d, e, "236993"),
                (e, a, "34829f"),
            ]:
                face([q, r, ridge], col, 0.54)
                face([r, q, ridge - UP * 0.19], col, 0.41)
            tube([a, b, c], [0.047, 0.034, 0.005], LIGHT, 4, 0.5)
    ring = [V((0.36, 0.1 + cos(i * tau / 24) * 0.853, sin(i * tau / 24) * 0.9)) for i in range(25)]
    tube(ring, 0.034, LIGHT, 5, 0.6)
    tube([(1.54, 0.44, 0), (1.83, 0.85, 0), (2.22, 1.18, 0)], [0.184, 0.106, 0.009], GOLD, 7, 0.56)
    lantern((0.36, -0.69, 0), 0.44, 1.05)
    flush("LanternWhale")


randint = random.randint
earth()
terrace()
border()
maple()
cupola()
outpost()
cetacean()
orchard()

# A standard glTF 2.0 asset with a single colour attribute and no image maps.
# The low-cost game shader uses the baked pigment rather than evaluating lights.
bpy.ops.export_scene.gltf(
    filepath=str(OUT),
    export_format="GLB",
    export_yup=True,
    export_normals=False,
    export_texcoords=False,
    export_vertex_color="ACTIVE",
    export_active_vertex_color_when_no_material=True,
    export_materials="NONE",
    export_cameras=False,
    export_lights=False,
    export_animations=False,
    export_extras=False,
    export_apply=True,
)
raw = OUT.read_bytes()
n = struct.unpack_from("<I", raw, 12)[0]
doc = json.loads(raw[20 : 20 + n])
assert len(doc["meshes"]) == 10
for mesh in doc["meshes"]:
    prim = mesh["primitives"][0]
    assert "COLOR_0" in prim["attributes"], "Missing baked colour"
    print(mesh["name"], doc["accessors"][prim["indices"]]["count"] // 3, "triangles")
print(OUT.name, len(raw), "bytes")
