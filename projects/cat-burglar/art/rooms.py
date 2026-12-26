"""Cycles set baking for the six hand-laid out challenges."""

import sys
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from math import cos, pi
from studio import E, box, camera, cyl, end, group, light, mat, oval, render, reset, setup, stick, wood
from interior import (
    DARK,
    IVORY,
    MAPLE,
    OAK,
    TEAL,
    books,
    cabinet,
    lightstand,
    picture,
    pot,
    rnd,
    round_clock,
    rounded,
    rug,
    sofa,
    table,
    window,
)

LEVELS = json.loads((Path(__file__).resolve().parents[1] / "src" / "levels.json").read_text())
# 13.6 by 12.1 world units. The projected floor center is 1.23 below frame center.
WIDTH, HEIGHT, OFFSET = 13.6, 12.1, 1.23


def base(index):
    steel = mat("d08a42", 0.404, 0.316)
    theme = [
        ("fae0ae", "94c5a6", "f0b677", "a76540", "e1a267", "eeb678"),
        ("bcd9b5", "f9e1a4", "65a690", "458771", "fae8c9", "9ad4bb"),
        ("568d86", "46757a", "c68b53", "7d402d", "c98553", "da935c"),
        ("a6a8e1", "dfb4c4", "d49f94", "935f78", "e4af8b", "cc9287"),
        ("8dbd9b", "f6d695", "c19356", "848349", "dfa469", "ca7b4f"),
        ("66659a", "565583", "df8466", "5a3d66", "ae785e", "d4936e"),
    ][index]
    left, back, cap, edge, oak1, oak2 = theme
    rounded(0, 0, -0.258, 9.87, 8.965, 0.41, 0.206, 0.08, edge)
    rounded(0, 0, -0.116, 9.855, 8.956, 0.116, 0.201, 0.029, cap)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl((sx * 4.39, sy * 3.921, -0.48), 0.19, 0.276, steel, 0.04)
    if index in [1, 4]:
        for i in range(10):
            for j in range(9):
                col = oak1 if (i + j) % 2 else oak2
                box(((i - 4.5) * 0.964, (j - 4) * 0.963, -0.052), (0.954, 0.953, 0.104), col, 0.014)
    else:
        for i in range(14):
            y = (i - 6.5) * 0.621
            ends = [-4.83, -3.05 + rnd() * 1.69, 0.023 + 1.37 * rnd(), 2.74 + rnd() * 1.62, 4.83]
            for start_x, end_x in zip(ends, ends[1:]):
                col = wood(oak1, oak2, 0, 1.59 + rnd())
                box(
                    ((start_x + end_x) / 2, y, -0.057),
                    (end_x - start_x - 0.009, 0.616, 0.115),
                    col,
                    0.013,
                )
    # Open two walls of the dollhouse for the camera.
    for (x, y), w, turn, c in [((-4.776, 0), 8.833, pi * 0.5, left), ((0, 4.299), 9.759, 0, back)]:
        group((x, y, 0), (0, 0, turn))
        box((0, 0, 1.68), (w, 0.229, 3.597), c, 0.041)
        box((0, 0, 3.529 + 0.011 * turn), (w + 0.05, 0.294, 0.145), cap, 0.026)
        box((0, -0.124, 0.162), (w, 0.144, 0.344), cap, 0.028)
        box((0, -0.132, 0.358), (w, 0.143, 0.063), IVORY, 0.016)
        for s in (-1, 1):
            box((s * (w / 2 - 0.057), -0.012, 1.698), (0.128, 0.258, 3.574), cap, 0.032)
        if index in (0, 1, 3):
            for i in range(round(w / 0.257)):
                box((i * 0.257 - w / 2 + 0.119, -0.125, 0.665), (0.241, 0.053, 0.676), c, 0.019)
            box((0, -0.156, 1.012), (w, 0.091, 0.082), IVORY, 0.012)
        end()


