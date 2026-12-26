"""Check the optical proof on synthetic flat-color press samples."""

import unittest
from unittest.mock import Mock, patch

from PIL import Image, ImageDraw

from astra.checks import marks
from astra.checks.marks import _fit, _proof


class MarksTests(unittest.TestCase):
    def test_color_reversal_preserves_shape(self):
        masks = []
        for stock, color in (("white", "black"), ("black", "white")):
            image = Image.new("RGB", (96, 96), stock)
            ImageDraw.Draw(image).rectangle((24, 24, 71, 71), fill=color)
            mono, paper, solid, mask, ratio = _proof(image)
            self.assertTrue(mono)
            self.assertEqual(ratio, 21)
            self.assertEqual(len(mask), 12**2)
            self.assertNotEqual(paper, solid)
            masks.append(mask)
        self.assertEqual(*masks)

    def test_translation_and_uniform_scaling_do_not_create_a_new_mark(self):
        small = {24 * y + x for x in range(1, 9) for y in range(2, 6)}
        large = {24 * y + x for x in range(6, 22) for y in range(9, 17)}
        self.assertFalse(small & large)
        self.assertEqual(_fit(small), _fit(large))
        self.assertNotEqual(_fit(small), _fit({(i % 24) * 24 + i // 24 for i in large}))

    def test_blank_proof_has_no_mask(self):
        _, _, _, mask, ratio = _proof(Image.new("RGB", (100, 100), "white"))
        self.assertEqual(ratio, 1)
        self.assertFalse(mask)

    def test_spot_ink_and_bleed(self):
        image = Image.new("RGB", (64, 64), "white")
        draw = ImageDraw.Draw(image)
        draw.rectangle((12, 12, 51, 51), fill="black")
        self.assertTrue(_proof(image)[0])
        draw.rectangle((20, 20, 40, 40), fill="red")
        self.assertFalse(_proof(image)[0])
        draw.rectangle((0, 12, 51, 51), fill="black")
        self.assertFalse(_proof(image)[0])

    def test_missing_caption_does_not_erase_graphic_evidence(self):
        fixture = {"place": "Fen", "signs": [{"key": "bird", "label": "Bird hide"}]}
        page = Mock()
        page.evaluate.side_effect = [
            ["bird"],
            {
                "square": True,
                "vector": True,
                "unique": True,
                "singleLabel": False,
                "name": "Bird hide",
                "size": 0,
            },
        ]
        results = Mock()
        rect = {"x": 0, "y": 0, "width": 96, "height": 96}
        image = Image.new("RGB", (96, 96), "white")
        ImageDraw.Draw(image).ellipse((24, 24, 71, 71), fill="black")
        with (
            patch.object(marks, "box", side_effect=[rect, rect, None]),
            patch.object(marks, "ink", return_value=image),
            patch.object(marks, "text", return_value="Fen"),
        ):
            marks.check(page, fixture, results)
        failures = {c.args[0] for c in results.test.call_args_list if not c.args[1]}
        self.assertEqual(failures, {"labels", "layout", "legibility"})
