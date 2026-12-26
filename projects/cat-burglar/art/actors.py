"""Bake multi-view articulated pieces for Canvas. Run via Blender in background."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from math import tau
from studio import A, E, camera, end, group, light, oval, render, reset, setup
import marmalade
import roommate
import toys


def piece(name, count, span, pivot_z, make, angles=None):
    yield dict(name=name, n=count, span=span, z=pivot_z, make=make, angles=angles)


def parts(section):
    if section == "toys":
        for name, make in toys.TOYS.items():
            yield from piece(
                name, 1, 1.49, 0.33, make, [-0.58 if name in ["duck", "mouse", "train"] else -0.35]
            )
        for k in (0, 1):
            yield from piece("box" + str(k), 1, 2.72, 0.435, lambda: toys.box_hide(bool(k)), [-A])
    if section == "tao":
        yield from piece("tao", 16, 1.91, 1.37, lambda: roommate.top(False))
        yield from piece("book", 16, 1.76, 1.32, lambda: roommate.top(True))
        yield from piece("shoe", 16, 1.19, 0.475, roommate.leg)

        def face():
            group(rot=(-0.238, 0, 0))
            roommate.head()
            end()

        yield from piece("specs", 24, 1.94, 0.213, face)
    if section == "cat":

        def body():
            marmalade.torso()
            for s in (-1, 1):
                oval((s * 0.264, 0.292, 0.438), (0.215, 0.235, 0.246), marmalade.GINGER)
                oval((s * 0.237, -0.278, 0.469), (0.154, 0.182, 0.223), marmalade.CREAM)
            marmalade.scarf()

        yield from piece("body", 24, 1.96, 0.57, body)
        for mood, count in [("normal", 24), ("sleep", 13), ("happy", 7), ("wide", 5)]:

            def face():
                group(rot=(-0.431, 0, 0))
                marmalade.head(mood, (0, 0.033))
                end()

            angles = [(i - count // 2) * tau / 24 for i in range(count)] if count < 24 else None
            yield from piece("face" + mood, count, 1.982, 0.083, face, angles)
        yield from piece("toe", 8, 0.552, 0, marmalade.paw)

        def toe():
            group(rot=(-1.03, 0.092, 0))
            marmalade.paw(True)
            end()

        yield from piece("beans", 1, 0.535, 0, toe)
        for k, col in enumerate((marmalade.GINGER, marmalade.STRIPE, marmalade.CREAM)):
            yield from piece("tip" + str(k), 1, 0.39, 0, lambda: oval((0, 0, 0), 0.141, col))


def bake(section, out, samples=12, scale=128, first=False):
    out.mkdir(exist_ok=True, parents=True)
    for part in parts(section):
        name = part["name"]
        width = round(part["span"] * scale)
        reset()
        setup(samples=samples, strength=0.632, sky="fff5e9")
        camera((0, 0, part["z"]), part["span"], (width, width), 0, E)
        light("AREA", (-3, -4, 5), 441, "fff0d4", 4.4)
        light("AREA", (3, -1, 3.5), 158, "d9e9ff", 3.65)
        light("AREA", (1, 3, 3), 532, "ffdda4", 2.78)
        model = group()
        part["make"]()
        end()
        angles = part["angles"] or [i * tau / part["n"] for i in range(part["n"])]
        for i, angle in enumerate(angles):
            model.rotation_euler.z = angle
            render(out / f"{name}_{i}.png")
            if first:
                break
        with (out / "parts.tsv").open("a") as f:
            f.write(f"{name}\t{1 if first else part['n']}\t{part['span']}\t{part['z']}\n")


if __name__ == "__main__":
    mode, root, *args = sys.argv[sys.argv.index("--") + 1 :]
    out = Path(root).resolve() / mode
    (out / "parts.tsv").unlink(missing_ok=True)
    bake(mode, out, *map(int, args))