def sunroom():
    window((-4.763, -0.024, 2.33), 3.69, 1.882, pi / 2, curtain="f0ad4d")
    sofa((-3.956, 0.017, 0), pi / 2, 3.635, "ee7442", "ffd378")
    rug((-0.273, -0.534, 0), 6.433, 4.342, "eed7ad", "bd7958", "lines")
    cabinet((1.292, 3.675, 0), 4.27, 1.103, 0.952, OAK)
    picture((0.52, 4.091, 2.41), 1.967, 1.525, c=DARK)
    picture((2.36, 4.091, 2.26), 1.024, 1.25, style=2)
    round_clock((-1.633, 4.046, 2.561))
    pot((-0.382, 3.641, 1.106), 0.617, IVORY, 1)
    books((0.644, 3.592, 1.102), 4, 0.93)
    # Analog radio.
    group((2.444, 3.643, 1.105), (0, 0, -0.084))
    box((0, 0, 0.343), (1.073, 0.503, 0.673), TEAL, 0.103, seg=5)
    cyl((-0.162, -0.24, 0.354), 0.236, 0.073, IVORY, 0.019, (pi / 2, 0, 0))
    for k in range(-2, 3):
        x = -0.168 + k * 0.066
        box((x, -0.281, 0.354), (0.025, 0.041, 0.36 - 0.033 * abs(k)), MAPLE, 0.011)
    for i in range(2):
        cyl((0.287, -0.261, 0.415 - 0.182 * i), 0.058, 0.063, "ffbe63", 0.013, (pi / 2, 0, 0))
    stick((0.339, 0, 0.664), (0.564, 0, 1.117), 0.023, DARK)
    end()
    pot((3.99, 3.406, 0), 1.016, "fef0cd", 2)
    pot((-3.887, -3.268, 0), 1.037, "5c9b8b", 2)
    picture((-4.568, -3.164, 2.608), 1.113, 1.088, pi / 2, 1, TEAL)
    box((-2.605, 3.949, 1.857), (1.426, 0.479, 0.099), OAK, 0.038)
    books((-2.524, 3.868, 1.91), 3, 0.758)
    pot((-2.966, 3.896, 1.91), 0.461, "fff2ad")
    lightstand((-3.685, 2.808, 0), 2.336, "ffc660")
    cabinet((-2.43, 3.71, 0), 1.621, 0.726, 0.798, "679a8d", n=2)
    books((-2.647, 3.632, 0.726), 3, 1.09, flat=True, rot=0.082)
    # Small bench by the rug with a pair of slippers.
    for s in (-1, 1):
        group((-3.712 + s * 0.194, -2.291, 0), (0, 0, pi / 2 + s * 0.079), 0.872)
        oval((0, 0, 0.057), (0.181, 0.339, 0.073), IVORY, exp=0.79)
        oval((0, -0.121, 0.131), (0.18, 0.217, 0.107), "ef9f56")
        end()


def lighting(index):
    if index in (3, 5):
        light("AREA", (2.1, -3, 6.72), 514, "b9c5ff", 5.24)
        light("AREA", (-2.652, 2.241, 5.33), 385, "ffbabb", 4.4)
        light("AREA", (4, 2.1, 4.65), 221, "b8ebff", 3.65)
    else:
        light("AREA", (3.4, -5.6, 8.1), 413, "edf6ff", 6.451)
        light("AREA", (-3.52, -0.73, 4.82), 270, "ffe4cd", 3.64)
        light("AREA", (4.1, 3.1, 4.84), 148, "c4efff", 4.884)
        light("SUN", (7, 2.68, 5.62), 3.673, "ffe1a6", 0.066)
        # Suggest a second window on the open side with softly projected mullions.
        for y, dy in [(-3.151, 6.23), (2.1, 0.154), (4.038, 0.143), (7.2, 2.343)]:
            o = box((5.7, y, 5.54), (0.064, dy, 13.43), "aaaaaa", 0.001)
            o.visible_camera = o.visible_glossy = o.visible_diffuse = False
        for z, h in [(2.346, 0.167), (5.983, 0.141), (10.83, 4.13)]:
            o = box((5.723, 1.725, z), (0.051, 14, h), "aaaaaa", 0.002)
            o.visible_camera = o.visible_glossy = o.visible_diffuse = False


def make(index, out, scale=80, samples=8):
    reset(323 + index)
    setup(samples=samples, sky="fff0db" if index not in [3, 5] else "bcbaff", strength=0.405)
    camera((0, 0, OFFSET / cos(E)), WIDTH, (round(WIDTH * scale), round(HEIGHT * scale)))
    base(index)
    level = LEVELS[index]
    import sets

    (sunroom if index == 0 else getattr(sets, level["id"]))()
    for t in level["tables"]:
        table(t)
    lighting(index)
    render(out)


if __name__ == "__main__":
    index, path, *opts = sys.argv[sys.argv.index("--") + 1 :]
    make(int(index), Path(path).resolve(), *map(int, opts))
