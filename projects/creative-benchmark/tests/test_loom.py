"""An exact 3 × 2 swatch with controlled edge and stitch defects."""

import unittest

from PIL import Image

from astra.checks.loom import _copies, _difference, _palette, _seams


class LoomTests(unittest.TestCase):
    def setUp(self):
        tile = Image.new("RGBA", (20, 20))
        for x in range(20):
            for y in range(20):
                tile.putpixel(
                    (x, y), ((255 if x in range(5, 15) else 0), (255 if y in range(5, 15) else 0), 0, 255)
                )
        self.colors = ["#000000", "#FF0000", "#00FF00", "#FFFF00"]
        self.swatch = Image.new("RGBA", (60, 40))
        for x in (0, 20, 40):
            for y in (0, 20):
                self.swatch.paste(tile, (x, y))

    def test_valid_swatch_and_duplicate_seed(self):
        self.assertTrue(_palette(self.swatch, self.colors))
        self.assertTrue(_copies(self.swatch))
        self.assertTrue(_seams(self.swatch))
        self.assertEqual(_difference(self.swatch, self.swatch.copy()), 0)

    def test_one_corrupt_stitch_on_another_repeat(self):
        broken = self.swatch.copy()
        broken.putpixel((59, 39), (0, 0, 0, 254))
        self.assertFalse(_palette(broken, self.colors))
        self.assertFalse(_copies(broken))
        self.assertEqual(_difference(self.swatch, broken), 0)

    def test_one_corrupt_stitch_in_first_tile(self):
        broken = self.swatch.copy()
        broken.putpixel((0, 0), (255, 255, 0, 255))
        self.assertAlmostEqual(_difference(self.swatch, broken), 1 / 400)

    def test_uniform_border_or_broken_join(self):
        for axis in (0, 1):
            for uniform in (True, False):
                broken = self.swatch.copy()
                for i in range(20):
                    pos = (0, i) if axis else (i, 0)
                    r, g, b, a = broken.getpixel(pos)
                    pixel = (0, 0, 0, 255) if uniform else (255 - r, 255 - g, b, a)
                    broken.putpixel(pos, pixel)
                self.assertFalse(_seams(broken))
