"""Procedural dust and emissions for Cosmic Creator. No input images."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates


def make(width=1920):
    height = round(width * 5 / 8)
    rng = np.random.default_rng(605236)
    y, x = np.mgrid[:height, :width].astype("f")
    x = x / height - .8
    y = y / height - .5

    def n(x, y, f):
        grid = rng.standard_normal((160, 160), dtype=np.float32)
        return map_coordinates(grid, [y * f + 80, x * f + 80],
                               order=1 if f >= 180 else 3, mode="grid-wrap")

    def fbm(x, y, base=5, octaves=8, decay=.65):
        total = np.zeros_like(x)
        for i in range(octaves):
            total += n(x, y, base * 2.069 ** i) * decay ** i
        return total

    def gaussian(v, width):
        return np.exp(-((v / width) ** 2))

    def saturate(v):
        return np.clip(v, 0, 1)

    # Two curved arms wind around a pocket of unlit, scattering dust.
    xx = x + fbm(x, y, 3, 6) * .031
    yy = y + fbm(x, y, 4.3, 7) * .026
    a = .58 * xx + yy + .057 * np.sin(xx * 8)
    b = yy - .53 * xx - .13 * np.cos(xx * 5.2)
    xx2 = xx + fbm(xx, yy, 6, 6, .66) * .016
    yy2 = yy + fbm(xx, yy, 6, 6, .59) * .019
    gas = fbm(xx2 * .83, yy2 * 1.2, 6.4, 9, .75)
    filaments = np.abs(fbm(xx2, yy2, 9, 8, .72))
    dark = fbm(xx, yy, 6, 9, .72)
    radiance = np.maximum(0, 1 + gas * .56 + filaments * .28)
    radiance = np.power(radiance, 1.46)
    density = .13 + gaussian(a, .22) * .64 + gaussian(b - .19, .11) * .35
    density *= .29 + .74 * saturate((np.hypot(xx, yy) - .16) * 3)
    emission = density * radiance
    # Dense clouds both absorb backlight and brighten along their edges.
    lane = gaussian(a + .037, .061) + .52 * gaussian(a - .119, .03)
    cold = gaussian(b - .2, .106)
    lit = gaussian(a + .108, .11) * (.45 + gaussian(xx - .48, .31))
    hot = gaussian(a - .049, .12) * gaussian(xx + .5, .28)
    sky = np.empty((height, width, 3), np.float32)
    sky[:] = (5, 6.5, 17)

    def add(amount, color):
        for i, v in enumerate(color):
            sky[:, :, i] += amount * v

    add(gaussian(x + .16, .55) * gaussian(y + .14, .38), (4, 9, 17))
    add(gaussian(x - .56, .42) * gaussian(y + .2, .46), (14, 7, 24))
    add(gaussian(x + .65, .39) * gaussian(y - .32, .47), (3, 12, 22))
    add(emission, (9, 10, 24))
    add(radiance * hot, (2, 17, 21))
    add(radiance * lit * saturate(xx * 1.4 + .5), (18, 6, 17))
    add(radiance * cold, (6, 3, 11))
    add(gaussian(filaments - .5, .23) * density, (6, 6, 12))
    absorption = saturate((dark + .35) * .53) * (.22 + .67 * lane)
    sky *= 1 - np.minimum(.86, absorption)[:, :, None]
    add(saturate(dark - .65) * gaussian(a + .008, .014), (5, 3, 9))
    # Unresolved stars, mostly in the brighter parts of the arms.
    amount = 9000
    rows, cols = rng.integers(0, height, amount), rng.integers(0, width, amount)
    lum = rng.random(amount) ** 3 * (.28 + density[rows, cols]) * 72
    sky[rows, cols] += lum[:, None] * np.array([.76, .84, 1])
    sky *= (1 - .34 * saturate((np.hypot(x, y) - .48) * 2.2))[:, :, None]
    sky += rng.normal(0, 1.4, (height, width, 1))
    print("RGB percentiles", np.percentile(sky, [5, 50, 85, 95, 99, 99.9], axis=(0, 1)))
    return Image.fromarray(np.uint8(np.clip(sky, 0, 255)))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--out", default="art/nebula.webp")
    args = ap.parse_args()
    dest = Path(args.out)
    dest.parent.mkdir(exist_ok=True, parents=True)
    make(args.width).save(dest, quality=84, method=6)
    print(dest, dest.stat().st_size, "bytes")
